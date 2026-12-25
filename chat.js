'use strict';
/* OyunSes — yazılı kanallar (1.7)
   Veri:  chan/{sid}/{cid}/messages/{mid}  {from, text, at, edited?, reply?, att?[]}
          chan/{sid}/{cid}/messages/{mid}/reactions/{emoji}/{uid} = true
          chan/{sid}/{cid}/threads/{root}/{mid}, chan/{sid}/{cid}/tmeta/{root} {n, at}
          chan/{sid}/{cid}/pins/{mid} = true, chan/{sid}/{cid}/meta {last, from, text}
          chanTyping/{sid}/{cid}/{uid}, mentions/{uid}/{mid}, prefs/{uid}/read/{sid}_{cid}
   Sunucu kanalı: servers/{sid}/channels/{cid} {name, order, type:'text'|'voice'(yoksa ses), cat?}
                  servers/{sid}/categories/{catid} {name, order}  */

const QUICK_EMOJI = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '👀'];
const EMOJI_ALL = ['😀', '😁', '😂', '🤣', '😊', '😍', '😘', '😎', '🤔', '😏', '😴', '😭', '😡', '🤯', '🥳', '😱',
  '👍', '👎', '👏', '🙏', '💪', '👌', '✌️', '🤝', '❤️', '💔', '🔥', '⭐', '🎉', '💯', '✅', '❌',
  '🎮', '🕹️', '🏆', '🎯', '🚗', '🚜', '🌾', '🔫', '💰', '🍕', '🍺', '☕', '🎬', '🎵', '👀', '💀'];
const MAX_FILE = 1024 * 1024; // ücretsiz planda tek dosya sınırı (1 MB)

const CH = {
  cid: null, limit: 100, msgs: {}, unsub: null, typingUnsub: null, typing: {},
  pins: {}, pinsUnsub: null, tmeta: {}, tmetaUnsub: null,
  reply: null, attach: [], thread: null, threadUnsub: null, threadMsgs: {},
  side: null, meta: {}, metaUnsubs: {}, read: {}, mentions: {}, inited: false,
  collapsed: safeParse(localStorage.getItem('oyunses-collapsed')), lastTyping: 0, pendingJump: null,
};

