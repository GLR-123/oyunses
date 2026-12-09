// OyunSes - ana süreç (Electron)
const { app, BrowserWindow, globalShortcut, ipcMain, desktopCapturer, screen, session, shell, Tray, Menu, Notification, nativeImage } = require('electron');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

// Google ile giriş: sistem tarayıcısında Google sayfası açılır, sonuç bilgisayardaki yerel adrese döner.
// Gizli anahtar kullanılmaz (Firebase'in web istemcisi + yerel dönüş adresi).
const GOOGLE_CLIENT_ID = '629376569066-084rgq0t7gm0t11d8g8mhsm3euauhqta.apps.googleusercontent.com';
const LOGIN_PORTS = [53682, 53683, 53684]; // Google Cloud'da kayıtlı dönüş adresleri
let pendingLogin = null;

const PAGE = (body) => `<!doctype html><html><head><meta charset="utf-8"><title>OyunSes</title></head><body style="font-family:Segoe UI,sans-serif;background:#313338;color:#fff;text-align:center;padding-top:90px">${body}</body></html>`;

function listenLocal(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.once('error', reject);
    srv.listen(port, 'localhost', () => resolve(srv));
  });
}

async function googleLogin() {
  if (pendingLogin) { pendingLogin.cancel(); pendingLogin = null; }
  const state = crypto.randomBytes(16).toString('hex');
  let server = null, port = 0;
  for (const p of LOGIN_PORTS) { try { server = await listenLocal(p); port = p; break; } catch {} }
  if (!server) throw new Error('Giriş için yerel port açılamadı. Bilgisayarı yeniden başlatıp tekrar dene.');
  const redirectUri = `http://localhost:${port}/cb`;
  return new Promise((resolve, reject) => {
    const done = (err, val) => {
      clearTimeout(timer); server.close(); pendingLogin = null;
      if (mainWin) { if (mainWin.isMinimized()) mainWin.restore(); mainWin.show(); mainWin.focus(); }
      err ? reject(err) : resolve(val);
    };
    const timer = setTimeout(() => done(new Error('Giriş zaman aşımına uğradı.')), 5 * 60 * 1000);
    pendingLogin = { cancel: () => { clearTimeout(timer); server.close(); reject(new Error('Yeni giriş başlatıldı.')); } };
    server.on('request', (req, res) => {
      const u = new URL(req.url, redirectUri);
      if (u.pathname === '/cb') {
        // Google sonucu adresin # kısmına koyar; onu okuyup uygulamaya iletmek için küçük bir sayfa
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(PAGE(`<h2 id="t">Giriş tamamlanıyor…</h2><p>Bu sekmeyi kapatıp OyunSes'e dönebilirsin.</p>
<script>fetch('/done?' + location.hash.slice(1)).then(function(r){return r.text()}).then(function(t){document.getElementById('t').textContent=t;});history.replaceState(null,'','/cb');</script>`));
      }
      if (u.pathname === '/done') {
        const token = u.searchParams.get('access_token');
        const ok = token && u.searchParams.get('state') === state;
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(ok ? 'Giriş tamam ✔' : 'Giriş iptal edildi');
        return ok ? done(null, { accessToken: token }) : done(new Error('Giriş iptal edildi.'));
      }
      res.writeHead(404); res.end();
    });
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'token',
      scope: 'openid email profile', state, prompt: 'select_account', include_granted_scopes: 'true',
    });
    shell.openExternal(url);
  });
}

// Otomatik güncelleme (GitHub Releases). Kurulu sürümde çalışır.
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch {}

