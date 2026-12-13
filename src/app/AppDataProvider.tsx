/**
 * Uygulama durumu: görevleri ve tamamlamaları bellekte tutar, ekranlara eylemler sunar.
 * Ekranlar veritabanına doğrudan erişmez; bu sağlayıcı servisleri çağırır.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { requestPersistentStorage } from '../database/db';
import { startOfWeek, type DateKey } from '../shared/dates';
import { createId } from '../shared/id';
import { useToday } from '../shared/useToday';
import type { Task, TaskCompletion } from '../features/tasks/model';
import { ValidationError, taskService } from '../features/tasks/taskService';
import { indexCompletions, type CompletionIndex } from '../features/tasks/taskRules';
import { shouldCelebrate } from '../features/celebration/celebrationRules';
import { celebrationRepository } from '../features/celebration/celebrationRepository';
import { summaryRepository } from '../features/weekly/summaryRepository';
import { weekToSummarize } from '../features/weekly/summaryRules';
import type { Habit, HabitSchedule } from '../features/habits/model';
import { habitService } from '../features/habits/habitService';
import { emptyProgress, type GameId, type GameProgress } from '../features/games/progressRules';
import { progressRepository } from '../features/games/progressRepository';
import { newlyUnlocked, unlockedCount, DECORATIONS, type Decoration, type DecorationId } from '../features/garden/decorations';

export interface Notice {
  id: string;
  kind: 'error' | 'info';
  message: string;
  action?: { label: string; run: () => void };
}

interface AppData {
  loadState: 'loading' | 'ready' | 'error';
  loadError: string | null;
  retryLoad: () => void;

  today: DateKey;
  currentWeekStart: DateKey;
  tasks: Task[];
  completions: TaskCompletion[];
  completionIndex: CompletionIndex;
  pendingTaskIds: ReadonlySet<string>;

  addTask: (title: string, scheduledDate?: DateKey) => Promise<boolean>;
  renameTask: (task: Task, title: string) => Promise<boolean>;
  setTaskDate: (task: Task, date: DateKey | undefined) => Promise<boolean>;
  archiveTask: (task: Task) => Promise<boolean>;
  restoreTask: (task: Task) => Promise<boolean>;
  /** Kalıcı siler; birkaç saniye "Geri al" seçeneği sunulur. */
  deleteTask: (task: Task) => Promise<boolean>;
  toggleComplete: (task: Task) => Promise<void>;

  habits: Habit[];
  addHabit: (title: string, schedule: HabitSchedule) => Promise<boolean>;
  updateHabit: (habit: Habit, changes: { title?: string; schedule?: HabitSchedule; status?: Habit['status'] }) => Promise<boolean>;
  deleteHabit: (habit: Habit) => Promise<boolean>;
  /** Mini oyun puanları; bahçe süsleri toplam puandan hesaplanır. */
  gameProgress: GameProgress;
  /** Bahçede açık olan süsler (toplam puandan hesaplanır) */
  decorations: DecorationId[];
  /** Biten bir oyunun puanını kaydeder; yeni açılan süsleri döndürür (kaydedilemezse null). */
  recordGame: (score: number, game: GameId) => Promise<{ progress: GameProgress; unlocked: Decoration[] } | null>;
  /** Tüm verileri veritabanından yeniden okur (ör. yedek yüklendikten sonra). */
  reloadAll: () => void;

  notice: Notice | null;
  notify: (message: string) => void;
  dismissNotice: () => void;
  celebrationVisible: boolean;
  dismissCelebration: () => void;
  summaryWeekStart: DateKey | null;
  dismissSummary: () => void;
}

const AppDataContext = createContext<AppData | null>(null);

export function useAppData(): AppData {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData yalnızca AppDataProvider içinde kullanılabilir.');
  return ctx;
}

const SAVE_ERROR = 'Değişiklik kaydedilemedi. Tarayıcı depolama alanı dolu ya da kısıtlı olabilir; lütfen tekrar deneyin.';