// ---------- yardımcılar ----------
function chKey(sid, cid) { return `${sid}_${cid}`; }
function msgId() { return Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 6); }
function chanPath(sid, cid) { return `chan/${sid}/${cid}`; }
function curSrv() { return st.sid && st.servers[st.sid]; }
function isOwner(sid) { const s = st.servers[sid || st.sid]; return !!(s && s.owner === st.user.uid); }
function chanName(sid, cid) { const s = st.servers[sid]; const c = s && s.channels && s.channels[cid]; return c ? c.name : ''; }
function isText(ch) { return ch && ch.type === 'text'; }
function excerpt(t, n = 100) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
function usernameOf(uid) { return (st.users[uid] && st.users[uid].username) || ''; }
function memberUids(sid) { const s = st.servers[sid]; return Object.keys((s && s.members) || {}); }
function fmtTime(at) { return new Date(at).toLocaleTimeString(S.lang === 'en' ? 'en-US' : 'tr-TR', { hour: '2-digit', minute: '2-digit', hour12: S.timeFormat === '12' }); }
function fmtDay(at) {
  const d = new Date(at), t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Bugün';
  if (d.toDateString() === y.toDateString()) return 'Dün';
  return d.toLocaleDateString(S.lang === 'en' ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ---------- başlangıç ----------
function chatInit() {
  if (CH.inited) return; CH.inited = true;
  const me = st.user.uid;
  Backend.on(`prefs/${me}/read`, (v) => { CH.read = v || {}; renderChannels(); renderServers(); });
  let first = true;
  Backend.on(`mentions/${me}`, (v) => {
    const prev = CH.mentions; CH.mentions = v || {};
    if (!first) {
      for (const [id, m] of Object.entries(CH.mentions)) {
        if (prev[id] || !m) continue;
        const viewing = st.view === 'server' && st.sid === m.sid && CH.cid === m.cid && document.hasFocus();
        if (viewing) { Backend.remove(`mentions/${me}/${id}`).catch(() => {}); continue; }
        const where = `#${chanName(m.sid, m.cid)}`;
        if (S.notifyMentions !== false) {
          const preview = S.showNotificationContent === false ? 'Kanalında yeni bir bildirim var.' : m.text;
          toast(`💬 ${uname(m.from)} seni etiketledi (${where}): ${preview}`, 6000);
          ovNote(`💬 ${uname(m.from)} seni etiketledi: ${preview}`);
        }
        notifyUser({ category: 'mentions', title: `${uname(m.from)} seni etiketledi · ${where}`, body: m.text, action: { type: 'msg', sid: m.sid, cid: m.cid, mid: m.mid }, sound: true });
      }
    }
    first = false;
    renderChannels(); renderServers(); updateHomeBadge();
  });
  bindChatUI();
}

// her sunucunun yazı kanallarının "son mesaj" bilgisini izle (okunmadı işareti için)
function watchMetas() {
  const want = new Set();
  for (const [sid, srv] of Object.entries(st.servers)) {
    for (const [cid, ch] of Object.entries(srv.channels || {})) {
      if (!isText(ch)) continue;
      const k = chKey(sid, cid); want.add(k);
      if (!CH.metaUnsubs[k]) {
        CH.metaUnsubs[k] = Backend.on(`${chanPath(sid, cid)}/meta`, (m) => {
          CH.meta[k] = m || null;
          if (st.sid === sid && CH.cid === cid && m && document.hasFocus()) markRead(sid, cid);
          scheduleChanRender();
        });
      }
    }
  }
  for (const k of Object.keys(CH.metaUnsubs)) if (!want.has(k)) { CH.metaUnsubs[k](); delete CH.metaUnsubs[k]; delete CH.meta[k]; }
}
let chanRenderT = null;
function scheduleChanRender() { clearTimeout(chanRenderT); chanRenderT = setTimeout(() => { renderChannels(); renderServers(); }, 80); }

function isUnread(sid, cid) {
  const m = CH.meta[chKey(sid, cid)];
  return !!(m && m.last && m.from !== st.user.uid && m.last > (CH.read[chKey(sid, cid)] || 0));
}
function mentionCount(sid, cid) {
  return Object.values(CH.mentions).filter((m) => m && m.sid === sid && (!cid || m.cid === cid)).length;
}
function serverUnread(sid) {
  const srv = st.servers[sid]; if (!srv) return false;
  return Object.entries(srv.channels || {}).some(([cid, ch]) => isText(ch) && isUnread(sid, cid));
}
function markRead(sid, cid) {
  const k = chKey(sid, cid);
  const m = CH.meta[k]; const at = Math.max(Date.now(), (m && m.last) || 0);
  if ((CH.read[k] || 0) >= ((m && m.last) || 0) && CH.read[k]) return;
  CH.read[k] = at;
  Backend.set(`prefs/${st.user.uid}/read/${k}`, at).catch(() => {});
  for (const [id, x] of Object.entries(CH.mentions)) if (x && x.sid === sid && x.cid === cid) Backend.remove(`mentions/${st.user.uid}/${id}`).catch(() => {});
}
window.addEventListener('focus', () => { if (CH.cid && st.sid && st.view === 'server') markRead(st.sid, CH.cid); });

// sunucu simgesinde okunmamış / etiket işareti (app.js renderServers çağırır)
function chatDecorateServer(btn, sid) {
  if (serverUnread(sid) && !(sid === st.sid && st.view === 'server')) { const d = document.createElement('span'); d.className = 'unread-dot'; btn.append(d); }
  const n = mentionCount(sid);
  if (n) { const b = document.createElement('span'); b.className = 'rail-badge'; b.textContent = n; btn.append(b); }
}

// ---------- kanal listesi (kategorili) ----------
function renderChannelList(srv, box) {
  watchMetas();
  const chans = Object.entries(srv.channels || {}).sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const cats = Object.entries(srv.categories || {}).sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const group = (list) => {
    for (const [cid, ch] of list) box.append(isText(ch) ? textChannelEl(cid, ch, srv) : voiceChannelEl(cid, ch, srv));
  };
  // kategorisiz kanallar en üstte
  group(chans.filter(([, ch]) => !ch.cat || !(srv.categories || {})[ch.cat]));
  for (const [catId, cat] of cats) {
    const head = document.createElement('div');
    const closed = !!CH.collapsed[`${st.sid}_${catId}`];
    head.className = 'cat-head' + (closed ? ' closed' : '');
    head.innerHTML = '<span><span class="arrow">▾</span> <span class="cn"></span></span>';
    head.querySelector('.cn').textContent = cat.name.toUpperCase();
    const list = chans.filter(([, ch]) => ch.cat === catId);
    if (isOwner()) {
      const add = document.createElement('button'); add.className = 'mini'; add.textContent = '+'; add.title = 'Bu kategoriye kanal ekle';
      add.onclick = (e) => { e.stopPropagation(); openChannelModal(catId); };
      head.append(add);
      head.oncontextmenu = (e) => { e.preventDefault(); categoryMenu(catId, e); };
    }
    head.onclick = () => {
      CH.collapsed[`${st.sid}_${catId}`] = !closed;
      localStorage.setItem('oyunses-collapsed', JSON.stringify(CH.collapsed)); renderChannels();
    };
    box.append(head);
    // kapalı kategoride yine de seçili/okunmamış/sesli kanallar görünür
    group(closed ? list.filter(([cid, ch]) => CH.cid === cid || (isText(ch) ? isUnread(st.sid, cid) : (st.presence[cid] && Object.keys(st.presence[cid]).length))) : list);
  }
}

function textChannelEl(cid, ch, srv) {
  const wrap = document.createElement('div');
  const unread = isUnread(st.sid, cid);
  const sel = CH.cid === cid && document.body.classList.contains('text-mode');
  wrap.className = 'chan text' + (sel ? ' sel' : '') + (unread && !sel ? ' unread' : '');
  const row = document.createElement('div'); row.className = 'chan-row';
  row.innerHTML = '<span class="ic">#</span><span class="cname"></span>';
  row.querySelector('.cname').textContent = ch.name;
  const n = mentionCount(st.sid, cid);
  if (n) { const b = document.createElement('span'); b.className = 'mention-count'; b.textContent = n; row.append(b); }
  row.onclick = () => openText(cid);
  if (isOwner()) row.oncontextmenu = (e) => { e.preventDefault(); channelMenu(cid, e); };
  wrap.append(row);
  return wrap;
}

// ---------- kanal ve kategori yönetimi (şimdilik sunucu sahibi; roller Aşama 2) ----------
function openChannelModal(catId) {
  const srv = curSrv(); if (!srv) return;
  const sel = $('#newChannelCat'); sel.innerHTML = '';
  sel.add(new Option('— Kategori yok —', ''));
  for (const [id, c] of Object.entries(srv.categories || {}).sort((a, b) => (a[1].order || 0) - (b[1].order || 0))) sel.add(new Option(c.name, id));
  sel.value = catId || '';
  $('#newChannelName').value = ''; $('#newCatName').value = '';
  $('#channelModal').classList.remove('hidden'); $('#newChannelName').focus();
}
async function chatAddChannel() {
  const name = $('#newChannelName').value.trim();
  if (!name || !st.sid) return;
  const type = document.querySelector('input[name=chType]:checked').value;
  const srv = curSrv();
  const order = Object.keys((srv && srv.channels) || {}).length;
  const cid = 'c' + makeCode(6).toLowerCase();
  const data = { name: (type === 'text' ? name.toLowerCase().replace(/\s+/g, '-') : name).slice(0, 24), order, type };
  if ($('#newChannelCat').value) data.cat = $('#newChannelCat').value;
  try {
    await Backend.set(`servers/${st.sid}/channels/${cid}`, data);
    $('#channelModal').classList.add('hidden');
    if (type === 'text') openText(cid);
  } catch (e) { toast('Kanal eklenemedi: ' + e.message); }
}
async function addCategory() {
  const name = $('#newCatName').value.trim(); if (!name || !st.sid) return;
  const srv = curSrv();
  const id = 'k' + makeCode(6).toLowerCase();
  await Backend.set(`servers/${st.sid}/categories/${id}`, { name: name.slice(0, 24), order: Object.keys(srv.categories || {}).length }).catch((e) => toast(e.message));
  const sel = $('#newChannelCat'); sel.add(new Option(name, id)); sel.value = id; $('#newCatName').value = '';
  toast(`“${name}” kategorisi eklendi`);
}
function popMenu(ev, items) {
  ev.stopPropagation();
  const menu = $('#userMenu'); menu.innerHTML = '';
  for (const [label, fn, cls] of items) {
    const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls;
    b.onclick = () => { hideUserMenu(); fn(); }; menu.append(b);
  }
  menu.classList.remove('hidden');
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(ev.clientY, innerHeight - r.height - 8) + 'px';
}
function channelMenu(cid, ev) {
  const srv = curSrv(); const ch = srv.channels[cid];
  popMenu(ev, [
    ['✏️ Yeniden adlandır', async () => {
      const n = await askText('Kanalı yeniden adlandır', ch.name); if (!n || !n.trim()) return;
      await Backend.update(`servers/${st.sid}/channels/${cid}`, { name: (isText(ch) ? n.trim().toLowerCase().replace(/\s+/g, '-') : n.trim()).slice(0, 24) }).catch((e) => toast(e.message));
    }],
    ['📁 Kategoriyi değiştir', () => {
      const cats = Object.entries(srv.categories || {});
      const set = (cat) => Backend.update(`servers/${st.sid}/channels/${cid}`, { cat }).catch((e) => toast(e.message));
      setTimeout(() => popMenu(ev, [[(ch.cat ? '' : '✔ ') + 'Kategori yok', () => set(null)], ...cats.map(([id, c]) => [(ch.cat === id ? '✔ ' : '') + c.name, () => set(id)])]), 0);
    }],
    ...(isText(ch) ? [[(ch.ro ? '✔ ' : '') + '🔒 Sadece ben yazabileyim', () => Backend.update(`servers/${st.sid}/channels/${cid}`, { ro: ch.ro ? null : true }).catch((e) => toast(e.message))]] : []),
    ['⬆️ Yukarı taşı', () => moveChannel(cid, -1)],
    ['⬇️ Aşağı taşı', () => moveChannel(cid, 1)],
    ['🗑️ Kanalı sil', () => deleteChannel(cid), 'danger-text'],
  ]);
}
async function moveChannel(cid, dir) {
  const srv = curSrv();
  const list = Object.entries(srv.channels).sort((a, b) => (a[1].order || 0) - (b[1].order || 0)).map(([id]) => id);
  const i = list.indexOf(cid), j = i + dir; if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  const upd = {}; list.forEach((id, k) => { upd[`${id}/order`] = k; });
  await Backend.update(`servers/${st.sid}/channels`, upd).catch((e) => toast(e.message));
}
function categoryMenu(catId, ev) {
  const srv = curSrv(); const cat = srv.categories[catId];
  popMenu(ev, [
    ['➕ Kanal ekle', () => openChannelModal(catId)],
    ['✏️ Yeniden adlandır', async () => { const n = await askText('Kategoriyi yeniden adlandır', cat.name); if (n && n.trim()) await Backend.update(`servers/${st.sid}/categories/${catId}`, { name: n.trim().slice(0, 24) }).catch((e) => toast(e.message)); }],
    ['🗑️ Kategoriyi sil (kanallar kalır)', async () => {
      if (!confirm(`“${cat.name}” kategorisi silinsin mi? İçindeki kanallar silinmez, kategorisiz kalır.`)) return;
      const upd = { [`categories/${catId}`]: null };
      for (const [cid, ch] of Object.entries(srv.channels || {})) if (ch.cat === catId) upd[`channels/${cid}/cat`] = null;
      await Backend.update(`servers/${st.sid}`, upd).catch((e) => toast(e.message));
    }, 'danger-text'],
  ]);
}

// ---------- kanal açma ----------
function chatOnServerSelected(sid) {
  const srv = st.servers[sid]; if (!srv) return;
  const last = (safeParse(localStorage.getItem('oyunses-lasttext')))[sid];
  const texts = Object.entries(srv.channels || {}).filter(([, c]) => isText(c)).sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const pref = texts.find(([id, c]) => !c.ro && (id === 'sohbet' || c.name === 'genel')) || texts.find(([, c]) => !c.ro) || texts[0];
  const target = (last && srv.channels[last] && isText(srv.channels[last])) ? last : (pref && pref[0]);
  if (target) openText(target);
  else { closeChannelSubs(); CH.cid = null; CH.sid = sid; chatShowStage(); }
}

function openText(cid) {
  const sid = st.sid; const srv = curSrv(); if (!srv || !srv.channels[cid]) return;
  setView('server');
  if (CH.cid !== cid || CH.sid !== sid) {
    closeChannelSubs();
    CH.readAtOpen = CH.read[chKey(sid, cid)] || 0;
    CH.cid = cid; CH.sid = sid; CH.limit = 100; CH.msgs = {}; CH.reply = null; CH.attach = []; renderAttach(); renderReply();
    $('#msgList').innerHTML = '<div class="muted pad">Yükleniyor…</div>';
    subscribeMessages();
    const p = chanPath(sid, cid);
    CH.typingUnsub = Backend.on(`chanTyping/${sid}/${cid}`, (v) => { CH.typing = v || {}; renderTypingLine(); });
    CH.pinsUnsub = Backend.on(`${p}/pins`, (v) => { CH.pins = v || {}; if (CH.side === 'pins') showPins(); renderMessages(); });
    CH.tmetaUnsub = Backend.on(`${p}/tmeta`, (v) => { CH.tmeta = v || {}; renderMessages(); });
    const ls = safeParse(localStorage.getItem('oyunses-lasttext')); ls[sid] = cid; localStorage.setItem('oyunses-lasttext', JSON.stringify(ls));
    closeSide();
  }
  CH.textActive = true;
  document.body.classList.add('text-mode');
  $('#textTools').classList.remove('hidden');
  $('#chanTitle').textContent = '# ' + srv.channels[cid].name;
  $('#msgInput').placeholder = `#${srv.channels[cid].name} kanalına mesaj gönder`;
  applyComposerLock();
  markRead(sid, cid);
  renderChannels();
  setTimeout(() => $('#msgInput').focus(), 0);
}
function subscribeMessages() {
  if (CH.unsub) CH.unsub();
  CH.unsub = Backend.onLast(`${chanPath(CH.sid, CH.cid)}/messages`, CH.limit, (v) => {
    CH.msgs = v || {}; renderMessages();
    if (document.hasFocus()) markRead(CH.sid, CH.cid);
    if (CH.pendingJump) tryJump();
  });
}
function closeChannelSubs() {
  for (const k of ['unsub', 'typingUnsub', 'pinsUnsub', 'tmetaUnsub']) { if (CH[k]) { CH[k](); CH[k] = null; } }
  CH.typing = {}; CH.pins = {}; CH.tmeta = {};
}
// ses kanalı görünümüne dön (sesli sohbet, ekran paylaşımı)
function chatShowStage() {
  CH.textActive = false;
  document.body.classList.remove('text-mode');
  $('#textTools').classList.add('hidden');
  closeSide();
  renderAll();
}

// ---------- mesajları çizme ----------
let renderMsgT = null;
function renderMessages() { clearTimeout(renderMsgT); renderMsgT = setTimeout(renderMessagesNow, 16); }
function renderMessagesNow() {
  const list = $('#msgList'); if (!CH.cid) return;
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
  const prevH = list.scrollHeight, prevTop = list.scrollTop;
  list.innerHTML = '';
  const entries = Object.entries(CH.msgs).filter(([, m]) => m && typeof m.text === 'string').sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (entries.length >= CH.limit) {
    const b = document.createElement('button'); b.className = 'older-btn'; b.textContent = '⬆ Daha eski mesajları yükle';
    b.onclick = () => { CH.limit += 100; CH.keepScroll = true; subscribeMessages(); };
    list.append(b);
  }
  if (!entries.length || entries.length < CH.limit) {
    const e = document.createElement('div'); e.className = 'empty-chan';
    e.innerHTML = '<div class="big"></div><div class="muted"></div>';
    e.querySelector('.big').textContent = `#${chanName(CH.sid, CH.cid)} kanalına hoş geldin!`;
    e.querySelector('.muted').textContent = 'Bu kanalın başlangıcı burası.';
    const chx = (curSrv() || {}).channels || {};
    if (chx[CH.cid] && chx[CH.cid].about) list.append(aboutCardEl(CH.sid) || e); else list.append(e);
  }
  applyComposerLock();
  let prev = null, prevDay = '', newDone = false;
  const meU = st.user.uid;
  for (const [id, m] of entries) {
    if (!newDone && CH.readAtOpen && m.from !== meU && m.at > CH.readAtOpen) { const ns = document.createElement('div'); ns.className = 'new-sep'; ns.innerHTML = '<span>YENİ</span>'; list.append(ns); newDone = true; prev = null; }
    const day = new Date(m.at).toDateString();
    if (day !== prevDay) { const d = document.createElement('div'); d.className = 'day-sep'; d.textContent = fmtDay(m.at); list.append(d); prevDay = day; prev = null; }
    const cont = !!(prev && prev.from === m.from && m.at - prev.at < 7 * 60 * 1000 && !m.reply);
    list.append(messageEl(id, m, { cont, where: 'chan' }));
    prev = m;
  }
  if (CH.keepScroll) { list.scrollTop = list.scrollHeight - prevH + prevTop; CH.keepScroll = false; }
  else if (atBottom || !CH.renderedOnce) list.scrollTop = list.scrollHeight;
  CH.renderedOnce = true;
}

function richText(el, text) {
  const me = usernameOf(st.user.uid);
  const re = /(https?:\/\/[^\s<]+|oyunses:\/\/m\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+|@everyone|@here|@[a-z0-9._]{3,20})/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) el.append(document.createTextNode(text.slice(last, m.index)));
    const tok = m[1];
    if (tok.startsWith('@')) {
      const s = document.createElement('span'); s.textContent = tok;
      s.className = 'mention' + (tok === '@' + me || tok === '@everyone' || tok === '@here' ? ' self' : '');
      el.append(s);
    } else if (tok.startsWith('oyunses://')) {
      const [, , , sid, cid, mid] = tok.split('/');
      const a = document.createElement('a'); a.textContent = `#${chanName(sid, cid) || 'kanal'} › mesaj`; a.title = 'Mesaja git';
      a.onclick = () => chatJump(sid, cid, mid); el.append(a);
    } else {
      const a = document.createElement('a'); a.textContent = tok; a.title = 'Tarayıcıda aç';
      a.onclick = () => window.native.openUrl(tok); el.append(a);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) el.append(document.createTextNode(text.slice(last)));
}

function mentionsMe(text) {
  const me = usernameOf(st.user.uid);
  return /@everyone|@here/.test(text) || (me && new RegExp('@' + me.replace(/\./g, '\\.') + '(?![a-z0-9._])').test(text));
}

function messageEl(id, m, o) {
  const me = st.user.uid;
  const row = document.createElement('div');
  row.className = 'cm' + (o.cont ? '' : ' first') + (m.from !== me && mentionsMe(m.text) ? ' mentioned' : '');
  row.dataset.mid = id;
  if (o.cont) { const g = document.createElement('div'); g.className = 'gutter'; g.textContent = fmtTime(m.at); row.append(g); }
  else {
    const av = document.createElement('div'); av.className = 'avatar'; fillAvatar(av, uname(m.from), uphoto(m.from));
    av.onclick = (e) => showUserMenu(m.from, e); row.append(av);
  }
  const body = document.createElement('div'); body.className = 'body';
  if (m.reply) {
    const q = document.createElement('div'); q.className = 'quote';
    const b = document.createElement('b'); b.textContent = '@' + (usernameOf(m.reply.from) || uname(m.reply.from));
    q.append(b, document.createTextNode(' ' + (m.reply.text || '📎 ek')));
    q.title = 'Yanıtlanan mesaja git';
    q.onclick = () => chatJump(CH.sid, CH.cid, m.reply.mid);
    body.append(q);
  }
  if (!o.cont) {
    const h = document.createElement('div');
    const n = document.createElement('span'); n.className = 'head'; n.textContent = uname(m.from);
    n.onclick = (e) => showUserMenu(m.from, e);
    const t = document.createElement('span'); t.className = 'time';
    t.textContent = `${fmtDay(m.at) === 'Bugün' ? 'Bugün' : new Date(m.at).toLocaleDateString(S.lang === 'en' ? 'en-US' : 'tr-TR')} ${fmtTime(m.at)}`;
    h.append(n, t);
    if (o.where === 'chan' && CH.pins[id]) { const p = document.createElement('span'); p.className = 'time'; p.textContent = '📌 sabitlendi'; h.append(p); }
    body.append(h);
  }
  const tx = document.createElement('div'); tx.className = 'text';
  if (m.text) richText(tx, m.text);
  if (m.edited) { const e = document.createElement('span'); e.className = 'edited'; e.textContent = '(düzenlendi)'; tx.append(e); }
  body.append(tx);
  for (const a of m.att || []) body.append(attachmentEl(a));
  // tepkiler
  const reacts = Object.entries(m.reactions || {}).filter(([, u]) => u && Object.keys(u).length);
  if (reacts.length) {
    const r = document.createElement('div'); r.className = 'reacts';
    for (const [emo, users] of reacts) {
      const ids = Object.keys(users);
      const b = document.createElement('button'); b.className = 'react' + (users[me] ? ' mine' : '');
      b.textContent = `${emo} ${ids.length}`; b.title = ids.map(uname).join(', ');
      b.onclick = () => toggleReaction(id, emo);
      r.append(b);
    }
    if (o.where === 'chan') { const add = document.createElement('button'); add.className = 'react-add'; add.textContent = '＋'; add.title = 'Tepki ekle'; add.dataset.emojiAnchor = '1'; add.onclick = (e) => { e.stopPropagation(); reactionPicker(id, e); }; r.append(add); }
    body.append(r);
  }
  // dizi bağlantısı
  const tm = o.where === 'chan' && CH.tmeta[id];
  if (tm && tm.n) { const tl = document.createElement('span'); tl.className = 'thread-link'; tl.textContent = `🧵 ${tm.n} yanıt · ${fmtTime(tm.at)}`; tl.onclick = () => openThread(id); body.append(tl); }
  row.append(body);
  // araç çubuğu
  const tools = document.createElement('div'); tools.className = 'tools';
  const tb = (icon, title, fn) => { const b = document.createElement('button'); b.textContent = icon; b.title = title; b.onclick = (e) => { e.stopPropagation(); fn(e); }; tools.append(b); };
  if (o.where === 'chan') tb(isMessageBookmarked(CH.sid, CH.cid, id) ? '⭐' : '☆', 'İşaretle / işareti kaldır', () => toggleMessageBookmark(id, m));
  if (o.where === 'chan') tb('😀', 'Tepki ekle', (e) => reactionPicker(id, e));
  tb('↩️', 'Yanıtla', () => startReply(id, m, o.where));
  if (o.where === 'chan') tb('🧵', 'Dizi başlat / aç', () => openThread(id));
  if (m.from === me) tb('✏️', 'Düzenle', () => startEdit(row, id, m, o.where));
  if (o.where === 'chan' && isOwner()) tb(CH.pins[id] ? '📍' : '📌', CH.pins[id] ? 'Sabitlemeyi kaldır' : 'Sabitle', () => togglePinMsg(id));
  if (o.where === 'chan') tb('🔗', 'Mesaj bağlantısını kopyala', () => { navigator.clipboard.writeText(`oyunses://m/${CH.sid}/${CH.cid}/${id}`).then(() => toast('Mesaj bağlantısı kopyalandı — sohbete yapıştırınca tıklanabilir olur')); });
  if (m.from === me || isOwner()) tb('🗑️', 'Sil', () => deleteMessage(id, o.where));
  row.append(tools);
  return row;
}

function attachmentEl(a, reveal = false) {
  if (a.kind === 'image') {
    const mode = reveal ? 'show' : (['show', 'blur', 'click'].includes(S.mediaMode) ? S.mediaMode : 'show');
    if (mode === 'click') {
      const btn = document.createElement('button'); btn.className = 'att-reveal'; btn.type = 'button'; btn.textContent = 'Görseli görmek için tıkla';
      btn.onclick = () => btn.replaceWith(attachmentEl(a, true)); return btn;
    }
    const img = document.createElement('img'); img.className = 'att-img' + (mode === 'blur' ? ' media-blurred' : ''); img.src = a.data; img.alt = a.name || '';
    img.onclick = () => openLightbox(a.data); return img;
  }
  const f = document.createElement('a'); f.className = 'att-file';
  f.textContent = `📄 ${a.name} (${Math.max(1, Math.round((a.size || 0) / 1024))} KB)`;
  f.title = 'İndir'; f.href = a.data; f.download = a.name || 'dosya';
  return f;
}
function openLightbox(src) { $('#lightboxImg').src = src; $('#lightbox').classList.remove('hidden'); }

// ---------- mesaj işlemleri ----------
function msgPath(id, where) {
  const p = chanPath(CH.sid, CH.cid);
  return where === 'thread' ? `${p}/threads/${CH.thread}/${id}` : `${p}/messages/${id}`;
}
async function toggleReaction(id, emo) {
  const me = st.user.uid; const m = CH.msgs[id]; if (!m) return;
  const on = !(m.reactions && m.reactions[emo] && m.reactions[emo][me]);
  await Backend.set(`${chanPath(CH.sid, CH.cid)}/messages/${id}/reactions/${emo}/${me}`, on ? true : null).catch((e) => toast('Tepki eklenemedi: ' + e.message));
}
function reactionPicker(id, ev) {
  const a = (ev && (ev.currentTarget || ev.target)) || $('#msgInput');
  a.dataset.emojiAnchor = '1';
  openEmojiPicker(a, (e) => toggleReaction(id, e));
}
function startReply(id, m, where) {
  if (where === 'thread') { $('#threadInput').focus(); return; }
  CH.reply = { mid: id, from: m.from, text: excerpt(m.text || (m.att && m.att.length ? '📎 ek' : ''), 100) };
  renderReply(); $('#msgInput').focus();
}
function renderReply() {
  $('#replyBar').classList.toggle('hidden', !CH.reply);
  if (CH.reply) $('#replyText').textContent = `↩ ${uname(CH.reply.from)} kişisine yanıt veriyorsun: ${CH.reply.text}`;
}
function startEdit(row, id, m, where) {
  const tx = row.querySelector('.text'); if (!tx) return;
  const ta = document.createElement('textarea'); ta.value = m.text; ta.className = 'edit-box'; ta.rows = Math.min(6, m.text.split('\n').length + 1);
  ta.style.cssText = 'width:100%;background:#383a40;border:none;border-radius:6px;color:var(--text);padding:8px;font:inherit;resize:vertical';
  const hint = document.createElement('div'); hint.className = 'muted small'; hint.textContent = 'Enter: kaydet · Esc: vazgeç';
  tx.replaceWith(ta); ta.after(hint); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  ta.onkeydown = async (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); renderMessages(); if (CH.side === 'thread') renderThread(); }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const v = ta.value.trim(); if (!v && !(m.att && m.att.length)) return;
      if (v === m.text) { renderMessages(); return; }
      await Backend.update(msgPath(id, where), { text: v.slice(0, 2000), edited: Date.now() }).catch((er) => toast('Düzenlenemedi: ' + er.message));
    }
  };
}
async function deleteMessage(id, where) {
  if (!confirm('Bu mesaj silinsin mi?')) return;
  await Backend.remove(msgPath(id, where)).catch((e) => toast('Silinemedi: ' + e.message));
  if (where === 'chan' && CH.pins[id]) Backend.remove(`${chanPath(CH.sid, CH.cid)}/pins/${id}`).catch(() => {});
}
async function togglePinMsg(id) {
  const on = !CH.pins[id];
  await Backend.set(`${chanPath(CH.sid, CH.cid)}/pins/${id}`, on ? true : null).catch((e) => toast(e.message));
  toast(on ? 'Mesaj sabitlendi 📌' : 'Sabitleme kaldırıldı');
}

