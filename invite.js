'use strict';
/* OyunSes 1.10 — ses kanalına çağırma.
   Ses kanalındayken bir arkadaşını o kanala çağırırsın; onda zil çalar ve "Katıl / Reddet" penceresi açılır.
   Veri: vinvite/{çağrılan}/{çağıran} = { sid, cid, sname, cname, name, photo, at, state, member }
   state: ringing → accepted | declined | missed. Çağrı 30 sn sürer. */

const VINV_MS = 30000;
const VI = { out: {}, inc: null, incUnsub: null, timers: {} };

function vinvRoom() { return st.voice && st.voice.kind === 'server' ? st.voice : null; }
function vinvChannelName(sid, cid) { const s = st.servers[sid]; const c = s && s.channels && s.channels[cid]; return c ? c.name : 'ses kanalı'; }
function vinvInChannel(uid) { return Object.keys(st.voicePresence || {}).includes(uid); }

// ---------- çağıran taraf ----------
async function inviteToVoice(uid) {
  const room = vinvRoom();
  if (!room) return toast('Birini çağırmak için önce bir sunucunun ses kanalına gir.');
  if (uid === st.user.uid) return;
  if (isBlocked(uid)) return toast('Engellediğin birini çağıramazsın.');
  if (vinvInChannel(uid)) return toast(`${uname(uid)} zaten bu kanalda.`);
  const cur = VI.out[uid]; if (cur && cur.state === 'ringing') return toast(`${uname(uid)} zaten çağrılıyor…`);
  const srv = st.servers[room.sid] || {};
  const member = !!(srv.members && srv.members[uid]);
  const inv = { sid: room.sid, cid: room.cid, sname: (srv.name || '').slice(0, 40), cname: vinvChannelName(room.sid, room.cid).slice(0, 40), name: myName(), photo: st.user.photo || '', at: Date.now(), state: 'ringing', member };
  const path = `vinvite/${uid}/${st.user.uid}`;
  try {
    await Backend.set(path, inv);
    Backend.removeOnDisconnect && Backend.removeOnDisconnect(path).catch(() => {});
  } catch (e) { return toast('Çağrı gönderilemedi: ' + e.message); }
  VI.out[uid] = { state: 'ringing', at: inv.at };
  addChat('', `📣 ${uname(uid)} sese çağrıldı`, true);
  toast(`${uname(uid)} çağrılıyor…`);
  // sunucuda olmayan arkadaşa özel mesajdan da kalıcı bir davet gider
  if (!member) pushDm(uid, `📣 seni ${inv.sname} › ${inv.cname} ses kanalına çağırdı`, 'vinvite').catch(() => {});
  if (VI.out[uid].unsub) VI.out[uid].unsub();
  VI.out[uid].unsub = Backend.on(path, (v) => vinvOutChanged(uid, path, v));
  clearTimeout(VI.timers['o' + uid]);
  VI.timers['o' + uid] = setTimeout(() => {
    if (VI.out[uid] && VI.out[uid].state === 'ringing') Backend.update(path, { state: 'missed' }).catch(() => {});
  }, VINV_MS);
  vinvRefreshMenu();
}
function vinvOutChanged(uid, path, v) {
  const o = VI.out[uid]; if (!o) return;
  if (!v) { if (o.unsub) o.unsub(); if (o.state === 'ringing') o.state = 'missed'; vinvRefreshMenu(); return; }
  if (v.state === o.state) return;
  o.state = v.state;
  if (v.state === 'accepted') { toast(`${uname(uid)} çağrını kabul etti`); addChat('', `✅ ${uname(uid)} çağrını kabul etti`, true); }
  else if (v.state === 'declined') { toast(`${uname(uid)} çağrını reddetti`); addChat('', `✖ ${uname(uid)} çağrını reddetti`, true); }
  else if (v.state === 'missed') { toast(`${uname(uid)} cevap vermedi`); addChat('', `⌛ ${uname(uid)} çağrına cevap vermedi`, true); }
  if (v.state !== 'ringing') {
    clearTimeout(VI.timers['o' + uid]);
    setTimeout(() => { if (o.unsub) o.unsub(); o.unsub = null; Backend.remove(path).catch(() => {}); }, 4000);
  }
  vinvRefreshMenu();
}
// sesten çıkınca çalmakta olan çağrıları iptal et
function vinvCancelAll() {
  for (const [uid, o] of Object.entries(VI.out)) {
    if (o.state === 'ringing') { o.state = 'cancelled'; Backend.remove(`vinvite/${uid}/${st.user.uid}`).catch(() => {}); }
    if (o.unsub) { o.unsub(); o.unsub = null; }
    clearTimeout(VI.timers['o' + uid]);
  }
}