let updateState = { state: 'idle' };
function sendUpdate(st) {
  updateState = st;
  if (mainWin) mainWin.webContents.send('update-status', st);
}
function checkUpdates() {
  if (!autoUpdater || !app.isPackaged) { sendUpdate({ state: 'dev' }); return; }
  autoUpdater.checkForUpdates().catch((e) => sendUpdate({ state: 'error', error: e.message }));
}
function setupUpdater() {
  if (!autoUpdater || !app.isPackaged) return;
  autoUpdater.autoDownload = true;          // arka planda indir
  autoUpdater.autoInstallOnAppQuit = false; // kurmadan önce kullanıcıya sor
  autoUpdater.on('checking-for-update', () => sendUpdate({ state: 'checking' }));
  autoUpdater.on('update-not-available', () => sendUpdate({ state: 'none' }));
  autoUpdater.on('update-available', (i) => sendUpdate({ state: 'downloading', version: i.version, percent: 0 }));
  autoUpdater.on('download-progress', (p) => sendUpdate({ state: 'downloading', version: updateState.version, percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (i) => sendUpdate({ state: 'ready', version: i.version }));
  autoUpdater.on('error', (e) => sendUpdate({ state: 'error', error: e && e.message }));
  setTimeout(checkUpdates, 5000);
  setInterval(checkUpdates, 30 * 60 * 1000);
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let mainWin = null;
let tray = null;
let isQuitting = false;
let closeToTray = true;
let trayHintShown = false;
const startHidden = process.argv.includes('--hidden');

// tek kopya: ikinci kez açılırsa mevcut pencereyi öne getir
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => showMain());
app.setAppUserModelId('com.glr123.oyunses');

function showMain() {
  if (!mainWin) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show(); mainWin.focus();
}

function setupTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('OyunSes');
  const menu = Menu.buildFromTemplate([
    { label: 'OyunSes\'i aç', click: showMain },
    { label: 'Mikrofonu aç / kapat', click: () => mainWin && mainWin.webContents.send('hotkey', 'mute') },
    { label: 'Sesi aç / kapat', click: () => mainWin && mainWin.webContents.send('hotkey', 'deafen') },
    { type: 'separator' },
    { label: 'Tamamen çık', click: () => { isQuitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
  tray.on('click', showMain);
}
let overlayWin = null;
let overlayLayout = { corner: 'tr', size: 'm' };
let shortcuts = {};

const SIZES = { s: [280, 320], m: [380, 440], l: [540, 560] };

function placeOverlay() {
  if (!overlayWin) return;
  const { workArea: wa } = screen.getPrimaryDisplay();
  const [w, h] = SIZES[overlayLayout.size] || SIZES.m;
  const m = 16;
  const x = overlayLayout.corner.includes('l') ? wa.x + m : wa.x + wa.width - w - m;
  const y = overlayLayout.corner.includes('t') ? wa.y + m : wa.y + wa.height - h - m;
  overlayWin.setBounds({ x, y, width: w, height: h });
}

function createMain() {
  mainWin = new BrowserWindow({
    width: 1150, height: 720, minWidth: 860, minHeight: 520,
    backgroundColor: '#313338', title: 'OyunSes', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });
  mainWin.loadFile('index.html');

  // Overlay penceresi: şeffaf, her zaman üstte, odak almaz, mouse tıklamaları içinden geçer
  mainWin.webContents.setWindowOpenHandler(({ frameName }) => {
    if (frameName !== 'oyunses-overlay') return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 380, height: 440, frame: false, transparent: true,
        alwaysOnTop: true, focusable: false, skipTaskbar: true,
        resizable: false, hasShadow: false, show: false,
        backgroundColor: '#00000000',
        webPreferences: { backgroundThrottling: false },
      },
    };
  });

  mainWin.webContents.on('did-create-window', (win, { frameName }) => {
    if (frameName !== 'oyunses-overlay') return;
    overlayWin = win;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(true);
    placeOverlay();
    win.showInactive(); // odak çalmadan göster
    win.on('closed', () => { overlayWin = null; });
  });

  if (startHidden) mainWin.once('ready-to-show', () => mainWin.hide());
  // X'e basınca kapanmaz, sistem tepsisine iner (mesaj ve arama bildirimleri gelmeye devam eder)
  mainWin.on('close', (e) => {
    try { session.defaultSession.flushStorageData(); } catch {}
    if (!isQuitting && closeToTray && tray) {
      e.preventDefault(); mainWin.hide();
      if (!trayHintShown && Notification.isSupported()) {
        trayHintShown = true;
        new Notification({ title: 'OyunSes arka planda çalışıyor', body: 'Mesaj ve aramalar için bildirim almaya devam edeceksin. Tamamen kapatmak için saat yanındaki simgeye sağ tıkla > Tamamen çık.', silent: true, icon: path.join(__dirname, 'icon.png') }).show();
      }
    }
  });
  mainWin.on('closed', () => { mainWin = null; app.quit(); });
}

function registerShortcuts(map) {
  globalShortcut.unregisterAll();
  const failed = [];
  for (const [action, accel] of Object.entries(map || {})) {
    if (!accel) continue;
    try {
      const ok = globalShortcut.register(accel, () => {
        if (mainWin) mainWin.webContents.send('hotkey', action);
      });
      if (!ok) failed.push(action);
    } catch { failed.push(action); }
  }
  shortcuts = map;
  return failed;
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(['media', 'display-capture', 'mediaKeySystem', 'clipboard-sanitized-write', 'notifications', 'fullscreen', 'pointerLock'].includes(permission));
  });
  session.defaultSession.setPermissionCheckHandler(() => true);

  ipcMain.handle('get-sources', async () => {
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 } });
    return sources.map(s => ({ id: s.id, name: s.name, thumb: s.thumbnail.toDataURL() }));
  });

  ipcMain.handle('app-version', () => app.getVersion());
  // Windows bildirimi; tıklanınca uygulama açılır ve ilgili yere gider
  ipcMain.on('notify', (e, n) => {
    if (!Notification.isSupported()) return;
    const note = new Notification({ title: String(n.title || 'OyunSes'), body: String(n.body || ''), silent: !!n.silent, icon: path.join(__dirname, 'icon.png') });
    note.on('click', () => { showMain(); if (mainWin) mainWin.webContents.send('notification-click', n.action || null); });
    note.show();
    if (mainWin && !mainWin.isFocused()) mainWin.flashFrame(true);
  });
  ipcMain.on('badge', (e, b) => {
    if (!mainWin) return;
    try {
      if (b && b.count > 0 && b.dataUrl) mainWin.setOverlayIcon(nativeImage.createFromDataURL(b.dataUrl), `${b.count} okunmamış`);
      else mainWin.setOverlayIcon(null, '');
      if (tray) tray.setToolTip(b && b.count ? `OyunSes — ${b.count} okunmamış` : 'OyunSes');
    } catch {}
  });
  ipcMain.handle('window-focused', () => !!(mainWin && mainWin.isVisible() && mainWin.isFocused()));
  ipcMain.on('show-main', showMain);
  ipcMain.on('open-url', (e, url) => { if (/^https?:\/\//i.test(String(url))) shell.openExternal(String(url)); });
  ipcMain.handle('app-settings', (e, set) => {
    if (set) {
      if (typeof set.closeToTray === 'boolean') closeToTray = set.closeToTray;
      if (typeof set.autoStart === 'boolean' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: set.autoStart, args: ['--hidden'] });
    }
    return { closeToTray, autoStart: app.isPackaged ? app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin : false };
  });
  ipcMain.handle('check-update', () => { checkUpdates(); return updateState; });
  ipcMain.handle('update-state', () => updateState);
  ipcMain.handle('flush-storage', () => { session.defaultSession.flushStorageData(); return true; });
  ipcMain.handle('google-login', async () => {
    try { return { ok: true, ...(await googleLogin()) }; } catch (e) { return { ok: false, error: e.message }; }
  });
  // isSilent=false: kurulum sırasında ilerleme çubuklu küçük pencere görünür; bitince uygulama kendisi açılır
  ipcMain.on('install-update', () => { isQuitting = true; try { session.defaultSession.flushStorageData(); } catch {} if (autoUpdater) autoUpdater.quitAndInstall(false, true); });

  ipcMain.handle('set-shortcuts', (e, map) => registerShortcuts(map));

  ipcMain.on('overlay', (e, cmd, arg) => {
    if (!overlayWin) return;
    switch (cmd) {
      case 'edit':
        overlayWin.setIgnoreMouseEvents(!arg);
        overlayWin.setFocusable(!!arg);
        if (!arg) { overlayWin.blur(); overlayWin.setAlwaysOnTop(true, 'screen-saver'); }
        break;
      case 'visible':
        if (arg) { overlayWin.showInactive(); overlayWin.setAlwaysOnTop(true, 'screen-saver'); }
        else overlayWin.hide();
        break;
      case 'layout':
        overlayLayout = { ...overlayLayout, ...arg };
        placeOverlay();
        break;
    }
  });

  createMain();
  try { setupTray(); } catch (e) { console.warn('tray', e.message); }
  setupUpdater();
});

app.on('before-quit', () => { isQuitting = true; try { session.defaultSession.flushStorageData(); } catch {} });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