// ---------- gönderme ----------
function parseMentions(text, sid) {
  const uids = new Set();
  if (/@everyone|@here/.test(text)) memberUids(sid).forEach((u) => uids.add(u));
  const re = /@([a-z0-9._]{3,20})/g; let m;
  const byName = {};
  for (const u of memberUids(sid)) { const n = usernameOf(u); if (n) byName[n] = u; }
  while ((m = re.exec(text))) if (byName[m[1]]) uids.add(byName[m[1]]);
  uids.delete(st.user.uid);
  return [...uids];
}
async function sendChat(text, where) {
  text = String(text || '').trim().slice(0, 2000);
  const att = where === 'chan' ? CH.attach.slice() : [];
  if (!text && !att.length) return;
  const sid = CH.sid, cid = CH.cid, me = st.user.uid, at = Date.now(), id = msgId();
  const msg = { from: me, text, at };
  if (where === 'chan' && CH.reply) msg.reply = CH.reply;
  if (att.length) msg.att = att;
  const p = chanPath(sid, cid);
  try {
    if (where === 'thread') {
      const root = CH.thread;
      await Backend.set(`${p}/threads/${root}/${id}`, msg);
      await Backend.set(`${p}/tmeta/${root}`, { n: Object.keys(CH.threadMsgs).length + 1, at });
    } else {
      await Backend.set(`${p}/messages/${id}`, msg);
      CH.reply = null; CH.attach = []; renderReply(); renderAttach();
    }
    await Backend.set(`${p}/meta`, { last: at, from: me, text: excerpt(text || '📎 ek', 80) });
    CH.read[chKey(sid, cid)] = at; Backend.set(`prefs/${me}/read/${chKey(sid, cid)}`, at).catch(() => {});
    for (const uid of parseMentions(text, sid)) {
      Backend.set(`mentions/${uid}/${id}`, { from: me, sid, cid, mid: where === 'thread' ? CH.thread : id, text: excerpt(text, 120), at }).catch(() => {});
    }
    Backend.remove(`chanTyping/${sid}/${cid}/${me}`).catch(() => {}); CH.lastTyping = 0;
  } catch (e) { toast('Mesaj gönderilemedi: ' + e.message); throw e; }
}