// ---------- çağırma menüsü ----------
function vinvLabel(uid) {
  const o = VI.out[uid];
  if (o) {
    if (o.state === 'ringing') return 'Çağrılıyor…';
    if (o.state === 'accepted') return 'Kabul etti';
    if (o.state === 'declined') return 'Reddetti';
    if (o.state === 'missed') return 'Cevap vermedi';
  }
  const md = modeOf(uid);
  return md === 'online' ? 'Çevrimiçi' : md === 'dnd' ? 'Rahatsız etmeyin' : 'Çevrimdışı';
}
function vinvItems() {
  const room = vinvRoom(); if (!room) return [{ label: 'Önce bir ses kanalına gir' }];
  const me = st.user.uid; const srv = st.servers[room.sid] || {};
  const members = Object.keys(srv.members || {}).filter((u) => u !== me && !vinvInChannel(u) && !isBlocked(u));
  const friends = Object.entries(st.friends || {}).filter(([u, x]) => x === 'friend' && !(srv.members || {})[u] && !isBlocked(u)).map(([u]) => u);
  members.forEach(watchUser); friends.forEach(watchUser);
  const rank = (u) => ({ online: 0, dnd: 1 }[modeOf(u)] ?? 2);
  const sortU = (a, b) => rank(a) - rank(b) || uname(a).localeCompare(uname(b), 'tr');
  const item = (u) => ({ label: uname(u), sub: vinvLabel(u), icon: 'invite', keep: true, onClick: () => inviteToVoice(u) });
  const out = [{ h: `${vinvChannelName(room.sid, room.cid)} kanalına çağır` }];
  if (members.length) { out.push({ h: 'Sunucudaki üyeler' }); members.sort(sortU).forEach((u) => out.push(item(u))); }
  if (friends.length) { out.push({ h: 'Sunucuda olmayan arkadaşlar' }); friends.sort(sortU).forEach((u) => out.push(item(u))); }
  if (!members.length && !friends.length) out.push({ label: 'Çağrılacak kimse yok', sub: 'Herkes zaten kanalda ya da sunucuda başka üye yok' });
  return out;
}
function openInviteMenu(anchor) { ddOpenLive(anchor, vinvItems); }
function vinvRefreshMenu() {
  const m = $('#ddMenu');
  if (!m.classList.contains('hidden') && ddOpen.last && ddOpen.last.build === vinvItems) { const l = ddOpen.last; ddClose(); ddOpen(l.anchor, l.build(), l.o); }
}

