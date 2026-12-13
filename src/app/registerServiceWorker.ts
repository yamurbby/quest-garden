/** Çevrimdışı kullanım için service worker'ı yalnızca üretim derlemesinde kaydeder. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Service worker kaydedilemedi', error));
  });
}
