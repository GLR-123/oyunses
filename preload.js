const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('native', {
  getSources: () => ipcRenderer.invoke('get-sources'),
  setShortcuts: (map) => ipcRenderer.invoke('set-shortcuts', map),
  onHotkey: (cb) => ipcRenderer.on('hotkey', (e, name) => cb(name)),
  overlay: (cmd, arg) => ipcRenderer.send('overlay', cmd, arg),
  pip: (cmd, arg) => ipcRenderer.send('pip', cmd, arg),
  onPipBounds: (cb) => ipcRenderer.on('pip-bounds', (e, b) => cb(b)),
  googleLogin: () => ipcRenderer.invoke('google-login'),
  flushStorage: () => ipcRenderer.invoke('flush-storage'),
  notify: (n) => ipcRenderer.send('notify', n),
  onNotificationClick: (cb) => ipcRenderer.on('notification-click', (e, a) => cb(a)),
  badge: (b) => ipcRenderer.send('badge', b),
  windowFocused: () => ipcRenderer.invoke('window-focused'),
  showMain: () => ipcRenderer.send('show-main'),
  openUrl: (u) => ipcRenderer.send('open-url', u),
  appSettings: (s) => ipcRenderer.invoke('app-settings', s),
  version: () => ipcRenderer.invoke('app-version'),
  onUpdateStatus: (cb) => ipcRenderer.on('update-status', (e, v) => cb(v)),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  updateState: () => ipcRenderer.invoke('update-state'),
  installUpdate: () => ipcRenderer.send('install-update'),
});
