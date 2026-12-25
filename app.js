'use strict';
/* OyunSes 1.2 — Google girişi, sunucular, ses kanalları
   Hesap, sunucu, kanal ve "kim hangi kanalda" bilgisi: Firebase (Google).
   Ses/görüntü: WebRTC (PeerJS) ile doğrudan bilgisayarlar arasında; sunucudan geçmez. */

const $ = (s) => document.querySelector(s);
const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCOyLIRs80THCpeCoOsi2vPCJhd8rHV07k',
  authDomain: 'oyunses-d7557.firebaseapp.com',
  databaseURL: 'https://oyunses-d7557-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'oyunses-d7557',
  storageBucket: 'oyunses-d7557.firebasestorage.app',
  messagingSenderId: '629376569066',
  appId: '1:629376569066:web:ff69535d39997a5e6a5193',
};

const DEFAULT_HOTKEYS = {
  mute: 'CommandOrControl+Shift+M',
  deafen: 'CommandOrControl+Shift+D',
  overlay: 'CommandOrControl+Shift+O',
  edit: 'CommandOrControl+Shift+E',
  movie: 'CommandOrControl+Shift+P',
  answer: 'CommandOrControl+Shift+A',
  pipShow: 'CommandOrControl+Shift+V',
  pipBack: 'CommandOrControl+Shift+Left',
  pipFwd: 'CommandOrControl+Shift+Right',
  pipVolUp: 'CommandOrControl+Shift+Up',
  pipVolDown: 'CommandOrControl+Shift+Down',
  pipBig: 'CommandOrControl+Shift+PageUp',
  pipSmall: 'CommandOrControl+Shift+PageDown',
};
const HOTKEY_LABELS = {
  mute: 'Mikrofon aç / kapa',
  deafen: 'Sesi tamamen kapat',
  overlay: 'Overlay göster / gizle',
  edit: "Overlay'i taşı",
  movie: 'Köşe video: video oynat / durdur',
  answer: 'Gelen aramayı kabul et',
  pipShow: 'Köşe video: göster / gizle',
  pipBack: 'Köşe video: 10 sn geri',
  pipFwd: 'Köşe video: 10 sn ileri',
  pipVolUp: 'Köşe video: sesi aç',
  pipVolDown: 'Köşe video: sesi kıs',
  pipBig: 'Köşe video: pencereyi büyüt',
  pipSmall: 'Köşe video: pencereyi küçült',
};

// ---------- ayarlar ----------
function safeParse(t) { try { return JSON.parse(t) || {}; } catch { return {}; } }
const S = Object.assign({
  micId: '', spkId: '', threshold: 10, noiseSup: true, lastServer: '', mirrorCam: true, notifyOn: true, notifySound: true, closeToTray: true,
  ovCorner: 'tr', ovSize: 'm', ovOpacity: 90, ovNames: 'all', hotkeys: {},
  theme: 'dark', textSize: 'normal', highContrast: false, reduceMotion: false, timeFormat: '24',
  inputProfile: 'isolation', echoCancellation: true, autoGainControl: true, showEmail: false, mediaMode: 'show',
  showNotificationContent: true, notifyMessages: true, notifyMentions: true, notifyFriends: true, notifyCalls: true, soundEffects: true,
  bookmarks: [],
}, safeParse(localStorage.getItem('oyunses')));
S.hotkeys = { ...DEFAULT_HOTKEYS, ...S.hotkeys };
function save() { try { localStorage.setItem('oyunses', JSON.stringify(S)); } catch {} }
function applyLocalAppearance() {
  const root = document.documentElement;
  root.dataset.theme = S.theme === 'light' ? 'light' : 'dark';
  root.dataset.textSize = S.textSize === 'large' ? 'large' : 'normal';
  root.classList.toggle('high-contrast', !!S.highContrast);
  root.classList.toggle('reduce-motion', !!S.reduceMotion);
}
applyLocalAppearance();

// ---------- durum ----------
const st = {
  user: null,               // {uid, name, photo}
  servers: {},              // sid -> sunucu verisi
  serverUnsubs: {},
  sid: null,                // seçili sunucu
  presence: {},             // seçili sunucunun kanal -> uid -> {name, photo, peerId, muted, deaf}
  presenceUnsub: null,
  voice: null,              // {sid, cid} — içinde olduğun ses kanalı
  voiceUnsub: null,
  voicePresence: {},
  peer: null, myPeerId: null, peerReady: null,
  mic: null, muted: false, deaf: false, cam: null, screen: null,
  members: new Map(), speaking: new Map(),
  ov: null, ovVisible: true, ovEdit: false,
  pip: { src: null, visible: true, playing: false, time: 0, dur: 0, vol: 80, title: '' }, pipWin: null,
  movie: null,
  view: 'server', users: {}, status: {}, watchers: {},
  friends: {}, dmIndex: {}, dmWith: null, dmUnsub: null, friendTab: 'online',
  update: { state: 'idle' }, updSnoozeUntil: 0,
  pins: {}, blocked: {}, dmRead: {}, dmFilter: '', mode: 'online', call: null, incoming: null, typingOther: 0,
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
function fillAvatar(el, name, photo) {
  el.innerHTML = ''; el.style.background = color(name);
  if (photo) {
    const img = (el.ownerDocument || document).createElement('img');
    img.src = photo; img.referrerPolicy = 'no-referrer';
    img.onerror = () => { img.remove(); el.textContent = initial(name); };
    el.append(img);
  } else el.textContent = initial(name);
}
function fmt(s) {
  if (!isFinite(s)) return '0:00';
  s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}
function makeCode(n = 8) {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  const r = crypto.getRandomValues(new Uint32Array(n));
  for (let i = 0; i < n; i++) s += a[r[i] % a.length];
  return s;
}
function readyMembers() { return [...st.members.values()].filter((m) => m.ready); }
function send(conn, d) { try { if (conn && conn.open) conn.send(d); } catch {} }
function broadcast(d) { for (const m of st.members.values()) send(m.conn, d); }
function myName() { return st.user ? st.user.name : '?'; }

// ---------- arka uç (Firebase) ----------
let Backend = null;
function userMail(name) { return `${String(name).toLowerCase()}@kullanici.oyunses.app`; }
const UNAME_RE = /^[a-z0-9._]{3,20}$/;
function authErr(e) {
  const c = (e && e.code) || '';
  return ({
    'auth/invalid-credential': 'Kullanıcı adı veya şifre hatalı.',
    'auth/wrong-password': 'Kullanıcı adı veya şifre hatalı.',
    'auth/user-not-found': 'Kullanıcı adı veya şifre hatalı.',
    'auth/invalid-email': 'Kullanıcı adı geçersiz.',
    'auth/too-many-requests': 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.',
    'auth/network-request-failed': 'İnternet bağlantısı yok gibi görünüyor.',
    'auth/email-already-in-use': 'Bu kullanıcı adı alınmış, başka bir tane seç.',
    'auth/credential-already-in-use': 'Bu kullanıcı adı alınmış, başka bir tane seç.',
    'auth/weak-password': 'Şifre çok zayıf; en az 8 karakter kullan.',
    'auth/requires-recent-login': 'Güvenlik için Google ile tekrar doğrulaman gerekiyor.',
  })[c] || ('Bir hata oluştu: ' + ((e && e.message) || c));
}
function makeFirebaseBackend() {
  const FB = window.FB;
  const app = FB.initializeApp(FIREBASE_CONFIG);
  // Oturum localStorage'da tutulur (Electron'da en güvenilir kalıcı depo); kapatınca açık kalır.
  const auth = FB.initializeAuth(app, window.IS_WEB
    ? { persistence: [FB.indexedDBLocalPersistence, FB.browserLocalPersistence], popupRedirectResolver: FB.browserPopupRedirectResolver }
    : { persistence: [FB.browserLocalPersistence, FB.indexedDBLocalPersistence] });
  // web: yönlendirmeyle Google girişinden dönüldüyse sonucu al
  if (window.IS_WEB) FB.getRedirectResult(auth).catch((e) => console.warn('redirect', e && e.code));
  const db = FB.getDatabase(app);
  const r = (p) => FB.ref(db, p);
  return {
    onAuth(cb) {
      FB.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, name: u.displayName || (u.email || 'Oyuncu').split('@')[0], photo: u.photoURL || '' } : null));
    },
    async login() {
      if (window.IS_WEB) {
        // tarayıcı / telefon: Google'ın kendi giriş penceresi. Açılır pencere engellenirse sayfa Google'a gidip geri döner.
        const prov = new FB.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
        try { await FB.signInWithPopup(auth, prov); }
        catch (e) {
          if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(e && e.code)) return FB.signInWithRedirect(auth, prov);
          throw e;
        }
        localStorage.setItem('oyunses-had-session', '1');
        return;
      }
      const res = await window.native.googleLogin();
      if (!res.ok) throw new Error(res.error);
      await FB.signInWithCredential(auth, FB.GoogleAuthProvider.credential(null, res.accessToken));
      localStorage.setItem('oyunses-had-session', '1');
      await window.native.flushStorage().catch(() => {});
    },
    logout: () => FB.signOut(auth),
    // kullanıcı adı + şifre: Firebase'de "kullaniciadi@kullanici.oyunses.app" adresiyle aynı hesaba bağlanır
    async loginWithPassword(name, pw) { await FB.signInWithEmailAndPassword(auth, userMail(name), pw); },
    hasPassword() { const u = auth.currentUser; return !!(u && u.providerData.some((p) => p.providerId === 'password')); },
    googleEmail() { const u = auth.currentUser; const g = u && u.providerData.find((p) => p.providerId === 'google.com'); return (g && g.email) || ''; },
    async linkPassword(name, pw) { await FB.linkWithCredential(auth.currentUser, FB.EmailAuthProvider.credential(userMail(name), pw)); },
    async unlinkPassword() { await FB.unlink(auth.currentUser, 'password'); },
    async changePassword(pw) { await FB.updatePassword(auth.currentUser, pw); },
    async reauthGoogle() {
      if (window.IS_WEB) { await FB.reauthenticateWithPopup(auth.currentUser, new FB.GoogleAuthProvider()); return; }
      const res = await window.native.googleLogin();
      if (!res.ok) throw new Error(res.error);
      await FB.reauthenticateWithCredential(auth.currentUser, FB.GoogleAuthProvider.credential(null, res.accessToken));
    },
    on(path, cb) { return FB.onValue(r(path), (s) => cb(s.val()), (e) => console.warn('db', path, e.message)); },
    get: (path) => FB.get(r(path)).then((s) => s.val()),
    set: (path, v) => FB.set(r(path), v),
    update: (path, v) => FB.update(r(path), v),
    remove: (path) => FB.remove(r(path)),
    removeOnDisconnect: (path) => FB.onDisconnect(r(path)).remove(),
    setOnDisconnect: (path, v) => FB.onDisconnect(r(path)).set(v),
    push: (path, v) => FB.push(r(path), v),
    onLast(path, n, cb) { return FB.onValue(FB.query(r(path), FB.limitToLast(n)), (s) => cb(s.val()), (e) => console.warn('db', path, e.message)); },
    cancelOnDisconnect: (path) => FB.onDisconnect(r(path)).cancel(),
    onConnected(cb) { return FB.onValue(r('.info/connected'), (s) => cb(!!s.val())); },
  };
}