export function AppDataProvider({ children }: { children: ReactNode }) {
  const today = useToday();
  const currentWeekStart = startOfWeek(today);

  const [loadState, setLoadState] = useState<AppData['loadState']>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [completions, setCompletions] = useState<TaskCompletion[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [gameProgress, setGameProgress] = useState<GameProgress>(() => emptyProgress());
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [celebrationVisible, setCelebrationVisible] = useState(false);
  const [summaryWeekStart, setSummaryWeekStart] = useState<DateKey | null>(null);

  // Asenkron işlemlerden sonra en güncel durumu okumak için.
  const latest = useRef({ tasks, completions, today, habits });
  latest.current = { tasks, completions, today, habits };
  const pendingRef = useRef(new Set<string>());

  const showNotice = useCallback((kind: Notice['kind'], message: string, action?: Notice['action']) => {
    setNotice({ id: createId(), kind, message, action });
  }, []);

  const handleError = useCallback(
    (error: unknown) => {
      showNotice('error', error instanceof ValidationError ? error.message : SAVE_ERROR);
      if (!(error instanceof ValidationError)) console.error(error);
    },
    [showNotice],
  );

  // ---- Yükleme ----
  useEffect(() => {
    let cancelled = false;
    setLoadState('loading');
    Promise.all([
      taskService.loadAll(),
      habitService.loadAll(),
      // Oyun puanları okunamazsa uygulama yine de açılır.
      progressRepository.load().catch((error: unknown) => (console.error(error), emptyProgress())),
    ])
      .then(([data, loadedHabits, progress]) => {
        if (cancelled) return;
        setGameProgress(progress);
        setTasks(data.tasks);
        setCompletions(data.completions);
        setHabits(loadedHabits);
        setLoadState('ready');
        void requestPersistentStorage();
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error(error);
        setLoadError(error instanceof Error ? error.message : 'Yerel veriler okunamadı.');
        setLoadState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  // ---- Haftalık özet: açılışta ve hafta değiştiğinde ----
  useEffect(() => {
    if (loadState !== 'ready') return;
    let cancelled = false;
    (async () => {
      try {
        const viewed = await summaryRepository.viewedWeekStarts();
        const week = weekToSummarize(today, viewed, latest.current.tasks);
        if (!week || cancelled) return;
        setSummaryWeekStart(week);
        await summaryRepository.markViewed(week);
      } catch (error) {
        console.error(error); // Özet gösterilemese de uygulama çalışmaya devam eder.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadState, today]);

  // ---- Alışkanlık tekrarları: açılışta ve gün değiştiğinde bugünün tekrarlarını oluştur ----
  const ensureHabitInstances = useCallback(async () => {
    const { habits: h, tasks: t, today: day } = latest.current;
    try {
      const result = await habitService.ensureInstances(h, t, day);
      if (result.tasks.length === 0) return;
      setTasks((prev) => [...prev.filter((x) => !result.tasks.some((n) => n.id === x.id)), ...result.tasks]);
      setHabits((prev) => prev.map((x) => result.habits.find((u) => u.id === x.id) ?? x));
    } catch (error) {
      console.error(error);
    }
  }, []);

  useEffect(() => {
    if (loadState === 'ready') void ensureHabitInstances();
  }, [loadState, today, ensureHabitInstances]);

  // ---- Yardımcılar ----
  const replaceTask = (updated: Task) => setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));

  const runTaskUpdate = useCallback(
    async (operation: () => Promise<Task>): Promise<boolean> => {
      try {
        replaceTask(await operation());
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [handleError],
  );

  // ---- Eylemler ----
  const addTask = useCallback(
    async (title: string, scheduledDate?: DateKey) => {
      try {
        const task = await taskService.createTask(title, scheduledDate);
        setTasks((prev) => [...prev, task]);
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [handleError],
  );

  const renameTask = useCallback((task: Task, title: string) => runTaskUpdate(() => taskService.renameTask(task, title)), [runTaskUpdate]);
  const setTaskDate = useCallback((task: Task, date: DateKey | undefined) => runTaskUpdate(() => taskService.setScheduledDate(task, date)), [runTaskUpdate]);
  const archiveTask = useCallback((task: Task) => runTaskUpdate(() => taskService.archiveTask(task)), [runTaskUpdate]);
  const restoreTask = useCallback((task: Task) => runTaskUpdate(() => taskService.restoreTask(task)), [runTaskUpdate]);

  const deleteTask = useCallback(
    async (task: Task) => {
      if (pendingRef.current.has(task.id)) return false;
      const snapshot = {
        tasks: latest.current.tasks,
        completions: latest.current.completions,
      };
      // İyimser: listeden ve bahçeden hemen kaldır.
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      setCompletions((prev) => prev.filter((c) => c.taskId !== task.id));
      try {
        const deleted = await taskService.deleteTask(task);
        showNotice('info', `“${task.title}” silindi.`, {
          label: 'Geri al',
          run: async () => {
            try {
              await taskService.undoDelete(deleted);
              setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [...prev, deleted.task]));
              setCompletions((prev) => [...prev.filter((c) => c.taskId !== task.id), ...deleted.completions]);
            } catch (error) {
              handleError(error);
            }
          },
        });
        return true;
      } catch (error) {
        setTasks(snapshot.tasks);
        setCompletions(snapshot.completions);
        handleError(error);
        return false;
      }
    },
    [handleError, showNotice],
  );

  const addHabit = useCallback(
    async (title: string, schedule: HabitSchedule) => {
      try {
        const habit = await habitService.create(title, schedule);
        setHabits((prev) => [...prev, habit]);
        latest.current.habits = [...latest.current.habits, habit];
        await ensureHabitInstances();
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [ensureHabitInstances, handleError],
  );

  const updateHabit = useCallback(
    async (habit: Habit, changes: { title?: string; schedule?: HabitSchedule; status?: Habit['status'] }) => {
      try {
        const updated = await habitService.update(habit, changes);
        setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
        latest.current.habits = latest.current.habits.map((h) => (h.id === updated.id ? updated : h));
        await ensureHabitInstances();
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [ensureHabitInstances, handleError],
  );

  const deleteHabit = useCallback(
    async (habit: Habit) => {
      const { tasks: t, completions: c, today: day } = latest.current;
      const todays = t.find((x) => x.habitId === habit.id && x.scheduledDate === day);
      const removeToday = todays && !c.some((x) => x.taskId === todays.id) ? todays.id : undefined;
      try {
        await habitService.remove(habit, removeToday);
        setHabits((prev) => prev.filter((h) => h.id !== habit.id));
        if (removeToday) setTasks((prev) => prev.filter((x) => x.id !== removeToday));
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [handleError],
  );

  const checkCelebration = useCallback(async () => {
    const { tasks: t, completions: c, today: day } = latest.current;
    try {
      const alreadyShown = await celebrationRepository.wasShown(day);
      if (!shouldCelebrate(t, indexCompletions(c), day, alreadyShown)) return;
      setCelebrationVisible(true);
      await celebrationRepository.markShown(day);
    } catch (error) {
      console.error(error); // Kutlama kaydı başarısız olsa da görev kaydı geçerlidir.
    }
  }, []);

  const toggleComplete = useCallback(
    async (task: Task) => {
      // Hızlı çift dokunma: aynı görev için süren işlem varsa yok say.
      if (pendingRef.current.has(task.id)) return;
      pendingRef.current.add(task.id);
      setPendingTaskIds(new Set(pendingRef.current));

      const previous = latest.current.completions.filter((c) => c.taskId === task.id);
      const wasCompleted = previous.length > 0;
      try {
        if (!wasCompleted) {
          // İyimser güncelleme: arayüz hemen işaretlenir.
          const optimistic: TaskCompletion = { id: `tmp-${task.id}`, taskId: task.id, completedAt: new Date().toISOString() };
          setCompletions((prev) => [...prev, optimistic]);
          try {
            const saved = await taskService.completeTask(task.id);
            setCompletions((prev) => prev.map((c) => (c.id === optimistic.id ? saved : c)));
            latest.current.completions = latest.current.completions.map((c) => (c.id === optimistic.id ? saved : c));
          } catch (error) {
            setCompletions((prev) => prev.filter((c) => c.id !== optimistic.id)); // geri al
            handleError(error);
            return;
          }
          await checkCelebration();
        } else {
          setCompletions((prev) => prev.filter((c) => c.taskId !== task.id));
          try {
            await taskService.uncompleteTask(task.id);
          } catch (error) {
            setCompletions((prev) => [...prev, ...previous]); // geri al
            handleError(error);
          }
        }
      } finally {
        pendingRef.current.delete(task.id);
        setPendingTaskIds(new Set(pendingRef.current));
      }
    },
    [checkCelebration, handleError],
  );

  const recordGame = useCallback(
    async (score: number, game: GameId) => {
      try {
        const before = latestProgress.current.totalPoints;
        const progress = await progressRepository.recordRun(score, game);
        setGameProgress(progress);
        return { progress, unlocked: newlyUnlocked(before, progress.totalPoints) };
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [handleError],
  );
  const latestProgress = useRef(gameProgress);
  latestProgress.current = gameProgress;

  const decorationCount = unlockedCount(gameProgress.totalPoints);
  const decorations = useMemo(() => DECORATIONS.slice(0, decorationCount).map((d) => d.id), [decorationCount]);

  const completionIndex = useMemo(() => indexCompletions(completions), [completions]);

  const value: AppData = {
    loadState,
    loadError,
    retryLoad: () => setLoadAttempt((n) => n + 1),
    today,
    currentWeekStart,
    tasks,
    completions,
    completionIndex,
    pendingTaskIds,
    addTask,
    renameTask,
    setTaskDate,
    archiveTask,
    restoreTask,
    deleteTask,
    toggleComplete,
    habits,
    addHabit,
    updateHabit,
    deleteHabit,
    gameProgress,
    decorations,
    recordGame,
    reloadAll: () => setLoadAttempt((n) => n + 1),
    notice,
    notify: (message: string) => showNotice('info', message),
    dismissNotice: () => setNotice(null),
    celebrationVisible,
    dismissCelebration: () => setCelebrationVisible(false),
    summaryWeekStart,
    dismissSummary: () => setSummaryWeekStart(null),
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
