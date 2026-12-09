'use strict';
/* OyunSes — arayüz ve bağlantı mantığı
   Ses/görüntü: WebRTC (PeerJS). Bağlantı doğrudan iki bilgisayar arasında (P2P).
   Eşleştirme için PeerJS'in ücretsiz sunucusu kullanılır; sesin kendisi oradan geçmez. */

const $ = (s) => document.querySelector(s);
const PREFIX = 'oyunses-v1-';
const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

const DEFAULT_HOTKEYS = {
  mute: 'CommandOrControl+Shift+M',
  deafen: 'CommandOrControl+Shift+D',
  overlay: 'CommandOrControl+Shift+O',
  edit: 'CommandOrControl+Shift+E',
  movie: 'CommandOrControl+Shift+P',
};
const HOTKEY_LABELS = {
  mute: 'Mikrofon aç / kapa',
  deafen: 'Sesi tamamen kapat',
  overlay: 'Overlay göster / gizle',
  edit: "Overlay'i taşı",
  movie: 'Film oynat / durdur',
};

// ---------- ayarlar ----------
function safeParse(t) { try { return JSON.parse(t) || {}; } catch { return {}; } }
const S = Object.assign({
  name: '', micId: '', spkId: '', threshold: 10, noiseSup: true,
  ovCorner: 'tr', ovSize: 'm', ovOpacity: 90, ovNames: 'all', hotkeys: {},
}, safeParse(localStorage.getItem('oyunses')));
S.hotkeys = { ...DEFAULT_HOTKEYS, ...S.hotkeys };
function save() { try { localStorage.setItem('oyunses', JSON.stringify(S)); } catch {} }

// ---------- durum ----------
const st = {
  peer: null, myId: null, code: null, isHost: false, entered: false,
  mic: null, muted: false, deaf: false, cam: null, screen: null,
  members: new Map(), speaking: new Map(),
  ov: null, ovVisible: true, ovEdit: false, ovSource: null,
  movie: null,
};