let actx = null;
function ac() {
  if (!actx) {
    actx = new AudioContext();
    if (S.spkId && actx.setSinkId) actx.setSinkId(S.spkId).catch(() => {});
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function beep(type, force = false) {
  if (type === 'join' || type === 'leave') { if (!S.soundEffects) return; }
  if (type === 'msg' && !S.notifySound && !force) return;
  const seq = { join: [523, 784], leave: [784, 523], on: [660, 880], off: [880, 440], msg: [988, 1319] }[type];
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
    echoCancellation: S.echoCancellation !== false, noiseSuppression: S.noiseSup !== false, autoGainControl: S.autoGainControl !== false,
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
  const sel = $('#micSelect'); sel.innerHTML = '';
  mics.forEach((d, i) => sel.add(new Option(d.label || `Mikrofon ${i + 1}`, d.deviceId)));
  if (S.micId && mics.some((d) => d.deviceId === S.micId)) sel.value = S.micId;
  const ss = $('#spkSelect'); ss.innerHTML = '';
  spks.forEach((d, i) => ss.add(new Option(d.label || `Hoparlör ${i + 1}`, d.deviceId)));
  if (S.spkId && spks.some((d) => d.deviceId === S.spkId)) ss.value = S.spkId;
}

async function switchMic() {
  if (!st.mic) return;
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
  for (const el of document.querySelectorAll('audio, .tile video')) if (el.setSinkId) el.setSinkId(S.spkId || '').catch(() => {});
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
  if (st.speaking.get(id)) { st.speaking.set(id, false); onSpeaking(id, false); }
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

function uidOf(id) {
  if (id === 'me') return st.user && st.user.uid;
  const m = st.members.get(id); return m && m.uid;
}
function onSpeaking(id, sp) {
  const uid = uidOf(id);
  if (uid) document.querySelectorAll(`.chan-user[data-uid="${CSS.escape(uid)}"]`).forEach((el) => el.classList.toggle('speaking', sp));
  renderOverlayNames();
  uiSpeaking(id, sp);
}

// ---------- giriş ----------
async function doPassLogin() {
  const name = $('#loginUser').value.trim().replace(/^@/, '').toLowerCase();
  const pw = $('#loginPass').value;
  if (!UNAME_RE.test(name)) { $('#loginError').textContent = 'Kullanıcı adını kontrol et.'; return; }
  if (!pw) { $('#loginError').textContent = 'Şifreni yaz.'; return; }
  $('#loginError').textContent = 'Giriş yapılıyor…'; $('#passLoginBtn').disabled = true;
  try {
    await Backend.loginWithPassword(name, pw);
    localStorage.setItem('oyunses-had-session', '1');
    localStorage.setItem('oyunses-last-user', name);
    await window.native.flushStorage().catch(() => {});
    $('#loginError').textContent = ''; $('#loginPass').value = '';
  } catch (e) { $('#loginError').textContent = authErr(e); }
  finally { $('#passLoginBtn').disabled = false; }
}

async function doLogin() {
  $('#loginError').textContent = 'Tarayıcında Google hesabını seç…';
  $('#googleBtn').disabled = true;
  try { await Backend.login(); $('#loginError').textContent = ''; }
  catch (e) { $('#loginError').textContent = 'Giriş yapılamadı: ' + e.message; }
  finally { $('#googleBtn').disabled = false; }
}

// Ekranlardan biri mutlaka görünsün: açılış ekranı ancak başka bir ekran gösterilince kapanır
function showScreen(id) {
  for (const x of ['splash', 'login', 'setup', 'app']) $('#' + x).classList.toggle('hidden', x !== id);
}
function splashStatus(text, err, buttons) {
  showScreen('splash');
  $('#splashText').textContent = text || 'Yükleniyor…';
  $('#splashErr').textContent = err || ''; $('#splashErr').classList.toggle('hidden', !err);
  $('#splashBtns').classList.toggle('hidden', !buttons);
}

function onUser(u) {
  if (!u) {
    st.user = null;
    if (localStorage.getItem('oyunses-had-session') && !st.loginShownOnce) {
      $('#loginError').textContent = 'Önceki oturum açılamadı, lütfen bir kez daha giriş yap.';
    }
    st.loginShownOnce = true;
    showScreen('login');
    return;
  }
  st.user = u;
  Backend.update('users/' + u.uid, { name: u.name, photo: u.photo }).catch(() => {});
  splashStatus('Hesabın yükleniyor…');
  ensureAccount().then((ready) => { if (ready) enterApp(); })
    .catch((e) => splashStatus('Bir sorun oluştu', String((e && e.message) || e), true));
}

// veritabanı yanıt vermezse sonsuza kadar beklemesin
function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

// İlk Google girişinden sonra: kullanıcı adı ve şifre belirlenmemişse "hesabını tamamla" ekranı
async function ensureAccount() {
  const cacheKey = 'oyunses-acct-' + st.user.uid;
  const cached = localStorage.getItem(cacheKey);
  let prof = null;
  for (let attempt = 0; !prof; attempt++) {
    try { prof = (await withTimeout(Backend.get('users/' + st.user.uid), 8000)) || {}; }
    catch (e) {
      // daha önce hesabı tamamladıysa bağlantıyı beklemeden uygulamayı aç; veriler bağlanınca gelir
      if (cached) { st.username = cached; return true; }
      splashStatus('Sunucuya bağlanılıyor…', 'Bağlantı kurulamadı. İnternetini kontrol et; antivirüs ya da güvenlik duvarı OyunSes\'i engelliyor olabilir. Otomatik olarak tekrar deneniyor…', true);
      await new Promise((r) => { st.retryNow = r; setTimeout(r, 5000); });
      splashStatus('Tekrar bağlanılıyor…');
    }
  }
  st.username = prof.username || '';
  if (!prof.since) Backend.set(`users/${st.user.uid}/since`, Date.now()).catch(() => {});
  if (st.username && Backend.hasPassword()) {
    localStorage.setItem('oyunses-last-user', st.username);
    localStorage.setItem(cacheKey, st.username);
    return true;
  }
  showSetup();
  return false;
}

function asciiName(t) {
  const m = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
  return String(t).toLocaleLowerCase('tr-TR').replace(/[çğıiöşüâîû]/g, (c) => m[c] || c)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '.').replace(/[^a-z0-9._]/g, '').replace(/\.{2,}/g, '.').replace(/^[._]+|[._]+$/g, '');
}
async function suggestUsername() {
  let base = asciiName(st.user.name).slice(0, 15);
  if (base.length < 3) base = 'oyuncu';
  if (!(await Backend.get('usernames/' + base))) return base;
  for (let i = 0; i < 20; i++) {
    const c = base.slice(0, 15) + Math.floor(10 + Math.random() * 9990);
    if (!(await Backend.get('usernames/' + c))) return c;
  }
  return base + Date.now() % 100000;
}

let unameTimer = null;
function checkUsernameInput(input, hint, allowOwn) {
  clearTimeout(unameTimer);
  const v = input.value.trim().toLowerCase();
  input.value = v.replace(/[^a-z0-9._]/g, '');
  hint.className = 'hint-line';
  if (!UNAME_RE.test(input.value)) { hint.textContent = '3-20 karakter: küçük harf, rakam, nokta, alt çizgi.'; hint.classList.add('bad'); return; }
  hint.textContent = 'Kontrol ediliyor…';
  unameTimer = setTimeout(async () => {
    const owner = await Backend.get('usernames/' + input.value).catch(() => null);
    const ok = !owner || (allowOwn && owner === st.user.uid);
    hint.textContent = ok ? '✔ Bu kullanıcı adı kullanılabilir' : '✖ Bu kullanıcı adı alınmış';
    hint.classList.add(ok ? 'ok' : 'bad');
  }, 350);
}

async function showSetup() {
  showScreen('setup');
  fillAvatar($('#setupAv'), st.user.name, st.user.photo);
  $('#setupError').textContent = '';
  const fixed = !!st.username;
  $('#setupTitle').textContent = fixed ? 'Şifreni belirle' : `Hoş geldin, ${st.user.name.split(' ')[0]}!`;
  $('#setupUser').disabled = fixed;
  $('#setupUser').value = fixed ? st.username : await suggestUsername();
  checkUsernameInput($('#setupUser'), $('#setupUserHint'), true);
  setTimeout(() => (fixed ? $('#setupPass') : $('#setupUser')).focus(), 50);
}

function checkPasswords(a, b) {
  if (a.length < 8) return 'Şifre en az 8 karakter olmalı.';
  if (a !== b) return 'Şifreler aynı değil.';
  return '';
}

async function saveSetup() {
  const name = $('#setupUser').value.trim().toLowerCase();
  const pw = $('#setupPass').value, pw2 = $('#setupPass2').value;
  const err = !UNAME_RE.test(name) ? 'Kullanıcı adını kontrol et.' : checkPasswords(pw, pw2);
  if (err) { $('#setupError').textContent = err; return; }
  $('#setupBtn').disabled = true; $('#setupError').textContent = 'Hesabın hazırlanıyor…';
  const uid = st.user.uid;
  let claimed = false;
  try {
    const owner = await Backend.get('usernames/' + name);
    if (owner && owner !== uid) throw { code: 'auth/email-already-in-use' };
    if (!owner) { await Backend.set('usernames/' + name, uid); claimed = true; }
    if (Backend.hasPassword()) { await Backend.unlinkPassword(); }
    await Backend.linkPassword(name, pw);
    if (st.username && st.username !== name) await Backend.remove('usernames/' + st.username).catch(() => {});
    await Backend.update('users/' + uid, { username: name });
    st.username = name;
    localStorage.setItem('oyunses-last-user', name);
    localStorage.setItem('oyunses-acct-' + uid, name);
    await window.native.flushStorage().catch(() => {});
    $('#setupPass').value = $('#setupPass2').value = '';
    $('#setup').classList.add('hidden');
    enterApp();
    toast(`Hesabın hazır! Artık @${name} ve şifrenle de girebilirsin ✔`, 6000);
  } catch (e) {
    if (claimed) await Backend.remove('usernames/' + name).catch(() => {});
    $('#setupError').textContent = e.message && !e.code ? 'Kaydedilemedi: ' + e.message : authErr(e);
  } finally { $('#setupBtn').disabled = false; }
}

function enterApp() {
  if (st.entered) return;
  st.entered = true;
  const u = st.user;
  showScreen('app');
  $('#meName').textContent = u.name;
  fillAvatar($('#meAvatar'), u.name, u.photo);
  if (!st.ov) openOverlay();
  registerHotkeys();
  ensurePeer();
  watchServers();
  startSocial();
  chatInit();
  renderAll();
  afterUpdateResume();
  renderMe();
}

function afterUpdateResume() {
  const from = localStorage.getItem('oyunses-updated-from');
  if (from !== null && st.version && from !== st.version) toast(`OyunSes ${st.version} sürümüne güncellendi ✔`, 5000);
  localStorage.removeItem('oyunses-updated-from');
  const r = safeParse(localStorage.getItem('oyunses-resume'));
  localStorage.removeItem('oyunses-resume');
  if (r.sid && r.cid && Date.now() - r.at < 3 * 60 * 1000) {
    // sunucu bilgisi gelince kanala geri gir
    const tryJoin = (n) => {
      if (st.servers[r.sid] && st.servers[r.sid].channels && st.servers[r.sid].channels[r.cid]) { selectServer(r.sid); joinVoice(r.sid, r.cid); }
      else if (n > 0) setTimeout(() => tryJoin(n - 1), 500);
    };
    tryJoin(20);
  }
}

async function logout() {
  if (!confirm('Çıkış yapılsın mı?')) return;
  localStorage.removeItem('oyunses-had-session');
  await Backend.set('status/' + st.user.uid, { online: false, last: Date.now() }).catch(() => {});
  await leaveVoice();
  try { await Backend.logout(); } catch {}
  location.reload();
}

// ---------- sunucular ----------
function watchServers() {
  Backend.on('userServers/' + st.user.uid, (val) => {
    const ids = Object.keys(val || {});
    st.serverIds = ids;
    for (const sid of Object.keys(st.serverUnsubs)) {
      if (!ids.includes(sid)) { st.serverUnsubs[sid](); delete st.serverUnsubs[sid]; delete st.servers[sid]; }
    }
    for (const sid of ids) {
      if (st.serverUnsubs[sid]) continue;
      st.serverUnsubs[sid] = Backend.on('servers/' + sid, (srv) => {
        const firstLoad = !st.servers[sid];
        if (!srv) { delete st.servers[sid]; } else st.servers[sid] = srv;
        if (firstLoad && srv && st.sid === sid && !CH.cid) chatOnServerSelected(sid);
        if (!st.sid && srv && (S.lastServer === sid || !(st.serverIds || []).includes(S.lastServer))) selectServer(sid);
        else if (st.sid === sid && !srv) selectServer(Object.keys(st.servers)[0] || null);
        renderServers(); renderChannels(); renderMemberPanel();
      });
    }
    if (!ids.length) selectServer(null);
    renderServers();
  });
}

function selectServer(sid) {
  if (sid) setView('server');
  if (st.sid === sid && sid) return;
  if (st.presenceUnsub) { st.presenceUnsub(); st.presenceUnsub = null; }
  st.sid = sid; st.presence = {};
  if (sid) {
    S.lastServer = sid; save();
    st.presenceUnsub = Backend.on('presence/' + sid, (val) => { st.presence = val || {}; renderChannels(); renderMemberPanel(); });
    chatOnServerSelected(sid);
  }
  renderServers(); renderChannels(); renderMemberPanel();
}

function renderServers() {
  const box = $('#serverList'); box.innerHTML = '';
  const list = Object.entries(st.servers).sort((a, b) => (a[1].created || 0) - (b[1].created || 0));
  for (const [sid, srv] of list) {
    const b = document.createElement('button');
    b.className = 'rail-btn' + (sid === st.sid && st.view === 'server' ? ' sel' : '');
    b.textContent = (srv.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
    b.title = srv.name + ' (sağ tık: sunucudan ayrıl)';
    b.onclick = () => selectServer(sid);
    b.oncontextmenu = (e) => { e.preventDefault(); leaveServer(sid); };
    chatDecorateServer(b, sid);
    box.append(b);
  }
}

async function createServer() {
  const name = $('#newServerName').value.trim();
  if (!name) { $('#serverError').textContent = 'Sunucuya bir ad ver.'; return; }
  const sid = makeCode(8);
  const uid = st.user.uid;
  try {
    await Backend.set('servers/' + sid, {
      name: name.slice(0, 30), owner: uid, created: Date.now(),
      members: { [uid]: true },
      about: ($('#newServerAbout').value.trim() || defaultAbout(name.slice(0, 30))).slice(0, 500),
      tpl: TPL_VERSION,
      ...serverTemplate(),
    });
    $('#newServerAbout').value = '';
    await Backend.set(`userServers/${uid}/${sid}`, true);
    $('#serverModal').classList.add('hidden'); $('#newServerName').value = '';
    S.lastServer = sid; st.sid = null; selectServer(sid);
    toast('Sunucu kuruldu. Arkadaşlarını çağırmak için sunucu adına tıkla → İnsanları davet et', 6000);
  } catch (e) { $('#serverError').textContent = 'Oluşturulamadı: ' + e.message; }
}

async function joinServer() {
  const code = $('#joinCode').value.trim().toUpperCase();
  if (code.length !== 8) { $('#serverError').textContent = 'Davet kodu 8 karakter.'; return; }
  const uid = st.user.uid;
  try {
    await Backend.set(`servers/${code}/members/${uid}`, true);
    await Backend.set(`userServers/${uid}/${code}`, true);
    $('#serverModal').classList.add('hidden'); $('#joinCode').value = '';
    S.lastServer = code; st.sid = null; selectServer(code);
    setTimeout(() => announceJoin(code), 800);
  } catch { $('#serverError').textContent = 'Bu kodla bir sunucu bulunamadı. Kodu kontrol et.'; }
}

async function leaveServer(sid) {
  const srv = st.servers[sid]; if (!srv) return;
  if (!confirm(`"${srv.name}" sunucusundan ayrılmak istiyor musun? Davet koduyla tekrar katılabilirsin.`)) return;
  if (st.voice && st.voice.sid === sid) await leaveVoice();
  const uid = st.user.uid;
  await Backend.remove(`userServers/${uid}/${sid}`).catch(() => {});
  await Backend.remove(`servers/${sid}/members/${uid}`).catch(() => {});
  if (st.sid === sid) { st.sid = null; selectServer(Object.keys(st.servers).find((x) => x !== sid) || null); }
}

async function addChannel() {
  const name = $('#newChannelName').value.trim();
  if (!name || !st.sid) return;
  const srv = st.servers[st.sid];
  const order = Object.keys((srv && srv.channels) || {}).length;
  const cid = 'c' + makeCode(6).toLowerCase();
  try {
    await Backend.set(`servers/${st.sid}/channels/${cid}`, { name: name.slice(0, 24), order });
    $('#channelModal').classList.add('hidden'); $('#newChannelName').value = '';
  } catch (e) { toast('Kanal eklenemedi: ' + e.message); }
}

async function deleteChannel(cid) {
  const srv = st.servers[st.sid]; if (!srv) return;
  const ch = srv.channels && srv.channels[cid]; if (!ch) return;
  if (!confirm(`"${ch.name}" kanalı silinsin mi?`)) return;
  if (st.voice && st.voice.sid === st.sid && st.voice.cid === cid) await leaveVoice();
  await Backend.remove(`servers/${st.sid}/channels/${cid}`).catch((e) => toast(e.message));
}

function renderChannels() {
  if (st.sid && typeof ensureServerTemplate === 'function') ensureServerTemplate(st.sid);
  const srv = st.sid && st.servers[st.sid];
  $('#serverName').textContent = srv ? srv.name : 'Sunucu yok';
  $('#inviteBox').classList.toggle('hidden', !srv);
  $('#inviteCode').textContent = st.sid || '';
  $('#addChannelBtn').classList.toggle('hidden', !srv);
  $('#noServer').classList.toggle('hidden', !!srv || Object.keys(st.servers).length > 0);
  const box = $('#channelList'); box.innerHTML = '';
  if (!srv) return;
  renderChannelList(srv, box); // chat.js: kategoriler + yazı ve ses kanalları
}

// tek bir ses kanalı satırı (içindeki kişilerle birlikte)
function voiceChannelEl(cid, ch, srv) {
  {
    const inThis = st.voice && st.voice.sid === st.sid && st.voice.cid === cid;
    const wrap = document.createElement('div'); wrap.className = 'chan' + (inThis ? ' active' : '');
    const row = document.createElement('div'); row.className = 'chan-row';
    row.innerHTML = '<span>🔊</span><span class="cname"></span>';
    row.querySelector('.cname').textContent = ch.name;
    if (srv.owner === st.user.uid) {
      const del = document.createElement('button'); del.className = 'del'; del.textContent = '✕'; del.title = 'Kanalı sil';
      del.onclick = (e) => { e.stopPropagation(); deleteChannel(cid); };
      row.append(del);
      row.oncontextmenu = (e) => { e.preventDefault(); channelMenu(cid, e); };
    }
    row.onclick = () => { joinVoice(st.sid, cid); chatShowStage(); };
    wrap.append(row);
    const users = Object.entries((st.presence && st.presence[cid]) || {});
    for (const [uid, p] of users) {
      const u = document.createElement('div'); u.className = 'chan-user'; u.dataset.uid = uid;
      const isMe = uid === st.user.uid;
      const m = !isMe && inThis ? [...st.members.values()].find((x) => x.uid === uid) : null;
      const speakId = isMe ? 'me' : m && m.id;
      if (speakId && st.speaking.get(speakId)) u.classList.add('speaking');
      const av = document.createElement('div'); av.className = 'avatar'; fillAvatar(av, p.name || '?', p.photo);
      const nm = document.createElement('div'); nm.className = 'name'; nm.textContent = p.name || '?';
      const fl = document.createElement('div'); fl.className = 'flags';
      let f = '';
      if (m && m.streams.screen) f += '<span class="badge">CANLI</span> ';
      if (m && m.streams.camera) f += '📷 ';
      if (isMe && st.screen) f += '<span class="badge">CANLI</span> ';
      f += p.deaf ? '🔇' : p.muted ? '🚫🎤' : '';
      fl.innerHTML = f;
      u.append(av, nm, fl);
      if (!m) u.oncontextmenu = (e) => { e.preventDefault(); showUserMenu(uid, e); };
      if (m) {
        u.oncontextmenu = (e) => { e.preventDefault(); showUserMenu(uid, e); };
        const vol = document.createElement('input');
        vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = Math.round(m.volume * 100); vol.className = 'vol';
        vol.oninput = () => { m.volume = vol.value / 100; applyMemberVolume(m); };
        vol.onclick = (e) => e.stopPropagation();
        u.append(vol);
        u.title = 'Ses seviyesi için tıkla';
        u.onclick = () => u.classList.toggle('showvol');
      }
      wrap.append(u);
    }
    return wrap;
  }
}

// ---------- PeerJS ----------
function setConn(state) {
  const d = $('#connDot'); d.className = 'dot ' + state;
  d.title = { ok: 'Bağlı', wait: 'Bağlanıyor…', bad: 'Bağlantı yok' }[state];
}

function ensurePeer() {
  if (st.peerReady) return st.peerReady;
  st.peerReady = new Promise((resolve) => {
    const opts = { config: ICE, debug: 1, ...safeParse(localStorage.getItem('oyunses-server')) };
    const peer = new Peer('os-' + makeCode(12).toLowerCase(), opts);
    st.peer = peer;
    peer.on('open', (id) => { st.myPeerId = id; setConn('ok'); resolve(id); });
    peer.on('connection', (conn) => {
      if (!st.voice) { conn.on('open', () => conn.close()); return; }
      setupConn(conn);
    });
    peer.on('call', (call) => { if (!st.voice) { call.close(); return; } onCall(call); });
    peer.on('disconnected', () => {
      setConn('wait');
      setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch {} }, 2000);
    });
    peer.on('error', (err) => {
      console.warn('peer error', err.type, err.message);
      if (err.type === 'unavailable-id') { peer.destroy(); st.peerReady = null; ensurePeer().then(resolve); return; }
      if (err.type === 'peer-unavailable') return;
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) { setConn('bad'); return; }
    });
  });
  return st.peerReady;
}

// ---------- ses kanalı ----------
// ses odası: sunucu kanalı ({kind:'server', sid, cid}) ya da iki kişilik arama ({kind:'dm', dm, other})
function roomPath(v) { return v.kind === 'dm' ? `dmcall/${v.dm}` : `presence/${v.sid}/${v.cid}`; }
function sameRoom(a, b) { return !!a && !!b && roomPath(a) === roomPath(b); }

async function joinVoice(sid, cid) {
  if (st.call) { if (!confirm('Aramadan çıkıp bu kanala girmek istiyor musun?')) return; await endCall('hangup'); }
  return joinRoom({ kind: 'server', sid, cid });
}

async function joinRoom(room) {
  if (sameRoom(st.voice, room)) return;
  if (st.joining) return;
  st.joining = true;
  try {
    if (st.voice) await leaveVoice(true);
    if (!st.mic) { st.mic = await getMic(); watchLevel('me', st.mic); applyAudioState(false); }
    await ensurePeer();
    st.voice = room;
    const path = `${roomPath(room)}/${st.user.uid}`;
    await Backend.removeOnDisconnect(path);
    await Backend.set(path, { name: myName(), photo: st.user.photo || '', peerId: st.myPeerId, muted: st.muted || st.deaf, deaf: st.deaf, at: Date.now() });
    st.voiceUnsub = Backend.on(roomPath(room), (val) => { st.voicePresence = val || {}; syncVoicePeers(); });
    beep('join');
    $('#chatLog').innerHTML = '';
    if (!st.ovVisible) toggleOverlay(true);
  } catch (e) {
    toast('Kanala girilemedi: ' + e.message);
    st.voice = null;
  } finally { st.joining = false; }
  renderAll();
}

async function leaveVoice(switching) {
  if (!st.voice) return;
  if (st.voice.kind === 'dm' && st.call && !switching) return endCall('hangup');
  const room = st.voice;
  if (typeof vinvCancelAll === 'function') vinvCancelAll();
  if (typeof rcEndAll === 'function') rcEndAll();
  if (st.voiceUnsub) { st.voiceUnsub(); st.voiceUnsub = null; }
  broadcast({ t: 'bye' });
  stopShare('screen'); stopShare('camera');
  for (const id of [...st.members.keys()]) leaveMember(id, true);
  st.voice = null; st.voicePresence = {};
  const path = `${roomPath(room)}/${st.user.uid}`;
  Backend.cancelOnDisconnect(path).catch(() => {});
  await Backend.remove(path).catch(() => {});
  if (!switching) {
    beep('leave');
    if (st.mic) { st.mic.getTracks().forEach((t) => t.stop()); st.mic = null; unwatch('me'); }
  }
  renderAll();
}

