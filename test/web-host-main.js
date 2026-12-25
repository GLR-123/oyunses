// Test yardımcısı: web paketini Electron içinde sıradan bir tarayıcı sekmesi gibi açar (preload yok → window.native yok).
// Kullanım: electron test/web-host-main.js <adres> <genişlik> <yükseklik> [telefon]
const { app, BrowserWindow, session } = require('electron');
const [url, w, h, mobile] = process.argv.slice(-4);
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(true));
  const win = new BrowserWindow({ width: +w, height: +h, title: 'web', webPreferences: { contextIsolation: true, sandbox: true } });
  if (mobile === 'mobile') win.webContents.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  win.loadURL(url);
});
