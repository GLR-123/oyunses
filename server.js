'use strict';
/* OyunSes 1.11 — sunucu şablonu, sunucu menüsü, davet penceresi, sunucu ayarları.
   Her yeni sunucu aynı kalıpla açılır:
     BİLGİ: #hakkında (sadece sahip yazar, sunucunun tanıtım yazısını gösterir), #duyurular (sadece sahip yazar)
     METİN KANALLARI: #genel
     SES KANALLARI: Genel
   Hepsi normal kanal gibi yeniden adlandırılıp silinebilir. Eski sunuculara eksikler bir kez eklenir (servers/{sid}/tpl). */

const TPL_VERSION = 1;
function serverTemplate() {
  return {
    categories: {
      bilgi: { name: 'BİLGİ', order: 0 },
      metin: { name: 'METİN KANALLARI', order: 1 },
      ses: { name: 'SES KANALLARI', order: 2 },
    },
    channels: {
      hakkinda: { name: 'hakkında', type: 'text', cat: 'bilgi', order: 0, ro: true, about: true },
      duyurular: { name: 'duyurular', type: 'text', cat: 'bilgi', order: 1, ro: true },
      sohbet: { name: 'genel', type: 'text', cat: 'metin', order: 2 },
      genel: { name: 'Genel', cat: 'ses', order: 3 },
    },
  };
}
function defaultAbout(name) { return `${name} sunucusuna hoş geldin! 👋`; }

// eski sunuculara eksik standart kanalları bir kez ekle (yalnızca sahibi yapar)
const TPL_DONE = new Set();
async function ensureServerTemplate(sid) {
  const srv = st.servers[sid];
  if (TPL_DONE.has(sid) && srv && (srv.tpl || 0) >= TPL_VERSION) return;
  if (!srv || srv.owner !== st.user.uid || (srv.tpl || 0) >= TPL_VERSION) return;
  if (TPL_DONE.has(sid)) return; TPL_DONE.add(sid);
  const t = serverTemplate();
  const chans = srv.channels || {}, cats = srv.categories || {};
  const upd = { tpl: TPL_VERSION };
  const catIdByName = (n) => Object.keys(cats).find((k) => (cats[k].name || '').toLocaleUpperCase('tr-TR') === n);
  const ensureCat = (id) => { const ex = catIdByName(t.categories[id].name); if (ex) return ex; upd[`categories/${id}`] = { ...t.categories[id], order: Object.keys(cats).length + Object.keys(upd).length }; return id; };
  const hasText = (n) => Object.values(chans).some((c) => c && c.type === 'text' && c.name === n);
  const hasVoice = (n) => Object.values(chans).some((c) => c && c.type !== 'text' && (c.name || '').toLocaleLowerCase('tr-TR') === n.toLocaleLowerCase('tr-TR'));
  let order = -2;
  for (const id of ['hakkinda', 'duyurular']) {
    const ch = t.channels[id];
    if (hasText(ch.name) || chans[id]) continue;
    upd[`channels/${id}`] = { ...ch, cat: ensureCat('bilgi'), order: order++ };
  }
  if (!hasText('genel') && !chans.sohbet) upd['channels/sohbet'] = { ...t.channels.sohbet, cat: null, order: 0 };
  if (!hasVoice('Genel') && !chans.genel) upd['channels/genel'] = { ...t.channels.genel, cat: null, order: 1 };
  if (!srv.about) upd.about = defaultAbout(srv.name || 'Sunucu');
  for (const k of Object.keys(upd)) if (upd[k] && upd[k].cat === null) delete upd[k].cat;
  await Backend.update(`servers/${sid}`, upd).catch(() => {});
}