// kim kimi arar: iki kişiden kimliği büyük olan bağlantıyı başlatır (çift bağlantı olmasın)
function syncVoicePeers() {
  if (!st.voice) return;
  if (st.voice.kind === 'dm' && st.call) {
    const otherIn = !!st.voicePresence[st.call.other];
    if (otherIn && !st.call.connectedAt) {
      st.call.connectedAt = Date.now(); clearTimeout(st.call.timer); stopRing();
      if (st.call.dir === 'out') Backend.remove(`ring/${st.call.other}/${st.user.uid}`).catch(() => {});
      renderAll();
    } else if (!otherIn && st.call.connectedAt) { endCall('hangup'); return; }
  }
  const want = new Map();
  for (const [uid, p] of Object.entries(st.voicePresence)) {
    if (uid === st.user.uid || !p || !p.peerId) continue;
    want.set(p.peerId, { uid, ...p });
  }
  for (const [pid, p] of want) {
    const m = member(pid); m.uid = p.uid;
    if (!m.ready) { m.name = p.name || m.name; m.photo = p.photo || ''; }
    m.muted = !!p.muted; m.deaf = !!p.deaf;
    if (!m.conn && st.myPeerId > pid) connectTo(pid);
  }
  const now = Date.now();
  for (const [pid, m] of [...st.members]) {
    if (!want.has(pid) && now - m.created > 8000) leaveMember(pid);
  }
  renderChannels(); renderOverlayNames();
}

// ---------- üyeler ----------
function member(id) {
  let m = st.members.get(id);
  if (!m) {
    m = { id, uid: null, name: '…', photo: '', ready: false, muted: false, deaf: false, conn: null, voice: null, calls: {}, out: {}, streams: {}, audio: null, volume: 1, created: Date.now() };
    st.members.set(id, m);
  }
  return m;
}

function applyMemberVolume(m) {
  if (m.audio) m.audio.volume = m.volume;
  document.querySelectorAll(`.tile[data-owner="${CSS.escape(m.id)}"] video`).forEach((v) => { v.volume = m.volume; });
}

function leaveMember(id, silent) {
  const m = st.members.get(id); if (!m) return;
  rcOnMemberGone(id);
  st.members.delete(id);
  try { m.voice && m.voice.close(); } catch {}
  for (const c of [...Object.values(m.calls), ...Object.values(m.out)]) { try { c.close(); } catch {} }
  try { m.conn && m.conn.close(); } catch {}
  if (m.audio) { m.audio.srcObject = null; m.audio.remove(); }
  unwatch(id); st.speaking.delete(id);
  pipStreamGone(id);
  if (m.ready && !silent) { beep('leave'); sysChat(`${m.name} ayrıldı`); }
  if (!silent) renderAll();
}

function renderAll() {
  document.body.classList.toggle('novoice', !st.voice);
  const isDm = st.voice && st.voice.kind === 'dm';
  const srv = st.voice && !isDm && st.servers[st.voice.sid];
  const ch = srv && srv.channels && srv.channels[st.voice.cid];
  $('#voiceBar').classList.toggle('hidden', !st.voice);
  $('#vbChannel').textContent = isDm ? `📞 ${uname(st.voice.other)}` + (st.call && !st.call.connectedAt ? ' — aranıyor…' : '') : ch ? `${ch.name} / ${srv.name}` : '';
  $('#chanTitle').textContent = isDm ? `📞 ${uname(st.voice.other)} ile arama` + (st.call && !st.call.connectedAt ? ' — çalıyor…' : '') : ch ? '🔊 ' + ch.name : 'OyunSes';
  $('#vbChannel').onclick = isDm ? () => setView('call') : () => { if (!st.voice) return; if (st.sid !== st.voice.sid) selectServer(st.voice.sid); chatShowStage(); };
  if (st.view === 'server' && document.body.classList.contains('text-mode') && CH.cid && st.servers[CH.sid] && st.servers[CH.sid].channels[CH.cid]) $('#chanTitle').textContent = '# ' + st.servers[CH.sid].channels[CH.cid].name;
  $('#emptyText').textContent = isDm ? (st.call && st.call.connectedAt ? `${uname(st.voice.other)} ile konuşuyorsun.` : `${uname(st.voice.other)} aranıyor…`) : st.voice ? 'Sesli sohbettesin.' : 'Soldan bir ses kanalına tıkla, sese gir.';
  $('#meStatus').textContent = st.deaf ? 'Ses kapalı' : st.muted ? 'Mikrofon kapalı' : st.voice ? (isDm ? 'Aramada' : 'Seste') : ({ dnd: 'Rahatsız etmeyin', invisible: 'Görünmez' }[st.mode] || 'Çevrimiçi');
  renderChannels(); renderTiles(); renderOverlay(); updateButtons();
  uiRenderVoice(); uiRenderCallBanner();
}

// ---------- bağlantılar ----------
function connectTo(id) {
  if (id === st.myPeerId || !st.peer) return;
  const m = member(id);
  if (m.conn && m.conn.open) return;
  const conn = st.peer.connect(id, { reliable: true });
  setupConn(conn);
  const call = st.peer.call(id, st.mic, { metadata: { kind: 'voice' } });
  if (call) bindCall(m, call, 'voice');
}

function setupConn(conn) {
  const m = member(conn.peer);
  m.conn = conn;
  conn.on('open', () => {
    m.lastSeen = Date.now();
    send(conn, { t: 'hello', uid: st.user.uid, name: myName(), photo: st.user.photo || '', muted: st.muted || st.deaf, deaf: st.deaf });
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
      m.ready = true; m.uid = String(d.uid || m.uid || ''); m.name = String(d.name || 'Misafir').slice(0, 32);
      m.photo = String(d.photo || ''); m.muted = !!d.muted; m.deaf = !!d.deaf;
      if (first) {
        beep('join'); sysChat(`${m.name} kanala girdi`);
        if (st.screen) sendStream(m.id, 'screen');
        if (st.cam) sendStream(m.id, 'camera');
        if (st.pip.src && st.pip.src.type !== 'stream' && $('#pipSync').checked) {
          send(m.conn, { t: 'pip', action: 'load', src: pipShareable(st.pip.src), time: pipCurrentTime() });
          setTimeout(() => send(m.conn, { t: 'pip', action: st.pip.playing ? 'play' : 'pause', time: pipCurrentTime() }), 1500);
        }
      }
      renderAll(); break;
    }
    case 'state':
      m.muted = !!d.muted; m.deaf = !!d.deaf; renderChannels(); renderOverlayNames(); uiRenderVoice(); break;
    case 'stream-end': {
      const c = m.calls[d.kind]; if (c) { try { c.close(); } catch {} }
      delete m.calls[d.kind]; delete m.streams[d.kind];
      if (d.kind === 'screen') { m.rcAvail = false; if (RCS.out && RCS.out.id === m.id) RCS.out = null; }
      pipStreamGone(m.id, d.kind);
      renderAll(); break;
    }
    case 'chat': {
      const text = String(d.text || '').slice(0, 300);
      addChat(m.name, text); ovNote(`${m.name}: ${text}`); break;
    }
    case 'pip': onPipRemote(m, d); break;
    case 'sb': sbOnRemote(m, d); break;
    case 'rc-req': case 'rc-ok': case 'rc-no': case 'rc-end': case 'rc-in': rcOnData(m, d); break;
  }
}

// bağlantı kontrolü: 2 sn'de bir sinyal; 12 sn ses gelmeyen kişi düşmüş sayılır
setInterval(() => {
  if (!st.voice) return;
  broadcast({ t: 'ping' });
  const now = Date.now();
  for (const m of [...st.members.values()]) if (m.lastSeen && now - m.lastSeen > 12000) leaveMember(m.id);
}, 2000);

function onCall(call) {
  const kind = (call.metadata && call.metadata.kind) || 'voice';
  const m = member(call.peer);
  if (kind === 'voice') call.answer(st.mic); else call.answer();
  if (kind === 'screen') m.rcAvail = !!(call.metadata && call.metadata.rc);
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
      if (kind === 'screen') { m.rcAvail = false; if (RCS.out && RCS.out.id === m.id) RCS.out = null; }
      pipStreamGone(m.id, kind);
      renderAll();
    }
  });
  call.on('error', (e) => console.warn('call error', e));
}

function attachAudio(m, stream) {
  if (m.audio && m.audio.srcObject === stream) return;
  if (!m.audio) { m.audio = document.createElement('audio'); m.audio.autoplay = true; document.body.appendChild(m.audio); }
  m.audio.srcObject = stream;
  m.audio.muted = st.deaf || !!m.localMute; m.audio.volume = m.volume;
  if (S.spkId && m.audio.setSinkId) m.audio.setSinkId(S.spkId).catch(() => {});
  m.audio.play().catch(() => {});
  watchLevel(m.id, stream);
}

// ---------- ses aç/kapa ----------
function toggleMute() {
  if (st.deaf) { st.deaf = false; st.muted = false; } else st.muted = !st.muted;
  applyAudioState(true); save();
}
function toggleDeaf() { st.deaf = !st.deaf; applyAudioState(true); }
function applyAudioState(withBeep) {
  const micOn = !st.muted && !st.deaf;
  if (st.mic) st.mic.getAudioTracks().forEach((t) => { t.enabled = micOn; });
  for (const m of st.members.values()) if (m.audio) m.audio.muted = st.deaf || !!m.localMute;
  document.querySelectorAll('.tile video').forEach((v) => { if (v.dataset.owner !== 'me') v.muted = st.deaf; });
  if (withBeep) beep(micOn ? 'on' : 'off');
  broadcast({ t: 'state', muted: !micOn, deaf: st.deaf });
  if (st.voice && st.user) {
    Backend.update(`${roomPath(st.voice)}/${st.user.uid}`, { muted: !micOn, deaf: st.deaf }).catch(() => {});
  }
  $('#meStatus').textContent = st.deaf ? 'Ses kapalı' : st.muted ? 'Mikrofon kapalı' : st.voice ? 'Seste' : 'Çevrimiçi';
  updateButtons(); renderOverlayNames();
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
    // Birlikte İzle: film veya YouTube'u köşedeki küçük pencerede aç (ses kanalındakilerle eşzamanlı)
    $('#pickWatch').classList.toggle('on', !!st.pip.src);
    $('#pickWatch').onclick = () => { $('#picker').classList.add('hidden'); resolve(null); openPipModal(); };
    $('#pickNote').classList.toggle('hidden', !!st.voice);
    $('#pickNote').textContent = 'Ekranını paylaşmak için önce bir ses kanalına gir ya da arama başlat. Birlikte İzle tek başına da çalışır.';
    document.querySelectorAll('#picker .modal-foot label, #shareQuality').forEach((e) => e.classList.toggle('hidden', !st.voice));
    $('#pickerCancel').onclick = () => { $('#picker').classList.add('hidden'); resolve(null); };
    $('#picker').classList.remove('hidden');
  });
}

async function toggleScreen() {
  if (st.screen) return stopShare('screen');
  if (window.IS_WEB) return webShareScreen();
  let list = [];
  if (st.voice) { try { list = await window.native.getSources(); } catch { toast('Ekran listesi alınamadı.'); } }
  if (S.shareQuality && SHARE_Q[S.shareQuality]) $('#shareQuality').value = S.shareQuality;
  const src = await pickSource(list);
  if (!src) return;
  st.screenMeta = { full: /^screen:/.test(src.id), displayId: src.displayId || '' };
  const q = SHARE_Q[$('#shareQuality').value] || SHARE_Q['720-60'];
  S.shareQuality = $('#shareQuality').value; save();
  st.shareQ = q;
  const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src.id, maxWidth: q.w, maxHeight: q.h, maxFrameRate: q.fps, minFrameRate: Math.min(30, q.fps) } };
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

// tarayıcıda ekran paylaşımı: tarayıcının kendi seçim penceresi (telefonlarda yok)
async function webShareScreen() {
  if (!st.voice) return toast('Önce bir ses kanalına gir.');
  if (window.IS_MOBILE || !navigator.mediaDevices.getDisplayMedia) return toast('Telefonda ekran paylaşılamaz. Başkalarının paylaştığı ekranı izleyebilirsin.');
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }); }
  catch (e) { if (e && e.name !== 'NotAllowedError') toast('Ekran paylaşılamadı: ' + e.message); return; }
  st.screenMeta = { full: false, displayId: '' };
  st.shareQ = SHARE_Q['720-60'];
  st.screen = stream;
  const vt = stream.getVideoTracks()[0];
  if (vt) { vt.contentHint = 'motion'; vt.onended = () => stopShare('screen'); }
  for (const m of readyMembers()) sendStream(m.id, 'screen');
  renderAll();
}

async function toggleCam() {
  if (st.cam) return stopShare('camera');
  if (!st.voice) return toast('Önce bir ses kanalına gir.');
  try {
    st.cam = await fxOpenCamera();
  } catch { return toast('Kamera açılamadı.'); }
  for (const m of readyMembers()) sendStream(m.id, 'camera');
  renderAll();
}

// ekran paylaşım kalitesi: çözünürlük, kare hızı ve gönderim hızı (bit/sn)
const SHARE_Q = {
  '1080-60': { w: 1920, h: 1080, fps: 60, bps: 8000000 },
  '720-60': { w: 1280, h: 720, fps: 60, bps: 5000000 },
  '1080-30': { w: 1920, h: 1080, fps: 30, bps: 5000000 },
  '720-30': { w: 1280, h: 720, fps: 30, bps: 3000000 },
  '480-30': { w: 854, h: 480, fps: 30, bps: 1500000 },
};

// WebRTC varsayılan olarak ekranı düşük hızda gönderir; 60 FPS için sınırları yükselt
function tuneSender(call, kind) {
  const pc = call && call.peerConnection; if (!pc) return;
  const q = kind === 'screen' ? (st.shareQ || SHARE_Q['720-60']) : { fps: 24, bps: 800000 };
  const apply = () => {
    for (const sender of pc.getSenders()) {
      if (!sender.track || sender.track.kind !== 'video') continue;
      const p = sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = q.bps;
      p.encodings[0].maxFramerate = q.fps;
      p.degradationPreference = kind === 'screen' && q.fps >= 60 ? 'maintain-framerate' : 'balanced';
      sender.setParameters(p).catch(() => {});
    }
  };
  apply();
  pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'connected') apply(); });
  setTimeout(apply, 1500); setTimeout(apply, 5000);
}

function sendStream(id, kind) {
  const s = kind === 'screen' ? st.screen : st.cam;
  if (!s || !st.peer) return;
  const m = member(id);
  if (m.out[kind]) { try { m.out[kind].close(); } catch {} }
  m.out[kind] = st.peer.call(id, s, { metadata: { kind, rc: kind === 'screen' && !!(st.screenMeta && st.screenMeta.full) } });
  tuneSender(m.out[kind], kind);
}

// tam ekran: düğme, çift tıklama, Esc ile çıkış
function toggleFullscreen(el) {
  if (!el) return;
  // tarayıcıya göre tam ekran: standart, eski Safari (iPad) ve iPhone (sadece videonun kendisi tam ekran olabilir)
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (fsEl) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (el.classList.contains('css-full')) { el.classList.remove('css-full'); return; }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req) {
    try { const p = req.call(el); if (p && p.catch) p.catch(() => cssFull(el)); } catch { cssFull(el); }
    return;
  }
  const v = el.tagName === 'VIDEO' ? el : el.querySelector('video');
  if (v && v.srcObject && v.webkitEnterFullscreen) { try { v.webkitEnterFullscreen(); return; } catch {} }
  cssFull(el);
}
// tam ekran desteklenmiyorsa kartı sayfa içinde ekranı kaplayacak şekilde büyüt (tekrar dokununca küçülür)
function cssFull(el) {
  document.querySelectorAll('.css-full').forEach((x) => x.classList.remove('css-full'));
  el.classList.add('css-full');
}

function stopShare(kind) {
  const s = kind === 'screen' ? st.screen : st.cam;
  if (!s) return;
  if (s.stopFx) s.stopFx(); else s.getTracks().forEach((t) => t.stop());
  if (kind === 'screen') { st.screen = null; if (RCS.in) rcEndIn('share'); } else st.cam = null;
  for (const m of st.members.values()) {
    if (m.out[kind]) { try { m.out[kind].close(); } catch {} delete m.out[kind]; }
  }
  broadcast({ t: 'stream-end', kind });
  pipStreamGone('me', kind);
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
  for (const m of readyMembers()) {
    if (m.noVideo) continue;
    for (const k of ['screen']) {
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
      el.querySelector('[data-a=full]').onclick = (e) => { e.stopPropagation(); toggleFullscreen(el); };
      el.ondblclick = () => toggleFullscreen(el);
      el.title = 'Tam ekran için çift tıkla';
      rcBindTile(el);
      el.querySelector('[data-a=ov]').onclick = () => {
        const cur = st.pip.src;
        if (cur && cur.type === 'stream' && cur.owner === owner && cur.kind === kind) pipClose();
        else pipSetSource({ type: 'stream', owner, kind, label: el.querySelector('.label').textContent });
        renderTiles();
      };
      box.append(el);
    }
    const v = el.querySelector('video');
    v.dataset.owner = it.owner;
    if (v.srcObject !== it.stream) { v.srcObject = it.stream; if (S.spkId && v.setSinkId) v.setSinkId(S.spkId).catch(() => {}); }
    v.muted = it.owner === 'me' || st.deaf;
    el.classList.toggle('mirror', it.owner === 'me' && it.kind === 'camera' && S.mirrorCam);
    if (it.m) v.volume = it.m.volume;
    el.querySelector('.label').textContent = it.label;
    const ovOn = st.pip.src && st.pip.src.type === 'stream' && st.pip.src.owner === it.owner && st.pip.src.kind === it.kind;
    const b = el.querySelector('[data-a=ov]'); b.classList.toggle('on', !!ovOn); b.textContent = ovOn ? 'Köşeden kaldır' : '🎬 Köşede izle';
    rcTileButton(el, it);
  }
  for (const c of [...box.children]) if (!keep.has(c.dataset.key)) { const v = c.querySelector('video'); if (v) v.srcObject = null; c.remove(); }
  $('#emptyStage').classList.toggle('hidden', items.length > 0 || !!st.voice);
  $('#tiles').classList.toggle('hidden', !items.length);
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
.av{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;box-shadow:0 0 0 2px transparent;overflow:hidden}
.av img{width:100%;height:100%;object-fit:cover}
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
  if (window.IS_WEB) return; // tarayıcıda oyun üstü pencere yok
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
  if (S.ovNames === 'none' || !st.voice || !st.user) return;
  const rows = [{ id: 'me', name: myName(), photo: st.user.photo, muted: st.muted || st.deaf, deaf: st.deaf }, ...readyMembers()];
  for (const r of rows) {
    const sp = !!st.speaking.get(r.id);
    if (S.ovNames === 'speaking' && !sp) continue;
    const u = d.createElement('div'); u.className = 'u' + (sp ? ' sp' : '');
    const av = d.createElement('div'); av.className = 'av'; fillAvatar(av, r.name, r.photo);
    const n = d.createElement('span'); n.textContent = r.name + (r.deaf ? '  🔇' : r.muted ? '  🚫🎤' : '');
    u.append(av, n); box.append(u);
  }
}

