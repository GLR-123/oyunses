const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('native', {
  getSources: () => ipcRenderer.invoke('get-sources'),
  setShortcuts: (map) => ipcRenderer.invoke('set-shortcuts', map),
  onHotkey: (cb) => ipcRenderer.on('hotkey', (e, name) => cb(name)),
  overlay: (cmd, arg) => ipcRenderer.send('overlay', cmd, arg),
  version: () => ipcRenderer.invoke('app-version'),
  onUpdateReady: (cb) => ipcRenderer.on('update-ready', (e, v) => cb(v)),
  installUpdate: () => ipcRenderer.send('install-update'),
});