// ---------- sadece sahip yazar ----------
function chanReadOnly(sid, cid) {
  const s = st.servers[sid]; const c = s && s.channels && s.channels[cid];
  return !!(c && c.ro) && s.owner !== st.user.uid;
}
function applyComposerLock() {
  if (!CH.cid) return;
  const lock = chanReadOnly(CH.sid, CH.cid);
  const ta = $('#msgInput');
  ta.disabled = lock;
  $('#attachBtn').disabled = lock; $('#emojiBtn').disabled = lock;
  document.querySelector('#textView .composer').classList.toggle('locked', lock);
  if (lock) ta.placeholder = 'Bu kanala sadece sunucu sahibi yazabilir.';
}
// #hakkında kanalının başında sunucunun tanıtım kartı
function aboutCardEl(sid) {
  const s = st.servers[sid]; if (!s) return null;
  const card = document.createElement('div'); card.className = 'about-card';
  const ic = document.createElement('div'); ic.className = 'about-ic'; ic.textContent = srvInitials(s.name);
  const h = document.createElement('h2'); h.textContent = s.name;
  const p = document.createElement('p'); p.textContent = s.about || defaultAbout(s.name);
  const meta = document.createElement('div'); meta.className = 'muted small';
  const n = Object.keys(s.members || {}).length;
  meta.textContent = `${n} üye · Sahibi: ${uname(s.owner)}` + (s.created ? ' · Kuruluş: ' + new Date(s.created).toLocaleDateString(S.lang === 'en' ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  card.append(ic, h, p, meta);
  if (s.owner === st.user.uid) { const b = document.createElement('button'); b.className = 'btn small'; b.textContent = 'Hakkında yazısını düzenle'; b.onclick = () => openServerSettings(sid); card.append(b); }
  return card;
}
function srvInitials(name) { return String(name || '?').split(/\s+/).map((w) => w[0] || '').join('').slice(0, 3).toUpperCase(); }

// ---------- sunucu menüsü (sunucu adına tıklayınca) ----------
function serverMenu(ev) {
  const sid = st.sid; const s = st.servers[sid]; if (!s) return;
  const own = s.owner === st.user.uid;
  const items = [['👥 İnsanları davet et', () => openInviteServer(sid)]];
  if (own) {
    items.push(['⚙️ Sunucu ayarları', () => openServerSettings(sid)]);
    items.push(['➕ Kanal oluştur', () => (typeof openChannelModal === 'function' ? openChannelModal() : $('#addChannelBtn').click())]);
    items.push(['📁 Kategori oluştur', () => (typeof addCategory === 'function' ? addCategory() : $('#addChannelBtn').click())]);
  }
  items.push(['📋 Davet kodunu kopyala', () => copyInviteCode(sid)]);
  if (!own) items.push(['🚪 Sunucudan ayrıl', () => leaveServer(sid), 'danger-text']);
  const r = $('#serverHead').getBoundingClientRect();
  popMenu({ stopPropagation() {}, preventDefault() {}, clientX: r.left + 8, clientY: r.bottom + 4, currentTarget: $('#serverHead') }, items);
}
function copyInviteCode(sid) {
  navigator.clipboard.writeText(sid).then(() => toast('Davet kodu kopyalandı — arkadaşına gönder')).catch(() => toast('Davet kodu: ' + sid, 6000));
}

// ---------- davet penceresi ----------
function openInviteServer(sid) {
  const s = st.servers[sid]; if (!s) return;
  $('#sinvTitle').textContent = `${s.name} sunucusuna arkadaşlarını davet et`;
  $('#sinvCode').textContent = sid;
  $('#sinvAbout').textContent = s.about || '';
  const box = $('#sinvList'); box.innerHTML = '';
  const friends = Object.entries(st.friends || {}).filter(([u, x]) => x === 'friend' && !isBlocked(u)).map(([u]) => u);
  friends.forEach(watchUser);
  if (!friends.length) box.innerHTML = '<div class="muted small pad">Arkadaş listende kimse yok. Kodu kopyalayıp gönderebilirsin.</div>';
  for (const u of friends.sort((a, b) => uname(a).localeCompare(uname(b), 'tr'))) {
    const row = document.createElement('div'); row.className = 'sinv-row';
    const av = document.createElement('div'); av.className = 'avatar'; fillAvatar(av, uname(u), uphoto(u));
    const n = document.createElement('span'); n.className = 'sinv-name'; n.textContent = uname(u);
    const b = document.createElement('button'); b.className = 'btn small';
    const member = !!(s.members && s.members[u]);
    b.textContent = member ? 'Üye' : 'Davet et'; b.disabled = member;
    b.onclick = async () => {
      b.disabled = true; b.textContent = 'Gönderiliyor…';
      try { await pushDm(u, `📨 seni ${s.name} sunucusuna davet etti (davet kodu: ${sid})`, 'sinvite'); b.textContent = 'Gönderildi ✓'; }
      catch (e) { b.disabled = false; b.textContent = 'Davet et'; toast('Gönderilemedi: ' + e.message); }
    };
    row.append(av, n, b); box.append(row);
  }
  $('#sinvModal').classList.remove('hidden');
}
// özel mesajdaki "Sunucuya katıl" bağlantısı
async function joinServerById(sid) {
  if (st.servers[sid]) { st.sid = null; selectServer(sid); setView('server'); return; }
  const me = st.user.uid;
  try {
    await Backend.set(`servers/${sid}/members/${me}`, true);
    await Backend.set(`userServers/${me}/${sid}`, true);
  } catch { return toast('Bu sunucuya katılamadın. Silinmiş olabilir.'); }
  for (let i = 0; i < 30 && !st.servers[sid]; i++) await new Promise((r) => setTimeout(r, 150));
  S.lastServer = sid; save(); st.sid = null; selectServer(sid);
  announceJoin(sid);
}
// yeni üye katılınca #genel kanalına "sunucuya katıldı" mesajı
function announceJoin(sid) {
  const s = st.servers[sid]; if (!s || !s.channels) return;
  const chans = Object.entries(s.channels).filter(([, c]) => c && c.type === 'text' && !c.ro).sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const target = (chans.find(([id, c]) => id === 'sohbet' || c.name === 'genel') || chans[0] || [])[0];
  if (!target) return;
  const at = Date.now(), me = st.user.uid, text = '👋 sunucuya katıldı';
  const p = chanPath(sid, target);
  Backend.set(`${p}/messages/${msgId()}`, { from: me, text, at, kind: 'join' })
    .then(() => Backend.set(`${p}/meta`, { last: at, from: me, text })).catch(() => {});
}

// ---------- sunucu ayarları (sahip) ----------
function openServerSettings(sid) {
  const s = st.servers[sid]; if (!s || s.owner !== st.user.uid) return;
  $('#ssName').value = s.name || '';
  $('#ssAbout').value = s.about || '';
  $('#ssSid').value = sid;
  $('#ssModal').classList.remove('hidden');
  setTimeout(() => $('#ssName').focus(), 0);
}
async function saveServerSettings() {
  const sid = $('#ssSid').value; const s = st.servers[sid]; if (!s) return;
  const name = $('#ssName').value.trim().slice(0, 30);
  if (!name) return toast('Sunucuya bir ad ver.');
  const about = $('#ssAbout').value.trim().slice(0, 500);
  await Backend.update(`servers/${sid}`, { name, about: about || defaultAbout(name) }).catch((e) => toast('Kaydedilemedi: ' + e.message));
  $('#ssModal').classList.add('hidden'); toast('Sunucu ayarları kaydedildi');
}

(function bindServerUi() {
  $('#serverHead').onclick = (e) => { e.stopPropagation(); if (st.sid) serverMenu(e); };
  $('#sinvCopy').onclick = () => copyInviteCode($('#sinvCode').textContent);
  $('#sinvClose').onclick = () => $('#sinvModal').classList.add('hidden');
  $('#ssSave').onclick = saveServerSettings;
  $('#ssCancel').onclick = () => $('#ssModal').classList.add('hidden');
  $('#ssTpl').onclick = async () => {
    const sid = $('#ssSid').value; const s = st.servers[sid]; if (!s) return;
    await Backend.update(`servers/${sid}`, { tpl: 0 }).catch(() => {});
    s.tpl = 0; TPL_DONE.delete(sid); await ensureServerTemplate(sid); toast('Eksik standart kanallar eklendi');
  };
})();