// ---------- yardımcılar ----------
function toast(msg, ms = 3500) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}
function color(name) {
  let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h},55%,45%)`;
}
function initial(name) { return (String(name).trim()[0] || '?').toUpperCase(); }
function fmt(s) {
  if (!isFinite(s)) return '0:00';
  s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}
function readyMembers() { return [...st.members.values()].filter((m) => m.ready); }
function send(conn, d) { try { if (conn && conn.open) conn.send(d); } catch {} }
function broadcast(d) { for (const m of st.members.values()) send(m.conn, d); }

let actx = null;
function ac() {
  if (!actx) {
    actx = new AudioContext();
    if (S.spkId && actx.setSinkId) actx.setSinkId(S.spkId).catch(() => {});
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function beep(type) {
  const seq = { join: [523, 784], leave: [784, 523], on: [660, 880], off: [880, 440] }[type];
  if (!seq) return;
  const c = ac(); let t = c.currentTime;
  for (const f of seq) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.14); t += 0.1;
  }
}

// ---------- cihazlar ----------
async function getMic() {
  const audio = {
    echoCancellation: true, noiseSuppression: S.noiseSup, autoGainControl: true,
    ...(S.micId ? { deviceId: { exact: S.micId } } : {}),
  };
  try { return await navigator.mediaDevices.getUserMedia({ audio, video: false }); }
  catch {
    try { return await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch {
      toast('Mikrofon bulunamadı, sadece dinleyebilirsin.');
      return ac().createMediaStreamDestination().stream;
    }
  }
}

async function fillDevices() {
  let devs = [];
  try { devs = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const mics = devs.filter((d) => d.kind === 'audioinput');
  const spks = devs.filter((d) => d.kind === 'audiooutput');
  for (const sel of [$('#micSelectJoin'), $('#micSelect')]) {
    sel.innerHTML = '';
    mics.forEach((d, i) => sel.add(new Option(d.label || `Mikrofon ${i + 1}`, d.deviceId)));
    if (S.micId && mics.some((d) => d.deviceId === S.micId)) sel.value = S.micId;
  }
  const ss = $('#spkSelect'); ss.innerHTML = '';
  spks.forEach((d, i) => ss.add(new Option(d.label || `Hoparlör ${i + 1}`, d.deviceId)));
  if (S.spkId && spks.some((d) => d.deviceId === S.spkId)) ss.value = S.spkId;
}

async function switchMic() {
  if (!st.peer) return;
  const old = st.mic;
  st.mic = await getMic();
  const track = st.mic.getAudioTracks()[0];
  for (const m of st.members.values()) {
    const pc = m.voice && m.voice.peerConnection; if (!pc) continue;
    const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'audio');
    if (sender && track) sender.replaceTrack(track).catch(() => {});
  }
  if (old && old !== st.mic) old.getTracks().forEach((t) => t.stop());
  watchLevel('me', st.mic);
  applyAudioState(false);
}

function applySpeaker() {
  const els = [...document.querySelectorAll('audio, .tile video')];
  for (const el of els) if (el.setSinkId) el.setSinkId(S.spkId || '').catch(() => {});
  if (actx && actx.setSinkId) actx.setSinkId(S.spkId || '').catch(() => {});
  const mv = ovEl('movie'); if (mv && mv.setSinkId) mv.setSinkId(S.spkId || '').catch(() => {});
}

// ---------- konuşma algılama ----------
const analysers = new Map();
function watchLevel(id, stream) {
  unwatch(id);
  if (!stream || !stream.getAudioTracks().length) return;
  const src = ac().createMediaStreamSource(stream);
  const an = ac().createAnalyser(); an.fftSize = 512;
  src.connect(an);
  analysers.set(id, { src, an, buf: new Float32Array(an.fftSize), last: 0 });
}
function unwatch(id) {
  const a = analysers.get(id);
  if (a) { try { a.src.disconnect(); } catch {} analysers.delete(id); }
}
setInterval(() => {
  const now = performance.now();
  for (const [id, a] of analysers) {
    a.an.getFloatTimeDomainData(a.buf);
    let sum = 0; for (let i = 0; i < a.buf.length; i++) sum += a.buf[i] * a.buf[i];
    const lvl = Math.sqrt(sum / a.buf.length) * 300;
    if (lvl > S.threshold) a.last = now;
    let sp = now - a.last < 300;
    if (id === 'me') {
      if (st.muted || st.deaf) sp = false;
      if (!$('#settings').classList.contains('hidden')) $('#micMeter').style.width = Math.min(100, lvl) + '%';
    } else {
      const m = st.members.get(id); if (m && (m.muted || m.deaf)) sp = false;
    }
    if (!!st.speaking.get(id) !== sp) { st.speaking.set(id, sp); onSpeaking(id, sp); }
  }
}, 50);

function onSpeaking(id, sp) {
  document.querySelectorAll(`.member[data-id="${CSS.escape(id)}"]`).forEach((el) => el.classList.toggle('speaking', sp));
  renderOverlayNames();
}

// ---------- üyeler ----------
function member(id) {
  let m = st.members.get(id);
  if (!m) {
    m = { id, name: '…', ready: false, muted: false, deaf: false, conn: null, voice: null, calls: {}, out: {}, streams: {}, audio: null, volume: 1 };
    st.members.set(id, m);
  }
  return m;
}

function renderMembers() {
  const list = $('#memberList'); list.innerHTML = '';
  const rows = [{ id: 'me', name: S.name, me: true, muted: st.muted, deaf: st.deaf, streams: { screen: st.screen, camera: st.cam } }, ...readyMembers()];
  for (const r of rows) {
    const el = document.createElement('div');
    el.className = 'member' + (st.speaking.get(r.id) ? ' speaking' : '');
    el.dataset.id = r.id;
    const av = document.createElement('div'); av.className = 'avatar'; av.style.background = color(r.name); av.textContent = initial(r.name);
    const nm = document.createElement('div'); nm.className = 'name'; nm.textContent = r.name + (r.me ? ' (sen)' : '');
    const fl = document.createElement('div'); fl.className = 'flags';
    let flags = '';
    if (r.streams && (r.streams.screen)) flags += '<span class="badge">CANLI</span> ';
    if (r.streams && (r.streams.camera)) flags += '📷 ';
    flags += r.deaf ? '🔇' : r.muted ? '🚫🎤' : '';
    fl.innerHTML = flags;
    el.append(av, nm, fl);
    if (!r.me) {
      el.title = 'Ses seviyesi için tıkla';
      const vol = document.createElement('input');
      vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = Math.round(r.volume * 100); vol.className = 'vol';
      vol.oninput = () => { r.volume = vol.value / 100; applyMemberVolume(r); };
      vol.onclick = (e) => e.stopPropagation();
      el.append(vol);
      el.onclick = () => el.classList.toggle('showvol');
    }
    list.append(el);
  }
}

function applyMemberVolume(m) {
  if (m.audio) m.audio.volume = m.volume;
  document.querySelectorAll(`.tile[data-owner="${CSS.escape(m.id)}"] video`).forEach((v) => { v.volume = m.volume; });
}

function leaveMember(id) {
  const m = st.members.get(id); if (!m) return;
  st.members.delete(id);
  try { m.voice && m.voice.close(); } catch {}
  for (const c of [...Object.values(m.calls), ...Object.values(m.out)]) { try { c.close(); } catch {} }
  try { m.conn && m.conn.close(); } catch {}
  if (m.audio) { m.audio.srcObject = null; m.audio.remove(); }
  unwatch(id); st.speaking.delete(id);
  if (st.ovSource && st.ovSource.owner === id) st.ovSource = null;
  if (m.ready) { beep('leave'); sysChat(`${m.name} ayrıldı`); }
  renderAll();
}

function renderAll() { renderMembers(); renderTiles(); renderOverlay(); updateButtons(); }

// ---------- bağlantılar ----------
function makeCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

function setConn(state) {
  const d = $('#connDot'); d.className = 'dot ' + state;
  d.title = { ok: 'Bağlı', wait: 'Bağlanıyor…', bad: 'Bağlantı yok' }[state];
}

async function start(host) {
  const name = $('#nameInput').value.trim();
  if (!name) { $('#joinError').textContent = 'Önce adını yaz.'; return; }
  const code = $('#codeInput').value.trim().toUpperCase();
  if (!host && code.length !== 6) { $('#joinError').textContent = 'Oda kodu 6 karakter olmalı.'; return; }
  S.name = name.slice(0, 20); S.micId = $('#micSelectJoin').value; save();
  $('#joinError').textContent = 'Bağlanıyor…';
  $('#createBtn').disabled = $('#joinBtn').disabled = true;
  st.mic = await getMic();
  watchLevel('me', st.mic);
  st.isHost = host;
  createPeer(host ? makeCode() : code);
}

// İsteğe bağlı: kendi PeerJS sunucun varsa localStorage 'oyunses-server' içine {"host":"..","port":9000,"path":"/","secure":false} yaz.
const SERVER = safeParse(localStorage.getItem('oyunses-server'));

function createPeer(code) {
  st.code = code;
  const opts = { config: ICE, debug: 1, ...SERVER };
  const peer = st.isHost ? new Peer(PREFIX + code, opts) : new Peer(opts);
  st.peer = peer;

  peer.on('open', (id) => {
    st.myId = id; setConn('ok');
    if (!st.entered) {
      st.entered = true; enterApp();
      if (!st.isHost) connectTo(PREFIX + st.code);
    }
  });
  peer.on('connection', setupConn);
  peer.on('call', onCall);
  peer.on('disconnected', () => {
    setConn('wait');
    setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch {} }, 2000);
  });
  peer.on('error', (err) => {
    console.warn('peer error', err.type, err);
    if (err.type === 'unavailable-id' && st.isHost && !st.entered) { peer.destroy(); return createPeer(makeCode()); }
    if (err.type === 'peer-unavailable') {
      const host = st.members.get(PREFIX + st.code);
      if (!st.isHost && (!host || !host.ready)) {
        sessionStorage.setItem('joinErr', 'Oda bulunamadı. Kodu kontrol et; odayı kuran kişinin uygulaması açık olmalı.');
        return leave();
      }
      return;
    }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
      setConn('bad');
      if (!st.entered) { $('#joinError').textContent = 'Sunucuya bağlanılamadı. İnternetini kontrol edip tekrar dene.'; $('#createBtn').disabled = $('#joinBtn').disabled = false; }
      return;
    }
    toast('Bağlantı hatası: ' + err.type);
  });
}

function connectTo(id) {
  if (id === st.myId) return;
  const existing = st.members.get(id);
  if (existing && existing.conn && existing.conn.open) return;
  const conn = st.peer.connect(id, { reliable: true });
  setupConn(conn);
  callVoice(id);
}

function setupConn(conn) {
  const m = member(conn.peer);
  if (m.conn && m.conn !== conn && m.conn.open) { /* zaten bağlı; yenisini de kabul et */ }
  m.conn = conn;
  conn.on('open', () => {
    m.lastSeen = Date.now();
    send(conn, { t: 'hello', name: S.name, muted: st.muted || st.deaf, deaf: st.deaf });
    if (st.isHost) {
      const ids = readyMembers().filter((x) => x.id !== conn.peer).map((x) => x.id);
      send(conn, { t: 'peers', ids });
    }
  });
  conn.on('data', (d) => onData(m, d));
  conn.on('close', () => { if (m.conn === conn) leaveMember(m.id); });
  conn.on('error', () => {});
}

function onData(m, d) {
  if (!d || typeof d !== 'object') return;
  m.lastSeen = Date.now();
  switch (d.t) {
    case 'ping': break;
    case 'bye': leaveMember(m.id); break;
    case 'hello': {
      const first = !m.ready;
      m.ready = true; m.name = String(d.name || 'Misafir').slice(0, 20); m.muted = !!d.muted; m.deaf = !!d.deaf;
      if (first) {
        beep('join'); sysChat(`${m.name} katıldı`);
        if (st.screen) sendStream(m.id, 'screen');
        if (st.cam) sendStream(m.id, 'camera');
      }
      renderAll(); break;
    }
    case 'peers':
      for (const id of d.ids || []) if (typeof id === 'string') connectTo(id);
      break;
    case 'state':
      m.muted = !!d.muted; m.deaf = !!d.deaf; renderMembers(); renderOverlayNames(); break;
    case 'stream-end': {
      const c = m.calls[d.kind]; if (c) { try { c.close(); } catch {} }
      delete m.calls[d.kind]; delete m.streams[d.kind];
      if (st.ovSource && st.ovSource.owner === m.id && st.ovSource.kind === d.kind) st.ovSource = null;
      renderAll(); break;
    }
    case 'chat': {
      const text = String(d.text || '').slice(0, 300);
      addChat(m.name, text); ovNote(`${m.name}: ${text}`); break;
    }
    case 'movie':
      if ($('#mvSync').checked) mvDo(d.action, d.time, true);
      break;
  }
}

// Bağlantı kontrolü: 2 sn'de bir sinyal; 10 sn ses gelmeyen kişi düşmüş sayılır
setInterval(() => {
  if (!st.entered) return;
  broadcast({ t: 'ping' });
  const now = Date.now();
  for (const m of [...st.members.values()]) if (m.lastSeen && now - m.lastSeen > 10000) leaveMember(m.id);
}, 2000);

function callVoice(id) {
  const call = st.peer.call(id, st.mic, { metadata: { kind: 'voice' } });
  if (call) bindCall(member(id), call, 'voice');
}

function onCall(call) {
  const kind = (call.metadata && call.metadata.kind) || 'voice';
  const m = member(call.peer);
  if (kind === 'voice') call.answer(st.mic); else call.answer();
  bindCall(m, call, kind);
}

function bindCall(m, call, kind) {
  if (kind === 'voice') {
    if (m.voice && m.voice !== call) { try { m.voice.close(); } catch {} }
    m.voice = call;
  } else {
    if (m.calls[kind] && m.calls[kind] !== call) { try { m.calls[kind].close(); } catch {} }
    m.calls[kind] = call;
  }
  call.on('stream', (stream) => {
    if (kind === 'voice') return attachAudio(m, stream);
    if (m.streams[kind] === stream) return;
    m.streams[kind] = stream;
    if (kind === 'screen') toast(`${m.name} ekranını paylaşıyor`);
    renderAll();
  });
  call.on('close', () => {
    if (kind !== 'voice' && m.calls[kind] === call) {
      delete m.calls[kind]; delete m.streams[kind];
      if (st.ovSource && st.ovSource.owner === m.id && st.ovSource.kind === kind) st.ovSource = null;
      renderAll();
    }
  });
  call.on('error', (e) => console.warn('call error', e));
}

function attachAudio(m, stream) {
  if (m.audio && m.audio.srcObject === stream) return;
  if (!m.audio) { m.audio = document.createElement('audio'); m.audio.autoplay = true; document.body.appendChild(m.audio); }
  m.audio.srcObject = stream;
  m.audio.muted = st.deaf; m.audio.volume = m.volume;
  if (S.spkId && m.audio.setSinkId) m.audio.setSinkId(S.spkId).catch(() => {});
  m.audio.play().catch(() => {});
  watchLevel(m.id, stream);
}

// ---------- ses aç/kapa ----------
function toggleMute() {
  if (st.deaf) { st.deaf = false; st.muted = false; } else st.muted = !st.muted;
  applyAudioState(true);
}
function toggleDeaf() { st.deaf = !st.deaf; applyAudioState(true); }
function applyAudioState(withBeep) {
  const micOn = !st.muted && !st.deaf;
  if (st.mic) st.mic.getAudioTracks().forEach((t) => { t.enabled = micOn; });
  for (const m of st.members.values()) if (m.audio) m.audio.muted = st.deaf;
  document.querySelectorAll('.tile video').forEach((v) => { if (v.dataset.owner !== 'me') v.muted = st.deaf; });
  if (withBeep) beep(micOn ? 'on' : 'off');
  broadcast({ t: 'state', muted: !micOn, deaf: st.deaf });
  $('#meStatus').textContent = st.deaf ? 'Ses kapalı' : st.muted ? 'Mikrofon kapalı' : 'Ses bağlı';
  updateButtons(); renderMembers(); renderOverlayNames();
}

// ---------- ekran / kamera ----------
function pickSource(list) {
  return new Promise((resolve) => {
    const box = $('#sourceList'); box.innerHTML = '';
    for (const s of list) {
      const el = document.createElement('div'); el.className = 'source';
      const img = document.createElement('img'); img.src = s.thumb;
      const n = document.createElement('div'); n.textContent = s.name;
      el.append(img, n);
      el.onclick = () => { $('#picker').classList.add('hidden'); resolve(s); };
      box.append(el);
    }
    $('#pickerCancel').onclick = () => { $('#picker').classList.add('hidden'); resolve(null); };
    $('#picker').classList.remove('hidden');
  });
}

async function toggleScreen() {
  if (st.screen) return stopShare('screen');
  let list;
  try { list = await window.native.getSources(); } catch { return toast('Ekran listesi alınamadı.'); }
  const src = await pickSource(list);
  if (!src) return;
  const q = $('#shareQuality').value;
  const [w, h] = q === '1080' ? [1920, 1080] : q === '480' ? [854, 480] : [1280, 720];
  const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src.id, maxWidth: w, maxHeight: h, maxFrameRate: 30 } };
  const withAudio = $('#shareAudio').checked;
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: withAudio ? { mandatory: { chromeMediaSource: 'desktop' } } : false, video });
  } catch (e) {
    if (withAudio) {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video }); toast('Bilgisayar sesi alınamadı, sadece görüntü paylaşılıyor.'); }
      catch (e2) { return toast('Ekran paylaşılamadı: ' + e2.message); }
    } else return toast('Ekran paylaşılamadı: ' + e.message);
  }
  st.screen = stream;
  const vt = stream.getVideoTracks()[0];
  if (vt) { vt.contentHint = 'motion'; vt.onended = () => stopShare('screen'); }
  for (const m of readyMembers()) sendStream(m.id, 'screen');
  renderAll();
}

async function toggleCam() {
  if (st.cam) return stopShare('camera');
  try {
    st.cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } }, audio: false });
  } catch { return toast('Kamera açılamadı.'); }
  for (const m of readyMembers()) sendStream(m.id, 'camera');
  renderAll();
}

function sendStream(id, kind) {
  const s = kind === 'screen' ? st.screen : st.cam;
  if (!s || !st.peer) return;
  const m = member(id);
  if (m.out[kind]) { try { m.out[kind].close(); } catch {} }
  m.out[kind] = st.peer.call(id, s, { metadata: { kind } });
}

function stopShare(kind) {
  const s = kind === 'screen' ? st.screen : st.cam;
  if (!s) return;
  s.getTracks().forEach((t) => t.stop());
  if (kind === 'screen') st.screen = null; else st.cam = null;
  for (const m of st.members.values()) {
    if (m.out[kind]) { try { m.out[kind].close(); } catch {} delete m.out[kind]; }
  }
  broadcast({ t: 'stream-end', kind });
  if (st.ovSource && st.ovSource.owner === 'me' && st.ovSource.kind === kind) st.ovSource = null;
  renderAll();
}

function resolveStream(src) {
  if (!src || src.type !== 'stream') return null;
  if (src.owner === 'me') return src.kind === 'screen' ? st.screen : st.cam;
  const m = st.members.get(src.owner);
  return (m && m.streams[src.kind]) || null;
}

function renderTiles() {
  const items = [];
  if (st.screen) items.push({ owner: 'me', kind: 'screen', stream: st.screen, label: 'Sen — Ekran' });
  if (st.cam) items.push({ owner: 'me', kind: 'camera', stream: st.cam, label: 'Sen — Kamera' });
  for (const m of readyMembers()) {
    for (const k of ['screen', 'camera']) {
      if (m.streams[k]) items.push({ owner: m.id, kind: k, stream: m.streams[k], label: `${m.name} — ${k === 'screen' ? 'Ekran' : 'Kamera'}`, m });
    }
  }
  const box = $('#tiles');
  const keep = new Set();
  for (const it of items) {
    const key = it.owner + '|' + it.kind; keep.add(key);
    let el = [...box.children].find((c) => c.dataset.key === key);
    if (!el) {
      el = document.createElement('div'); el.className = 'tile';
      el.dataset.key = key; el.dataset.owner = it.owner;
      el.innerHTML = '<video autoplay playsinline></video><div class="label"></div><div class="tbtns"><button data-a="ov">Köşeye al</button><button data-a="full">Tam ekran</button></div>';
      const owner = it.owner, kind = it.kind;
      el.querySelector('[data-a=full]').onclick = () => el.querySelector('video').requestFullscreen().catch(() => {});
      el.querySelector('[data-a=ov]').onclick = () => {
        const cur = st.ovSource;
        if (cur && cur.type === 'stream' && cur.owner === owner && cur.kind === kind) st.ovSource = null;
        else { st.ovSource = { type: 'stream', owner, kind }; if (!st.ovVisible) toggleOverlay(true); }
        renderTiles(); renderOverlay();
      };
      box.append(el);
    }
    const v = el.querySelector('video');
    v.dataset.owner = it.owner;
    if (v.srcObject !== it.stream) { v.srcObject = it.stream; if (S.spkId && v.setSinkId) v.setSinkId(S.spkId).catch(() => {}); }
    v.muted = it.owner === 'me' || st.deaf;
    if (it.m) v.volume = it.m.volume;
    el.querySelector('.label').textContent = it.label;
    const ovOn = st.ovSource && st.ovSource.type === 'stream' && st.ovSource.owner === it.owner && st.ovSource.kind === it.kind;
    const b = el.querySelector('[data-a=ov]'); b.classList.toggle('on', !!ovOn); b.textContent = ovOn ? 'Köşeden kaldır' : 'Köşeye al';
  }
  for (const c of [...box.children]) if (!keep.has(c.dataset.key)) { const v = c.querySelector('video'); if (v) v.srcObject = null; c.remove(); }
  $('#emptyStage').classList.toggle('hidden', items.length > 0);
}

// ---------- overlay (köşe penceresi) ----------
const OV_HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>OyunSes Overlay</title><style>
html,body{margin:0;height:100%;background:transparent!important;overflow:hidden;font-family:"Segoe UI",sans-serif;user-select:none;cursor:default}
#wrap{position:absolute;inset:0;display:flex;flex-direction:column;gap:6px;padding:6px}
body.bottom #wrap{justify-content:flex-end}
body.right #wrap{align-items:flex-end}
#names{display:flex;flex-direction:column;gap:3px}
body.right #names{align-items:flex-end}
.u{display:flex;align-items:center;gap:6px;background:rgba(17,18,20,.78);color:#fff;padding:2px 10px 2px 2px;border-radius:14px;font-size:13px;font-weight:600;text-shadow:0 1px 2px #000;transition:background .1s}
.av{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;box-shadow:0 0 0 2px transparent}
.u.sp{background:rgba(35,165,90,.55)}
.u.sp .av{box-shadow:0 0 0 2px #23a55a}
#note{background:rgba(17,18,20,.85);color:#fff;font-size:12px;padding:5px 9px;border-radius:6px;display:none;max-width:100%;word-wrap:break-word}
#note.on{display:block}
#vbox{width:100%;display:none;min-height:0}
#vbox.on{display:block}
video{width:100%;max-height:calc(100vh - 20px);object-fit:contain;border-radius:8px;background:#000;display:none;box-shadow:0 2px 10px rgba(0,0,0,.6)}
video.on{display:block}
body.edit{background:rgba(88,101,242,.25)!important;outline:2px dashed #5865f2;outline-offset:-2px;-webkit-app-region:drag;cursor:move}
#editHint{display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#5865f2;color:#fff;padding:8px 12px;border-radius:6px;font-size:12px;text-align:center;z-index:5}
body.edit #editHint{display:block}
</style></head><body><div id="wrap"><div id="names"></div><div id="note"></div><div id="vbox"><video id="live" autoplay muted playsinline></video><video id="movie" playsinline></video></div></div><div id="editHint">Sürükleyerek taşı<br>Bitirince tekrar Ctrl+Shift+E</div></body></html>`;