function renderOverlay() {
  const d = ovDoc(); if (!d || !d.getElementById('live')) return;
  renderOverlayNames();
  const live = d.getElementById('live'), movie = d.getElementById('movie'), vbox = d.getElementById('vbox');
  const stream = null; // video artık ayrı "ekran içinde ekran" penceresinde
  if (live.srcObject !== stream) live.srcObject = stream;

  live.classList.toggle('on', !!stream);
  const showMovie = false;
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
  window.native.pip('edit', st.ovEdit);
  const pd = pipDoc(); if (pd) pd.body.classList.toggle('edit', st.ovEdit);
  if (st.ovEdit && st.pip.src && !st.pip.visible) pipShow(true);
  if ($('#pipEditBtn')) $('#pipEditBtn').classList.toggle('on', st.ovEdit);
  updateButtons();
}

// ---------- ekran içinde ekran (EiE) ----------
// Ayrı, her zaman üstte duran, tıklanmayan video penceresi. Kaynak: YouTube, dosya ya da arkadaşın ekranı.
const PIP_HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>OyunSes EiE</title><style>
html,body{margin:0;height:100%;background:#000;overflow:hidden;user-select:none;font-family:"Segoe UI",sans-serif}
#v,#yt{position:absolute;inset:0;width:100%;height:100%;border:0;display:none;background:#000;object-fit:contain}
#v.on,#yt.on{display:block}
#yt{pointer-events:none}
#msg{position:absolute;inset:0;display:none;align-items:center;justify-content:center;color:#bbb;font-size:13px;text-align:center;padding:12px}
#bar{display:none;position:absolute;left:0;right:0;top:0;height:30px;background:rgba(88,101,242,.92);color:#fff;font-size:12px;align-items:center;justify-content:center;-webkit-app-region:drag;cursor:move;z-index:3}
body.edit #bar{display:flex}
body.edit{box-shadow:inset 0 0 0 3px #5865f2}
#corner{display:none;position:absolute;right:0;bottom:0;width:18px;height:18px;background:linear-gradient(135deg,transparent 50%,#5865f2 50%);z-index:3}
body.edit #corner{display:block}
</style></head><body><video id="v" playsinline></video><iframe id="yt" allow="autoplay; encrypted-media"></iframe><div id="msg"></div>
<div id="bar">✋ Buradan sürükle · kenar/köşeden boyutlandır · bitince Ctrl+Shift+E</div><div id="corner"></div></body></html>`;

function pipDoc() { return st.pipWin && !st.pipWin.closed ? st.pipWin.document : null; }
function pipEl(id) { const d = pipDoc(); return d ? d.getElementById(id) : null; }

function openPip() {
  if (window.IS_WEB) return; // tarayıcıda köşe video penceresi yok
  if (pipDoc() && pipEl('v')) return;
  const w = window.open('about:blank', 'oyunses-pip');
  if (!w) return;
  st.pipWin = w;
  w.document.open(); w.document.write(PIP_HTML); w.document.close();
  w.addEventListener('message', onYtMessage);
  if (S.pipBounds) window.native.pip('bounds', S.pipBounds);
  window.native.pip('opacity', (S.pipOpacity || 100) / 100);
  if (st.ovEdit) { window.native.pip('edit', true); w.document.body.classList.add('edit'); }
}

function parseYouTube(text) {
  try {
    let t = String(text).trim(); if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
    const u = new URL(t); const h = u.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else { const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/); if (m) id = m[2]; }
    }
    if (!id || !/^[A-Za-z0-9_-]{6,15}$/.test(id)) return null;
    const tt = u.searchParams.get('t') || u.searchParams.get('start');
    let start = 0;
    if (tt) {
      if (/^\d+$/.test(tt)) start = +tt;
      else { const m = tt.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/); start = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); }
    }
    return { id, start };
  } catch { return null; }
}

function pipShareable(src) {
  if (src.type === 'yt') return { type: 'yt', id: src.id, start: src.start || 0 };
  if (src.type === 'file') return { type: 'file', name: src.name, size: src.size };
  return null;
}

function pipStopMedia() {
  const v = pipEl('v'), yt = pipEl('yt');
  if (v) { v.pause(); v.removeAttribute('src'); v.srcObject = null; v.load(); v.classList.remove('on'); v.style.transform = ''; }
  if (yt) { yt.src = 'about:blank'; yt.classList.remove('on'); }
  if (st.pip.src && st.pip.src.type === 'file' && st.pip.src.url) URL.revokeObjectURL(st.pip.src.url);
  clearInterval(st.pip.ytTimer);
}

function pipSetSource(src, o = {}) {
  openPip();
  const d = pipDoc(); if (!d) return toast('Video penceresi açılamadı.');
  pipStopMedia();
  Object.assign(st.pip, { src, time: o.time || src.start || 0, dur: 0, playing: false, title: '', ytReady: false });
  const v = d.getElementById('v'), yt = d.getElementById('yt'), msg = d.getElementById('msg');
  msg.style.display = 'none';
  if (src.type === 'file') {
    v.srcObject = null; v.muted = false; v.src = src.url; v.volume = st.pip.vol / 100;
    if (S.spkId && v.setSinkId) v.setSinkId(S.spkId).catch(() => {});
    v.classList.add('on');
    v.onloadedmetadata = () => { st.pip.dur = v.duration; if (st.pip.time) v.currentTime = st.pip.time; renderPipPanel(); };
    v.ontimeupdate = () => { st.pip.time = v.currentTime; renderPipTime(); };
    v.onplay = () => { st.pip.playing = true; renderPipPanel(); };
    v.onpause = () => { st.pip.playing = false; renderPipPanel(); };
    v.onerror = () => { msg.textContent = 'Bu video oynatılamıyor. MP4 (H.264) veya WebM dene.'; msg.style.display = 'flex'; };
    if (o.playing !== false) v.play().catch(() => {});
  } else if (src.type === 'stream') {
    const s = resolveStream(src);
    if (!s) return toast('Bu yayın artık yok.');
    v.src = ''; v.srcObject = s; v.muted = true; v.classList.add('on');
    v.style.transform = src.owner === 'me' && src.kind === 'camera' && S.mirrorCam ? 'scaleX(-1)' : '';
    v.onloadedmetadata = v.ontimeupdate = v.onplay = v.onpause = null;
    v.play().catch(() => {});
  } else if (src.type === 'yt') {
    yt.src = `https://www.youtube.com/embed/${src.id}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&start=${Math.floor(st.pip.time)}`;
    yt.classList.add('on');
    st.pip.playing = true;
    // oynatıcı hazır olana kadar "dinliyorum" mesajı gönder (YouTube böyle bilgi göndermeye başlar)
    st.pip.ytTimer = setInterval(() => { try { yt.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'oyunses', channel: 'widget' }), '*'); } catch {} }, 600);
  }
  pipShow(true);
  renderPipPanel(); updateButtons(); renderTiles();
  if (!o.remote && $('#pipSync').checked && src.type !== 'stream') broadcast({ t: 'pip', action: 'load', src: pipShareable(src), time: st.pip.time });
}

function ytCmd(func, args = []) {
  const yt = pipEl('yt'); if (!yt || !yt.contentWindow) return;
  yt.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args, id: 'oyunses', channel: 'widget' }), '*');
}
function onYtMessage(e) {
  const yt = pipEl('yt'); if (!yt || e.source !== yt.contentWindow) return;
  let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
  if (!d || !st.pip.src || st.pip.src.type !== 'yt') return;
  if (!st.pip.ytReady) { st.pip.ytReady = true; clearInterval(st.pip.ytTimer); ytCmd('setVolume', [st.pip.vol]); }
  const i = d.info || {};
  if (typeof i.currentTime === 'number') st.pip.time = i.currentTime;
  if (typeof i.duration === 'number' && i.duration) st.pip.dur = i.duration;
  if (i.videoData && i.videoData.title) st.pip.title = i.videoData.title;
  if (typeof i.playerState === 'number') {
    if (i.playerState === 1) st.pip.playing = true; else if (i.playerState === 2 || i.playerState === 0) st.pip.playing = false;
  }
  if (d.event === 'onError') {
    const msg = pipEl('msg');
    msg.textContent = 'Bu videonun sahibi başka uygulamalarda oynatılmasına izin vermiyor. Başka bir video dene.';
    msg.style.display = 'flex';
  }
  renderPipPanel();
}

function pipCurrentTime() {
  const s = st.pip.src; if (!s) return 0;
  if (s.type === 'file') { const v = pipEl('v'); return v ? v.currentTime : 0; }
  return st.pip.time || 0;
}

function pipAction(action, time, remote) {
  const src = st.pip.src; if (!src || src.type === 'stream') return;
  const cur = pipCurrentTime();
  if (action === 'toggle') return pipAction(st.pip.playing ? 'pause' : 'play', undefined, remote);
  if (action === 'back' || action === 'fwd') return pipAction('seek', Math.max(0, cur + (action === 'fwd' ? 10 : -10)), remote);
  if (action === 'sync-req') return;
  const needSeek = typeof time === 'number' && isFinite(time) && (action === 'seek' || Math.abs(cur - time) > 1.5);
  if (src.type === 'file') {
    const v = pipEl('v'); if (!v) return;
    if (needSeek) v.currentTime = time;
    if (action === 'play') v.play().catch(() => {}); else if (action === 'pause') v.pause();
  } else {
    if (needSeek) { ytCmd('seekTo', [time, true]); st.pip.time = time; }
    if (action === 'play') { ytCmd('playVideo'); st.pip.playing = true; }
    else if (action === 'pause') { ytCmd('pauseVideo'); st.pip.playing = false; }
  }
  if (!remote && $('#pipSync').checked) broadcast({ t: 'pip', action, time: needSeek ? time : cur });
  renderPipPanel();
}

function pipVolume(v) {
  st.pip.vol = Math.max(0, Math.min(100, Math.round(v)));
  S.pipVol = st.pip.vol; save();
  const s = st.pip.src;
  if (s && s.type === 'file') { const el = pipEl('v'); if (el) el.volume = st.pip.vol / 100; }
  else if (s && s.type === 'yt') ytCmd('setVolume', [st.pip.vol]);
  $('#pipVol').value = st.pip.vol;
  if (s) ovNote(`🔉 Video sesi: %${st.pip.vol}`);
}

function pipShow(on) {
  st.pip.visible = on;
  window.native.pip('visible', on);
  renderPipPanel();
}

function pipClose() {
  pipStopMedia();
  st.pip.src = null; st.pip.playing = false;
  window.native.pip('visible', false);
  $('#pipAsk').classList.add('hidden');
  renderPipPanel(); updateButtons(); renderTiles();
}

function pipStreamGone(owner, kind) {
  const s = st.pip.src;
  if (s && s.type === 'stream' && s.owner === owner && (!kind || s.kind === kind)) pipClose();
}

function onPipRemote(m, d) {
  if (!$('#pipSync').checked) return;
  if (d.action === 'load' && d.src) {
    if (d.src.type === 'yt' && /^[A-Za-z0-9_-]{6,15}$/.test(d.src.id)) {
      if (st.pip.src && st.pip.src.type === 'yt' && st.pip.src.id === d.src.id) return;
      pipSetSource({ type: 'yt', id: d.src.id, start: +d.src.start || 0 }, { remote: true, time: +d.time || 0 });
      sysChat(`${m.name} ekran içinde ekranda bir YouTube videosu açtı`);
    } else if (d.src.type === 'file') {
      if (st.pip.src && st.pip.src.type === 'file') return;
      st.pip.askFrom = m.id;
      $('#pipAskText').textContent = `🎬 ${m.name} “${String(d.src.name).slice(0, 60)}” filmini açtı. Birlikte izlemek için sen de aynı dosyayı seç.`;
      $('#pipAsk').classList.remove('hidden');
      ovNote(`🎬 ${m.name} film açtı — OyunSes'ten aynı dosyayı seç`);
    }
    return;
  }
  if (d.action === 'sync-req') {
    if (st.pip.src && st.pip.src.type !== 'stream') send(m.conn, { t: 'pip', action: st.pip.playing ? 'play' : 'pause', time: pipCurrentTime() });
    return;
  }
  pipAction(d.action, typeof d.time === 'number' ? d.time : undefined, true);
}

function pipOpenFile(file, fromAsk) {
  pipSetSource({ type: 'file', name: file.name, size: file.size, url: URL.createObjectURL(file) }, { remote: fromAsk, playing: !fromAsk });
  $('#pipAsk').classList.add('hidden'); $('#pipModal').classList.add('hidden');
  if (fromAsk) { const m = st.members.get(st.pip.askFrom); if (m) send(m.conn, { t: 'pip', action: 'sync-req' }); }
}

function renderPipTime() {
  $('#pipTime').textContent = fmt(st.pip.time);
  if (!pipSeeking && st.pip.dur) $('#pipSeek').value = (st.pip.time / st.pip.dur) * 1000;
}
let pipSeeking = false;
function renderPipPanel() {
  const s = st.pip.src;
  $('#pipPanel').classList.toggle('hidden', !s);
  if (!s) return;
  const media = s.type !== 'stream';
  $('#pipTitle').textContent = s.type === 'yt' ? '▶ ' + (st.pip.title || 'YouTube') : s.type === 'file' ? '🎬 ' + s.name : '🖥️ ' + (s.label || 'Paylaşılan ekran');
  $('#pipTitle').title = $('#pipTitle').textContent;
  for (const id of ['#pipBack', '#pipPlay', '#pipFwd', '#pipSeek', '#pipVol', '#pipTime', '#pipDur']) $(id).classList.toggle('hidden', !media);
  $('#pipPlay').textContent = st.pip.playing ? '❚❚' : '▶';
  $('#pipDur').textContent = fmt(st.pip.dur);
  $('#pipHideBtn').classList.toggle('on', !st.pip.visible);
  $('#pipHideBtn').title = st.pip.visible ? 'Gizle' : 'Göster';
  $('#pipEditBtn').classList.toggle('on', st.ovEdit);
  renderPipTime();
}

function openPipModal() {
  $('#ytHint').textContent = ''; $('#ytUrl').value = '';
  const box = $('#pipStreams'); box.innerHTML = '';
  const list = [];
  for (const m of readyMembers()) for (const k of ['screen', 'camera']) if (m.streams[k]) list.push({ owner: m.id, kind: k, label: `${m.name} — ${k === 'screen' ? 'Ekran' : 'Kamera'}` });
  if (!list.length) box.innerHTML = '<span class="muted small">Şu an paylaşılan ekran yok. Arkadaşın 🖥️ Ekran ile paylaşınca burada görünür.</span>';
  for (const it of list) {
    const b = document.createElement('button'); b.textContent = '🖥️ ' + it.label;
    b.onclick = () => { $('#pipModal').classList.add('hidden'); pipSetSource({ type: 'stream', owner: it.owner, kind: it.kind, label: it.label }); };
    box.append(b);
  }
  $('#pipModal').classList.remove('hidden');
  setTimeout(() => $('#ytUrl').focus(), 50);
}
function openYtFromInput() {
  const r = parseYouTube($('#ytUrl').value);
  if (!r) { $('#ytHint').textContent = 'Bu bir YouTube linki gibi görünmüyor.'; $('#ytHint').className = 'hint-line bad'; return; }
  $('#pipModal').classList.add('hidden');
  pipSetSource({ type: 'yt', id: r.id, start: r.start });
  if (!st.voice) toast('Arkadaşınla senkron izlemek için aynı ses kanalında ya da aramada olun.', 5000);
}

// ---------- sohbet ----------
function addChat(name, text, sys) {
  const log = $('#chatLog');
  const row = document.createElement('div');
  if (sys) { row.className = 'muted'; row.textContent = '• ' + text; }
  else { const b = document.createElement('b'); b.textContent = name + ': '; row.append(b, document.createTextNode(text)); }
  log.append(row); log.scrollTop = log.scrollHeight;
  if (!sys && !document.body.classList.contains('chat-open') && $('#chatDot')) $('#chatDot').classList.remove('hidden');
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
  $('#ctlMic').classList.toggle('off', st.muted || st.deaf);
  $('#ctlDeaf').classList.toggle('off', st.deaf);
  $('#camBtn').classList.toggle('on', !!st.cam);
  $('#screenBtn').classList.toggle('on', !!st.screen);
  $('#overlayBtn').classList.toggle('on', st.ovVisible);
  $('#editOvBtn').classList.toggle('on', st.ovEdit);
  $('#vbCam').classList.toggle('on', !!st.cam); $('#vbScreen').classList.toggle('on', !!st.screen || !!st.pip.src);
  $('#screenBtn').classList.toggle('on', !!st.screen || !!st.pip.src); 
  $('#vbNoise').classList.toggle('on', !!S.noiseSup); $('#vbNoise').title = 'Gürültü engelleme: ' + (S.noiseSup ? 'açık' : 'kapalı');
  $('#camBtn').title = st.cam ? 'Kamerayı kapat' : 'Kamerayı aç'; $('#screenBtn').title = st.screen ? 'Paylaşımı durdur' : 'Ekran paylaş';
  $('#screenBtn').querySelector('span').textContent = st.screen ? 'Durdur' : 'Ekran';
}

