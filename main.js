// OyunSes - ana süreç (Electron)
const { app, BrowserWindow, globalShortcut, ipcMain, desktopCapturer, screen, session } = require('electron');
const path = require('path');

// Otomatik güncelleme (GitHub Releases). Kurulu sürümde çalışır.
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch {}

function setupUpdater() {
  if (!autoUpdater || !app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // kapatınca sessizce kurulur
  autoUpdater.on('update-downloaded', (info) => {
    if (mainWin) mainWin.webContents.send('update-ready', info.version);
  });
  autoUpdater.on('error', (e) => console.warn('update error', e && e.message));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 5000);
  setInterval(check, 30 * 60 * 1000);
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let mainWin = null;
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
    cb(['media', 'display-capture', 'mediaKeySystem', 'clipboard-sanitized-write', 'notifications'].includes(permission));
  });
  session.defaultSession.setPermissionCheckHandler(() => true);

  ipcMain.handle('get-sources', async () => {
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 } });
    return sources.map(s => ({ id: s.id, name: s.name, thumb: s.thumbnail.toDataURL() }));
  });

  ipcMain.handle('app-version', () => app.getVersion());
  ipcMain.on('install-update', () => { if (autoUpdater) autoUpdater.quitAndInstall(true, true); });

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
  setupUpdater();
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