function ovDoc() { return st.ov && !st.ov.closed ? st.ov.document : null; }
function ovEl(id) { const d = ovDoc(); return d ? d.getElementById(id) : null; }

function openOverlay() {
  const w = window.open('about:blank', 'oyunses-overlay');
  if (!w) return;
  st.ov = w;
  w.document.open(); w.document.write(OV_HTML); w.document.close();
  applyOverlaySettings();
}

function applyOverlaySettings() {
  window.native.overlay('layout', { corner: S.ovCorner, size: S.ovSize });
  const d = ovDoc(); if (!d) return;
  d.body.classList.toggle('right', S.ovCorner.includes('r'));
  d.body.classList.toggle('bottom', S.ovCorner.includes('b'));
  d.getElementById('wrap').style.opacity = S.ovOpacity / 100;
  renderOverlay();
}

function renderOverlayNames() {
  const d = ovDoc(); if (!d) return;
  const box = d.getElementById('names'); if (!box) return;
  box.innerHTML = '';
  if (S.ovNames === 'none') return;
  const rows = [{ id: 'me', name: S.name, muted: st.muted || st.deaf, deaf: st.deaf }, ...readyMembers()];
  for (const r of rows) {
    const sp = !!st.speaking.get(r.id);
    if (S.ovNames === 'speaking' && !sp) continue;
    const u = d.createElement('div'); u.className = 'u' + (sp ? ' sp' : '');
    const av = d.createElement('div'); av.className = 'av'; av.style.background = color(r.name); av.textContent = initial(r.name);
    const n = d.createElement('span'); n.textContent = r.name + (r.deaf ? '  🔇' : r.muted ? '  🚫🎤' : '');
    u.append(av, n); box.append(u);
  }
}

