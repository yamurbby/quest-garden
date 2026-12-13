import { useEffect } from 'react';

interface ToastProps {
  id: string;
  kind: 'error' | 'info';
  message: string;
  /** İsteğe bağlı eylem düğmesi (ör. "Geri al") */
  action?: { label: string; run: () => void };
  onDismiss: () => void;
}

export function Toast({ id, kind, message, action, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, action ? 7000 : kind === 'error' ? 6000 : 3500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <div className={`toast toast-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            action.run();
            onDismiss();
          }}
        >
          {action.label}
        </button>
      )}
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Bildirimi kapat">
        ✕
      </button>
    </div>
  );
}