// ---------- çağrılan taraf ----------
function vinvWatch() {
  if (VI.incUnsub) VI.incUnsub();
  VI.incUnsub = Backend.on('vinvite/' + st.user.uid, (all) => {
    all = all || {};
    if (VI.inc && (!all[VI.inc.from] || all[VI.inc.from].state !== 'ringing')) vinvHide();
    for (const [from, v] of Object.entries(all)) {
      if (!v || v.state !== 'ringing' || Date.now() - (v.at || 0) > VINV_MS + 5000) continue;
      if (VI.inc && VI.inc.from === from && VI.inc.at === v.at) continue;
      const path = `vinvite/${st.user.uid}/${from}`;
      if (isBlocked(from)) { Backend.update(path, { state: 'declined' }).catch(() => {}); continue; }
      if (st.voice && st.voice.kind === 'server' && st.voice.sid === v.sid && st.voice.cid === v.cid) { Backend.update(path, { state: 'accepted' }).catch(() => {}); continue; }
      if (VI.inc || st.incoming || st.call) continue; // başka bir arama çalarken üst üste açma
      vinvShow(from, v);
    }
  });
}
function vinvShow(from, v) {
  VI.inc = { from, ...v };
  const nm = v.name || uname(from);
  fillAvatar($('#vinvAv'), nm, v.photo || uphoto(from));
  $('#vinvName').textContent = nm;
  $('#vinvText').textContent = `seni ${v.sname || 'sunucu'} › ${v.cname || 'ses kanalı'} ses kanalına çağırıyor`;
  $('#vinvJoinNote').classList.toggle('hidden', v.member !== false || !!st.servers[v.sid]);
  $('#vinvHint').textContent = `Oyundaysan ${prettyAccel(S.hotkeys.answer)} ile katılabilirsin.`;
  const dnd = st.mode === 'dnd';
  if (!dnd) { $('#vinvModal').classList.remove('hidden'); startRing('in'); }
  notifyUser({ title: `${nm} seni sese çağırıyor`, body: `${v.sname} › ${v.cname}`, action: { type: 'vinvite' }, category: 'calls' });
  ovNote(`📣 ${nm} seni ${v.cname} kanalına çağırıyor — katıl: ${prettyAccel(S.hotkeys.answer)}`);
  clearTimeout(VI.timers.inc);
  VI.timers.inc = setTimeout(() => { if (VI.inc && VI.inc.from === from) vinvHide(); }, Math.max(3000, VINV_MS - (Date.now() - (v.at || Date.now()))));
}
function vinvHide() {
  if (!VI.inc) return;
  VI.inc = null; clearTimeout(VI.timers.inc);
  $('#vinvModal').classList.add('hidden');
  if (!st.incoming) stopRing();
}
async function vinvAccept(from, inv) {
  inv = inv || VI.inc; if (!inv) return;
  from = from || inv.from;
  vinvHide();
  Backend.update(`vinvite/${st.user.uid}/${from}`, { state: 'accepted' }).catch(() => {});
  await vinvJoin(inv.sid, inv.cid);
}
// sunucuya üye değilsen önce katıl, sonra ses kanalına gir
async function vinvJoin(sid, cid) {
  const me = st.user.uid;
  if (!st.servers[sid]) {
    try {
      await Backend.set(`servers/${sid}/members/${me}`, true);
      await Backend.set(`userServers/${me}/${sid}`, true);
    } catch { return toast('Sunucuya katılamadın. Sunucu silinmiş olabilir.'); }
    for (let i = 0; i < 30 && !st.servers[sid]; i++) await new Promise((r) => setTimeout(r, 150));
    if (typeof announceJoin === 'function') announceJoin(sid);
  }
  const srv = st.servers[sid];
  if (!srv || !srv.channels || !srv.channels[cid]) return toast('Bu ses kanalı artık yok.');
  S.lastServer = sid; save();
  if (st.sid !== sid || st.view !== 'server') { st.sid = null; selectServer(sid); }
  await joinVoice(sid, cid);
  if (typeof chatShowStage === 'function') chatShowStage();
}
function vinvDecline() {
  const inv = VI.inc; if (!inv) return;
  vinvHide();
  Backend.update(`vinvite/${st.user.uid}/${inv.from}`, { state: 'declined' }).catch(() => {});
}
// özel mesajdaki "Kanala katıl" bağlantısı
function vinvFromDm(from, m) {
  const mt = /seni (.+) › (.+) ses kanalına çağırdı/.exec(m.text || '');
  const live = VI.inc && VI.inc.from === from ? VI.inc : null;
  if (live) return vinvAccept(from, live);
  return Backend.get(`vinvite/${st.user.uid}/${from}`).then((v) => {
    if (v && v.sid) { Backend.update(`vinvite/${st.user.uid}/${from}`, { state: 'accepted' }).catch(() => {}); return vinvJoin(v.sid, v.cid); }
    toast(mt ? `Bu çağrının süresi doldu. ${uname(from)} hâlâ seste olabilir; ondan yeni bir çağrı iste.` : 'Bu çağrının süresi doldu.');
  }).catch(() => toast('Bu çağrının süresi doldu.'));
}

(function bindInvite() {
  $('#inviteBtn').onclick = (e) => { e.stopPropagation(); openInviteMenu($('#inviteBtn')); };
  $('#vinvJoin').onclick = () => vinvAccept();
  $('#vinvDecline').onclick = vinvDecline;
})();