function renderOverlay() {
  const d = ovDoc(); if (!d || !d.getElementById('live')) return;
  renderOverlayNames();
  const live = d.getElementById('live'), movie = d.getElementById('movie'), vbox = d.getElementById('vbox');
  let stream = null;
  if (st.ovSource && st.ovSource.type === 'stream') {
    stream = resolveStream(st.ovSource);
    if (!stream) st.ovSource = null;
  }
  if (live.srcObject !== stream) live.srcObject = stream;
  live.classList.toggle('on', !!stream);
  const showMovie = !!(st.ovSource && st.ovSource.type === 'movie' && st.movie);
  movie.classList.toggle('on', showMovie);
  vbox.classList.toggle('on', !!stream || showMovie);
}

function ovNote(text) {
  const n = ovEl('note'); if (!n) return;
  n.textContent = text; n.classList.add('on');
  clearTimeout(ovNote._t); ovNote._t = setTimeout(() => n.classList.remove('on'), 6000);
}

function toggleOverlay(force) {
  st.ovVisible = typeof force === 'boolean' ? force : !st.ovVisible;
  window.native.overlay('visible', st.ovVisible);
  if (!st.ovVisible && st.ovEdit) toggleEdit(false);
  updateButtons();
}
function toggleEdit(force) {
  st.ovEdit = typeof force === 'boolean' ? force : !st.ovEdit;
  if (st.ovEdit && !st.ovVisible) toggleOverlay(true);
  window.native.overlay('edit', st.ovEdit);
  const d = ovDoc(); if (d) d.body.classList.toggle('edit', st.ovEdit);
  updateButtons();
}

