'use strict';
/* OyunSes 1.8 — ses ekranı katılımcı kartları, bağlantı kalitesi, özel mesaj üst çubuğu, profil paneli,
   engelleme, sohbet içi arama bandı, YENİ çizgisi yardımcıları, sohbet bul kutusu. */

// ---------- ses ekranı: katılımcı kartları ----------
function cardColor(name) {
  let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h},42%,34%)`;
}
function uiRenderVoice() {
  const box = $('#people'); if (!box) return;
  const on = !!st.voice;
  box.classList.toggle('hidden', !on);
  if (on) $('#emptyStage').classList.add('hidden');
  if (!on) { box.innerHTML = ''; return; }
  const people = [{ id: 'me', uid: st.user.uid, name: myName(), photo: st.user.photo, muted: st.muted || st.deaf, deaf: st.deaf, cam: st.cam }];
  for (const m of readyMembers()) people.push({ id: m.id, uid: m.uid, name: m.name, photo: m.photo, muted: m.muted, deaf: m.deaf, cam: m.streams.camera, m });
  const keep = new Set();
  for (const p of people) {
    keep.add(p.id);
    let el = [...box.children].find((c) => c.dataset.pid === p.id);
    if (!el) {
      el = document.createElement('div'); el.className = 'pcard'; el.dataset.pid = p.id;
      el.innerHTML = '<div class="avatar pav"></div><video autoplay playsinline muted></video><div class="plabel"></div><div class="pflags"></div><div class="pbtns"><button data-a="pip">🎬 EiE</button><button data-a="full">⛶</button></div>';
      el.querySelector('[data-a=full]').onclick = (e) => { e.stopPropagation(); toggleFullscreen(el); };
      el.ondblclick = () => { if (el.classList.contains('cam')) toggleFullscreen(el); };
      const id = p.id;
      el.querySelector('[data-a=pip]').onclick = (e) => {
        e.stopPropagation();
        const cur = st.pip.src;
        if (cur && cur.type === 'stream' && cur.owner === id && cur.kind === 'camera') pipClose();
        else pipSetSource({ type: 'stream', owner: id, kind: 'camera', label: (el.dataset.name || '') + ' — Kamera' });
      };
      if (p.uid && p.id !== 'me') el.oncontextmenu = (e) => { e.preventDefault(); showUserMenu(p.uid, e); };
      box.append(el);
    }
    el.dataset.name = p.name;
    el.style.setProperty('--pbg', cardColor(p.name));
    const av = el.querySelector('.pav');
    if (av.dataset.n !== p.name + p.photo) { fillAvatar(av, p.name, p.photo); av.dataset.n = p.name + p.photo; }
    el.querySelector('.plabel').textContent = p.name + (p.id === 'me' ? ' (sen)' : '');
    const fl = el.querySelector('.pflags');
    fl.textContent = p.deaf ? '🔇' : p.muted ? '🚫' : '';
    fl.classList.toggle('on', !!(p.deaf || p.muted));
    const v = el.querySelector('video');
    const stream = p.cam || null;
    if (v.srcObject !== stream) v.srcObject = stream;
    el.classList.toggle('cam', !!stream);
    el.classList.toggle('mirror', p.id === 'me' && !!stream && S.mirrorCam);
    el.querySelector('[data-a=pip]').style.display = stream ? '' : 'none';
    el.querySelector('[data-a=full]').style.display = stream ? '' : 'none';
    el.classList.toggle('speaking', !!st.speaking.get(p.id));
  }
  for (const c of [...box.children]) if (!keep.has(c.dataset.pid)) { const v = c.querySelector('video'); if (v) v.srcObject = null; c.remove(); }
}
function uiSpeaking(id, sp) {
  document.querySelectorAll(`.pcard[data-pid="${CSS.escape(id)}"]`).forEach((el) => el.classList.toggle('speaking', sp));
  const uid = uidOf(id);
  if (uid) document.querySelectorAll(`.call-banner .avatar[data-uid="${CSS.escape(uid)}"]`).forEach((el) => el.classList.toggle('speaking', sp));
}

// ---------- bağlantı kalitesi (gecikme ve paket kaybı) ----------
const NET = { rtt: null, loss: 0 };
setInterval(async () => {
  const sig = $('#vbSignal'); if (!sig) return;
  if (!st.voice) { sig.className = 'signal'; return; }
  const m = readyMembers().find((x) => x.voice && x.voice.peerConnection);
  if (!m) { sig.className = 'signal good'; sig.title = st.voice.kind === 'dm' ? 'Bağlantı bekleniyor' : 'Kanalda yalnızsın — bağlantı iyi'; return; }
  try {
    const stats = await m.voice.peerConnection.getStats();
    let rtt = null, lost = 0, recv = 0;
    stats.forEach((r) => {
      if (r.type === 'candidate-pair' && r.nominated && typeof r.currentRoundTripTime === 'number') rtt = r.currentRoundTripTime * 1000;
      if (r.type === 'inbound-rtp' && r.kind === 'audio') { lost += r.packetsLost || 0; recv += r.packetsReceived || 0; }
    });
    const prev = NET.prev || { lost: 0, recv: 0 };
    const dl = lost - prev.lost, dr = recv - prev.recv;
    NET.prev = { lost, recv };
    NET.loss = dl + dr > 0 ? Math.max(0, Math.round((dl / (dl + dr)) * 100)) : 0;
    NET.rtt = rtt;
    const q = rtt == null ? 'good' : rtt < 120 && NET.loss < 3 ? 'good' : rtt < 280 && NET.loss < 10 ? 'ok' : 'bad';
    sig.className = 'signal ' + q;
    sig.title = `Gecikme: ${rtt == null ? '—' : Math.round(rtt) + ' ms'} · Paket kaybı: %${NET.loss}` + (q === 'bad' ? ' — bağlantı zayıf' : '');
  } catch {}
}, 3000);

// ---------- engelleme ----------
function isBlocked(uid) { return !!(st.blocked && st.blocked[uid]); }
async function blockUser(uid) {
  if (!confirm(`${uname(uid)} engellensin mi? Sana mesaj ve arama bildirimi gelmez, mesajları gizlenir ve arkadaşlıktan çıkarılır.`)) return;
  await Backend.set(`prefs/${st.user.uid}/blocked/${uid}`, true).catch((e) => toast(e.message));
  if (st.friends[uid]) await removeFriend(uid);
  toast(`${uname(uid)} engellendi`);
}
async function unblockUser(uid) {
  await Backend.remove(`prefs/${st.user.uid}/blocked/${uid}`).catch((e) => toast(e.message));
  toast(`${uname(uid)} kullanıcısının engeli kaldırıldı`);
}

// ---------- özel mesaj: bilgi şeridi ve profil paneli ----------
function commonServers(uid) {
  return Object.entries(st.servers).filter(([, s]) => s && s.members && s.members[uid] && s.members[st.user.uid]);
}
function uiOnDmOpen(uid) {
  $('#dmSearch').value = ''; st.dmFilter = '';
  const k = 'dm_' + uid;
  st.dmReadAtOpen = (st.dmRead && st.dmRead[k]) || 0;
  if (!st.dmRead) st.dmRead = {};
  st.dmRead[k] = Date.now();
  Backend.set(`prefs/${st.user.uid}/read/${k}`, st.dmRead[k]).catch(() => {});
  uiRenderDmInfo(); uiRenderProfile(); uiRenderCallBanner();
}
function uiRenderDmInfo() {
  const uid = st.dmWith; const box = $('#dmInfo'); if (!uid || !box) return;
  box.innerHTML = '';
  const n = commonServers(uid).length;
  const t = document.createElement('span'); t.textContent = n ? `${n} Ortak Sunucu` : 'Ortak sunucu yok';
  box.append(t);
  const btn = (label, fn, cls) => { const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.textContent = label; b.onclick = fn; box.append(b); };
  const f = st.friends[uid];
  if (isBlocked(uid)) btn('Engeli Kaldır', () => unblockUser(uid));
  else {
    if (f === 'friend') btn('Arkadaşı Çıkar', () => { if (confirm(`${uname(uid)} arkadaşlıktan çıkarılsın mı?`)) removeFriend(uid); });
    else if (f === 'in') btn('İsteği Kabul Et', () => acceptFriend(uid), 'primary');
    else if (f === 'out') btn('İstek Gönderildi', () => removeFriend(uid));
    else btn('Arkadaş Ekle', () => addFriend(uid), 'primary');
    btn('Engelle', () => blockUser(uid));
  }
}
function uiRenderProfile() {
  const uid = st.dmWith; const box = $('#dmProfile'); if (!uid || !box) return;
  box.classList.toggle('hidden', S.dmProfile === false);
  $('#dmProfileBtn').style.opacity = S.dmProfile === false ? '.55' : '1';
  box.innerHTML = '';
  const u = st.users[uid] || {};
  const banner = document.createElement('div'); banner.className = 'dp-banner'; banner.style.background = cardColor(uname(uid));
  const av = document.createElement('div'); av.className = 'avatar dp-av'; fillAvatar(av, uname(uid), uphoto(uid));
  const md = modeOf(uid);
  const dot = document.createElement('span'); dot.className = 'sdot' + (md === 'online' ? ' on' : md === 'dnd' ? ' dnd' : '');
  dot.style.cssText = 'position:absolute;right:2px;bottom:2px'; av.append(dot);
  banner.append(av); box.append(banner);
  const body = document.createElement('div'); body.className = 'dp-body';
  const nm = document.createElement('div'); nm.className = 'dp-name'; nm.textContent = uname(uid);
  const un = document.createElement('div'); un.className = 'dp-user';
  un.textContent = (u.username ? '@' + u.username : '') + ' · ' + ({ online: 'Çevrimiçi', dnd: 'Rahatsız etmeyin' }[md] || 'Çevrimdışı');
  body.append(nm, un);
  const c1 = document.createElement('div'); c1.className = 'dp-card';
  c1.innerHTML = '<h4>OYUNSES ÜYESİ</h4><div></div>';
  c1.querySelector('div').textContent = u.since ? new Date(u.since).toLocaleDateString(S.lang === 'en' ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  body.append(c1);
  const list = commonServers(uid);
  const c2 = document.createElement('div'); c2.className = 'dp-card';
  const h = document.createElement('h4'); h.textContent = `ORTAK SUNUCULAR — ${list.length}`; c2.append(h);
  for (const [sid, s] of list) {
    const r = document.createElement('div'); r.className = 'dp-srv';
    const ic = document.createElement('div'); ic.className = 'mini-ic'; ic.textContent = (s.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
    const n = document.createElement('span'); n.textContent = s.name;
    r.append(ic, n); r.onclick = () => { st.sid = null; selectServer(sid); };
    c2.append(r);
  }
  if (!list.length) { const e = document.createElement('div'); e.className = 'muted small'; e.textContent = 'Ortak sunucunuz yok.'; c2.append(e); }
  body.append(c2);
  box.append(body);
}

// ---------- sohbet içi arama bandı ----------
let cbTimer = null;
// gelen arama: o kişinin sohbeti açıksa sohbet içindeki bant yeter, büyük pencere gizlenir
function uiSyncCallModal() {
  const m = $('#callModal'); if (!m) return;
  const inDm = st.incoming && st.view === 'home' && st.dmWith === st.incoming.from;
  m.classList.toggle('hidden', !st.incoming || !!inDm);
}
function uiRenderCallBanner() {
  const box = $('#dmCallBanner'); if (!box) return;
  const uid = st.dmWith;
  uiSyncCallModal();
  const incoming = st.incoming && st.incoming.from === uid;
  const inCall = st.call && st.call.other === uid;
  box.classList.toggle('hidden', !uid || !(incoming || inCall));
  clearInterval(cbTimer);
  if (!uid || !(incoming || inCall)) return;
  box.innerHTML = '';
  const avs = document.createElement('div'); avs.className = 'cb-avs';
  for (const [id, u, name, photo] of [['me', st.user.uid, myName(), st.user.photo], [null, uid, uname(uid), uphoto(uid)]]) {
    const a = document.createElement('div'); a.className = 'avatar'; a.dataset.uid = u; fillAvatar(a, name, photo);
    const sid = id || (readyMembers().find((m) => m.uid === uid) || {}).id;
    if (sid && st.speaking.get(sid)) a.classList.add('speaking');
    avs.append(a);
  }
  const status = document.createElement('div'); status.className = 'cb-status';
  const btns = document.createElement('div'); btns.className = 'cb-btns';
  const rb = (icon, title, cls, fn) => { const b = document.createElement('button'); b.className = 'round ' + cls; b.textContent = icon; b.title = title; b.onclick = fn; btns.append(b); return b; };
  if (incoming) {
    status.textContent = st.incoming.r.type === 'video' ? 'Görüntülü arıyor…' : 'Arıyor…';
    rb('🎥', 'Görüntülü kabul et', 'green', () => acceptIncoming(true));
    rb('📞', 'Kabul et', 'green', () => acceptIncoming(false));
    rb('✕', 'Reddet', 'red', declineIncoming);
  } else {
    const tick = () => { status.textContent = st.call && st.call.connectedAt ? `Aramada · ${fmt((Date.now() - st.call.connectedAt) / 1000)}` : 'Aranıyor…'; };
    tick(); cbTimer = setInterval(tick, 1000);
    const mic = rb(st.muted || st.deaf ? '🚫' : '🎤', 'Mikrofon aç / kapa', 'gray' + (st.muted || st.deaf ? ' off' : ''), () => { toggleMute(); uiRenderCallBanner(); });
    void mic;
    rb(st.cam ? '📷' : '📷', st.cam ? 'Kamerayı kapat' : 'Kamerayı aç', 'gray' + (st.cam ? '' : ' off'), async () => { await toggleCam(); uiRenderCallBanner(); });
    rb('⛶', 'Arama ekranına geç', 'gray', () => setView('call'));
    rb('✕', 'Aramayı kapat', 'red', () => endCall('hangup'));
  }
  box.append(avs, status, btns);
}

// ---------- sohbet bul ya da başlat ----------
async function uiFindEnter() {
  const q = $('#dmFind').value.trim().replace(/^@/, '').toLowerCase();
  if (!q) return;
  const first = document.querySelector('#dmList .dm-item');
  if (first) { first.click(); $('#dmFind').value = ''; renderDmList(); return; }
  if (UNAME_RE.test(q)) {
    const uid = await Backend.get('usernames/' + q).catch(() => null);
    if (uid && uid !== st.user.uid) { watchUser(uid); $('#dmFind').value = ''; openDm(uid); return; }
  }
  toast(`“${q}” bulunamadı. Tam kullanıcı adını yazıp Enter'a bas.`);
}
function dmFindMatch(uid) {
  const q = ($('#dmFind') && $('#dmFind').value.trim().replace(/^@/, '').toLocaleLowerCase('tr-TR')) || '';
  if (!q) return true;
  return uname(uid).toLocaleLowerCase('tr-TR').includes(q) || ((st.users[uid] && st.users[uid].username) || '').includes(q);
}