function openSettings(tab) {
  setSettingsTab(tab || 'account');
  if (st.user) { fillAvatar($('#accAvatar'), st.user.name, st.user.photo); $('#accName').textContent = st.user.name; renderAccount(); }
  renderUpdatePane();
  $('#threshold').value = S.threshold;
  $('#noiseSup').checked = S.noiseSup;
  $('#mirrorCam').checked = S.mirrorCam;
  $('#pipOpacity').value = S.pipOpacity || 100;
  $('#optNotify').checked = S.notifyOn; $('#optNotifySound').checked = S.notifySound; $('#optTray').checked = S.closeToTray;
  $('#themeDark').checked = S.theme !== 'light'; $('#themeLight').checked = S.theme === 'light';
  $('#textSize').value = S.textSize === 'large' ? 'large' : 'normal';
  $('#highContrast').checked = !!S.highContrast; $('#reduceMotion').checked = !!S.reduceMotion;
  $('#timeFormat').value = S.timeFormat === '12' ? '12' : '24';
  $('#mediaMode').value = ['show', 'blur', 'click'].includes(S.mediaMode) ? S.mediaMode : 'show';
  $('#showNotificationContent').checked = S.showNotificationContent !== false;
  $('#notifyMessages').checked = S.notifyMessages !== false; $('#notifyMentions').checked = S.notifyMentions !== false;
  $('#notifyFriends').checked = S.notifyFriends !== false; $('#notifyCalls').checked = S.notifyCalls !== false;
  $('#soundEffects').checked = S.soundEffects !== false;
  $('#inputProfile').value = ['isolation', 'studio', 'custom'].includes(S.inputProfile) ? S.inputProfile : 'isolation';
  $('#echoCancel').checked = S.echoCancellation !== false; $('#autoGain').checked = S.autoGainControl !== false;
  renderBlockedUsers(); renderSavedMessages();
  window.native.appSettings().then((r) => { $('#optAutoStart').checked = !!r.autoStart; }).catch(() => {});
  $('#ovCorner').value = S.ovCorner; $('#ovSize').value = S.ovSize;
  $('#ovOpacity').value = S.ovOpacity; $('#ovNames').value = S.ovNames;
  $('#thrMark').style.left = S.threshold + '%';
  buildHotkeyGrid();
  fillDevices();
  $('#settings').classList.remove('hidden');
  if (!st.mic) { // ayarlarda mikrofon seviyesini görebilmek için
    getMic().then((s) => { if (!st.mic && !$('#settings').classList.contains('hidden')) { st.testMic = s; watchLevel('me', s); } else s.getTracks().forEach((t) => t.stop()); });
  }
}

function applyInputProfile(profile) {
  S.inputProfile = ['isolation', 'studio', 'custom'].includes(profile) ? profile : 'isolation';
  if (S.inputProfile === 'isolation') { S.noiseSup = true; S.echoCancellation = true; S.autoGainControl = true; }
  if (S.inputProfile === 'studio') { S.noiseSup = false; S.echoCancellation = false; S.autoGainControl = false; }
  $('#inputProfile').value = S.inputProfile;
  $('#noiseSup').checked = !!S.noiseSup; $('#echoCancel').checked = S.echoCancellation !== false; $('#autoGain').checked = S.autoGainControl !== false;
  save(); if (st.mic) switchMic();
}

async function resetAudioVideoSettings() {
  if (!confirm('Mikrofon, hoparlör ve ses/görüntü tercihleri varsayılan değerlere dönsün mü?')) return;
  Object.assign(S, { micId: '', spkId: '', threshold: 10, noiseSup: true, echoCancellation: true, autoGainControl: true, inputProfile: 'isolation', mirrorCam: true });
  save();
  $('#threshold').value = S.threshold; $('#thrMark').style.left = S.threshold + '%';
  $('#mirrorCam').checked = true; $('#inputProfile').value = 'isolation';
  $('#noiseSup').checked = true; $('#echoCancel').checked = true; $('#autoGain').checked = true;
  await fillDevices(); $('#micSelect').value = ''; $('#spkSelect').value = '';
  applySpeaker(); renderTiles(); renderOverlay();
  if (st.mic) await switchMic();
  toast('Ses ve görüntü ayarları varsayılana döndürüldü.');
}

function renderBlockedUsers() {
  const box = $('#blockedUsers'); if (!box) return;
  box.innerHTML = '';
  const ids = Object.keys(st.blocked || {}).filter((uid) => st.blocked[uid]);
  if (!ids.length) { const empty = document.createElement('div'); empty.className = 'muted small'; empty.textContent = 'Engellenen hesap yok.'; box.append(empty); return; }
  for (const uid of ids) {
    watchUser(uid);
    const row = document.createElement('div'); row.className = 'blocked-user-row';
    const name = document.createElement('span'); name.textContent = (st.users[uid] && st.users[uid].username ? '@' + st.users[uid].username : uname(uid));
    const button = document.createElement('button'); button.className = 'btn small'; button.type = 'button'; button.textContent = 'Engeli kaldır'; button.onclick = () => unblockUser(uid);
    row.append(name, button); box.append(row);
  }
}

function isMessageBookmarked(sid, cid, mid) {
  return (Array.isArray(S.bookmarks) ? S.bookmarks : []).some((item) => item && item.sid === sid && item.cid === cid && item.mid === mid);
}
function toggleMessageBookmark(mid, message) {
  if (!Array.isArray(S.bookmarks)) S.bookmarks = [];
  const index = S.bookmarks.findIndex((item) => item && item.sid === CH.sid && item.cid === CH.cid && item.mid === mid);
  if (index >= 0) { S.bookmarks.splice(index, 1); toast('İşaret kaldırıldı.'); }
  else {
    S.bookmarks.unshift({ sid: CH.sid, cid: CH.cid, mid, text: String(message.text || '').slice(0, 2000), from: message.from || '', at: message.at || Date.now(), server: (st.servers[CH.sid] && st.servers[CH.sid].name) || '', channel: chanName(CH.sid, CH.cid) || CH.cid });
    toast('Mesaj İşaretler bölümüne kaydedildi ⭐');
  }
  save(); renderSavedMessages(); if (typeof renderMessages === 'function') renderMessages();
}
function renderSavedMessages() {
  const box = $('#savedMessages'); if (!box) return;
  box.innerHTML = '';
  const items = Array.isArray(S.bookmarks) ? [...S.bookmarks] : [];
  if (!items.length) { const empty = document.createElement('div'); empty.className = 'muted pad'; empty.textContent = 'Henüz işaretlenmiş mesaj yok. Kanal mesajındaki ☆ simgesine basarak kaydedebilirsin.'; box.append(empty); return; }
  items.sort((a, b) => (b.at || 0) - (a.at || 0));
  for (const item of items) {
    const row = document.createElement('article'); row.className = 'saved-message';
    const meta = document.createElement('div'); meta.className = 'muted small'; meta.textContent = `${item.server || 'Sunucu'} · #${item.channel || item.cid || 'kanal'} · ${item.from ? uname(item.from) : ''}`;
    const text = document.createElement('div'); text.className = 'saved-message-text'; text.textContent = item.text || '(Metinsiz mesaj)';
    const actions = document.createElement('div'); actions.className = 'row';
    const jump = document.createElement('button'); jump.className = 'btn small'; jump.type = 'button'; jump.textContent = 'Mesaja git';
    jump.onclick = () => chatJump(item.sid, item.cid, item.mid);
    const remove = document.createElement('button'); remove.className = 'btn small'; remove.type = 'button'; remove.textContent = 'İşareti kaldır';
    remove.onclick = () => { S.bookmarks = S.bookmarks.filter((entry) => entry && !(entry.sid === item.sid && entry.cid === item.cid && entry.mid === item.mid)); save(); renderSavedMessages(); };
    actions.append(jump, remove); row.append(meta, text, actions); box.append(row);
  }
}