// ---------- film ----------
let seeking = false;
function loadMovie(file) {
  const v = ovEl('movie'); if (!v) return toast('Overlay açık değil.');
  if (st.movie) URL.revokeObjectURL(st.movie.url);
  const url = URL.createObjectURL(file);
  st.movie = { url, name: file.name };
  v.src = url; v.volume = $('#mvVol').value / 100;
  if (S.spkId && v.setSinkId) v.setSinkId(S.spkId).catch(() => {});
  v.onloadedmetadata = () => { $('#mvDur').textContent = fmt(v.duration); };
  v.ontimeupdate = () => {
    if (!seeking) $('#mvSeek').value = v.duration ? (v.currentTime / v.duration) * 1000 : 0;
    $('#mvTime').textContent = fmt(v.currentTime);
  };
  v.onplay = v.onpause = () => { $('#mvPlay').textContent = v.paused ? '▶' : '⏸'; };
  v.onerror = () => toast('Bu video oynatılamıyor. MP4 (H.264) veya WebM dosyası dene.', 5000);
  st.ovSource = { type: 'movie' };
  $('#mvTitle').textContent = file.name; $('#mvTitle').title = file.name;
  $('#moviePanel').classList.remove('hidden');
  if (!st.ovVisible) toggleOverlay(true);
  renderTiles(); renderOverlay(); updateButtons();
}

