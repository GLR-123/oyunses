'use strict';
/* OyunSes 1.9 — ses panosu.
   Hazır sesler ses dosyası değildir; Web Audio ile anında üretilir (telifsiz, uygulama boyutunu büyütmez).
   Bir ses çalınınca aynı kanaldaki / aramadaki herkesin bilgisayarında da çalar. */

function sbNoise(c, dur) {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; return s;
}
function sbEnv(c, g, t, a, peak, hold, rel) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
}
function sbOsc(c, out, type, f, t, dur, peak, o = {}) {
  const os = c.createOscillator(), g = c.createGain();
  os.type = type; os.frequency.setValueAtTime(f, t);
  if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibDepth || 8; l.connect(lg).connect(os.frequency); l.start(t); l.stop(t + dur + 0.1); }
  sbEnv(c, g, t, o.a || 0.01, peak, Math.max(0, dur - (o.a || 0.01) - (o.r || 0.08)), o.r || 0.08);
  let node = os;
  if (o.filter) { const f2 = c.createBiquadFilter(); f2.type = o.filter.type || 'lowpass'; f2.frequency.value = o.filter.f; f2.Q.value = o.filter.q || 1; node.connect(f2); node = f2; }
  node.connect(g).connect(out); os.start(t); os.stop(t + dur + 0.05);
  return os;
}
function sbHit(c, out, t, dur, peak, f, type = 'bandpass', q = 1) {
  const n = sbNoise(c, dur), g = c.createGain(), fl = c.createBiquadFilter();
  fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  sbEnv(c, g, t, 0.002, peak, 0, dur);
  n.connect(fl).connect(g).connect(out); n.start(t); n.stop(t + dur + 0.05);
}
function sbKick(c, out, t, peak = 0.9) { sbOsc(c, out, 'sine', 150, t, 0.35, peak, { to: 45, glide: 0.3, r: 0.25 }); }
// hayvan ve insan seslerine benzetmek için: titreşimli kaynak + ağız (formant) süzgeçleri
function sbVoice(c, out, t, dur, f0, f1, formants, peak, o = {}) {
  const os = c.createOscillator(); os.type = o.type || 'sawtooth';
  os.frequency.setValueAtTime(f0, t);
  if (o.mid) os.frequency.linearRampToValueAtTime(o.mid, t + dur * 0.4);
  os.frequency.linearRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); sbEnv(c, g, t, o.a || 0.03, peak, Math.max(0, dur - (o.a || 0.03) - 0.08), 0.08);
  const mix = c.createGain(); mix.gain.value = 1;
  for (const [f, q, gain] of formants) {
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(f, t); bp.Q.value = q;
    if (o.formantTo) bp.frequency.linearRampToValueAtTime(f * o.formantTo, t + dur);
    const fg = c.createGain(); fg.gain.value = gain; os.connect(bp).connect(fg).connect(mix);
  }
  mix.connect(g).connect(out); os.start(t); os.stop(t + dur + 0.05);
}

