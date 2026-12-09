const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('native', {
  getSources: () => ipcRenderer.invoke('get-sources'),
  setShortcuts: (map) => ipcRenderer.invoke('set-shortcuts', map),
  onHotkey: (cb) => ipcRenderer.on('hotkey', (e, name) => cb(name)),
  overlay: (cmd, arg) => ipcRenderer.send('overlay', cmd, arg),
  googleLogin: () => ipcRenderer.invoke('google-login'),
  flushStorage: () => ipcRenderer.invoke('flush-storage'),
  version: () => ipcRenderer.invoke('app-version'),
  onUpdateStatus: (cb) => ipcRenderer.on('update-status', (e, v) => cb(v)),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  updateState: () => ipcRenderer.invoke('update-state'),
  installUpdate: () => ipcRenderer.send('install-update'),
});