function mvDo(action, time, remote) {
  const v = ovEl('movie'); if (!v || !st.movie) return;
  if (action === 'toggle') return mvDo(v.paused ? 'play' : 'pause', undefined, remote);
  if (typeof time === 'number' && isFinite(time) && (action === 'seek' || Math.abs(v.currentTime - time) > 1)) v.currentTime = time;
  if (action === 'play') v.play().catch(() => {});
  else if (action === 'pause') v.pause();
  if (!remote && $('#mvSync').checked) broadcast({ t: 'movie', action, time: v.currentTime });
}

function closeMovie() {
  const v = ovEl('movie');
  if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
  if (st.movie) URL.revokeObjectURL(st.movie.url);
  st.movie = null;
  if (st.ovSource && st.ovSource.type === 'movie') st.ovSource = null;
  $('#moviePanel').classList.add('hidden');
  renderOverlay(); updateButtons();
}

// ---------- sohbet ----------
function addChat(name, text, sys) {
  const log = $('#chatLog');
  const row = document.createElement('div');
  if (sys) { row.className = 'muted'; row.textContent = '• ' + text; }
  else { const b = document.createElement('b'); b.textContent = name + ': '; row.append(b, document.createTextNode(text)); }
  log.append(row); log.scrollTop = log.scrollHeight;
  while (log.children.length > 200) log.firstChild.remove();
}
function sysChat(text) { addChat('', text, true); ovNote(text); }