const SOUNDS = [
  { id: 'korna', e: '📯', tr: 'Hava kornası', en: 'Air horn', play(c, o, t) {
    for (let k = 0; k < 3; k++) { const s = t + k * 0.32, d = k === 2 ? 0.8 : 0.22; for (const f of [440, 554, 659]) sbOsc(c, o, 'sawtooth', f, s, d, 0.09, { filter: { f: 2500 } }); }
  } },
  { id: 'davul', e: '🥁', tr: 'Ba dum tıss', en: 'Ba dum tss', play(c, o, t) {
    sbOsc(c, o, 'triangle', 220, t, 0.14, 0.5, { to: 160 }); sbHit(c, o, t, 0.12, 0.3, 1500);
    sbOsc(c, o, 'triangle', 180, t + 0.18, 0.16, 0.5, { to: 120 }); sbHit(c, o, t + 0.18, 0.12, 0.3, 1200);
    sbKick(c, o, t + 0.45); sbHit(c, o, t + 0.45, 1.2, 0.35, 8000, 'highpass', 0.7);
  } },
  { id: 'trombon', e: '🎺', tr: 'Hüzünlü trombon', en: 'Sad trombone', play(c, o, t) {
    const n = [[392, 0.35], [370, 0.35], [349, 0.35], [330, 1.1]];
    let s = t; for (const [f, d] of n) { sbOsc(c, o, 'sawtooth', f, s, d, 0.18, { to: d > 1 ? f * 0.96 : 0, vib: d > 1 ? 5 : 0, vibDepth: 10, filter: { f: 1200 }, a: 0.04 }); s += d; }
  } },
  { id: 'alkis', e: '👏', tr: 'Alkış', en: 'Applause', play(c, o, t) {
    for (let i = 0; i < 70; i++) sbHit(c, o, t + Math.random() * 1.8, 0.05, 0.12 + Math.random() * 0.12, 1200 + Math.random() * 1800, 'bandpass', 1.5);
  } },
  { id: 'golf', e: '⛳', tr: 'Golf alkışı', en: 'Golf clap', play(c, o, t) {
    for (let i = 0; i < 4; i++) sbHit(c, o, t + i * 0.42, 0.07, 0.45, 1600, 'bandpass', 2);
  } },
  { id: 'cirit', e: '🦗', tr: 'Cır cır böceği', en: 'Crickets', play(c, o, t) {
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) sbOsc(c, o, 'sine', 4400, t + k * 0.55 + i * 0.045, 0.03, 0.12, { r: 0.02 });
  } },
  { id: 'ordek', e: '🦆', tr: 'Ördek', en: 'Duck', play(c, o, t) {
    for (const s of [0, 0.28]) sbVoice(c, o, t + s, 0.2, 420, 300, [[900, 6, 1], [1700, 8, 0.6], [3000, 10, 0.3]], 0.6, { type: 'square' });
  } },
  { id: 'kedi', e: '🐱', tr: 'Kedi', en: 'Cat', play(c, o, t) {
    sbVoice(c, o, t, 0.75, 500, 420, [[700, 5, 1], [1600, 7, 0.7], [3200, 9, 0.3]], 0.5, { mid: 880, formantTo: 0.75, a: 0.08 });
  } },
  { id: 'kopek', e: '🐶', tr: 'Köpek', en: 'Dog', play(c, o, t) {
    for (const s of [0, 0.3]) { sbVoice(c, o, t + s, 0.16, 330, 220, [[600, 4, 1], [1300, 5, 0.6]], 0.8, { type: 'sawtooth', a: 0.005 }); sbHit(c, o, t + s, 0.08, 0.2, 900, 'bandpass', 1); }
  } },
  { id: 'inek', e: '🐮', tr: 'İnek', en: 'Cow', play(c, o, t) {
    sbVoice(c, o, t, 1.2, 140, 110, [[400, 4, 1], [800, 5, 0.5]], 0.7, { mid: 165, a: 0.15, formantTo: 1.4 });
  } },
  { id: 'kurt', e: '🐺', tr: 'Kurt uluması', en: 'Wolf howl', play(c, o, t) {
    sbVoice(c, o, t, 1.8, 380, 300, [[800, 6, 1], [1200, 8, 0.4]], 0.4, { mid: 620, type: 'triangle', a: 0.25, formantTo: 0.8 });
  } },
  { id: 'horoz', e: '🐓', tr: 'Horoz', en: 'Rooster', play(c, o, t) {
    const parts = [[0, 0.12, 600, 700], [0.14, 0.12, 700, 800], [0.28, 0.55, 900, 750]];
    for (const [s, d, a, b] of parts) sbVoice(c, o, t + s, d, a, b, [[1100, 6, 1], [2400, 8, 0.6]], 0.45, { type: 'sawtooth', vib: 0 });
  } },
  { id: 'kahkaha', e: '😂', tr: 'Kahkaha', en: 'Laugh', play(c, o, t) {
    for (let i = 0; i < 6; i++) sbVoice(c, o, t + i * 0.17, 0.12, 300 - i * 12, 260 - i * 12, [[800, 5, 1], [1300, 6, 0.7]], 0.55, { a: 0.01 });
  } },
  { id: 'vay', e: '😮', tr: 'Vaaay', en: 'Wow', play(c, o, t) {
    sbVoice(c, o, t, 1.0, 180, 150, [[350, 5, 1], [900, 6, 0.6]], 0.6, { mid: 240, formantTo: 2.2, a: 0.08 });
  } },
  { id: 'zil', e: '🔔', tr: 'Zil', en: 'Bell', play(c, o, t) {
    for (const [f, g] of [[880, 0.3], [1760, 0.12], [2640, 0.06]]) sbOsc(c, o, 'sine', f, t, 1.6, g, { r: 1.5 });
  } },
  { id: 'tada', e: '🎉', tr: 'Tadaa', en: 'Ta-da', play(c, o, t) {
    sbOsc(c, o, 'square', 523, t, 0.12, 0.12, { filter: { f: 3000 } });
    for (const f of [523, 659, 784, 1047]) sbOsc(c, o, 'square', f, t + 0.16, 0.9, 0.07, { filter: { f: 3000 }, r: 0.5 });
  } },
  { id: 'zafer', e: '🏆', tr: 'Zafer', en: 'Victory', play(c, o, t) {
    const n = [523, 523, 523, 659, 784, 659, 784]; const d = [0.12, 0.12, 0.12, 0.3, 0.12, 0.12, 0.7];
    let s = t; n.forEach((f, i) => { sbOsc(c, o, 'square', f, s, d[i], 0.1, { filter: { f: 2500 } }); s += d[i] + 0.02; });
  } },
  { id: 'yanlis', e: '❌', tr: 'Yanlış cevap', en: 'Wrong', play(c, o, t) {
    sbOsc(c, o, 'sawtooth', 160, t, 0.25, 0.25, { filter: { f: 900 } }); sbOsc(c, o, 'sawtooth', 120, t + 0.28, 0.5, 0.25, { filter: { f: 900 } });
  } },
  { id: 'dogru', e: '✅', tr: 'Doğru cevap', en: 'Correct', play(c, o, t) {
    sbOsc(c, o, 'sine', 880, t, 0.12, 0.3); sbOsc(c, o, 'sine', 1320, t + 0.13, 0.35, 0.3, { r: 0.3 });
  } },
  { id: 'lazer', e: '🔫', tr: 'Lazer', en: 'Laser', play(c, o, t) {
    for (let i = 0; i < 3; i++) sbOsc(c, o, 'square', 1800, t + i * 0.18, 0.15, 0.12, { to: 200, glide: 0.15 });
  } },
  { id: 'patlama', e: '💥', tr: 'Patlama', en: 'Explosion', play(c, o, t) {
    sbKick(c, o, t, 1); sbHit(c, o, t, 1.6, 0.8, 400, 'lowpass', 0.7);
  } },
  { id: 'boing', e: '🤸', tr: 'Boing', en: 'Boing', play(c, o, t) {
    sbOsc(c, o, 'sine', 140, t, 0.7, 0.5, { to: 520, glide: 0.25, vib: 18, vibDepth: 40, r: 0.4 });
  } },
  { id: 'islik', e: '😙', tr: 'Islık', en: 'Wolf whistle', play(c, o, t) {
    sbOsc(c, o, 'sine', 900, t, 0.35, 0.25, { to: 2200, glide: 0.3 }); sbOsc(c, o, 'sine', 1400, t + 0.45, 0.6, 0.25, { to: 700, glide: 0.55 });
  } },
  { id: 'siren', e: '🚨', tr: 'Siren', en: 'Siren', play(c, o, t) {
    for (let i = 0; i < 2; i++) { sbOsc(c, o, 'triangle', 700, t + i * 0.9, 0.45, 0.2, { to: 1300, glide: 0.45 }); sbOsc(c, o, 'triangle', 1300, t + i * 0.9 + 0.45, 0.45, 0.2, { to: 700, glide: 0.45 }); }
  } },
  { id: 'kalp', e: '💓', tr: 'Kalp atışı', en: 'Heartbeat', play(c, o, t) {
    for (let i = 0; i < 3; i++) { sbKick(c, o, t + i * 0.7, 0.8); sbKick(c, o, t + i * 0.7 + 0.18, 0.55); }
  } },
  { id: 'gerilim', e: '😱', tr: 'Gerilim', en: 'Dun dun dun', play(c, o, t) {
    for (const [s, f, d] of [[0, 220, 0.3], [0.38, 207, 0.3], [0.76, 196, 1.2]]) for (const m of [1, 1.19, 1.5]) sbOsc(c, o, 'sawtooth', f * m, t + s, d, 0.07, { filter: { f: 1500 }, r: d > 1 ? 0.8 : 0.1 });
  } },
  { id: 'davulgum', e: '🪘', tr: 'Davul gümbürtüsü', en: 'Drumroll', play(c, o, t) {
    for (let i = 0; i < 28; i++) sbHit(c, o, t + i * 0.05, 0.06, 0.12 + i * 0.006, 800, 'bandpass', 0.8);
    sbHit(c, o, t + 1.45, 1.0, 0.4, 7000, 'highpass', 0.7); sbKick(c, o, t + 1.45);
  } },
  { id: 'kus', e: '🐦', tr: 'Kuş cıvıltısı', en: 'Bird', play(c, o, t) {
    for (let i = 0; i < 5; i++) sbOsc(c, o, 'sine', 2600, t + i * 0.13, 0.08, 0.18, { to: 4200, glide: 0.07, r: 0.03 });
  } },
  { id: 'kurbaga', e: '🐸', tr: 'Kurbağa', en: 'Frog', play(c, o, t) {
    for (const s of [0, 0.35]) sbVoice(c, o, t + s, 0.22, 110, 90, [[500, 3, 1], [1100, 4, 0.6]], 0.8, { type: 'square', vib: 0 });
  } },
  { id: 'koyun', e: '🐑', tr: 'Koyun', en: 'Sheep', play(c, o, t) {
    const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = 300;
    const am = c.createGain(); am.gain.value = 0.5; const l = c.createOscillator(); l.frequency.value = 18; const lg = c.createGain(); lg.gain.value = 0.5; l.connect(lg).connect(am.gain);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 3;
    const g = c.createGain(); sbEnv(c, g, t, 0.05, 0.6, 0.6, 0.15);
    os.connect(am).connect(bp).connect(g).connect(o); os.start(t); l.start(t); os.stop(t + 0.9); l.stop(t + 0.9);
  } },
];