async function exportPersonalData() {
  const button = $('#exportDataBtn'), status = $('#exportStatus'), uid = st.user && st.user.uid;
  if (!uid || !confirm('Bu dosya özel mesajlarını ve sunucu mesajlarını içerebilir. Yalnızca güvendiğin yerde sakla. Verileri bu bilgisayara indirmek istiyor musun?')) return;
  button.disabled = true; status.textContent = 'Hesap verileri okunuyor…';
  const warnings = [];
  const read = async (path) => { try { return await Backend.get(path); } catch { warnings.push(path); return null; } };
  try {
    const [profile, friends, prefs, memberships, dmIndex] = await Promise.all([
      read(`users/${uid}`), read(`friends/${uid}`), read(`prefs/${uid}`), read(`userServers/${uid}`), read(`dmIndex/${uid}`),
    ]);
    const privateMessages = {};
    for (const other of Object.keys(dmIndex || {})) privateMessages[other] = await read(`dms/${dmId(uid, other)}/messages`);
    const servers = {};
    for (const sid of Object.keys(memberships || {})) {
      const server = st.servers[sid] || await read(`servers/${sid}`);
      if (!server) continue;
      const channels = {};
      for (const [cid, channel] of Object.entries(server.channels || {})) {
        if (channel && channel.type === 'voice') continue;
        channels[cid] = { name: channel && channel.name || '', messages: await read(`chan/${sid}/${cid}/messages`), threads: await read(`chan/${sid}/${cid}/threads`) };
      }
      servers[sid] = { name: server.name || '', channels };
    }
    const exportData = {
      format: 'oyunses-personal-data-v1', exportedAt: new Date().toISOString(), appVersion: st.version || '',
      account: { uid, username: st.username || '', email: Backend.googleEmail() || '', profile: profile || null },
      friendships: friends || {}, privateMessages, serverMemberships: memberships || {}, servers,
      accountPreferences: prefs || {}, localSettings: {
        theme: S.theme, textSize: S.textSize, highContrast: S.highContrast, reduceMotion: S.reduceMotion, timeFormat: S.timeFormat,
        mediaMode: S.mediaMode, notifyOn: S.notifyOn, notifySound: S.notifySound, showNotificationContent: S.showNotificationContent,
      },
      savedMessages: Array.isArray(S.bookmarks) ? S.bookmarks : [],
      incompleteReads: warnings,
    };
    const file = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = `oyunses-veriler-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    status.textContent = warnings.length ? 'Dosya indirildi; bazı verilere erişilemedi. Eksik yollar dosyada listelendi.' : 'Veri dosyası indirildi.';
  } catch (e) { status.textContent = 'Veriler indirilemedi: ' + (e.message || 'Bağlantını kontrol et.'); }
  finally { button.disabled = false; }
}

function closeSettings() {
  $('#settings').classList.add('hidden');
  if (st.testMic) { st.testMic.getTracks().forEach((t) => t.stop()); st.testMic = null; if (!st.mic) unwatch('me'); }
}

function bindUI() {
  $('#googleBtn').onclick = doLogin;
  $('#passLoginBtn').onclick = doPassLogin;
  $('#loginPass').onkeydown = (e) => { if (e.key === 'Enter') doPassLogin(); };
  $('#loginUser').onkeydown = (e) => { if (e.key === 'Enter') $('#loginPass').focus(); };
  $('#loginUser').value = localStorage.getItem('oyunses-last-user') || '';
  $('#setupUser').oninput = () => checkUsernameInput($('#setupUser'), $('#setupUserHint'), true);
  $('#setupBtn').onclick = saveSetup;
  $('#setupPass2').onkeydown = (e) => { if (e.key === 'Enter') saveSetup(); };
  $('#setupLogout').onclick = async () => { await Backend.logout().catch(() => {}); location.reload(); };
  $('#accUserBtn').onclick = () => openAccForm('user');
  $('#accPassBtn').onclick = () => openAccForm('pass');
  $('#accCancel').onclick = () => $('#accForm').classList.add('hidden');
  $('#accSave').onclick = saveAccForm;
  $('#accNewUser').oninput = () => checkUsernameInput($('#accNewUser'), $('#accUserHint'), true);
  $('#addFriendBtn').onclick = addFriendByName;
  $('#addFriendUser').onkeydown = (e) => { if (e.key === 'Enter') addFriendByName(); };
  $('#addServerBtn').onclick = () => { $('#serverError').textContent = ''; $('#serverModal').classList.remove('hidden'); $('#newServerName').focus(); };
  $('#serverCancel').onclick = () => $('#serverModal').classList.add('hidden');
  $('#createServerBtn').onclick = createServer;
  $('#joinServerBtn').onclick = joinServer;
  $('#newServerName').onkeydown = (e) => { if (e.key === 'Enter') createServer(); };
  $('#joinCode').onkeydown = (e) => { if (e.key === 'Enter') joinServer(); };
  $('#addChannelBtn').onclick = () => { $('#channelModal').classList.remove('hidden'); $('#newChannelName').focus(); };
  $('#channelCancel').onclick = () => $('#channelModal').classList.add('hidden');
  $('#channelCreate').onclick = addChannel;
  $('#newChannelName').onkeydown = (e) => { if (e.key === 'Enter') addChannel(); };
  $('#vbLeave').onclick = () => leaveVoice();
  $('#leaveBtn').onclick = () => leaveVoice();
  $('#logoutBtn').onclick = logout;

  $('#muteBtn').onclick = toggleMute;
  $('#deafBtn').onclick = toggleDeaf;
  $('#settingsBtn').onclick = () => openSettings();
  document.querySelectorAll('.set-tab[data-tab]').forEach((b) => { b.onclick = () => setSettingsTab(b.dataset.tab); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    if (document.querySelector('.css-full')) { document.querySelector('.css-full').classList.remove('css-full'); return; }
    if (!$('#settings').classList.contains('hidden') && !document.activeElement.classList.contains('hk')) closeSettings();
    hideUserMenu();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#userMenu') && !e.target.closest('.mem') && !e.target.closest('.chan-user') && !e.target.closest('#meBox')) hideUserMenu(); });
  $('#checkUpdBtn').onclick = async () => { onUpdateStatus({ state: 'checking' }); onUpdateStatus(await window.native.checkUpdate()); };
  $('#installUpdBtn').onclick = installUpdate;
  $('#themeDark').onchange = () => { if ($('#themeDark').checked) { S.theme = 'dark'; save(); applyLocalAppearance(); } };
  $('#themeLight').onchange = () => { if ($('#themeLight').checked) { S.theme = 'light'; save(); applyLocalAppearance(); } };
  $('#textSize').onchange = () => { S.textSize = $('#textSize').value === 'large' ? 'large' : 'normal'; save(); applyLocalAppearance(); };
  $('#highContrast').onchange = () => { S.highContrast = $('#highContrast').checked; save(); applyLocalAppearance(); };
  $('#reduceMotion').onchange = () => { S.reduceMotion = $('#reduceMotion').checked; save(); applyLocalAppearance(); };
  $('#timeFormat').onchange = () => {
    S.timeFormat = $('#timeFormat').value === '12' ? '12' : '24'; save();
    if (typeof renderMessages === 'function') renderMessages();
    if (Array.isArray(st.lastDmMsgs)) renderDm(st.lastDmMsgs);
  };
  $('#accEmailToggle').onclick = () => { S.showEmail = !S.showEmail; save(); renderAccount(); };
  $('#exportDataBtn').onclick = exportPersonalData;
  $('#savedItem').onclick = showSavedMessages;
  $('#showNotificationContent').onchange = () => { S.showNotificationContent = $('#showNotificationContent').checked; save(); };
  $('#mediaMode').onchange = () => {
    S.mediaMode = ['show', 'blur', 'click'].includes($('#mediaMode').value) ? $('#mediaMode').value : 'show'; save();
    if (typeof renderMessages === 'function') renderMessages();
    if (Array.isArray(st.lastDmMsgs)) renderDm(st.lastDmMsgs);
  };
  for (const id of ['notifyMessages', 'notifyMentions', 'notifyFriends', 'notifyCalls', 'soundEffects']) {
    $('#' + id).onchange = () => { S[id] = $('#' + id).checked; save(); };
  }
  $('#previewSoundBtn').onclick = $('#previewNotifySound').onclick = () => beep('msg', true);
  $('#inputProfile').onchange = () => applyInputProfile($('#inputProfile').value);
  $('#resetAvBtn').onclick = resetAudioVideoSettings;
  $('#updNow').onclick = installUpdate;
  $('#updNow2').onclick = installUpdate;
  $('#updCancel').onclick = cancelUpdate;
  $('#mirrorCam').onchange = () => { S.mirrorCam = $('#mirrorCam').checked; save(); renderTiles(); renderOverlay(); };
  $('#updLater').onclick = () => {
    $('#updateModal').classList.add('hidden');
    st.updSnoozeUntil = Date.now() + 2 * 3600 * 1000;
    setTimeout(maybeAskUpdate, 2 * 3600 * 1000 + 1000);
    toast('Tamam, 2 saat sonra tekrar soracağım. Ayarlar > Güncellemeler\'den istediğin zaman kurabilirsin.', 5000);
  };
  $('#homeBtn').onclick = () => setView('home');
  $('#friendsItem').onclick = () => showFriends();
  document.querySelectorAll('#friendTabs .tab').forEach((b) => { b.onclick = () => { st.friendTab = b.dataset.ft; showFriends(); }; });
  $('#dmInput').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendDm(); } };
  $('#dmInput').oninput = sendTyping;
  $('#dmCallBtn').onclick = () => st.dmWith && startCall(st.dmWith, false);
  $('#dmVideoBtn').onclick = () => st.dmWith && startCall(st.dmWith, true);
  $('#dmPinBtn').onclick = () => { if (st.dmWith) { togglePin(st.dmWith); setTimeout(renderDmHeader, 300); } };
  $('#callAccept').onclick = () => acceptIncoming(false);
  $('#callAcceptVideo').onclick = () => acceptIncoming(true);
  $('#callDecline').onclick = declineIncoming;
  $('#meBox').onclick = showStatusMenu;
  window.native.onNotificationClick(onNotificationClick);
  const syncApp = async () => { const r = await window.native.appSettings({ closeToTray: S.closeToTray }); $('#optAutoStart').checked = !!r.autoStart; };
  syncApp();
  $('#optNotify').onchange = () => { S.notifyOn = $('#optNotify').checked; save(); };
  $('#optNotifySound').onchange = () => { S.notifySound = $('#optNotifySound').checked; save(); };
  $('#optTray').onchange = () => { S.closeToTray = $('#optTray').checked; save(); window.native.appSettings({ closeToTray: S.closeToTray }); };
  $('#optAutoStart').onchange = async () => { const r = await window.native.appSettings({ autoStart: $('#optAutoStart').checked }); $('#optAutoStart').checked = !!r.autoStart; };
  $('#settingsClose').onclick = closeSettings;
  $('#camBtn').onclick = toggleCam;
  $('#screenBtn').onclick = toggleScreen;
  $('#movieFile').onchange = (e) => { const f = e.target.files[0]; if (f) pipOpenFile(f, st.fileForAsk); st.fileForAsk = false; e.target.value = ''; };
  $('#pipFileBtn').onclick = () => { st.fileForAsk = false; $('#movieFile').click(); };
  $('#pipAskBtn').onclick = () => { st.fileForAsk = true; $('#movieFile').click(); };
  $('#pipAskNo').onclick = () => $('#pipAsk').classList.add('hidden');
  $('#ytOpen').onclick = openYtFromInput;
  $('#ytUrl').onkeydown = (e) => { if (e.key === 'Enter') openYtFromInput(); };
  $('#pipModalClose').onclick = () => $('#pipModal').classList.add('hidden');
  $('#pipPlay').onclick = () => pipAction('toggle');
  $('#pipBack').onclick = () => pipAction('back');
  $('#pipFwd').onclick = () => pipAction('fwd');
  $('#pipSeek').oninput = () => { pipSeeking = true; };
  $('#pipSeek').onchange = () => { pipSeeking = false; if (st.pip.dur) pipAction('seek', ($('#pipSeek').value / 1000) * st.pip.dur); };
  $('#pipVol').oninput = () => pipVolume(+$('#pipVol').value);
  $('#pipBigger').onclick = () => window.native.pip('scale', 1.15);
  $('#pipSmaller').onclick = () => window.native.pip('scale', 0.87);
  $('#pipEditBtn').onclick = () => toggleEdit();
  $('#pipHideBtn').onclick = () => pipShow(!st.pip.visible);
  $('#pipClose').onclick = pipClose;
  window.native.onPipBounds((b) => { S.pipBounds = b; save(); });
  $('#pipOpacity').oninput = () => { S.pipOpacity = +$('#pipOpacity').value; save(); window.native.pip('opacity', S.pipOpacity / 100); };
  document.querySelectorAll('[data-pipc]').forEach((b) => { b.onclick = () => { if (!st.pip.src) return toast('Önce Birlikte İzle ile bir video aç.'); window.native.pip('corner', b.dataset.pipc); }; });
  st.pip.vol = S.pipVol != null ? S.pipVol : 80; $('#pipVol').value = st.pip.vol;
  $('#overlayBtn').onclick = () => toggleOverlay();
  $('#editOvBtn').onclick = () => toggleEdit();


  $('#chatInput').onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    const text = e.target.value.trim(); if (!text || !st.voice) return;
    broadcast({ t: 'chat', text }); addChat(myName(), text); e.target.value = '';
  };

  $('#micSelect').onchange = () => { S.micId = $('#micSelect').value; save(); switchMic(); };
  $('#spkSelect').onchange = () => { S.spkId = $('#spkSelect').value; save(); applySpeaker(); };
  $('#threshold').oninput = () => { S.threshold = +$('#threshold').value; $('#thrMark').style.left = S.threshold + '%'; save(); };
  $('#noiseSup').onchange = $('#echoCancel').onchange = $('#autoGain').onchange = () => {
    S.noiseSup = $('#noiseSup').checked; S.echoCancellation = $('#echoCancel').checked; S.autoGainControl = $('#autoGain').checked;
    S.inputProfile = 'custom'; $('#inputProfile').value = 'custom'; save(); if (st.mic) switchMic();
  };
  for (const id of ['ovCorner', 'ovSize', 'ovOpacity', 'ovNames']) {
    $('#' + id).oninput = $('#' + id).onchange = () => {
      const el = $('#' + id); S[id] = el.type === 'range' ? +el.value : el.value; save(); applyOverlaySettings();
    };
  }

  window.native.onHotkey((name) => {
    if (!st.user) return;
    ({ mute: toggleMute, deafen: toggleDeaf, overlay: () => toggleOverlay(), edit: () => toggleEdit(), movie: () => pipAction('toggle'), answer: () => (st.incoming ? acceptIncoming(false) : VI.inc && vinvAccept()),
      pipShow: () => st.pip.src && pipShow(!st.pip.visible), pipBack: () => pipAction('back'), pipFwd: () => pipAction('fwd'),
      pipVolUp: () => pipVolume(st.pip.vol + 10), pipVolDown: () => pipVolume(st.pip.vol - 10),
      pipBig: () => window.native.pip('scale', 1.15), pipSmall: () => window.native.pip('scale', 0.87) })[name]?.();
  });

  window.addEventListener('beforeunload', () => { broadcast({ t: 'bye' }); try { st.ov && st.ov.close(); } catch {} try { st.pipWin && st.pipWin.close(); } catch {} });
}

// ---------- görünüm ----------
function setView(v) {
  if (v === 'call' && !(st.voice && st.voice.kind === 'dm')) v = 'home';
  st.view = v;
  // yazı kanalı görünümü sadece sunucu ekranında; arama ve ana sayfada ses/arama ekranı görünür
  document.body.classList.toggle('text-mode', v === 'server' && !!CH.textActive && !!CH.cid);
  if ($('#textTools')) $('#textTools').classList.toggle('hidden', !(v === 'server' && CH.textActive && CH.cid));
  document.body.classList.toggle('view-home', v === 'home');
  document.body.classList.toggle('view-call', v === 'call');
  $('#homeSide').classList.toggle('hidden', v === 'server');
  $('#serverSide').classList.toggle('hidden', v !== 'server');
  $('#homePanel').classList.toggle('hidden', v !== 'home');
  $('#homeBtn').classList.toggle('sel', v !== 'server');
  if (v === 'home' && !st.dmWith) showFriends();
  renderServers();
  if (typeof uiSyncCallModal === 'function') uiSyncCallModal();
}

// ---------- kullanıcı bilgisi ve çevrimiçi durumu ----------
function watchUser(uid) {
  if (!uid || st.watchers[uid]) return;
  const a = Backend.on('users/' + uid, (u) => { st.users[uid] = u || {}; scheduleSocialRender(); if (!$('#settings').classList.contains('hidden')) renderBlockedUsers(); });
  const b = Backend.on('status/' + uid, (x) => { st.status[uid] = x || {}; scheduleSocialRender(); });
  st.watchers[uid] = () => { a(); b(); };
}
function uname(uid) { return (st.users[uid] && st.users[uid].name) || '…'; }
function uphoto(uid) { return (st.users[uid] && st.users[uid].photo) || ''; }
function online(uid) {
  if (uid === (st.user && st.user.uid)) return true;
  const x = st.status[uid]; return !!(x && x.online && x.mode !== 'invisible');
}
function modeOf(uid) {
  if (uid === (st.user && st.user.uid)) return st.mode;
  const x = st.status[uid]; return x && x.online && x.mode !== 'invisible' ? (x.mode || 'online') : 'off';
}
let socialTimer = null;
function scheduleSocialRender() {
  clearTimeout(socialTimer);
  socialTimer = setTimeout(() => { renderMemberPanel(); renderDmList(); if (st.view === 'home' && !st.dmWith) renderFriends(); if (st.dmWith) { renderDmHeader(); uiRenderDmInfo(); uiRenderProfile(); } }, 60);
}
function avatarWithDot(uid) {
  const w = document.createElement('div'); w.className = 'av-wrap';
  const av = document.createElement('div'); av.className = 'avatar'; fillAvatar(av, uname(uid), uphoto(uid));
  const md = modeOf(uid);
  const d = document.createElement('span'); d.className = 'sdot' + (md === 'online' ? ' on' : md === 'dnd' ? ' dnd' : '');
  d.title = { online: 'Çevrimiçi', dnd: 'Rahatsız etmeyin', invisible: 'Görünmez', off: 'Çevrimdışı' }[md] || '';
  w.append(av, d); return w;
}

function startSocial() {
  const me = st.user.uid;
  watchUser(me);
  if (typeof vinvWatch === 'function') vinvWatch();
  // çevrimiçi durumu: bağlantı kopunca sunucu "çevrimdışı" yazar
  Backend.onConnected && Backend.onConnected(async (ok) => {
    if (!ok) return;
    try {
      await Backend.setOnDisconnect('status/' + me, { online: false, last: Date.now(), mode: st.mode });
      await Backend.set('status/' + me, { online: true, last: Date.now(), mode: st.mode });
    } catch {}
  });
  Backend.on('prefs/' + me, (v) => {
    v = v || {};
    st.pins = v.pins || {};
    st.blocked = v.blocked || {};
    st.dmRead = v.read || {};
    if (!$('#settings').classList.contains('hidden')) renderBlockedUsers();
    if (st.dmWith && typeof uiRenderDmInfo === 'function') { uiRenderDmInfo(); if (st.lastDmMsgs) renderDm(st.lastDmMsgs); }
    if (v.mode && v.mode !== st.mode) { st.mode = v.mode; Backend.update('status/' + me, { mode: st.mode }).catch(() => {}); renderMe(); }
    renderDmList();
  });
  Backend.on('ring/' + me, onRing);
  let firstF = true;
  Backend.on('friends/' + me, (v) => {
    const prevF = st.friends;
    st.friends = v || {};
    if (!firstF) for (const [uid, x] of Object.entries(st.friends)) {
      if (x === 'in' && isBlocked(uid)) { removeFriend(uid); continue; }
      if (x === 'in' && prevF[uid] !== 'in') notifyUser({ category: 'friends', title: 'Yeni arkadaşlık isteği', body: `${uname(uid) === '…' ? 'Biri' : uname(uid)} seni arkadaş olarak eklemek istiyor`, action: { type: 'friends' } });
      if (x === 'friend' && prevF[uid] === 'out') notifyUser({ category: 'friends', title: 'Arkadaşlık kabul edildi', body: `${uname(uid)} artık arkadaşın 🎉`, action: { type: 'dm', uid } });
    }
    firstF = false;
    for (const uid of Object.keys(st.friends)) watchUser(uid);
    const req = Object.values(st.friends).filter((x) => x === 'in').length;
    for (const id of ['#reqBadge', '#reqBadge2']) { $(id).textContent = req; $(id).classList.toggle('hidden', !req); }
    updateHomeBadge(); scheduleSocialRender();
  });
  let first = true;
  Backend.on('dmIndex/' + me, (v) => {
    const prev = st.dmIndex; st.dmIndex = v || {};
    for (const [uid, e] of Object.entries(st.dmIndex)) {
      watchUser(uid);
      const old = prev[uid];
      const isNew = !first && e && e.unread && e.from !== me && (!old || (e.at || 0) > (old.at || 0)) && !isBlocked(uid);
      if (isNew) {
        const viewing = st.view === 'home' && st.dmWith === uid && document.hasFocus();
        if (viewing) Backend.update(`dmIndex/${me}/${uid}`, { unread: false }).catch(() => {});
        else {
          if (S.notifyMessages !== false) {
            const preview = S.showNotificationContent === false ? 'Yeni bir mesajın var.' : e.last;
            toast(`💬 ${uname(uid)}: ${preview}`, 5000); ovNote(`💬 ${uname(uid)}: ${preview}`);
          }
          notifyUser({ category: 'messages', title: uname(uid), body: e.last, action: { type: 'dm', uid }, sound: true });
        }
      }
    }
    if (first) {
      const n = Object.entries(st.dmIndex).filter(([u, e]) => e && e.unread && e.from !== me && !isBlocked(u)).length;
      if (n && S.notifyMessages !== false) setTimeout(() => notifyUser({ category: 'messages', title: 'OyunSes', body: `Sen yokken ${n} kişiden okunmamış mesajın var`, action: { type: 'home' } }), 1500);
    }
    first = false;
    updateHomeBadge(); renderDmList();
  });
}

function updateHomeBadge() {
  const n = Object.values(st.dmIndex).filter((e) => e && e.unread && e.from !== st.user.uid).length
    + Object.values(st.friends).filter((x) => x === 'in').length;
  const total = n + (typeof CH !== 'undefined' ? Object.keys(CH.mentions).length : 0);
  $('#homeBadge').textContent = n; $('#homeBadge').classList.toggle('hidden', !n);
  let dataUrl = '';
  if (total) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'); g.fillStyle = '#da373c'; g.beginPath(); g.arc(16, 16, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 20px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(total > 9 ? '9+' : String(total), 16, 17); dataUrl = c.toDataURL();
  }
  window.native.badge({ count: total, dataUrl });
}

// ---------- bildirimler ----------
async function notifyUser(n) {
  if (!S.notifyOn || st.mode === 'dnd') return;
  const category = n.category || 'messages';
  const categorySetting = { messages: 'notifyMessages', mentions: 'notifyMentions', friends: 'notifyFriends', calls: 'notifyCalls' }[category];
  if (categorySetting && S[categorySetting] === false) return;
  let focused = false; try { focused = await window.native.windowFocused(); } catch {}
  if (focused && n.action && n.action.type === 'dm' && st.view === 'home' && st.dmWith === n.action.uid) return;
  const privateBody = !S.showNotificationContent && (category === 'messages' || category === 'mentions');
  window.native.notify({ title: privateBody ? 'OyunSes' : n.title, body: privateBody ? (category === 'mentions' ? 'Kanalında yeni bir bildirim var.' : 'Yeni bir mesajın var.') : String(n.body || '').slice(0, 140), action: n.action, silent: true });
  if (n.sound && S.notifySound) beep('msg');
}
function onNotificationClick(a) {
  if (!a) return;
  if (a.type === 'dm') openDm(a.uid);
  else if (a.type === 'friends') { st.friendTab = 'pending'; setView('home'); showFriends(); }
  else if (a.type === 'home') setView('home');
  else if (a.type === 'vinvite') window.native.showMain && window.native.showMain();
  else if (a.type === 'msg') chatJump(a.sid, a.cid, a.mid);
}

// ---------- durum (çevrimiçi / rahatsız etmeyin / görünmez) ----------
function renderMe() {
  const labels = { online: 'Çevrimiçi', dnd: 'Rahatsız etmeyin', invisible: 'Görünmez' };
  if (!st.voice && !st.muted && !st.deaf) $('#meStatus').textContent = labels[st.mode] || 'Çevrimiçi';
  const box = $('#meAvatar');
  let dot = box.parentNode.querySelector('.sdot');
  if (!dot) { dot = document.createElement('span'); dot.className = 'sdot'; box.style.position = 'relative'; box.append(dot); }
  dot.className = 'sdot' + (st.mode === 'online' ? ' on' : st.mode === 'dnd' ? ' dnd' : '');
}
function showStatusMenu(ev) {
  ev.stopPropagation();
  const menu = $('#userMenu'); menu.innerHTML = '';
  const opts = [['online', '🟢 Çevrimiçi'], ['dnd', '⛔ Rahatsız etmeyin (bildirim gelmez)'], ['invisible', '⚪ Görünmez (çevrimdışı görünürsün)']];
  for (const [m, label] of opts) {
    const b = document.createElement('button'); b.textContent = label + (st.mode === m ? '  ✔' : '');
    b.onclick = () => { hideUserMenu(); setMode(m); };
    menu.append(b);
  }
  menu.classList.remove('hidden');
  const r = menu.getBoundingClientRect();
  menu.style.left = ev.clientX + 'px'; menu.style.top = Math.max(8, ev.clientY - r.height - 10) + 'px';
}
function setMode(m) {
  st.mode = m;
  Backend.update('prefs/' + st.user.uid, { mode: m }).catch(() => {});
  Backend.update('status/' + st.user.uid, { mode: m }).catch(() => {});
  renderMe(); scheduleSocialRender();
}

// ---------- arama (sesli / görüntülü) ----------
let ringTimer = null;
function startRing(kind) {
  stopRing();
  const play = () => {
    const c = ac(); const t0 = c.currentTime;
    const tones = kind === 'in' ? [[784, 0], [988, 0.18], [784, 0.5], [988, 0.68]] : [[440, 0], [480, 0]];
    for (const [f, dt] of tones) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.type = 'sine';
      const len = kind === 'in' ? 0.16 : 1.0;
      g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(kind === 'in' ? 0.15 : 0.06, t0 + dt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + len);
      o.connect(g).connect(c.destination); o.start(t0 + dt); o.stop(t0 + dt + len + 0.05);
    }
  };
  play(); ringTimer = setInterval(play, kind === 'in' ? 2000 : 4000);
}
function stopRing() { clearInterval(ringTimer); ringTimer = null; }
function dur(ms) { const s = Math.round(ms / 1000); return s < 60 ? `${s} sn` : `${Math.floor(s / 60)} dk ${s % 60} sn`; }

async function startCall(uid, video) {
  if (st.call) return toast('Zaten bir aramadasın.');
  const me = st.user.uid;
  st.call = { other: uid, video, dir: 'out', startedAt: Date.now() };
  try {
    const path = `ring/${uid}/${me}`;
    await Backend.set(path, { type: video ? 'video' : 'voice', name: myName(), photo: st.user.photo || '', at: Date.now() });
    Backend.removeOnDisconnect(path).catch(() => {});
    pushDm(uid, `📞 ${video ? 'görüntülü ' : ''}bir arama başlattı`, 'call-start').catch(() => {});
    st.call.ringUnsub = Backend.on(path, (v) => {
      const c = st.call; if (!c || c.other !== uid) return;
      if (v && v.state === 'declined') endCall('declined');
      else if (v && v.state === 'accepted') c.accepted = true;
      else if (!v && c.rang && !c.accepted && !c.connectedAt) endCall('declined');
      if (v) c.rang = true;
    });
    st.call.timer = setTimeout(() => { if (st.call && !st.call.connectedAt) endCall('noanswer'); }, 35000);
    startRing('out');
    await joinRoom({ kind: 'dm', dm: dmId(me, uid), other: uid });
    if (video && st.call && !st.cam) await toggleCam();
    setView('call'); renderAll();
  } catch (e) { toast('Arama başlatılamadı: ' + e.message); endCall('error'); }
}

async function endCall(reason) {
  const c = st.call; if (!c) return;
  st.call = null;
  clearTimeout(c.timer); if (c.ringUnsub) c.ringUnsub(); stopRing();
  const me = st.user.uid;
  if (c.dir === 'out') Backend.remove(`ring/${c.other}/${me}`).catch(() => {});
  if (st.voice && st.voice.kind === 'dm') await leaveVoice(false);
  if (c.dir === 'out' && reason !== 'error') {
    const text = c.connectedAt ? `📞 ${c.video ? 'Görüntülü' : 'Sesli'} arama — ${dur(Date.now() - c.connectedAt)}`
      : reason === 'declined' ? '📞 Arama reddedildi' : '📞 Cevapsız arama';
    pushDm(c.other, text, 'call').catch(() => {});
  }
  if (reason === 'declined') toast(`${uname(c.other)} aramayı reddetti`);
  else if (reason === 'noanswer') toast(`${uname(c.other)} cevap vermedi`);
  else if (c.connectedAt) toast(`Arama bitti (${dur(Date.now() - c.connectedAt)})`);
  openDm(c.other);
  renderAll();
}

function onRing(v) {
  v = v || {};
  if (st.incoming && (!v[st.incoming.from] || v[st.incoming.from].state)) {
    const missed = !v[st.incoming.from];
    const from = st.incoming.from; hideIncoming();
    if (missed) notifyUser({ category: 'calls', title: 'Cevapsız arama', body: `${uname(from)} seni aradı`, action: { type: 'dm', uid: from } });
  }
  if (st.incoming) return;
  for (const [from, r] of Object.entries(v)) {
    if (!r || r.state || Date.now() - (r.at || 0) > 40000) continue;
    if (st.call && st.call.other === from) continue;
    if (isBlocked(from)) { Backend.update(`ring/${st.user.uid}/${from}`, { state: 'declined' }).catch(() => {}); continue; }
    watchUser(from);
    showIncoming(from, r); break;
  }
}
function showIncoming(from, r) {
  st.incoming = { from, r };
  fillAvatar($('#callAv'), r.name || uname(from), r.photo || uphoto(from));
  $('#callName').textContent = r.name || uname(from);
  $('#callType').textContent = r.type === 'video' ? '🎥 Görüntülü arıyor…' : '📞 Sesli arıyor…';
  $('#callHint').textContent = `Oyundaysan ${prettyAccel(S.hotkeys.answer)} ile kabul edebilirsin.`;
  $('#callModal').classList.remove('hidden');
  startRing('in');
  if (typeof uiRenderCallBanner === 'function') { uiRenderCallBanner(); if (st.lastDmMsgs && st.dmWith === from) renderDm(st.lastDmMsgs); }
  const t = `📞 ${r.name || uname(from)} ${r.type === 'video' ? 'görüntülü ' : ''}arıyor`;
  ovNote(t + ` — kabul: ${prettyAccel(S.hotkeys.answer)}`);
  notifyUser({ category: 'calls', title: t, body: 'Kabul etmek için tıkla', action: { type: 'call' } });
}
function hideIncoming() { st.incoming = null; stopRing(); $('#callModal').classList.add('hidden'); if (typeof uiRenderCallBanner === 'function') { uiRenderCallBanner(); if (st.lastDmMsgs) renderDm(st.lastDmMsgs); } }
async function acceptIncoming(withVideo) {
  if (!st.incoming) return;
  const { from, r } = st.incoming; hideIncoming();
  const me = st.user.uid;
  if (st.call) await endCall('hangup');
  await Backend.update(`ring/${me}/${from}`, { state: 'accepted' }).catch(() => {});
  st.call = { other: from, video: withVideo || r.type === 'video', dir: 'in', startedAt: Date.now() };
  await joinRoom({ kind: 'dm', dm: dmId(me, from), other: from });
  if (withVideo && !st.cam) await toggleCam();
  setTimeout(() => Backend.remove(`ring/${me}/${from}`).catch(() => {}), 2000);
  setView('call'); renderAll();
}
async function declineIncoming() {
  if (!st.incoming) return;
  const { from } = st.incoming; hideIncoming();
  await Backend.update(`ring/${st.user.uid}/${from}`, { state: 'declined' }).catch(() => {});
  setTimeout(() => Backend.remove(`ring/${st.user.uid}/${from}`).catch(() => {}), 2000);
}

// ---------- sabitleme ----------
function togglePin(uid) {
  const on = !st.pins[uid];
  Backend.set(`prefs/${st.user.uid}/pins/${uid}`, on ? true : null).catch(() => {});
  toast(on ? `${uname(uid)} sabitlendi 📌` : 'Sabitleme kaldırıldı');
}

// ---------- sunucu üye listesi ----------
function renderMemberPanel() {
  const box = $('#memberList2'); if (!box) return;
  box.innerHTML = '';
  const srv = st.sid && st.servers[st.sid];
  $('#memberPanel').classList.toggle('hidden', !srv);
  if (!srv) return;
  const uids = Object.keys(srv.members || {});
  uids.forEach(watchUser);
  const where = {};
  for (const [cid, users] of Object.entries(st.presence || {})) for (const uid of Object.keys(users || {})) where[uid] = (srv.channels && srv.channels[cid] && srv.channels[cid].name) || '';
  const on = uids.filter(online).sort((a, b) => uname(a).localeCompare(uname(b), 'tr'));
  const off = uids.filter((u) => !online(u)).sort((a, b) => uname(a).localeCompare(uname(b), 'tr'));
  const group = (title, list, isOff) => {
    if (!list.length) return;
    const g = document.createElement('div'); g.className = 'grp'; g.textContent = `${title} — ${list.length}`; box.append(g);
    for (const uid of list) {
      const row = document.createElement('div'); row.className = 'mem' + (isOff ? ' off' : '');
      const info = document.createElement('div'); info.style.minWidth = '0';
      const n = document.createElement('div'); n.className = 'name';
      n.textContent = uname(uid) + (uid === st.user.uid ? ' (sen)' : '');
      if (uid === srv.owner) { const c = document.createElement('span'); c.className = 'crown'; c.textContent = ' 👑'; c.title = 'Sunucu sahibi'; n.append(c); }
      info.append(n);
      if (where[uid] !== undefined) { const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = '🔊 ' + where[uid]; info.append(sub); }
      row.append(avatarWithDot(uid), info);
      row.onclick = (e) => showUserMenu(uid, e);
      box.append(row);
    }
  };
  group('ÇEVRİMİÇİ', on, false);
  group('ÇEVRİMDIŞI', off, true);
}

// ---------- kişi menüsü ----------
function hideUserMenu() { $('#userMenu').classList.add('hidden'); }
function showUserMenu(uid, ev) {
  ev.stopPropagation();
  const menu = $('#userMenu'); menu.innerHTML = '';
  const head = document.createElement('div'); head.className = 'um-head';
  const nm = document.createElement('div'); nm.textContent = uname(uid);
  const un = st.users[uid] && st.users[uid].username;
  if (un) { const s2 = document.createElement('div'); s2.className = 'um-user'; s2.textContent = '@' + un; nm.append(s2); }
  head.append(avatarWithDot(uid), nm); menu.append(head);
  const add = (label, fn, cls) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => { hideUserMenu(); fn(); }; menu.append(b); };
  if (uid === st.user.uid) add('⚙️ Ayarlarım', () => openSettings('account'));
  else {
    add('💬 Mesaj gönder', () => openDm(uid));
    add('📞 Sesli ara', () => startCall(uid, false));
    add('🎥 Görüntülü ara', () => startCall(uid, true));
    if (vinvRoom() && !vinvInChannel(uid)) add('📣 Sese çağır', () => inviteToVoice(uid));
    add(st.pins[uid] ? '📌 Sabitlemeyi kaldır' : '📌 Sohbeti sabitle', () => togglePin(uid));
    const f = st.friends[uid];
    if (!f) add('➕ Arkadaş ekle', () => addFriend(uid));
    else if (f === 'out') add('⏳ İsteği geri çek', () => removeFriend(uid));
    else if (f === 'in') add('✔ Arkadaşlık isteğini kabul et', () => acceptFriend(uid));
    else add('✖ Arkadaşlıktan çıkar', () => { if (confirm(uname(uid) + ' arkadaşlıktan çıkarılsın mı?')) removeFriend(uid); }, 'danger-text');
    add(isBlocked(uid) ? '🔓 Engeli kaldır' : '⛔ Engelle', () => (isBlocked(uid) ? unblockUser(uid) : blockUser(uid)), 'danger-text');
  }
  menu.classList.remove('hidden');
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(ev.clientY, innerHeight - r.height - 8) + 'px';
}

// ---------- arkadaşlar ----------
async function addFriend(uid) {
  const me = st.user.uid;
  if (st.friends[uid] === 'in') return acceptFriend(uid);
  try {
    await Backend.set(`friends/${me}/${uid}`, 'out');
    await Backend.set(`friends/${uid}/${me}`, 'in');
    toast(`${uname(uid)} kişisine arkadaşlık isteği gönderildi`);
  } catch (e) { toast('İstek gönderilemedi: ' + e.message); }
}
async function acceptFriend(uid) {
  const me = st.user.uid;
  await Backend.set(`friends/${me}/${uid}`, 'friend').catch(() => {});
  await Backend.set(`friends/${uid}/${me}`, 'friend').catch(() => {});
  toast(`${uname(uid)} artık arkadaşın 🎉`);
}
async function removeFriend(uid) {
  const me = st.user.uid;
  await Backend.remove(`friends/${me}/${uid}`).catch(() => {});
  await Backend.remove(`friends/${uid}/${me}`).catch(() => {});
}

function showFriends() {
  setViewHomeOnly();
  st.dmWith = null;
  if (typeof uiSyncCallModal === 'function') uiSyncCallModal();
  if (st.dmUnsub) { st.dmUnsub(); st.dmUnsub = null; }
  $('#friendsItem').classList.add('sel');
  $('#savedItem').classList.remove('sel'); $('#savedView').classList.add('hidden');
  $('#friendTabs').classList.remove('hidden');
  $('#dmActions').classList.add('hidden');
  if (st.typingUnsub) { st.typingUnsub(); st.typingUnsub = null; }
  $('#homeTitle').textContent = '👥 Arkadaşlar';
  $('#friendsView').classList.remove('hidden'); $('#dmView').classList.add('hidden');
  document.querySelectorAll('#friendTabs .tab').forEach((b) => b.classList.toggle('sel', b.dataset.ft === st.friendTab));
  renderFriends(); renderDmList();
}
function setViewHomeOnly() { if (st.view !== 'home') setView('home'); }
function showSavedMessages() {
  setViewHomeOnly(); st.dmWith = null;
  if (typeof uiSyncCallModal === 'function') uiSyncCallModal();
  if (st.dmUnsub) { st.dmUnsub(); st.dmUnsub = null; }
  if (st.typingUnsub) { st.typingUnsub(); st.typingUnsub = null; }
  $('#friendsItem').classList.remove('sel'); $('#savedItem').classList.add('sel');
  $('#friendTabs').classList.add('hidden'); $('#dmActions').classList.add('hidden');
  $('#homeTitle').textContent = '⭐ İşaretler';
  $('#friendsView').classList.add('hidden'); $('#dmView').classList.add('hidden'); $('#savedView').classList.remove('hidden');
  renderSavedMessages();
}

function renderFriends() {
  const box = $('#friendList'); box.innerHTML = '';
  let list = Object.entries(st.friends);
  if (st.friendTab === 'online') list = list.filter(([u, x]) => x === 'friend' && online(u));
  else if (st.friendTab === 'all') list = list.filter(([, x]) => x === 'friend');
  else list = list.filter(([, x]) => x === 'in' || x === 'out');
  list.sort((a, b) => uname(a[0]).localeCompare(uname(b[0]), 'tr'));
  if (!list.length) {
    const e = document.createElement('div'); e.className = 'muted pad';
    e.textContent = { online: 'Şu an çevrimiçi arkadaşın yok.', all: 'Henüz arkadaşın yok.', pending: 'Bekleyen istek yok.' }[st.friendTab];
    box.append(e); return;
  }
  for (const [uid, x] of list) {
    const row = document.createElement('div'); row.className = 'friend';
    const info = document.createElement('div'); info.className = 'info';
    const n = document.createElement('div'); n.className = 'name'; n.textContent = uname(uid);
    const sub = document.createElement('div'); sub.className = 'sub';
    const un = st.users[uid] && st.users[uid].username;
    sub.textContent = (un ? '@' + un + ' · ' : '') + (x === 'in' ? 'Sana arkadaşlık isteği gönderdi' : x === 'out' ? 'İstek gönderildi' : online(uid) ? 'Çevrimiçi' : 'Çevrimdışı');
    info.append(n, sub);
    const acts = document.createElement('div'); acts.className = 'acts';
    const btn = (t, title, fn, cls) => { const b = document.createElement('button'); b.className = 'circle-btn ' + (cls || ''); b.textContent = t; b.title = title; b.onclick = (e) => { e.stopPropagation(); fn(); }; acts.append(b); };
    if (x === 'in') { btn('✔', 'Kabul et', () => acceptFriend(uid), 'ok'); btn('✖', 'Reddet', () => removeFriend(uid), 'no'); }
    else if (x === 'out') btn('✖', 'İsteği geri çek', () => removeFriend(uid), 'no');
    else btn('💬', 'Mesaj gönder', () => openDm(uid));
    row.append(avatarWithDot(uid), info, acts);
    box.append(row);
  }
}

// ---------- özel mesajlar ----------
function dmId(a, b) { return [a, b].sort().join('_'); }

function renderDmList() {
  const box = $('#dmList'); if (!box || !st.user) return;
  box.innerHTML = '';
  const me = st.user.uid;
  const ids = new Set([...Object.keys(st.dmIndex).filter((u) => st.dmIndex[u]), ...Object.keys(st.friends).filter((u) => st.friends[u] === 'friend'), ...Object.keys(st.pins)]);
  ids.delete(me);
  for (const u of [...ids]) if ((isBlocked(u) && !st.pins[u] && u !== st.dmWith) || !dmFindMatch(u)) ids.delete(u);
  const at = (u) => (st.dmIndex[u] && st.dmIndex[u].at) || 0;
  const list = [...ids].sort((a, b) => at(b) - at(a) || uname(a).localeCompare(uname(b), 'tr'));
  const pinned = list.filter((u) => st.pins[u]), rest = list.filter((u) => !st.pins[u]);
  $('#noDm').classList.toggle('hidden', list.length > 0);
  const row = (uid) => {
    watchUser(uid);
    const e = st.dmIndex[uid];
    const unread = e && e.unread && e.from !== me;
    const r = document.createElement('div');
    r.className = 'dm-item' + (st.dmWith === uid ? ' sel' : '') + (unread ? ' unread' : '');
    const tx = document.createElement('div'); tx.className = 'txt';
    const n = document.createElement('div'); n.className = 'name'; n.textContent = uname(uid) + (st.pins[uid] ? ' 📌' : '');
    tx.append(n);
    if (e && e.last) { const l = document.createElement('div'); l.className = 'last'; l.textContent = (e.from === me ? 'Sen: ' : '') + e.last; tx.append(l); }
    r.append(avatarWithDot(uid), tx);
    if (st.call && st.call.other === uid) { const c = document.createElement('span'); c.textContent = '📞'; r.append(c); }
    if (unread) { const c = document.createElement('span'); c.className = 'count'; c.textContent = '•'; r.append(c); }
    r.onclick = () => openDm(uid);
    r.oncontextmenu = (ev) => { ev.preventDefault(); showUserMenu(uid, ev); };
    box.append(r);
  };
  if (pinned.length) { const h = document.createElement('div'); h.className = 'pin-head'; h.textContent = '📌 SABİTLENENLER'; box.append(h); pinned.forEach(row); }
  if (pinned.length && rest.length) { const h = document.createElement('div'); h.className = 'pin-head'; h.textContent = 'TÜMÜ'; box.append(h); }
  rest.forEach(row);
}

function renderDmHeader() {
  if (!st.dmWith) return;
  const md = modeOf(st.dmWith);
  $('#homeTitle').textContent = '@ ' + uname(st.dmWith) + ({ online: '  ● çevrimiçi', dnd: '  ⛔ rahatsız etmeyin' }[md] || '');
  $('#dmPinBtn').title = st.pins[st.dmWith] ? 'Sabitlemeyi kaldır' : 'Sohbeti sabitle';
  $('#dmPinBtn').style.opacity = st.pins[st.dmWith] ? '1' : '.55';
}

function openDm(uid) {
  setViewHomeOnly();
  watchUser(uid);
  st.dmWith = uid;
  st.lastDmMsgs = null;
  uiOnDmOpen(uid);
  $('#friendsItem').classList.remove('sel');
  $('#savedItem').classList.remove('sel'); $('#savedView').classList.add('hidden');
  $('#friendTabs').classList.add('hidden');
  $('#dmActions').classList.remove('hidden');
  $('#friendsView').classList.add('hidden'); $('#dmView').classList.remove('hidden');
  if (st.typingUnsub) st.typingUnsub();
  st.typingOther = 0; renderTyping();
  st.typingUnsub = Backend.on(`typing/${dmId(st.user.uid, uid)}`, (v) => { st.typingOther = (v && v[uid]) || 0; renderTyping(); });
  renderDmHeader();
  if (st.dmUnsub) st.dmUnsub();
  $('#dmLog').innerHTML = '<div class="muted pad">Yükleniyor…</div>';
  st.dmUnsub = Backend.onLast(`dms/${dmId(st.user.uid, uid)}/messages`, 150, (v) => renderDm(v || {}));
  const e = st.dmIndex[uid];
  if (e && e.unread && e.from !== st.user.uid) Backend.update(`dmIndex/${st.user.uid}/${uid}`, { unread: false }).catch(() => {});
  renderDmList();
  setTimeout(() => $('#dmInput').focus(), 0);
}

function linkify(el, text) {
  const re = /(https?:\/\/[^\s<]+)/g; let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) el.append(document.createTextNode(text.slice(last, m.index)));
    const a = document.createElement('a'); a.textContent = m[1]; a.title = 'Tarayıcıda aç';
    const url = m[1]; a.onclick = () => window.native.openUrl(url);
    el.append(a); last = m.index + m[1].length;
  }
  if (last < text.length) el.append(document.createTextNode(text.slice(last)));
}

function dmMsgEl(id, m, cont) {
  const me = st.user.uid;
  const row = document.createElement('div'); row.className = 'msg' + (cont ? ' cont' : '');
  const av = document.createElement('div'); av.className = 'avatar'; fillAvatar(av, uname(m.from), uphoto(m.from));
  const body = document.createElement('div'); body.style.minWidth = '0'; body.style.flex = '1';
  if (!cont) {
    const h = document.createElement('div'); h.className = 'head'; h.textContent = uname(m.from);
    const t = document.createElement('span'); t.className = 'time';
    t.textContent = new Date(m.at).toLocaleString(S.lang === 'en' ? 'en-US' : 'tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: S.timeFormat === '12' });
    h.append(t); body.append(h);
  }
  const tx = document.createElement('div'); tx.className = 'text'; linkify(tx, m.text);
  body.append(tx); row.append(av, body);
  if (m.from === me) {
    const del = document.createElement('button'); del.className = 'del'; del.textContent = '🗑'; del.title = 'Mesajı sil';
    del.onclick = () => Backend.remove(`dms/${dmId(me, st.dmWith)}/messages/${id}`).catch((e) => toast('Silinemedi: ' + e.message));
    row.append(del);
  }
  return row;
}
function callRowEl(id, m) {
  const me = st.user.uid;
  const row = document.createElement('div'); row.className = 'msg callrow';
  const ic = document.createElement('span'); ic.className = 'cr-ic'; ic.textContent = '📞';
  const tx = document.createElement('span');
  const t = new Date(m.at).toLocaleString(S.lang === 'en' ? 'en-US' : 'tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: S.timeFormat === '12' });
  if (m.kind === 'sinvite') {
    ic.textContent = '📨';
    const who = document.createElement('b'); who.textContent = m.from === me ? 'Sen' : uname(m.from);
    tx.append(who, document.createTextNode(' ' + m.text.replace(/^📨\s*/, '').replace(/\s*\(davet kodu: [A-Z0-9]{8}\)$/, '')));
    const code = (/davet kodu: ([A-Z0-9]{8})\)$/.exec(m.text) || [])[1];
    if (code) { const a = document.createElement('a'); a.className = 'join'; a.textContent = st.servers[code] ? 'Sunucuya git' : 'Sunucuya katıl'; a.onclick = () => joinServerById(code); tx.append(document.createTextNode(' — '), a); }
  } else if (m.kind === 'vinvite') {
    ic.textContent = '📣';
    const who = document.createElement('b'); who.textContent = m.from === me ? 'Sen' : uname(m.from);
    tx.append(who, document.createTextNode(' ' + m.text.replace(/^📣\s*/, '')));
    if (m.from !== me) { const a = document.createElement('a'); a.className = 'join'; a.textContent = 'Kanala katıl'; a.onclick = () => vinvFromDm(m.from, m); tx.append(document.createTextNode(' — '), a); }
  } else if (m.kind === 'call-start') {
    const who = document.createElement('b'); who.textContent = m.from === me ? 'Sen' : uname(m.from);
    tx.append(who, document.createTextNode(' ' + m.text.replace(/^📞\s*/, '')));
    const ringing = m.from !== me && st.incoming && st.incoming.from === m.from && Date.now() - m.at < 40000;
    const live = st.call && st.call.other === (m.from === me ? st.dmWith : m.from) && Date.now() - m.at < 6 * 3600e3;
    if (ringing || live) {
      const a = document.createElement('a'); a.className = 'join'; a.textContent = ringing ? 'Aramaya katıl' : 'Aramaya git';
      a.onclick = () => (ringing ? acceptIncoming(false) : setView('call'));
      tx.append(document.createTextNode(' — '), a);
    }
  } else {
    const missed = /Cevapsız/.test(m.text) && m.from !== me;
    tx.textContent = missed ? `${uname(m.from)} seni aradı ama cevap vermedin.` : m.text.replace(/^📞\s*/, '');
    if (missed) ic.classList.add('missed');
  }
  const tm = document.createElement('span'); tm.className = 'time'; tm.textContent = t;
  row.append(ic, tx, tm);
  return row;
}

function renderDm(msgs) {
  const log = $('#dmLog');
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  log.innerHTML = '';
  st.lastDmMsgs = msgs;
  let list = Object.entries(msgs).filter(([, m]) => m && m.text).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  if (st.dmFilter) list = list.filter(([, m]) => m.text.toLocaleLowerCase('tr-TR').includes(st.dmFilter));
  if (!list.length && st.dmFilter) { log.innerHTML = '<div class="muted pad">Aramayla eşleşen mesaj yok.</div>'; return; }
  if (!list.length) { log.innerHTML = '<div class="muted pad">Bu sohbetin başlangıcı. İlk mesajı sen gönder 👋</div>'; return; }
  let prev = null, newDone = false;
  const me = st.user.uid;
  const blocked = isBlocked(st.dmWith);
  for (const [id, m] of list) {
    if (!newDone && st.dmReadAtOpen && m.from !== me && m.at > st.dmReadAtOpen && !st.dmFilter) { const ns = document.createElement('div'); ns.className = 'new-sep'; ns.innerHTML = '<span>YENİ</span>'; log.append(ns); newDone = true; prev = null; }
    if (m.kind === 'call' || m.kind === 'call-start' || m.kind === 'vinvite' || m.kind === 'sinvite') { log.append(callRowEl(id, m)); prev = m; continue; }
    if (blocked && m.from !== me) { const b = document.createElement('div'); b.className = 'blocked-msg'; b.textContent = 'Engellediğin kullanıcıdan 1 mesaj — göster'; b.onclick = () => { b.replaceWith(dmMsgEl(id, m, false)); }; log.append(b); prev = null; continue; }
    const cont = prev && prev.from === m.from && m.at - prev.at < 5 * 60 * 1000 && m.kind !== 'call' && prev.kind !== 'call';
    log.append(dmMsgEl(id, m, cont));
    prev = m;
  }
  if (atBottom || !renderDm.done) log.scrollTop = log.scrollHeight;
  renderDm.done = true;
  const e = st.dmIndex[st.dmWith];
  if (e && e.unread && e.from !== me) Backend.update(`dmIndex/${me}/${st.dmWith}`, { unread: false }).catch(() => {});
}

function renderTyping() {
  const t = st.typingOther && Date.now() - st.typingOther < 6000;
  $('#typingText').textContent = t ? `${uname(st.dmWith)} yazıyor…` : '';
}
setInterval(() => { if (st.dmWith) renderTyping(); }, 1000);
let lastTypingSent = 0;
function sendTyping() {
  if (!st.dmWith) return;
  const now = Date.now(); if (now - lastTypingSent < 3000) return;
  lastTypingSent = now;
  const p = `typing/${dmId(st.user.uid, st.dmWith)}/${st.user.uid}`;
  Backend.set(p, now).catch(() => {}); Backend.removeOnDisconnect(p).catch(() => {});
}

async function pushDm(other, text, kind) {
  const me = st.user.uid, at = Date.now();
  const short = text.slice(0, 80);
  const msg = { from: me, text: text.slice(0, 1000), at }; if (kind) msg.kind = kind;
  await Backend.push(`dms/${dmId(me, other)}/messages`, msg);
  await Backend.set(`dmIndex/${me}/${other}`, { last: short, at, from: me, unread: false });
  await Backend.set(`dmIndex/${other}/${me}`, { last: short, at, from: me, unread: true });
}

async function sendDm() {
  const text = $('#dmInput').value.trim();
  const other = st.dmWith;
  if (!text || !other) return;
  $('#dmInput').value = '';
  lastTypingSent = 0;
  Backend.remove(`typing/${dmId(st.user.uid, other)}/${st.user.uid}`).catch(() => {});
  try { await pushDm(other, text); }
  catch (e) { toast('Mesaj gönderilemedi: ' + e.message); $('#dmInput').value = text; }
}

// ---------- güncelleme ----------
function onUpdateStatus(u) {
  if (!u) return;
  st.update = u;
  renderUpdatePane();
  const ready = u.state === 'ready';
  $('#updateBar').classList.toggle('hidden', !ready);
  $('#updDot').classList.toggle('hidden', !ready);
  if (ready) maybeAskUpdate();
}
function maybeAskUpdate() {
  if (st.update.state !== 'ready' || Date.now() < st.updSnoozeUntil) return;
  $('#updModalVer').textContent = st.update.version || '';
  $('#updateModal').classList.remove('hidden');
}
// güncelleme: önce ekranda geri sayım, sonra kurulum penceresi; bitince uygulama açılır ve sese geri girer
let updTimer = null;
function installUpdate() {
  if (st.update.state !== 'ready') return;
  $('#updateModal').classList.add('hidden');
  $('#updatingScreen').classList.remove('hidden');
  let left = 5;
  const tick = () => {
    $('#updatingText').textContent = `Sürüm ${st.update.version || ''} indirildi. ${left} saniye içinde kurulum başlıyor…`;
    $('#updatingBar').style.width = ((5 - left) / 5) * 100 + '%';
    if (left-- <= 0) {
      clearInterval(updTimer);
      $('#updatingText').textContent = 'Kurulum başlıyor…';
      if (st.voice) {
        localStorage.setItem('oyunses-resume', JSON.stringify({ ...st.voice, at: Date.now() }));
        broadcast({ t: 'bye' });
      }
      localStorage.setItem('oyunses-updated-from', st.version || '');
      setTimeout(() => window.native.installUpdate(), 400);
    }
  };
  tick(); updTimer = setInterval(tick, 1000);
}
function cancelUpdate() {
  clearInterval(updTimer);
  $('#updatingScreen').classList.add('hidden');
  toast('Güncelleme ertelendi. Ayarlar > Güncellemeler\'den istediğin zaman kurabilirsin.');
}
function renderUpdatePane() {
  const u = st.update || {};
  const t = {
    idle: 'Güncellemeler her açılışta ve yarım saatte bir otomatik denetlenir.',
    checking: 'Denetleniyor…',
    none: 'En güncel sürümü kullanıyorsun ✔',
    downloading: `Yeni sürüm ${u.version || ''} indiriliyor… %${u.percent || 0}`,
    ready: `Yeni sürüm ${u.version || ''} hazır. Kurmak için “Şimdi güncelle”ye bas.`,
    error: 'Güncelleme denetlenemedi. İnternet bağlantını kontrol edip tekrar dene.',
    dev: 'Bu kopya geliştirici sürümü; güncelleme denetlenmiyor.',
  }[u.state] || '';
  $('#updText').textContent = t;
  $('#updProg').classList.toggle('hidden', u.state !== 'downloading');
  $('#updBar').style.width = (u.percent || 0) + '%';
  $('#installUpdBtn').classList.toggle('hidden', u.state !== 'ready');
  $('#checkUpdBtn').disabled = u.state === 'checking' || u.state === 'downloading';
}

// ---------- hesap: kullanıcı adı ve şifre ----------
function renderAccount() {
  $('#accUser').textContent = st.username ? '@' + st.username : '—';
  const email = Backend.googleEmail() || '';
  if (!email) { $('#accGmail').textContent = 'Google hesabı bağlı değil'; $('#accEmailToggle').classList.add('hidden'); }
  else {
    $('#accEmailToggle').classList.remove('hidden');
    const at = email.lastIndexOf('@'), local = at > 0 ? email.slice(0, at) : email, domain = at > 0 ? email.slice(at) : '';
    const masked = local.slice(0, 1) + '•'.repeat(Math.max(3, Math.min(8, local.length - 1))) + domain;
    $('#accGmail').textContent = S.showEmail ? email : masked;
    $('#accEmailToggle').textContent = S.showEmail ? 'Gizle' : 'Göster';
  }
  $('#accMail').textContent = st.username ? '@' + st.username : '';
  $('#accPassState').textContent = Backend.hasPassword() ? '•••••••• (kullanıcı adınla giriş açık)' : 'Belirlenmemiş';
  $('#accForm').classList.add('hidden');
}
let accMode = null;
function openAccForm(mode) {
  accMode = mode;
  $('#accForm').classList.remove('hidden'); $('#accError').textContent = '';
  $('#accFormUserWrap').classList.toggle('hidden', mode !== 'user');
  $('#accPassLabel').textContent = mode === 'user' ? 'Şifre (yeni ya da mevcut şifren)' : 'Yeni şifre';
  $('#accNewUser').value = st.username || ''; $('#accUserHint').textContent = '';
  $('#accNewPass').value = $('#accNewPass2').value = '';
  (mode === 'user' ? $('#accNewUser') : $('#accNewPass')).focus();
}
async function withRecentLogin(fn) {
  try { return await fn(); }
  catch (e) {
    if (e && e.code === 'auth/requires-recent-login') {
      $('#accError').textContent = 'Güvenlik için tarayıcında Google ile bir kez doğrula…';
      await Backend.reauthGoogle();
      return await fn();
    }
    throw e;
  }
}
async function saveAccForm() {
  const pw = $('#accNewPass').value, pw2 = $('#accNewPass2').value;
  const perr = checkPasswords(pw, pw2); if (perr) { $('#accError').textContent = perr; return; }
  $('#accSave').disabled = true; $('#accError').textContent = 'Kaydediliyor…';
  const uid = st.user.uid;
  try {
    if (accMode === 'pass') {
      await withRecentLogin(() => Backend.hasPassword() ? Backend.changePassword(pw) : Backend.linkPassword(st.username, pw));
      toast('Şifren değiştirildi ✔');
    } else {
      const name = $('#accNewUser').value.trim().toLowerCase();
      if (!UNAME_RE.test(name)) throw new Error('Kullanıcı adını kontrol et.');
      if (name !== st.username) {
        const owner = await Backend.get('usernames/' + name);
        if (owner && owner !== uid) throw { code: 'auth/email-already-in-use' };
        if (!owner) await Backend.set('usernames/' + name, uid);
        const old = st.username;
        try {
          await withRecentLogin(async () => { if (Backend.hasPassword()) await Backend.unlinkPassword(); await Backend.linkPassword(name, pw); });
        } catch (e) {
          await Backend.remove('usernames/' + name).catch(() => {});
          if (old && !Backend.hasPassword()) await Backend.linkPassword(old, pw).catch(() => {});
          throw e;
        }
        await Backend.update('users/' + uid, { username: name });
        if (old) await Backend.remove('usernames/' + old).catch(() => {});
        st.username = name; localStorage.setItem('oyunses-last-user', name); localStorage.setItem('oyunses-acct-' + uid, name);
        toast(`Kullanıcı adın artık @${name} ✔`);
      }
    }
    renderAccount();
  } catch (e) { $('#accError').textContent = e.code ? authErr(e) : e.message; }
  finally { $('#accSave').disabled = false; }
}

async function addFriendByName() {
  const name = $('#addFriendUser').value.trim().replace(/^@/, '').toLowerCase();
  const hint = $('#addFriendHint'); hint.className = 'hint-line';
  if (!UNAME_RE.test(name)) { hint.textContent = 'Geçerli bir kullanıcı adı yaz.'; hint.classList.add('bad'); return; }
  const uid = await Backend.get('usernames/' + name).catch(() => null);
  if (!uid) { hint.textContent = `@${name} adında bir kullanıcı bulunamadı.`; hint.classList.add('bad'); return; }
  if (uid === st.user.uid) { hint.textContent = 'Bu senin kullanıcı adın 🙂'; hint.classList.add('bad'); return; }
  if (st.friends[uid] === 'friend') { hint.textContent = `@${name} zaten arkadaşın.`; return; }
  watchUser(uid);
  await addFriend(uid);
  hint.textContent = `✔ @${name} kişisine istek gönderildi`; hint.classList.add('ok');
  $('#addFriendUser').value = '';
}

function setSettingsTab(tab) {
  document.querySelectorAll('.set-tab[data-tab]').forEach((b) => b.classList.toggle('sel', b.dataset.tab === tab));
  document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== tab));
}

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
}

// beklenmeyen bir hata olursa boş ekran yerine ne olduğunu göster
function fatal(msg) {
  if (!$('#app').classList.contains('hidden')) { toast('Hata: ' + msg, 6000); return; }
  splashStatus('Bir sorun oluştu', msg + '\n\n“Tekrar dene”ye bas. Sorun sürerse bu yazının fotoğrafını gönder.', true);
}
window.addEventListener('error', (e) => fatal(e.message || String(e.error)));
window.addEventListener('unhandledrejection', (e) => { const m = (e.reason && e.reason.message) || String(e.reason); if (!/timeout/.test(m)) fatal(m); });

(async function init() {
  $('#splashRetry').onclick = () => { if (st.retryNow) st.retryNow(); else location.reload(); };
  $('#splashLogout').onclick = async () => { try { await Backend.logout(); } catch {} localStorage.removeItem('oyunses-had-session'); location.reload(); };
  bindUI();
  document.body.classList.add('novoice');
  try {
    const v = await window.native.version();
    $('#joinVer').textContent = 'Sürüm ' + v; $('#verText').textContent = 'OyunSes ' + v; st.version = v;
  } catch {}
  window.native.onUpdateStatus(onUpdateStatus);
  window.native.updateState().then(onUpdateStatus).catch(() => {});

  // diğer betikler (chat.js, emoji.js, ui.js, i18n.js) yüklenmeden oturum açılmasın
  if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
  if (localStorage.getItem('oyunses-mock')) { // yalnızca geliştirici testi
    await loadScript('test/mock-backend.js');
    Backend = window.makeMockBackend();
  } else {
    Backend = makeFirebaseBackend();
  }
  Backend.onConnected && Backend.onConnected((ok) => { if (st.user && !ok) setConn('wait'); });
  Backend.onAuth(onUser);
})();
