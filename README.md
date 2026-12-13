# Quest Garden

Sakin, mobil uyumlu bir görev uygulaması. Puan, XP, seri veya rekabet yok:
görev tamamladıkça piksel bir çiftçi tarlana ekin eker, ekinler kendi kendine büyür,
her Pazartesi tarla yeniden boşalır.

**▶ Canlı dene:** https://garden-quest-yamur.netlify.app/

![Quest Garden: Bugün ekranı ve bahçe](docs/screenshots/bugun.png)

| Mola köşesi: Civcivi karşıya geçir | Mola köşesi: Üçlü hasat |
|---|---|
| ![Civcivi karşıya geçir](docs/screenshots/civciv-gecir.png) | ![Üçlü hasat](docs/screenshots/uclu-hasat.png) |

- React 18 + TypeScript + Vite
- Veriler yalnızca tarayıcıda, **IndexedDB**'de (hesap, sunucu, senkronizasyon yok)
- PWA: ana ekrana eklenebilir, ilk açılıştan sonra çevrimdışı çalışır
- Çalışma zamanı bağımlılıkları: `react`, `react-dom` ve yazı tipi `@fontsource-variable/nunito`
  (font dosyaları uygulamayla birlikte paketlenir; çevrimdışı da çalışır)

## Kurulum ve çalıştırma

Node.js 18+ gerekir. Windows PowerShell'de `npm` yerine `npm.cmd` yazın.