function sendTypingChan() {
  const now = Date.now(); if (now - CH.lastTyping < 3000 || !CH.cid) return;
  CH.lastTyping = now;
  const p = `chanTyping/${CH.sid}/${CH.cid}/${st.user.uid}`;
  Backend.set(p, now).catch(() => {}); Backend.removeOnDisconnect(p).catch(() => {});
}
function renderTypingLine() {
  const now = Date.now();
  const who = Object.entries(CH.typing).filter(([u, t]) => u !== st.user.uid && now - t < 6000).map(([u]) => uname(u));
  $('#chanTyping').textContent = !who.length ? '' : who.length === 1 ? `${who[0]} yazıyor…` : who.length < 4 ? `${who.join(', ')} yazıyor…` : 'Birkaç kişi yazıyor…';
}
setInterval(() => { if (CH.cid) renderTypingLine(); }, 1000);

// ---------- ekler: fotoğraf / dosya / GIF ----------
function readAsDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let max = 1600, q = 0.85, out = '';
    for (let k = 0; k < 6; k++) {
      const sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL('image/jpeg', q);
      if (out.length < 700 * 1024) break;
      max = Math.round(max * 0.8); q = Math.max(0.6, q - 0.07);
    }
    return out;
  } finally { URL.revokeObjectURL(url); }
}
async function addFiles(files) {
  for (const f of files) {
    if (CH.attach.length >= 4) { toast('Bir mesaja en fazla 4 ek eklenebilir.'); break; }
    try {
      if (/^image\/(png|jpe?g|webp|bmp)$/i.test(f.type)) {
        CH.attach.push({ kind: 'image', name: f.name || 'resim.jpg', type: 'image/jpeg', data: await shrinkImage(f), size: f.size });
      } else if (f.size > MAX_FILE) {
        toast(`“${f.name}” 1 MB'tan büyük. Ücretsiz planda büyük dosya/video gönderilemiyor; ekran paylaşımıyla ya da Birlikte İzle ile gösterebilirsin.`, 7000);
      } else {
        CH.attach.push({ kind: f.type === 'image/gif' ? 'image' : 'file', name: f.name, type: f.type || 'application/octet-stream', data: await readAsDataURL(f), size: f.size });
      }
    } catch { toast(`“${f.name}” okunamadı.`); }
  }
  renderAttach();
}
function renderAttach() {
  const bar = $('#attachBar'); bar.innerHTML = '';
  bar.classList.toggle('hidden', !CH.attach.length);
  CH.attach.forEach((a, i) => {
    const c = document.createElement('div'); c.className = 'attach-chip';
    if (a.kind === 'image') { const im = document.createElement('img'); im.src = a.data; c.append(im); }
    const n = document.createElement('span'); n.textContent = a.name; c.append(n);
    const x = document.createElement('button'); x.className = 'mini'; x.textContent = '✕'; x.onclick = () => { CH.attach.splice(i, 1); renderAttach(); };
    c.append(x); bar.append(c);
  });
}

