'use strict';
/* OyunSes 1.12 — uzaktan kontrol (arayüz).
   İzleyen: paylaşılan ekranın üstündeki "Kontrol iste" → paylaşan izin verirse fare ve klavye hareketleri gönderilir.
   Paylaşan: "İzin ver / Reddet" penceresi; izin verirse ana süreç (remote.js) hareketleri uygular.
   Mesajlar (veri kanalı): rc-req, rc-ok, rc-no, rc-end, rc-in.
   Yalnızca tüm ekran paylaşımında çalışır (tek pencere paylaşımında konum eşlemek mümkün değil). */

const RCS = { out: null, in: null, reqTimer: null, lastMove: 0, hoverEl: null, pending: null };
// out: { id, state: 'waiting' | 'on' }  — benim kontrol ettiğim kişi
// in:  { id, name }                       — beni kontrol eden kişi
// pending: { id, name }                   — cevap bekleyen istek

// ---------- izleyen taraf ----------
function rcRequest(id) {
  const m = member(id); if (!m || !m.conn) return;
  if (RCS.out && RCS.out.id !== id) rcRelease();
  RCS.out = { id, state: 'waiting' };
  send(m.conn, { t: 'rc-req' });
  clearTimeout(RCS.reqTimer);
  RCS.reqTimer = setTimeout(() => { if (RCS.out && RCS.out.id === id && RCS.out.state === 'waiting') { RCS.out = null; toast(`${m.name} cevap vermedi`); renderTiles(); } }, 32000);
  renderTiles();
}
function rcRelease(silent) {
  const o = RCS.out; if (!o) return;
  rcReleaseKeys();
  RCS.out = null; clearTimeout(RCS.reqTimer);
  const m = st.members.get(o.id);
  if (m && m.conn) send(m.conn, { t: 'rc-end' });
  if (!silent) toast('Kontrolü bıraktın');
  renderTiles();
}
function rcSend(e) {
  const o = RCS.out; if (!o || o.state !== 'on') return;
  const m = st.members.get(o.id); if (!m || !m.conn) return;
  send(m.conn, { t: 'rc-in', e });
}
// video içindeki görüntünün gerçek alanına göre 0-1 arası konum (siyah kenarlar hariç)
function rcPos(video, ev) {
  const r = video.getBoundingClientRect();
  const vw = video.videoWidth || r.width, vh = video.videoHeight || r.height;
  const sc = Math.min(r.width / vw, r.height / vh);
  const w = vw * sc, h = vh * sc, ox = r.left + (r.width - w) / 2, oy = r.top + (r.height - h) / 2;
  const x = (ev.clientX - ox) / w, y = (ev.clientY - oy) / h;
  return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1 };
}
function rcTileActive(el) { return RCS.out && RCS.out.state === 'on' && el.dataset.owner === RCS.out.id && el.dataset.key.endsWith('|screen'); }
function rcBindTile(el) {
  const v = el.querySelector('video');
  el.addEventListener('pointerenter', () => { RCS.hoverEl = el; });
  el.addEventListener('pointerover', () => { RCS.hoverEl = el; });
  el.addEventListener('pointerleave', () => { if (RCS.hoverEl === el) { RCS.hoverEl = null; rcReleaseKeys(); } });
  v.addEventListener('mousemove', (ev) => {
    if (!rcTileActive(el)) return;
    const now = performance.now(); if (now - RCS.lastMove < 16) return; RCS.lastMove = now;
    const p = rcPos(v, ev); if (p.inside) rcSend({ k: 'm', x: +p.x.toFixed(4), y: +p.y.toFixed(4) });
  });
  for (const [type, k] of [['mousedown', 'd'], ['mouseup', 'u']]) {
    v.addEventListener(type, (ev) => {
      if (!rcTileActive(el)) return;
      ev.preventDefault(); ev.stopPropagation();
      const p = rcPos(v, ev); if (!p.inside && k === 'd') return;
      rcSend({ k, b: ev.button === 1 ? 1 : ev.button === 2 ? 2 : 0, x: +Math.min(Math.max(p.x, 0), 1).toFixed(4), y: +Math.min(Math.max(p.y, 0), 1).toFixed(4) });
    });
  }
  v.addEventListener('dblclick', (ev) => { if (rcTileActive(el)) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  el.addEventListener('dblclick', (ev) => { if (rcTileActive(el)) { ev.stopImmediatePropagation(); } }, true);
  v.addEventListener('contextmenu', (ev) => { if (rcTileActive(el)) ev.preventDefault(); });
  v.addEventListener('wheel', (ev) => {
    if (!rcTileActive(el)) return;
    ev.preventDefault();
    const f = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? 800 : 1;
    rcSend({ k: 'w', dy: Math.round(-ev.deltaY * f * 1.2), dx: Math.round(ev.deltaX * f * 1.2) });
  }, { passive: false });
}
// klavye: fare ekranın üstündeyken ya da ekran tam ekrandayken gönderilir.
// Tuşun fiziksel yeri (scan code) gönderilir; karşı bilgisayardaki klavye düzeni (Türkçe Q vb.) kullanılır.
const RC_SC = {
  Escape: 0x01, Digit1: 0x02, Digit2: 0x03, Digit3: 0x04, Digit4: 0x05, Digit5: 0x06, Digit6: 0x07, Digit7: 0x08, Digit8: 0x09, Digit9: 0x0a, Digit0: 0x0b,
  Minus: 0x0c, Equal: 0x0d, Backspace: 0x0e, Tab: 0x0f, KeyQ: 0x10, KeyW: 0x11, KeyE: 0x12, KeyR: 0x13, KeyT: 0x14, KeyY: 0x15, KeyU: 0x16, KeyI: 0x17, KeyO: 0x18, KeyP: 0x19,
  BracketLeft: 0x1a, BracketRight: 0x1b, Enter: 0x1c, ControlLeft: 0x1d, KeyA: 0x1e, KeyS: 0x1f, KeyD: 0x20, KeyF: 0x21, KeyG: 0x22, KeyH: 0x23, KeyJ: 0x24, KeyK: 0x25, KeyL: 0x26,
  Semicolon: 0x27, Quote: 0x28, Backquote: 0x29, ShiftLeft: 0x2a, Backslash: 0x2b, KeyZ: 0x2c, KeyX: 0x2d, KeyC: 0x2e, KeyV: 0x2f, KeyB: 0x30, KeyN: 0x31, KeyM: 0x32,
  Comma: 0x33, Period: 0x34, Slash: 0x35, ShiftRight: 0x36, NumpadMultiply: 0x37, AltLeft: 0x38, Space: 0x39, CapsLock: 0x3a,
  F1: 0x3b, F2: 0x3c, F3: 0x3d, F4: 0x3e, F5: 0x3f, F6: 0x40, F7: 0x41, F8: 0x42, F9: 0x43, F10: 0x44, NumLock: 0x45, ScrollLock: 0x46,
  Numpad7: 0x47, Numpad8: 0x48, Numpad9: 0x49, NumpadSubtract: 0x4a, Numpad4: 0x4b, Numpad5: 0x4c, Numpad6: 0x4d, NumpadAdd: 0x4e, Numpad1: 0x4f, Numpad2: 0x50, Numpad3: 0x51, Numpad0: 0x52, NumpadDecimal: 0x53,
  IntlBackslash: 0x56, F11: 0x57, F12: 0x58,
};
const RC_SC_EXT = {
  NumpadEnter: 0x1c, ControlRight: 0x1d, NumpadDivide: 0x35, PrintScreen: 0x37, AltRight: 0x38, Home: 0x47, ArrowUp: 0x48, PageUp: 0x49, ArrowLeft: 0x4b, ArrowRight: 0x4d,
  End: 0x4f, ArrowDown: 0x50, PageDown: 0x51, Insert: 0x52, Delete: 0x53, ContextMenu: 0x5d,
};
// Windows tuşu (MetaLeft/MetaRight) ve PrintScreen bilerek gönderilmez: Windows tuşu kendi bilgisayarında Başlat menüsünü açıp
// bırakma olayını yuttuğu için karşı tarafta basılı kalıyordu (S'ye basınca arama açılması gibi).
delete RC_SC_EXT.PrintScreen;
const RC_DOWN = new Map(); // gönderilmiş ama henüz bırakılmamış tuşlar: code → { sc, ext }
function rcReleaseKeys() {
  for (const [, k] of RC_DOWN) rcSend({ k: 'ku', sc: k.sc, ext: k.ext });
  RC_DOWN.clear();
}
// basılı tutulan tuşların listesi düzenli gönderilir; karşı taraf listede olmayanı bırakır, liste gelmezse 1,5 sn sonra kendisi bırakır
setInterval(() => { if (RCS.out && RCS.out.state === 'on' && RC_DOWN.size) rcSend({ k: 'kh', ks: [...RC_DOWN.values()].map((x) => [x.sc, x.ext]) }); }, 400);
function rcKeyActive() {
  if (!RCS.out || RCS.out.state !== 'on') return false;
  const fs = document.fullscreenElement;
  if (fs && fs.dataset && fs.dataset.owner === RCS.out.id) return true;
  return !!(RCS.hoverEl && RCS.hoverEl.isConnected && rcTileActive(RCS.hoverEl));
}
window.addEventListener('keydown', (ev) => {
  if (!rcKeyActive()) return;
  const sc = RC_SC[ev.code], ext = RC_SC_EXT[ev.code];
  if (sc === undefined && ext === undefined) return;
  ev.preventDefault(); ev.stopPropagation();
  const key = { sc: sc !== undefined ? sc : ext, ext: ext !== undefined ? 1 : 0 };
  RC_DOWN.set(ev.code, key);
  rcSend({ k: 'kd', ...key });
}, true);
// bırakma her zaman gönderilir (fare ekrandan çıkmış olsa bile), yoksa tuş karşı tarafta basılı kalır
window.addEventListener('keyup', (ev) => {
  const key = RC_DOWN.get(ev.code);
  if (!key) return;
  RC_DOWN.delete(ev.code);
  if (rcKeyActive()) { ev.preventDefault(); ev.stopPropagation(); }
  rcSend({ k: 'ku', ...key });
}, true);
// pencere odağı gidince (Alt+Tab, Windows tuşu…) ya da fare ekrandan çıkınca basılı tuşları bırak
window.addEventListener('blur', rcReleaseKeys);
document.addEventListener('visibilitychange', () => { if (document.hidden) rcReleaseKeys(); });
document.addEventListener('fullscreenchange', rcReleaseKeys);

// ---------- paylaşan taraf ----------
function rcOnRequest(m) {
  const no = (why) => send(m.conn, { t: 'rc-no', why });
  if (!st.screen) return no('noshare');
  if (!st.screenMeta || !st.screenMeta.full) return no('window');
  if (isBlocked(m.uid)) return no('declined');
  if (RCS.in || RCS.pending) return no('busy');
  RCS.pending = { id: m.id, name: m.name };
  fillAvatar($('#rcAv'), m.name, m.photo);
  $('#rcName').textContent = m.name;
  $('#rcModal').classList.remove('hidden');
  startRing('in');
  if (window.native.showMain) window.native.showMain();
  clearTimeout(RCS.askTimer);
  RCS.askTimer = setTimeout(() => { if (RCS.pending && RCS.pending.id === m.id) rcAnswer(false); }, 30000);
}
async function rcAnswer(ok) {
  const p = RCS.pending; if (!p) return;
  RCS.pending = null; clearTimeout(RCS.askTimer);
  $('#rcModal').classList.add('hidden'); if (!st.incoming && !(VI && VI.inc)) stopRing();
  const m = st.members.get(p.id);
  if (!m || !m.conn) return;
  if (!ok) { send(m.conn, { t: 'rc-no', why: 'declined' }); return; }
  if (!st.screen || !st.screenMeta || !st.screenMeta.full) { send(m.conn, { t: 'rc-no', why: 'noshare' }); return; }
  const r = await window.native.rcStart(st.screenMeta.displayId || '', p.name).catch((e) => ({ ok: false, reason: e.message }));
  if (!r || !r.ok) { toast((r && r.reason) || 'Uzaktan kontrol başlatılamadı.'); send(m.conn, { t: 'rc-no', why: 'error' }); return; }
  RCS.in = { id: p.id, name: p.name };
  send(m.conn, { t: 'rc-ok' });
  addChat('', `🖱️ ${p.name} bilgisayarını kontrol ediyor (durdurmak: Ctrl+Shift+X)`, true);
  renderTiles();
}
// paylaşan kontrolü bitirir (şerit, kısayol, paylaşım durdu, sesten çıktı)
function rcEndIn(why) {
  const i = RCS.in; if (!i) return;
  RCS.in = null;
  if (why !== 'main') window.native.rcStop();
  const m = st.members.get(i.id);
  if (m && m.conn) send(m.conn, { t: 'rc-end', why: why || 'local' });
  addChat('', `🖱️ ${i.name} artık bilgisayarını kontrol etmiyor`, true);
  renderTiles();
}
function rcOnMemberGone(id) {
  if (RCS.in && RCS.in.id === id) rcEndIn('gone');
  if (RCS.out && RCS.out.id === id) { RCS.out = null; renderTiles(); }
  if (RCS.pending && RCS.pending.id === id) { RCS.pending = null; $('#rcModal').classList.add('hidden'); stopRing(); }
}
function rcEndAll() {
  if (RCS.in) rcEndIn('leave');
  if (RCS.out) rcRelease(true);
  if (RCS.pending) { RCS.pending = null; $('#rcModal').classList.add('hidden'); }
}

// ---------- gelen veri kanalı mesajları ----------
function rcOnData(m, d) {
  switch (d.t) {
    case 'rc-req': rcOnRequest(m); break;
    case 'rc-ok':
      if (RCS.out && RCS.out.id === m.id) {
        RCS.out.state = 'on'; clearTimeout(RCS.reqTimer);
        toast(`${m.name} izin verdi — ekranın üzerinde fareyi ve klavyeyi kullanabilirsin`, 5000);
        renderTiles();
      }
      break;
    case 'rc-no':
      if (RCS.out && RCS.out.id === m.id) {
        RCS.out = null; clearTimeout(RCS.reqTimer);
        toast({ window: `${m.name} tek bir pencere paylaşıyor; kontrol sadece tüm ekran paylaşımında çalışır.`, busy: `${m.name} şu an başka biriyle kontrol paylaşıyor.`, noshare: `${m.name} ekran paylaşmıyor.`, error: `${m.name} tarafında uzaktan kontrol başlatılamadı.` }[d.why] || `${m.name} kontrol isteğini reddetti`);
        renderTiles();
      }
      break;
    case 'rc-end':
      if (RCS.out && RCS.out.id === m.id) { RCS.out = null; toast(`${m.name} kontrolü geri aldı`); renderTiles(); }
      if (RCS.in && RCS.in.id === m.id) rcEndIn('remote');
      if (RCS.pending && RCS.pending.id === m.id) { RCS.pending = null; $('#rcModal').classList.add('hidden'); stopRing(); }
      break;
    case 'rc-in':
      if (RCS.in && RCS.in.id === m.id && d.e) window.native.rcInput(d.e);
      break;
  }
}
// kutucuk düğmeleri
function rcTileButton(el, it) {
  let b = el.querySelector('[data-a=rc]');
  const show = it.owner !== 'me' && it.kind === 'screen' && it.m && it.m.rcAvail;
  if (!show) { if (b) b.remove(); el.classList.remove('rc-on'); return; }
  if (!b) {
    b = document.createElement('button'); b.dataset.a = 'rc';
    b.onclick = (e) => { e.stopPropagation(); if (RCS.out && RCS.out.id === it.owner) rcRelease(); else rcRequest(it.owner); };
    el.querySelector('.tbtns').prepend(b);
  }
  const mine = RCS.out && RCS.out.id === it.owner ? RCS.out.state : '';
  b.textContent = mine === 'on' ? '✋ Kontrolü bırak' : mine === 'waiting' ? '⏳ İzin bekleniyor…' : '🖱️ Kontrol iste';
  b.classList.toggle('on', mine === 'on');
  el.classList.toggle('rc-on', mine === 'on');
  el.title = mine === 'on' ? `${it.m.name} bilgisayarını kontrol ediyorsun — fare ve klavye onun bilgisayarında çalışır` : 'Tam ekran için çift tıkla';
}

(function bindRc() {
  $('#rcAllow').onclick = () => rcAnswer(true);
  $('#rcDeny').onclick = () => rcAnswer(false);
  if (window.native.onRcStopped) window.native.onRcStopped(() => { if (RCS.in) rcEndIn('main'); });
  if (window.native.onRcLocal) window.native.onRcLocal(() => {});
})();