> **Önce görseller:** Piksel görseller lisansı gereği bu depoda yok (bkz. [Lisans ve krediler](#lisans-ve-krediler)).
> [Tiny Farm RPG Asset Pack](https://maevedevs.itch.io/farm-rpg)'in ücretsiz sürümünü itch.io'dan indirin ve
> gereken PNG'leri `src/assets/farm/` klasörüne koyun: `chick.png`, `chicken.png`, `cow.png`, `cow-male.png`,
> `farmer-idle.png`, `farmer-walk.png`, `fence.png`, `hen.png`, `house.png`, `maple-tree.png`,
> `spring-crops.png`, `stones.png`. Dosya adları ve kare konumları `src/features/garden/farmAssets.ts` ile eşleşmelidir.

```bash
npm install
npm run dev        # geliştirme sunucusu: http://localhost:5173 (service worker kapalı)
npm test           # iş kuralı testleri (Vitest)
npm run build      # tür denetimi + üretim derlemesi (dist/)
npm run preview    # derlemeyi yerelde sun; PWA/çevrimdışı burada denenir
```

Yayınlamak için `dist/` klasörünü herhangi bir statik HTTPS barındırmaya
(ör. Netlify Drop) yükleyin. `base: './'` olduğundan alt klasörde de çalışır.

## Ekranlar

| Masaüstü (≥1024 px) | Telefon |
|---|---|
| Solda bahçe + bu haftanın özeti, ortada ekran, sağda menü | Bahçe Bugün ekranının üstünde, altta menü |

- **Bugün:** tarih, saate göre selamlama, görev ekleme (Tarihsiz / Bugün / Yarın / Başka gün), bugünün ve tarihsiz görevler; gecikme varsa uyarı kartı
- **Yarın:** yarının görevleri ve doğrudan yarına ekleme; daha ileri tarihli görevler
- **Hafta:** Pazartesi–Pazar görünüm, günlere görev ekleme, haftalık istatistik; eski haftalar ‹ › ile
- **Gecikenler:** her görev için Bugüne taşı / Başka tarih seç / Açık bırak / Arşivle; "Hepsini bugüne taşı"
- **Alışkanlıklar:** tekrarlayan görevler (her gün / hafta içi / hafta sonu / seçili günler); düzenle, duraklat, sil
- **Mola köşesi:** iki puanlı mini oyun, "Civcivi karşıya geçir" ve "Üçlü hasat"; her 1000 puan bahçeye kalıcı bir süs ekler
- **Arşiv:** arşivlenenler, geri alma ve kalıcı silme
- **Ayarlar:** tema (Orman — varsayılan / Gündüz / Sistem), animasyonlar, sesler, yedek indir/yükle, görsel kredisi

## Tekrarlayan görevler (alışkanlıklar)

- Görev eklerken **↻ Tekrarla** seçilir ya da Alışkanlıklar ekranından eklenir.
- Alışkanlık bir *tanımdır*; uygun her gün için o güne tarihli sıradan bir görev ("tekrar") oluşturulur.
  Böylece tamamlama, bahçe, kutlama ve istatistikler hiçbir değişiklik olmadan çalışır.
- Tekrar uygulama açılınca ve gün değişince oluşturulur (yalnızca bugün için; geçmiş günler doldurulmaz).
- Kaçırılan tekrar **gecikmiş sayılmaz**, birikmez. Bugünün tekrarı silinirse aynı gün geri gelmez
  (`lastGeneratedDate`). Tekrarın kimliği `alışkanlıkId@gün` olduğu için aynı gün iki kez oluşmaz.
- Kurallar: `features/habits/habitRules.ts` (testli).

## Yedekleme

- Ayarlar → **Yedeği indir**: tüm veriler `quest-garden-yedek-YYYY-AA-GG.json` dosyasına yazılır.
- **Yedekten yükle**: dosya önce doğrulanır (`features/backup/backupRules.ts`, testli); onaydan sonra
  tüm depolar tek bir IndexedDB işleminde değiştirilir. Bozuk ya da yabancı dosyada hiçbir şey değişmez.
- Oyun puanları da yedeğe girer. Puan içermeyen eski bir yedek yüklenirse mevcut puanlar (ve süsler) korunur.

## Sesler

- Ses dosyası yok: `shared/sound.ts` sesleri Web Audio API ile anında üretir (lisans gerektirmez, çevrimdışı çalışır).
- Görev işaretlenince "ding", çiftçi ekince "pıt", kutlamada yağmur + kuş cıvıltısı + kısa melodi.
- Ayarlar'dan kapatılabilir. Tarayıcılar sesi ancak ilk dokunuştan sonra başlatır.

## Odak zamanlayıcısı

- **⏱ Odaklan** kartı bahçenin hemen altındadır (bilgisayarda soldaki bahçe panelinde her zaman; telefonda
  Bugün ekranında). Görev ve süre (15 / 25 / 45 dk) seçilip **Başlat**'a basılır. Kart çalışırken büyük bir
  sayaca dönüşür (duraklat / bitir); telefonda diğer ekranlarda aynı sayaç altta küçük bir çubuk olarak görünür.
  Sekme başlığında da kalan süre yazar.
- Süre boyunca **çiftçi elinde sulama kovasıyla tarlada parselden parsele dolaşıp sular** (çoğunlukla ekili olanları). Süre dolunca zil çalar ve "Tamamladın mı?" sorulur
  (Evet → görev tamamlanır ve ekin dikilir / 5 dakika daha / Henüz değil).
- Süre bitiş anı üzerinden hesaplanır (`features/focus/focusRules.ts`, testli); sekme arka plandayken ya da telefon
  kilitliyken de doğru kalır. Oturum `localStorage`'da tutulur, sayfa yenilense de kaldığı yerden sürer.
- Bildirim olmadığı için zil yalnızca uygulama açıkken çalar; dönüldüğünde "Süre doldu" gösterilir.

## Mola köşesi: Civcivi karşıya geçir

- Civciv yoldan **ineklerin** arasından geçer, nehirde **kütüklerin** üstünden zıplar ve karşıdaki **anne tavuğa** ulaşır.
- **Puanlı:** 3 can. İlk kez ulaşılan her satır **+10**, her geçiş **+100**, yolda ya da kütüklerin üstünde
  beliren her **mısır +25**. İnek çarparsa ya da suya düşerse bir can gider; canlar bitince oyun biter,
  puan ve rekor gösterilir. Oyun yarıda bırakılsa da (uygulamada başka bir ekrana geçilse de) o ana kadarki puan kaydedilir.
- **Zorluk** her geçişte artar (`difficultyFor`): kütükler kısalır ve her şey hızlanır → kaplumbağalar
  (dalıp çıkar; su altındayken üstlerinde durulamaz) → saman arabası (iki inek boyu) → fazladan inek →
  ikinci saman arabası. Hız en fazla 2 kat olur.
- Kontroller: ekrandaki ok düğmeleri, kaydırma/dokunma (telefon) ya da ok tuşları / WASD (bilgisayar).
- Kurallar `features/games/crossingRules.ts`'te (testli; bir "bot" her seviyenin kazanılabilir olduğunu
  denetler), çizim `crossingGame.ts`'te. İnek, tavuk ve civciv görselleri pakettendir; kütük, kaplumbağa,
  saman arabası ve mısır kodla çizilir (`shared/pixelSprite.ts` ile metinden piksel çizim).

## Mola köşesi: Üçlü hasat

- 7×7 toprak tahtada yan yana iki ürünün yeri değiştirilir; aynı türden 3 ya da daha fazlası yatay/dikey
  sıralanınca toplanır, üsttekiler düşer, boşluklar yenileriyle dolar. **15 hamle** vardır.
- Ürünler: çilek, pırasa, patates (paketteki hasat simgeleri), civciv (paketteki civciv), havuç ve lale
  (elle çizildi; soğan tahtada patatese çok benzediği için yerine havuç kondu).
- **Puan:** toplanan her ürün 10; zincirleme düşüşlerde 2×, 3× … en fazla 5×; özel ürün oluşturmak +20.
- **Özel ürünler:** 4'lü sıra → **çapa** (toplanınca bütün satırı ya da sütunu temizler);
  5'li sıra veya L/T şekli → **gökkuşağı tohumu** (yer değiştirdiği türün hepsini toplar; iki tohum tüm tahtayı).
- Eşleşme oluşturmayan değişim geri döner, hamle harcanmaz. Hamle kalmazsa tahta kendiliğinden karıştırılır.
  7 saniye dokunulmazsa olası bir hamle hafifçe sallanır.
- Kontroller: kaydırma ya da iki dokunuş; klavyede oklar + Enter.
- Kurallar `features/games/match3Rules.ts`'te (saf fonksiyonlar, testli; bir bot 15 hamlede ortalama puanı
  denetler), animasyon ve çizim `match3Game.ts`'te, ekran `HarvestMatch.tsx`'te.
- Mola köşesinde iki oyun arasında üstteki düğmelerle geçilir; son seçilen oyun hatırlanır. Oyun değiştirilirse
  yarım kalan oyunun puanı kaydedilir.

## Bahçe süsleri

- İki mini oyunda toplanan puanlar birlikte sayılır; her **1000 puan** bahçeye kalıcı bir süs ekler. Sıra: korkuluk, kuş evi,
  ördekli gölet, arı kovanı, köpek kulübesi, bahçe feneri (akşam yanar), el arabası, çiçek tarhı.
- Süsler görevlerden türetilen tarlayı **etkilemez** ve haftalık sıfırlamada **kaybolmaz**.
- Hangi süslerin açık olduğu saklanmaz; toplam puandan hesaplanır (`features/garden/decorations.ts`, testli).
  Yerleri ve çizimleri `features/garden/decorArt.ts`'te; her süsün kapladığı alan çiftçi ve civcivler için
  engel olur, altında kalan çiçekler çizilmez. Yeni açılan süs bahçede parıltıyla belirir.

## Klasör yapısı

```
src/
  app/                 Başlangıç, düzen, menüler, tema, uygulama durumu (AppDataProvider)
  assets/farm/         Piksel görseller (Maeve Devs — bkz. Lisans)
  database/db.ts       IndexedDB açılışı, sürüm geçişleri, küçük Promise yardımcıları
  features/
    tasks/             Model, iş kuralları, servis, repository, Bugün/Yarın/Gecikenler/Arşiv ekranları
    garden/            fieldRules (saf tarla kuralları), farmWorld (sahne + çiftçi), FarmGarden (React),
                       decorations + decorArt (oyun puanlarıyla açılan süsler)
    games/             Mola köşesi: oyun kuralları, sahne, puan kaydı (progressRules/progressRepository)
    weekly/            Hafta istatistikleri, özet kuralları, Hafta ekranı, özet penceresi
    celebration/       Günlük kutlama kuralı ve kaydı
    settings/          Tema/animasyon tercihleri ve Ayarlar ekranı
  shared/              Tarih yardımcıları, ortak bileşenler, hook'lar
  sw-template.js       Service worker şablonu (build sırasında dosya listesi eklenir)
```

Katmanlar: **ekran → AppDataProvider → servis → repository → database**. Ekranlar veritabanına
doğrudan erişmez. İş kuralları (`*Rules.ts`, `weeklyStats.ts`) saf fonksiyonlardır ve test edilir.

### Bahçeyi değiştirmek

- Sahne yerleşimi (ev, ağaçlar, bank, çalılar, kasalar, tarla, çiftçinin yürüdüğü noktalar): `features/garden/farmWorld.ts` başı
- Kodla çizilen süslerin şekli ve renkleri: `features/garden/sceneArt.ts`
- Görsel karelerinin konumları: `features/garden/farmAssets.ts`
- Büyüme hızı, tarla boyutu, ekin türleri: `features/garden/fieldRules.ts`
- Tam pakete geçince (çapa, sulama, oturma, şemsiye animasyonları) yeni PNG'leri `src/assets/farm/`
  klasörüne koyup `farmAssets.ts` ve `farmWorld.ts → drawFarmer` içinde kullanmak yeterli.

## Veri modeli (IndexedDB `quest-garden`, sürüm 3)

| Store | Alanlar | Not |
|---|---|---|
| `tasks` | id, title, createdAt, scheduledDate?, status (`active`/`archived`), updatedAt | `scheduledDate` yerel gün: `YYYY-MM-DD` |
| `taskCompletions` | id, taskId, completedAt | Görev başına en fazla bir kayıt; geri almada silinir |
| `weeklySummaryViews` | weekStartDate, viewedAt | Açılış özetinin gösterildiği haftalar |
| `dailyCelebrations` | date, shownAt | Kutlamanın gösterildiği günler |
| `habits` | id, title, schedule, status (`active`/`paused`), createdAt, updatedAt, lastGeneratedDate? | Sürüm 2'de eklendi; görevlerde `habitId?` alanı |
| `gameProgress` | id (`main`), totalPoints, bestScore, bests? (`crossing`, `match3`), gamesPlayed, updatedAt | Sürüm 3'te eklendi; tek kayıt, süsler `totalPoints`'ten hesaplanır |

Sürüm geçişlerinde (1 → 2 → 3) mevcut veriler korunur; her adım yalnızca yeni bir depo ekler. Tema, animasyon ve ses tercihi cihaza özel küçük ayarlar olduğu için `localStorage`'da tutulur.

## Ürün kararları

- **Kutlama:** gün başına bir kez; yalnızca bir tamamlama eylemi tetikler (arşivleme tetiklemez).
  Tarihsiz görevler kutlama kümesine girmez.
- **Dalgın çiftçi:** suçluluk hissettirmemek için "üzgün" değil, bankta düşünceli oturur;
  geciken görevler çözülünce kalkıp yeniden dolaşır.
- **Satır sırası:** tamamlanan görevler yer değiştirmez (yanlış satıra dokunmayı önler).
- **Haftalık özet:** yalnızca son tamamlanmış hafta için, gösterildiği anda "görüldü" sayılır.
- **Başlık:** baştaki/sondaki boşluklar temizlenir, en fazla 200 karakter, aynı adlara izin verilir.

## Kenar durumları

- **Saat dilimi / yaz saati:** günler yerel saatle hesaplanır, gün eklemek için 24 saatlik
  milisaniye eklenmez. Testler yaz saatinin bittiği bir haftada (Europe/Berlin) çalışır.
- **Açık kalan uygulamada gün/hafta değişimi:** tarih her 30 saniyede ve uygulama öne gelince
  kontrol edilir; ekinler dakikada bir yeniden hesaplanır.
- **Yazma hatası:** tamamlama iyimser gösterilir, kayıt başarısız olursa geri alınır ve hata çıkar.
- **Hızlı çift dokunma:** süren işlem varken ikinci dokunuş yok sayılır.
- **Tarayıcı verisi silinirse:** uygulama boş bir tarlayla temiz başlar.
- **Mobil klavye:** giriş alanına odaklanınca alt menü gizlenir.
- **Telefon menüsü:** Bugün, Yarın, Hafta, Geciken, Mola ve Diğer (Alışkanlıklar, Arşiv, Ayarlar).

## Lisans ve krediler

Piksel görseller **Maeve Devs** tarafından yapılmış *Tiny Farm RPG Asset Pack* (ücretsiz sürüm)
paketinden alınmıştır: https://maevedevs.itch.io/farm-rpg

Lisans özeti: ticari/ticari olmayan projelerde kullanılabilir ve değiştirilebilir; **görseller
tek başına yeniden satılamaz veya dağıtılamaz**; kripto/NFT projelerinde ve yapay zekâ eğitiminde
kullanılamaz. Bu yüzden `src/assets/farm/` klasörü bu depoya eklenmedi (`.gitignore`'da).
Uygulamanın yayınlanmış hâlinde ve ekran görüntülerinde görseller kullanılabilir.

Uygulama simgeleri (`public/icons/`), sesler (Web Audio ile kodda üretilir) ve kodla çizilen süsler bu projeye aittir.
