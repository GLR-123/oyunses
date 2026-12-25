'use strict';
/* OyunSes 1.12 — uzaktan kontrol (ana süreç).
   Ekranını paylaşan kişi izin verince, izleyen kişinin fare ve klavye hareketleri bu bilgisayarda uygulanır.
   - Sadece paylaşan kişi "İzin ver" dedikten sonra (rc-start) çalışır; her izin tek seferliktir.
   - Kontrol sürerken paylaşılan ekranın üstünde kırmızı bir şerit durur; şeride basınca ya da Ctrl+Shift+X ile hemen biter.
   - Paylaşan kişi fareyi kendisi oynatırsa uzaktan gelen hareketler kısa süre durur (öncelik onda).
   - Windows dışında hiçbir şey yapmaz. Fare/klavye için user32.dll, koffi eklentisiyle çağrılır. */
const { BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');

const STOP_KEY = 'CommandOrControl+Shift+X';
const RC = { active: false, by: '', display: null, banner: null, lastSetDip: null, lastRemote: 0, pausedUntil: 0, watch: null, keys: new Map(), keyAt: new Map(), mods: new Set(), btns: new Set(), btnAt: 0, win: null };
// değiştirici tuşlar (scan code + 256*genişletilmiş): Shift, Ctrl, Alt, Windows — sol ve sağ
const MODS = new Set([0x2a, 0x36, 0x1d, 0x11d, 0x38, 0x138, 0x15b, 0x15c]);
const KEY_STALE_MS = 1500;   // basılı tutulan tuş tekrar olayları gönderir; 1,5 sn hiç olay gelmezse takılmış sayılır
const BTN_STALE_MS = 5000;
let U32 = null;
// yalnızca otomatik testler için: OYUNSES_RC_TEST=1 ile Windows olmadan hareketler kaydedilir, uygulanmaz
const TEST = process.env.OYUNSES_RC_TEST === '1';
if (TEST) global.rcTestLog = [];

function user32() {
  if (TEST) return { SetCursorPos: (x, y) => global.rcTestLog.push(['pos', x, y]), mouse_event: (f, a, b, d) => global.rcTestLog.push(['mouse', f, d]), keybd_event: (v, sc, f) => global.rcTestLog.push(['key', sc, f]) };
  if (process.platform !== 'win32') return null;
  if (U32) return U32;
  try {
    const koffi = require('koffi');
    const lib = koffi.load('user32.dll');
    U32 = {
      SetCursorPos: lib.func('__stdcall', 'SetCursorPos', 'bool', ['int', 'int']),
      mouse_event: lib.func('__stdcall', 'mouse_event', 'void', ['uint32_t', 'uint32_t', 'uint32_t', 'int32_t', 'uintptr_t']),
      keybd_event: lib.func('__stdcall', 'keybd_event', 'void', ['uint8_t', 'uint8_t', 'uint32_t', 'uintptr_t']),
    };
  } catch (e) { console.error('[rc] user32 yüklenemedi', e); U32 = null; }
  return U32;
}

const MOUSE = { down: [0x0002, 0x0020, 0x0008], up: [0x0004, 0x0040, 0x0010] }; // sol, orta, sağ
const WHEEL = 0x0800, HWHEEL = 0x1000;
const KEYEVENTF_EXTENDEDKEY = 0x0001, KEYEVENTF_KEYUP = 0x0002, KEYEVENTF_SCANCODE = 0x0008;

function pointFor(nx, ny) {
  const b = RC.display.bounds;
  const dip = { x: b.x + Math.min(Math.max(nx, 0), 0.9999) * b.width, y: b.y + Math.min(Math.max(ny, 0), 0.9999) * b.height };
  const phys = screen.dipToScreenPoint ? screen.dipToScreenPoint(dip) : dip;
  return { dip, phys };
}
function moveTo(nx, ny) {
  const u = user32(); if (!u) return;
  const p = pointFor(nx, ny);
  u.SetCursorPos(Math.round(p.phys.x), Math.round(p.phys.y));
  RC.lastSetDip = p.dip;
}
function handleInput(e) {
  if (!RC.active || !e || typeof e !== 'object') return;
  const now = Date.now();
  if (now < RC.pausedUntil) return;
  const u = user32(); if (!u) return;
  RC.lastRemote = now;
  try {
    switch (e.k) {
      case 'm': moveTo(+e.x, +e.y); if (RC.btns.size) RC.btnAt = now; break;
      case 'd': case 'u': {
        const b = [0, 1, 2].includes(e.b) ? e.b : 0;
        if (typeof e.x === 'number') moveTo(e.x, e.y);
        u.mouse_event((e.k === 'd' ? MOUSE.down : MOUSE.up)[b], 0, 0, 0, 0);
        if (e.k === 'd') RC.btns.add(b); else RC.btns.delete(b);
        RC.btnAt = now;
        break;
      }
      case 'w': {
        const dy = Math.max(-1200, Math.min(1200, Math.round(+e.dy || 0)));
        const dx = Math.max(-1200, Math.min(1200, Math.round(+e.dx || 0)));
        if (dy) u.mouse_event(WHEEL, 0, 0, dy, 0);
        if (dx) u.mouse_event(HWHEEL, 0, 0, dx, 0);
        break;
      }
      case 'kh': { // izleyen tarafta hâlâ basılı olan tuşlar
        const held = new Set((Array.isArray(e.ks) ? e.ks : []).slice(0, 20).map((x) => ((+x[0]) & 0xff) + (x[1] ? 256 : 0)));
        for (const key of [...RC.keys.keys()]) {
          if (held.has(key)) RC.keyAt.set(key, now);
          else { const u2 = user32(); keyUp(u2, key); RC.keys.delete(key); RC.keyAt.delete(key); }
        }
        break;
      }
      case 'kd': case 'ku': {
        const sc = (+e.sc) & 0xff; if (!sc) break;
        const flags = KEYEVENTF_SCANCODE | (e.ext ? KEYEVENTF_EXTENDEDKEY : 0) | (e.k === 'ku' ? KEYEVENTF_KEYUP : 0);
        u.keybd_event(0, sc, flags, 0);
        const key = sc + (e.ext ? 256 : 0);
        if (key === 0x15b || key === 0x15c) break; // Windows tuşu uzaktan uygulanmaz
        if (e.k === 'kd') { RC.keys.set(key, !!e.ext); RC.keyAt.set(key, now); if (MODS.has(key)) RC.mods.add(key); } else { RC.keys.delete(key); RC.keyAt.delete(key); }
        break;
      }
    }
  } catch (err) { console.error('[rc] girdi uygulanamadı', err); }
}
// takılı kalan tuş ve düğmeleri bırak
function keyUp(u, key) { u.keybd_event(0, key & 0xff, KEYEVENTF_SCANCODE | KEYEVENTF_KEYUP | (key > 255 ? KEYEVENTF_EXTENDEDKEY : 0), 0); }
function releaseAll() {
  const u = user32(); if (!u) return;
  try {
    for (const key of RC.keys.keys()) keyUp(u, key);
    // bu oturumda basılmış değiştirici tuşları her ihtimale karşı bir kez daha bırak
    for (const key of RC.mods) if (!RC.keys.has(key)) keyUp(u, key);
    for (const b of RC.btns) u.mouse_event(MOUSE.up[b], 0, 0, 0, 0);
  } catch {}
  RC.keys.clear(); RC.keyAt.clear(); RC.mods.clear(); RC.btns.clear();
}
// takılmış tuş ve düğmeleri kendiliğinden bırak (bağlantı koparsa ya da bırakma olayı kaybolursa)
function releaseStale() {
  const u = user32(); if (!u) return;
  const now = Date.now();
  try {
    for (const [key, at] of RC.keyAt) if (now - at > KEY_STALE_MS) { keyUp(u, key); RC.keys.delete(key); RC.keyAt.delete(key); }
    if (RC.btns.size && now - RC.btnAt > BTN_STALE_MS) { for (const b of RC.btns) u.mouse_event(MOUSE.up[b], 0, 0, 0, 0); RC.btns.clear(); }
  } catch {}
}

function bannerHtml(name) {
  const safe = String(name || 'Biri').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<!DOCTYPE html><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:transparent;overflow:hidden;user-select:none}
body{display:flex;align-items:center;justify-content:center}
.p{display:flex;align-items:center;gap:8px;height:26px;padding:0 4px 0 10px;border-radius:13px;background:rgba(218,55,60,.92);color:#fff;font:600 12px "Segoe UI",system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.p span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px}
a{background:rgba(255,255,255,.95);color:#a12d31;text-decoration:none;padding:2px 9px;border-radius:10px;font-weight:700;font-size:11.5px;white-space:nowrap}</style>
<div class="p" title="Kontrolü geri almak için Durdur'a bas ya da Ctrl+Shift+X"><span>🖱️ ${safe} kontrol ediyor</span><a href="https://oyunses-rc-stop.invalid/">Durdur</a></div>`;
}
function showBanner(name) {
  const b = RC.display.workArea || RC.display.bounds;
  const w = 300, h = 30;
  const win = new BrowserWindow({
    x: Math.round(b.x + (b.width - w) / 2), y: b.y + 4, width: w, height: h,
    frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, focusable: true, show: false, hasShadow: false,
    webPreferences: { javascript: false, sandbox: true },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  // şerit sadece paylaşan kişide görünür; paylaşılan görüntüye girmez (Windows 10 2004 ve sonrası)
  try { win.setContentProtection(true); } catch {}
  win.webContents.on('will-navigate', (ev) => { ev.preventDefault(); stop('local'); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(bannerHtml(name)));
  win.once('ready-to-show', () => win.showInactive());
  RC.banner = win;
}
function registerStopKey() {
  if (!RC.active) return;
  try { if (!globalShortcut.isRegistered(STOP_KEY)) globalShortcut.register(STOP_KEY, () => stop('local')); } catch {}
}
function start(displayId, name) {
  if (process.platform !== 'win32' && !TEST) return { ok: false, reason: 'Uzaktan kontrol sadece Windows\'ta çalışır.' };
  if (!user32()) return { ok: false, reason: 'Fare ve klavye denetimi bu bilgisayarda başlatılamadı.' };
  if (RC.active) stop('restart');
  const all = screen.getAllDisplays();
  RC.display = all.find((d) => String(d.id) === String(displayId)) || screen.getPrimaryDisplay();
  RC.active = true; RC.by = String(name || '').slice(0, 40); RC.pausedUntil = 0; RC.lastSetDip = null;
  showBanner(RC.by);
  registerStopKey();
  // paylaşan kişi fareyi kendisi oynatırsa uzaktan gelen hareketleri kısa süre durdur
  RC.watch = setInterval(() => {
    if (RC.active) releaseStale();
    if (!RC.active || !RC.lastSetDip || Date.now() - RC.lastRemote < 250) return;
    const p = screen.getCursorScreenPoint();
    if (Math.abs(p.x - RC.lastSetDip.x) > 6 || Math.abs(p.y - RC.lastSetDip.y) > 6) {
      RC.pausedUntil = Date.now() + 1500; RC.lastSetDip = null;
      if (RC.win && !RC.win.isDestroyed()) RC.win.webContents.send('rc-local');
    }
  }, 120);
  return { ok: true };
}
function stop(why) {
  if (!RC.active) return;
  RC.active = false;
  releaseAll();
  clearInterval(RC.watch); RC.watch = null;
  try { globalShortcut.unregister(STOP_KEY); } catch {}
  if (RC.banner && !RC.banner.isDestroyed()) RC.banner.destroy();
  RC.banner = null;
  if (why !== 'renderer' && RC.win && !RC.win.isDestroyed()) RC.win.webContents.send('rc-stopped', why || 'local');
}

function setupRemoteControl(win) {
  RC.win = win;
  ipcMain.handle('rc-start', (e, displayId, name) => start(displayId, name));
  ipcMain.on('rc-stop', () => stop('renderer'));
  ipcMain.on('rc-input', (e, ev) => handleInput(ev));
  global.rcAfterShortcuts = registerStopKey;
  if (TEST) global.rcState = () => ({ active: RC.active, banner: !!(RC.banner && !RC.banner.isDestroyed()), by: RC.by, stopKey: globalShortcut.isRegistered(STOP_KEY) });
  if (TEST) global.rcTestStop = () => stop('local');
  win.on('closed', () => stop('renderer'));
}
module.exports = { setupRemoteControl, stopRemoteControl: stop };