// ---------- kısayollar ----------
function accelFromEvent(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const c = e.code; let key = null;
  if (/^Key[A-Z]$/.test(c)) key = c.slice(3);
  else if (/^Digit\d$/.test(c)) key = c.slice(5);
  else if (/^F\d{1,2}$/.test(c)) key = c;
  else if (/^Numpad\d$/.test(c)) key = 'num' + c.slice(6);
  else {
    key = ({
      Space: 'Space', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
      Delete: 'Delete', Pause: 'Pause', ScrollLock: 'Scrolllock', Backquote: '`', Minus: '-', Equal: '=',
      BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
      Backslash: '\\', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult',
      NumpadDivide: 'numdiv', NumpadDecimal: 'numdec', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    })[c] || null;
  }
  if (!key) return null;
  const mods = [];
  if (e.ctrlKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  return [...mods, key].join('+');
}
function prettyAccel(a) { return a ? a.replace('CommandOrControl', 'Ctrl').split('+').join(' + ') : '— (yok)'; }

async function registerHotkeys() {
  const failed = await window.native.setShortcuts(S.hotkeys);
  $('#hotkeyError').textContent = failed && failed.length
    ? 'Şu kısayollar başka bir program tarafından kullanılıyor: ' + failed.map((f) => HOTKEY_LABELS[f]).join(', ')
    : '';
  $('#hotkeyHint').textContent = `${prettyAccel(S.hotkeys.mute)} mikrofon · ${prettyAccel(S.hotkeys.deafen)} ses · ${prettyAccel(S.hotkeys.overlay)} overlay`;
  $('#muteBtn').title = `Mikrofon (${prettyAccel(S.hotkeys.mute)})`;
  $('#deafBtn').title = `Kulaklık (${prettyAccel(S.hotkeys.deafen)})`;
}

function buildHotkeyGrid() {
  const g = $('#hotkeyGrid'); g.innerHTML = '';
  for (const [action, label] of Object.entries(HOTKEY_LABELS)) {
    const l = document.createElement('label'); l.textContent = label;
    const inp = document.createElement('input'); inp.readOnly = true; inp.className = 'hk';
    inp.value = prettyAccel(S.hotkeys[action]);
    inp.onfocus = () => { inp.classList.add('rec'); inp.value = 'Tuşlara bas… (Esc iptal, Backspace sil)'; window.native.setShortcuts({}); };
    inp.onblur = () => { inp.classList.remove('rec'); inp.value = prettyAccel(S.hotkeys[action]); registerHotkeys(); };
    inp.onkeydown = (e) => {
      e.preventDefault();
      if (e.key === 'Escape') return inp.blur();
      if (e.key === 'Backspace') { S.hotkeys[action] = ''; save(); return inp.blur(); }
      const acc = accelFromEvent(e); if (!acc) return;
      for (const k of Object.keys(S.hotkeys)) if (k !== action && S.hotkeys[k] === acc) S.hotkeys[k] = '';
      S.hotkeys[action] = acc; save(); inp.blur(); buildHotkeyGrid();
    };
    g.append(l, inp);
  }
}

// ---------- arayüz ----------
function updateButtons() {
  $('#muteBtn').classList.toggle('off', st.muted || st.deaf);
  $('#deafBtn').classList.toggle('off', st.deaf);
  $('#camBtn').classList.toggle('on', !!st.cam);
  $('#screenBtn').classList.toggle('on', !!st.screen);
  $('#movieBtn').classList.toggle('on', !!st.movie);
  $('#overlayBtn').classList.toggle('on', st.ovVisible);
  $('#editOvBtn').classList.toggle('on', st.ovEdit);
  $('#screenBtn').querySelector('span').textContent = st.screen ? 'Durdur' : 'Ekran';
}

function enterApp() {
  $('#join').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#roomCode').textContent = st.code;
  $('#meName').textContent = S.name;
  $('#meAvatar').textContent = initial(S.name);
  $('#meAvatar').style.background = color(S.name);
  openOverlay();
  registerHotkeys();
  renderAll();
  sysChat(st.isHost ? `Oda kuruldu. Kodu arkadaşına gönder: ${st.code}` : 'Odaya bağlanılıyor…');
}

function leave() {
  broadcast({ t: 'bye' });
  try { st.screen && st.screen.getTracks().forEach((t) => t.stop()); } catch {}
  try { st.cam && st.cam.getTracks().forEach((t) => t.stop()); } catch {}
  try { st.peer && st.peer.destroy(); } catch {}
  try { st.ov && st.ov.close(); } catch {}
  window.native.setShortcuts({});
  location.reload();
}

function openSettings() {
  $('#threshold').value = S.threshold;
  $('#noiseSup').checked = S.noiseSup;
  $('#ovCorner').value = S.ovCorner; $('#ovSize').value = S.ovSize;
  $('#ovOpacity').value = S.ovOpacity; $('#ovNames').value = S.ovNames;
  $('#thrMark').style.left = S.threshold + '%';
  buildHotkeyGrid();
  fillDevices();
  $('#settings').classList.remove('hidden');
}

function bindUI() {
  $('#nameInput').value = S.name;
  $('#createBtn').onclick = () => start(true);
  $('#joinBtn').onclick = () => start(false);
  $('#codeInput').onkeydown = (e) => { if (e.key === 'Enter') start(false); };
  $('#nameInput').onkeydown = (e) => { if (e.key === 'Enter') $('#codeInput').value ? start(false) : start(true); };

  $('#roomCodeBox').onclick = () => { navigator.clipboard.writeText(st.code || '').then(() => toast('Oda kodu kopyalandı')).catch(() => {}); };
  $('#muteBtn').onclick = toggleMute;
  $('#deafBtn').onclick = toggleDeaf;
  $('#settingsBtn').onclick = openSettings;
  $('#settingsClose').onclick = () => $('#settings').classList.add('hidden');
  $('#camBtn').onclick = toggleCam;
  $('#screenBtn').onclick = toggleScreen;
  $('#movieBtn').onclick = () => (st.movie ? closeMovie() : $('#movieFile').click());
  $('#movieFile').onchange = (e) => { const f = e.target.files[0]; if (f) loadMovie(f); e.target.value = ''; };
  $('#overlayBtn').onclick = () => toggleOverlay();
  $('#editOvBtn').onclick = () => toggleEdit();
  $('#leaveBtn').onclick = leave;

  $('#mvPlay').onclick = () => mvDo('toggle');
  $('#mvSeek').oninput = () => { seeking = true; };
  $('#mvSeek').onchange = () => {
    const v = ovEl('movie'); seeking = false;
    if (v && v.duration) mvDo('seek', ($('#mvSeek').value / 1000) * v.duration);
  };
  $('#mvVol').oninput = () => { const v = ovEl('movie'); if (v) v.volume = $('#mvVol').value / 100; };
  $('#mvClose').onclick = closeMovie;

  $('#chatInput').onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    const text = e.target.value.trim(); if (!text) return;
    broadcast({ t: 'chat', text }); addChat(S.name, text); e.target.value = '';
  };

  // ayarlar
  $('#micSelect').onchange = () => { S.micId = $('#micSelect').value; save(); switchMic(); };
  $('#spkSelect').onchange = () => { S.spkId = $('#spkSelect').value; save(); applySpeaker(); };
  $('#threshold').oninput = () => { S.threshold = +$('#threshold').value; $('#thrMark').style.left = S.threshold + '%'; save(); };
  $('#noiseSup').onchange = () => { S.noiseSup = $('#noiseSup').checked; save(); switchMic(); };
  for (const id of ['ovCorner', 'ovSize', 'ovOpacity', 'ovNames']) {
    $('#' + id).oninput = $('#' + id).onchange = () => {
      const el = $('#' + id); S[id] = el.type === 'range' ? +el.value : el.value; save(); applyOverlaySettings();
    };
  }

  window.native.onHotkey((name) => {
    if (!st.entered) return;
    ({ mute: toggleMute, deafen: toggleDeaf, overlay: () => toggleOverlay(), edit: () => toggleEdit(), movie: () => mvDo('toggle') })[name]?.();
  });

  window.addEventListener('beforeunload', () => { broadcast({ t: 'bye' }); try { st.ov && st.ov.close(); } catch {} });
}

(async function init() {
  bindUI();
  try {
    const v = await window.native.version();
    $('#joinVer').textContent = 'Sürüm ' + v; $('#verText').textContent = 'OyunSes sürüm ' + v;
  } catch {}
  window.native.onUpdateReady((v) => {
    $('#updVer').textContent = v; $('#updateBar').classList.remove('hidden');
    if (!st.entered) { window.native.installUpdate(); } // odada değilken hemen kur
  });
  $('#updNow').onclick = () => window.native.installUpdate();
  const err = sessionStorage.getItem('joinErr');
  if (err) { $('#joinError').textContent = err; sessionStorage.removeItem('joinErr'); }
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); } catch {}
  fillDevices();
})();