// ---------- @etiket önerileri ----------
let mentionState = null;
function updateMentionBox(ta) {
  const before = ta.value.slice(0, ta.selectionStart);
  const m = before.match(/@([a-z0-9._]{0,20})$/i);
  if (!m || !CH.sid) { hideMentionBox(); return; }
  const q = m[1].toLowerCase();
  const items = [];
  if ('everyone'.startsWith(q)) items.push({ name: 'everyone', label: '@everyone', sub: 'Sunucudaki herkesi etiketler' });
  if ('here'.startsWith(q)) items.push({ name: 'here', label: '@here', sub: 'Sunucudaki herkesi etiketler' });
  for (const uid of memberUids(CH.sid)) {
    watchUser(uid);
    const un = usernameOf(uid); if (!un || uid === st.user.uid) continue;
    if (un.startsWith(q) || uname(uid).toLocaleLowerCase('tr-TR').startsWith(q)) items.unshift({ name: un, label: uname(uid), sub: '@' + un, uid });
  }
  if (!items.length) { hideMentionBox(); return; }
  mentionState = { ta, items: items.slice(0, 8), sel: 0, start: before.length - m[0].length };
  drawMentionBox();
}
function drawMentionBox() {
  const box = $('#mentionBox'); box.innerHTML = '';
  mentionState.items.forEach((it, i) => {
    const r = document.createElement('div'); r.className = 'mention-item' + (i === mentionState.sel ? ' sel' : '');
    const av = document.createElement('div'); av.className = 'avatar';
    if (it.uid) fillAvatar(av, it.label, uphoto(it.uid)); else av.textContent = '@';
    const n = document.createElement('b'); n.textContent = it.label;
    const s = document.createElement('span'); s.className = 'un'; s.textContent = it.sub;
    r.append(av, n, s); r.onmousedown = (e) => { e.preventDefault(); pickMention(i); };
    box.append(r);
  });
  box.classList.remove('hidden');
}
function hideMentionBox() { mentionState = null; $('#mentionBox').classList.add('hidden'); }
function pickMention(i) {
  const { ta, items, start } = mentionState; const it = items[i];
  const after = ta.value.slice(ta.selectionStart);
  ta.value = ta.value.slice(0, start) + '@' + it.name + ' ' + after;
  const pos = start + it.name.length + 2; ta.setSelectionRange(pos, pos);
  hideMentionBox(); ta.focus();
}