// ---------- bağlantılar ----------
(function bindUi() {
  $('#ctlMic').onclick = toggleMute;
  $('#ctlDeaf').onclick = toggleDeaf;
  $('#dmProfileBtn').onclick = () => { S.dmProfile = S.dmProfile === false; save(); uiRenderProfile(); };
  $('#dmSearch').onkeydown = (e) => { if (e.key === 'Escape') $('#dmSearch').value = ''; };
  $('#dmSearch').oninput = () => { st.dmFilter = $('#dmSearch').value.trim().toLocaleLowerCase('tr-TR'); if (st.lastDmMsgs) renderDm(st.lastDmMsgs); };
  $('#dmFind').oninput = () => renderDmList();
  $('#dmFind').onkeydown = (e) => { if (e.key === 'Enter') uiFindEnter(); if (e.key === 'Escape') { $('#dmFind').value = ''; renderDmList(); } };
  $('#dmFind').onfocus = () => { if (st.view !== 'home') setView('home'); };
  const dmBtn = $('#dmEmojiBtn'); dmBtn.dataset.emojiAnchor = '1';
  dmBtn.onclick = () => openEmojiPicker(dmBtn, (e) => { const i = $('#dmInput'); const p = i.selectionStart || i.value.length; i.value = i.value.slice(0, p) + e + i.value.slice(p); i.focus(); });
})();

// ---------- yazı sorma penceresi (Electron'da prompt() çalışmaz) ----------
function askText(title, value) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div'); wrap.className = 'modal';
    wrap.innerHTML = '<div class="modal-card small-card"><h3></h3><input maxlength="24" style="width:100%"><div class="modal-foot"><button class="btn" data-a="no">Vazgeç</button><button class="btn primary" data-a="ok">Kaydet</button></div></div>';
    wrap.querySelector('h3').textContent = title;
    const inp = wrap.querySelector('input'); inp.value = value || '';
    const done = (v) => { wrap.remove(); resolve(v); };
    wrap.querySelector('[data-a=no]').onclick = () => done(null);
    wrap.querySelector('[data-a=ok]').onclick = () => done(inp.value);
    inp.onkeydown = (e) => { if (e.key === 'Enter') done(inp.value); if (e.key === 'Escape') done(null); };
    wrap.onmousedown = (e) => { if (e.target === wrap) done(null); };
    document.body.append(wrap); setTimeout(() => { inp.focus(); inp.select(); }, 0);
  });
}