// ---------- durum ----------
const SB = { custom: {}, recvCache: {}, last: 0, open: false };
try { SB.custom = JSON.parse(localStorage.getItem('oyunses-sounds') || '{}') || {}; } catch {}
function sbSaveCustom() { try { localStorage.setItem('oyunses-sounds', JSON.stringify(SB.custom)); } catch { toast('Ses kaydedilemedi: depolama dolu. Bir kaç özel sesi sil.'); } }
function sbName(s) { return (typeof S !== 'undefined' && S.lang === 'en' ? s.en : s.tr) || s.name || s.tr; }
function sbVolume() { return typeof S.sbVol === 'number' ? S.sbVol : 0.6; }

async function sbPlayLocal(sound, fromName) {
  if (st.deaf) return;
  const c = ac(); if (c.state === 'suspended') { try { await c.resume(); } catch {} }
  const out = c.createGain(); out.gain.value = sbVolume();
  if (S.spkId && c.setSinkId) { try { await c.setSinkId(S.spkId); } catch {} }
  out.connect(c.destination);
  if (sound.data) {
    try {
      let buf = SB.recvCache['buf:' + sound.id];
      if (!buf) { const ab = await (await fetch(sound.data)).arrayBuffer(); buf = await c.decodeAudioData(ab); SB.recvCache['buf:' + sound.id] = buf; }
      const s = c.createBufferSource(); s.buffer = buf; s.connect(out); s.start();
      setTimeout(() => out.disconnect(), Math.min(8000, buf.duration * 1000 + 300));
    } catch { toast('Ses çalınamadı.'); }
  } else {
    sound.play(c, out, c.currentTime + 0.02);
    setTimeout(() => out.disconnect(), 4000);
  }
  if (fromName) sbShowOnCard(sound, fromName);
}
function sbShowOnCard(sound, owner) {
  const card = document.querySelector(`.pcard[data-pid="${CSS.escape(owner)}"]`);
  if (!card) return;
  const b = document.createElement('div'); b.className = 'sb-bubble'; b.textContent = sound.e || '🔊';
  card.append(b); setTimeout(() => b.remove(), 2200);
}
// ses panosundan çal: herkese gönder, kendinde de çal
function sbPlay(id) {
  if (!st.voice) return toast('Ses panosu için bir ses kanalında ya da aramada olmalısın.');
  if (Date.now() - SB.last < 1200) return;
  SB.last = Date.now();
  const custom = SB.custom[id];
  const sound = custom ? { id, e: custom.e, name: custom.name, data: custom.data } : SOUNDS.find((x) => x.id === id);
  if (!sound) return;
  const msg = { t: 'sb', id, e: sound.e, name: sound.name || sound.tr };
  for (const m of st.members.values()) {
    if (!m.conn || !m.ready) continue;
    if (custom) { m.sbSent = m.sbSent || {}; if (!m.sbSent[id]) { send(m.conn, { ...msg, data: custom.data }); m.sbSent[id] = true; continue; } }
    send(m.conn, msg);
  }
  sbPlayLocal(sound, 'me');
  S.sbRecent = [id, ...(S.sbRecent || []).filter((x) => x !== id)].slice(0, 8); save();
}
function sbOnRemote(m, d) {
  if (m.noSb || isBlocked(m.uid)) return;
  if (Date.now() - (m.sbLast || 0) < 800) return; m.sbLast = Date.now();
  const id = String(d.id || '').slice(0, 40);
  let sound = SOUNDS.find((x) => x.id === id);
  if (!sound && id.startsWith('c_')) {
    if (typeof d.data === 'string' && d.data.startsWith('data:audio/') && d.data.length < 750000) SB.recvCache[m.id + id] = d.data;
    const data = SB.recvCache[m.id + id]; if (!data) return;
    sound = { id: m.id + id, e: String(d.e || '🔊').slice(0, 4), name: String(d.name || '').slice(0, 30), data };
  }
  if (!sound) return;
  sbPlayLocal(sound, m.id);
  addChat('', `🔊 ${m.name}: ${sound.e} ${sbName(sound)}`, true);
}