// ---------- dizi (thread), sabitlenenler, galeri, arama ----------
function openSide(kind, title) {
  CH.side = kind; $('#sideTitle').textContent = title;
  $('#sidePanel').classList.remove('hidden'); document.body.classList.add('side-open');
  $('#threadComposer').classList.toggle('hidden', kind !== 'thread');
}
function closeSide() {
  CH.side = null; $('#sidePanel').classList.add('hidden'); document.body.classList.remove('side-open');
  if (CH.threadUnsub) { CH.threadUnsub(); CH.threadUnsub = null; } CH.thread = null;
}
function openThread(root) {
  if (!CH.msgs[root]) return;
  if (CH.threadUnsub) CH.threadUnsub();
  CH.thread = root; CH.threadMsgs = {};
  openSide('thread', '🧵 Dizi');
  CH.threadUnsub = Backend.on(`${chanPath(CH.sid, CH.cid)}/threads/${root}`, (v) => { CH.threadMsgs = v || {}; renderThread(); });
  setTimeout(() => $('#threadInput').focus(), 0);
}
function renderThread() {
  const body = $('#sideBody'); body.innerHTML = '';
  const root = CH.msgs[CH.thread];
  if (!root) { body.innerHTML = '<div class="muted pad">Bu mesaj silinmiş.</div>'; return; }
  body.append(messageEl(CH.thread, root, { cont: false, where: 'root' }));
  const sep = document.createElement('div'); sep.className = 'day-sep'; sep.textContent = `${Object.keys(CH.threadMsgs).length} yanıt`; body.append(sep);
  let prev = null;
  for (const [id, m] of Object.entries(CH.threadMsgs).filter(([, x]) => x).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const cont = !!(prev && prev.from === m.from && m.at - prev.at < 7 * 60 * 1000);
    body.append(messageEl(id, m, { cont, where: 'thread' })); prev = m;
  }
  body.scrollTop = body.scrollHeight;
}
async function showPins() {
  openSide('pins', '📌 Sabitlenmiş mesajlar');
  const body = $('#sideBody'); body.innerHTML = '';
  const ids = Object.keys(CH.pins).sort().reverse();
  if (!ids.length) { body.innerHTML = '<div class="muted pad">Bu kanalda sabitlenmiş mesaj yok. Sunucu sahibi bir mesajın üstündeki 📌 ile sabitleyebilir.</div>'; return; }
  for (const id of ids) {
    let m = CH.msgs[id];
    if (!m) { try { m = await Backend.get(`${chanPath(CH.sid, CH.cid)}/messages/${id}`); } catch {} }
    if (!m || CH.side !== 'pins') continue;
    const wrap = document.createElement('div'); wrap.className = 'side-item-msg';
    wrap.append(messageEl(id, m, { cont: false, where: 'side' }));
    wrap.onclick = () => chatJump(CH.sid, CH.cid, id);
    body.append(wrap);
  }
}
function showGallery() {
  openSide('gallery', '🖼️ Medya galerisi');
  const body = $('#sideBody'); body.innerHTML = '';
  const imgs = [];
  for (const [id, m] of Object.entries(CH.msgs).sort((a, b) => (a[0] < b[0] ? 1 : -1))) for (const a of (m && m.att) || []) if (a.kind === 'image') imgs.push({ id, a });
  if (!imgs.length) { body.innerHTML = '<div class="muted pad">Yüklenen mesajlarda fotoğraf yok. Daha eskilere bakmak için kanalda “Daha eski mesajları yükle”ye bas.</div>'; return; }
  const g = document.createElement('div'); g.className = 'gallery';
  for (const { id, a } of imgs) {
    const im = document.createElement('img'); im.src = a.data; im.title = 'Büyüt (sağ tık: mesaja git)';
    im.onclick = () => openLightbox(a.data);
    im.oncontextmenu = (e) => { e.preventDefault(); chatJump(CH.sid, CH.cid, id); };
    g.append(im);
  }
  body.append(g);
}
function runSearch(q) {
  q = q.trim().toLocaleLowerCase('tr-TR'); if (!q) { closeSide(); return; }
  openSide('search', `🔍 “${q}”`);
  const body = $('#sideBody'); body.innerHTML = '';
  const fromM = q.match(/^from:@?([a-z0-9._]+)\s*(.*)$/);
  const who = fromM ? fromM[1] : null; const term = fromM ? fromM[2] : q;
  const hits = Object.entries(CH.msgs).filter(([, m]) => m && (!who || usernameOf(m.from) === who) &&
    (!term || (m.text || '').toLocaleLowerCase('tr-TR').includes(term) || (m.att || []).some((a) => (a.name || '').toLowerCase().includes(term))))
    .sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const info = document.createElement('div'); info.className = 'muted small pad';
  info.textContent = `${hits.length} sonuç (son ${Object.keys(CH.msgs).length} mesajda arandı). İpucu: from:kullaniciadi kelime`;
  body.append(info);
  for (const [id, m] of hits.slice(0, 100)) {
    const wrap = document.createElement('div'); wrap.className = 'side-item-msg';
    wrap.append(messageEl(id, m, { cont: false, where: 'side' }));
    wrap.onclick = () => chatJump(CH.sid, CH.cid, id);
    body.append(wrap);
  }
  if (Object.keys(CH.msgs).length >= CH.limit) {
    const more = document.createElement('button'); more.className = 'older-btn'; more.textContent = 'Daha eski mesajlarda da ara';
    more.onclick = () => { CH.limit += 300; CH.searchAgain = q; subscribeMessages(); };
    body.append(more);
  }
}

