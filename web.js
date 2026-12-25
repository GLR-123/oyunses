'use strict';
/* OyunSes web / telefon sürümü katmanı.
   Masaüstü uygulamada window.native Electron'dan (preload.js) gelir; tarayıcıda gelmez.
   Bu dosya yalnızca web paketine eklenir (build/web.js) ve eksik köprüyü tarayıcı karşılıklarıyla doldurur.
   Tarayıcıda olmayanlar: oyun üstü pencere, köşe video penceresi, kısayol tuşları, uzaktan kontrol, otomatik güncelleme
   (web sürümü her açılışta zaten günceldir). Ekran paylaşımı yalnızca bilgisayardaki tarayıcıda çalışır. */
(function () {
  if (window.native) return; // masaüstü uygulama
  window.IS_WEB = true;
  window.IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  window.IS_STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const noop = () => {};
  const clickCbs = [];
  window.native = {
    isWeb: true,
    getSources: async () => [],
    setShortcuts: async () => [],
    onHotkey: noop,
    overlay: noop,
    pip: noop,
    onPipBounds: noop,
    version: async () => (window.OYUNSES_WEB_VERSION || 'web'),
    onUpdateStatus: noop,
    checkUpdate: async () => ({ state: 'none', version: window.OYUNSES_WEB_VERSION || '' }),
    updateState: async () => ({ state: 'none' }),
    installUpdate: noop,
    googleLogin: async () => ({ ok: false, error: 'web' }),
    flushStorage: async () => {},
    notify(n) {
      try {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        const opts = { body: String(n.body || ''), icon: 'icon-192.png', badge: 'icon-192.png', silent: !!n.silent, data: n.action || null };
        // telefonda bildirim service worker üzerinden gösterilir
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
          navigator.serviceWorker.ready.then((r) => r.showNotification(String(n.title || 'OyunSes'), opts)).catch(noop);
        } else {
          const note = new Notification(String(n.title || 'OyunSes'), opts);
          note.onclick = () => { window.focus(); clickCbs.forEach((cb) => cb(n.action || null)); note.close(); };
        }
      } catch {}
    },
    onNotificationClick(cb) { clickCbs.push(cb); },
    badge(b) {
      try {
        if (!navigator.setAppBadge) return;
        if (b && b.count > 0) navigator.setAppBadge(b.count); else navigator.clearAppBadge();
      } catch {}
    },
    windowFocused: async () => document.hasFocus() && !document.hidden,
    showMain() { try { window.focus(); } catch {} },
    openUrl(u) { window.open(u, '_blank', 'noopener'); },
    appSettings: async () => ({}),
    rcStart: async () => ({ ok: false, reason: 'Uzaktan kontrol sadece bilgisayardaki OyunSes uygulamasında çalışır.' }),
    rcStop: noop,
    rcInput: noop,
    onRcStopped: noop,
    onRcLocal: noop,
  };
  // service worker'dan gelen bildirim tıklamaları
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'notification-click') clickCbs.forEach((cb) => cb(e.data.action || null));
    });
  }
  document.documentElement.classList.add('is-web');
  if (window.IS_MOBILE) document.documentElement.classList.add('is-mobile');
  if (window.IS_STANDALONE) document.documentElement.classList.add('is-standalone');

  // bildirim izni: tarayıcılar ancak kullanıcı bir şeye dokununca sormaya izin verir
  window.webAskNotify = function () {
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(noop); } catch {}
  };
  document.addEventListener('pointerdown', function once() { window.webAskNotify(); document.removeEventListener('pointerdown', once); }, { once: true });

  // service worker: uygulamanın ana ekrandan hızlı açılması ve bildirimler için
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(noop));
  }
})();