// ---------- ses panosu penceresi ----------
function sbRender() {
  const box = $('#sbGrid'); if (!box) return;
  const q = ($('#sbSearch').value || '').trim().toLocaleLowerCase('tr-TR');
  box.innerHTML = '';
  const tile = (id, e, name, own) => {
    const b = document.createElement('button'); b.className = 'sb-tile';
    const em = document.createElement('span'); em.className = 'sb-e'; em.textContent = e;
    const n = document.createElement('span'); n.className = 'sb-n'; n.textContent = name;
    b.append(em, n); b.onclick = () => sbPlay(id);
    b.onmouseenter = () => { if (!st.voice) return; };
    b.title = name + (own ? ' — sağ tık: sil' : '');
    if (own) b.oncontextmenu = (ev) => { ev.preventDefault(); if (confirm(`“${name}” sesi silinsin mi?`)) { delete SB.custom[id]; sbSaveCustom(); sbRender(); } };
    return b;
  };
  const sec = (title, items) => {
    if (!items.length) return;
    const h = document.createElement('div'); h.className = 'sb-sec'; h.textContent = title; box.append(h);
    const g = document.createElement('div'); g.className = 'sb-row'; items.forEach((x) => g.append(x)); box.append(g);
  };
  const match = (name) => !q || name.toLocaleLowerCase('tr-TR').includes(q);
  const rec = (S.sbRecent || []).map((id) => SB.custom[id] ? [id, SB.custom[id].e, SB.custom[id].name, true] : (SOUNDS.find((x) => x.id === id) ? [id, SOUNDS.find((x) => x.id === id).e, sbName(SOUNDS.find((x) => x.id === id)), false] : null)).filter((x) => x && match(x[2]));
  if (!q) sec(S.lang === 'en' ? 'RECENTLY USED' : 'SON KULLANILANLAR', rec.slice(0, 4).map((x) => tile(...x)));
  const own = Object.entries(SB.custom).filter(([, c]) => match(c.name)).map(([id, c]) => tile(id, c.e, c.name, true));
  sec(S.lang === 'en' ? 'MY SOUNDS' : 'SESLERİM', own);
  sec(S.lang === 'en' ? 'BUILT-IN SOUNDS' : 'HAZIR SESLER', SOUNDS.filter((s) => match(sbName(s)) || match(s.tr) || match(s.en)).map((s) => tile(s.id, s.e, sbName(s), false)));
  if (!box.children.length) box.innerHTML = '<div class="muted pad">Ses bulunamadı.</div>';
}
function openSoundboard(anchor) {
  const pop = $('#sbPop');
  if (!pop.classList.contains('hidden')) return closeSoundboard();
  pop.classList.remove('hidden');
  $('#sbSearch').value = ''; $('#sbVol').value = Math.round(sbVolume() * 100);
  sbRender();
  const r = anchor.getBoundingClientRect(); const w = 500, h = Math.min(460, innerHeight - 40);
  pop.style.height = h + 'px';
  pop.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)) + 'px';
  pop.style.top = Math.max(8, r.top - h - 10) + 'px';
  setTimeout(() => $('#sbSearch').focus(), 0);
}
function closeSoundboard() { $('#sbPop').classList.add('hidden'); }
async function sbAddCustom(file) {
  if (!file) return;
  if (file.size > 400 * 1024) return toast('Ses dosyası en fazla 400 KB olabilir (yaklaşık 5 saniyelik bir ses).');
  const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
  if (!/^data:audio\//.test(data)) return toast('Bu bir ses dosyası değil (MP3, OGG, WAV seç).');
  try { const buf = await ac().decodeAudioData(await (await fetch(data)).arrayBuffer()); if (buf.duration > 6.5) return toast('Ses en fazla 6 saniye olabilir.'); } catch { return toast('Bu ses dosyası açılamadı.'); }
  const name = await askText('Sesin adı', file.name.replace(/\.[^.]+$/, '').slice(0, 24)); if (!name || !name.trim()) return;
  const e = (await askText('Bir emoji (isteğe bağlı)', '🔊')) || '🔊';
  const id = 'c_' + Date.now().toString(36);
  SB.custom[id] = { name: name.trim().slice(0, 24), e: [...e.trim()].slice(0, 2).join('') || '🔊', data };
  sbSaveCustom(); sbRender(); toast('Ses eklendi ✔ Kanaldakiler de duyar.');
}
(function bindSoundboard() {
  $('#sbSearch').oninput = sbRender;
  $('#sbSearch').onkeydown = (e) => { if (e.key === 'Escape') closeSoundboard(); };
  $('#sbVol').oninput = () => { S.sbVol = $('#sbVol').value / 100; save(); };
  $('#sbAdd').onclick = () => $('#sbFile').click();
  $('#sbFile').onchange = (e) => { sbAddCustom(e.target.files[0]); e.target.value = ''; };
  document.addEventListener('mousedown', (e) => { if (!$('#sbPop').classList.contains('hidden') && !e.target.closest('#sbPop') && !e.target.closest('[data-sb-anchor]') && !e.target.closest('.modal')) closeSoundboard(); });
})();