// ---------- mesaja git ----------
function chatJump(sid, cid, mid) {
  if (!st.servers[sid]) return toast('Bu sunucuda değilsin.');
  if (st.sid !== sid) { st.sid = null; selectServer(sid); }
  openText(cid);
  CH.pendingJump = { mid, tries: 0 };
  tryJump();
}
function tryJump() {
  const j = CH.pendingJump; if (!j) return;
  const el = document.querySelector(`#msgList .cm[data-mid="${CSS.escape(j.mid)}"]`);
  if (el) { CH.pendingJump = null; el.scrollIntoView({ block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); return; }
  if (Object.keys(CH.msgs).length >= CH.limit && j.tries < 10) { j.tries++; CH.limit += 200; subscribeMessages(); return; }
  if (Object.keys(CH.msgs).length) { CH.pendingJump = null; setTimeout(() => { const e2 = document.querySelector(`#msgList .cm[data-mid="${CSS.escape(j.mid)}"]`); if (e2) { e2.scrollIntoView({ block: 'center' }); e2.classList.add('flash'); } else toast('Mesaj bulunamadı (silinmiş olabilir).'); }, 100); }
}

// ---------- arayüz bağlantıları ----------
function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; }
function bindChatUI() {
  const ta = $('#msgInput');
  ta.oninput = () => { autosize(ta); sendTypingChan(); updateMentionBox(ta); };
  ta.onkeydown = (e) => {
    if (mentionState) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mentionState.sel = (mentionState.sel + (e.key === 'ArrowDown' ? 1 : -1) + mentionState.items.length) % mentionState.items.length; drawMentionBox(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMention(mentionState.sel); return; }
      if (e.key === 'Escape') { hideMentionBox(); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const v = ta.value; ta.value = ''; autosize(ta);
      sendChat(v, 'chan').catch(() => { ta.value = v; });
    } else if (e.key === 'Escape' && CH.reply) { CH.reply = null; renderReply(); }
    else if (e.key === 'ArrowUp' && !ta.value) {
      const mine = Object.entries(CH.msgs).filter(([, m]) => m && m.from === st.user.uid).sort((a, b) => (a[0] < b[0] ? 1 : -1))[0];
      if (mine) { e.preventDefault(); const row = document.querySelector(`#msgList .cm[data-mid="${CSS.escape(mine[0])}"]`); if (row) startEdit(row, mine[0], mine[1], 'chan'); }
    }
  };
  ta.onblur = () => setTimeout(hideMentionBox, 150);
  ta.onpaste = (e) => {
    const files = [...(e.clipboardData && e.clipboardData.files || [])];
    if (files.length) { e.preventDefault(); addFiles(files); }
  };
  const tv = $('#textView');
  tv.ondragover = (e) => { e.preventDefault(); };
  tv.ondrop = (e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files]); };
  $('#attachBtn').onclick = () => $('#chatFile').click();
  $('#chatFile').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#replyCancel').onclick = () => { CH.reply = null; renderReply(); };
  // emoji seçici
  const eb = $('#emojiBtn'); eb.dataset.emojiAnchor = '1';
  eb.onclick = (e) => { e.stopPropagation(); if (!$('#emojiPop').classList.contains('hidden')) return closeEmojiPicker(); openEmojiPicker(eb, (em) => { const p = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, p) + em + ta.value.slice(p); ta.focus(); }); };
  // dizi yanıtı
  const tta = $('#threadInput');
  tta.oninput = () => autosize(tta);
  tta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const v = tta.value; tta.value = ''; autosize(tta); sendChat(v, 'thread').catch(() => { tta.value = v; }); } };
  // araçlar
  $('#pinsBtn').onclick = () => (CH.side === 'pins' ? closeSide() : showPins());
  $('#galleryBtn').onclick = () => (CH.side === 'gallery' ? closeSide() : showGallery());
  $('#searchInput').onkeydown = (e) => { if (e.key === 'Enter') runSearch($('#searchInput').value); if (e.key === 'Escape') { $('#searchInput').value = ''; closeSide(); } };
  $('#sideClose').onclick = closeSide;
  $('#lightbox').onclick = () => $('#lightbox').classList.add('hidden');
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#lightbox').classList.add('hidden'); } });
  // kanal penceresi
  $('#channelCreate').onclick = chatAddChannel;
  $('#newChannelName').onkeydown = (e) => { if (e.key === 'Enter') chatAddChannel(); };
  $('#catCreate').onclick = addCategory;
  $('#addChannelBtn').onclick = () => openChannelModal('');
  // aramayı yenile (daha eski mesajlar yüklendikten sonra)
  setInterval(() => { if (CH.searchAgain && CH.side === 'search') { const q = CH.searchAgain; CH.searchAgain = null; runSearch(q); } }, 700);
}
