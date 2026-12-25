'use strict';
/* OyunSes 1.9 — kamera filtreleri ve arka plan.
   Kamera görüntüsü gönderilmeden önce burada işlenir: filtre (renk) ve arka plan (bulanık / resim).
   Arka planı ayırmak için MediaPipe Selfie Segmentation (Apache-2.0) uygulamanın içinden, internetsiz çalışır. */

const CAM_FILTERS = [
  { id: 'none', tr: 'Yok', en: 'None', css: 'none' },
  { id: 'bright', tr: 'Aydınlık', en: 'Bright', css: 'brightness(1.18) contrast(1.05)' },
  { id: 'vivid', tr: 'Canlı', en: 'Vivid', css: 'saturate(1.6) contrast(1.1)' },
  { id: 'warm', tr: 'Sıcak', en: 'Warm', css: 'sepia(.25) saturate(1.35) hue-rotate(-8deg)' },
  { id: 'cool', tr: 'Soğuk', en: 'Cool', css: 'hue-rotate(18deg) saturate(1.1) brightness(1.04)' },
  { id: 'vintage', tr: 'Eski film', en: 'Vintage', css: 'sepia(.45) contrast(.9) brightness(1.06) saturate(.8)' },
  { id: 'sepia', tr: 'Sepya', en: 'Sepia', css: 'sepia(1)' },
  { id: 'bw', tr: 'Siyah beyaz', en: 'Black & white', css: 'grayscale(1)' },
  { id: 'noir', tr: 'Noir', en: 'Noir', css: 'grayscale(1) contrast(1.5) brightness(.95)' },
  { id: 'dream', tr: 'Rüya', en: 'Dreamy', css: 'saturate(1.3) brightness(1.1) blur(.6px) hue-rotate(-12deg)' },
  { id: 'neon', tr: 'Neon', en: 'Neon', css: 'saturate(2.4) contrast(1.25) hue-rotate(40deg)' },
  { id: 'invert', tr: 'Negatif', en: 'Invert', css: 'invert(1)' },
];
const CAM_BGS = [
  { id: 'none', tr: 'Yok', en: 'None' },
  { id: 'blur-soft', tr: 'Hafif bulanık', en: 'Slight blur', blur: 6 },
  { id: 'blur', tr: 'Bulanık', en: 'Blur', blur: 16 },
  { id: 'sunset', tr: 'Gün batımı', en: 'Sunset', draw: (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b1055'); gr.addColorStop(0.55, '#d4418e'); gr.addColorStop(1, '#ffb347'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,230,150,.9)'; g.beginPath(); g.arc(w * 0.7, h * 0.72, h * 0.16, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1b0a2a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 8) g.lineTo(x, h * (0.78 + 0.08 * Math.sin(x / w * 9))); g.lineTo(w, h); g.fill(); } },
  { id: 'space', tr: 'Uzay', en: 'Space', draw: (g, w, h) => { const gr = g.createRadialGradient(w * 0.3, h * 0.3, 10, w * 0.5, h * 0.5, w * 0.8); gr.addColorStop(0, '#2a2a72'); gr.addColorStop(1, '#05040f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5); } g.fillStyle = '#e07b39'; g.beginPath(); g.arc(w * 0.82, h * 0.25, h * 0.12, 0, Math.PI * 2); g.fill(); } },
  { id: 'forest', tr: 'Orman', en: 'Forest', draw: (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a8e6cf'); gr.addColorStop(1, '#dcedc1'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { g.fillStyle = ['#7fb77e', '#4e944f', '#2c5d2f'][k]; for (let x = -40; x < w + 40; x += 70 - k * 12) { const bh = h * (0.35 + 0.12 * k) + ((x * 13) % 40); g.beginPath(); g.moveTo(x, h); g.lineTo(x + 35, h - bh); g.lineTo(x + 70, h); g.fill(); } } } },
  { id: 'gamer', tr: 'Oyun odası', en: 'Game room', draw: (g, w, h) => { g.fillStyle = '#120c24'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,0,170,.55)'); gr.addColorStop(1, 'rgba(0,200,255,.55)'); g.fillStyle = gr; g.fillRect(0, h * 0.08, w, 6); g.fillRect(0, h * 0.86, w, 4); g.strokeStyle = 'rgba(120,80,255,.35)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, h * 0.6); g.lineTo(w / 2 + (x - w / 2) * 2, h); g.stroke(); } for (let y = h * 0.6; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } } },
  { id: 'office', tr: 'Sade', en: 'Plain', draw: (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#e9e4f0'); gr.addColorStop(1, '#d3cce3'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } },
  { id: 'custom', tr: 'Kendi resmin', en: 'Your image' },
];

const FX = { seg: null, segReady: false, segLoading: null, mask: null, maskAt: 0, segBusy: false, bgCache: {}, customImg: null };
function fxSettings() { return S.camFx || (S.camFx = { filter: 'none', bg: 'none' }); }
function fxNeedsSeg() { const b = fxSettings().bg; return b !== 'none'; }

async function fxLoadSeg() {
  if (FX.segReady) return true;
  if (FX.segLoading) return FX.segLoading;
  FX.segLoading = (async () => {
    try {
      if (!window.SelfieSegmentation) await loadScript('lib/mediapipe/selfie_segmentation.js');
      // file:// adreslerinden fetch çalışmadığı için model dosyaları önce okunup blob adresine çevrilir
      const blobs = {};
      const readFile = (f) => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', 'lib/mediapipe/' + f); x.responseType = 'blob'; x.onload = () => (x.status === 0 || x.status === 200) && x.response ? res(x.response) : rej(new Error(f)); x.onerror = () => rej(new Error(f)); x.send(); });
      for (const f of ['selfie_segmentation.binarypb', 'selfie_segmentation_landscape.tflite', 'selfie_segmentation.tflite', 'selfie_segmentation_solution_simd_wasm_bin.wasm', 'selfie_segmentation_solution_wasm_bin.wasm', 'selfie_segmentation_solution_simd_wasm_bin.data']) {
        try { blobs[f] = URL.createObjectURL(await readFile(f)); } catch {}
      }
      const seg = new window.SelfieSegmentation({ locateFile: (f) => blobs[f] || ('lib/mediapipe/' + f) });
      seg.setOptions({ modelSelection: 1, selfieMode: false });
      seg.onResults((r) => {
        const m = r.segmentationMask; if (!m) return;
        if (!FX.mask) FX.mask = document.createElement('canvas');
        FX.mask.width = m.width; FX.mask.height = m.height;
        const g = FX.mask.getContext('2d'); g.clearRect(0, 0, m.width, m.height); g.drawImage(m, 0, 0);
        FX.maskAt = Date.now();
      });
      await seg.initialize();
      FX.seg = seg; FX.segReady = true; return true;
    } catch (e) { console.warn('segmentation', e); toast('Arka plan özelliği bu bilgisayarda başlatılamadı. Filtreler çalışmaya devam eder.'); return false; }
    finally { FX.segLoading = null; }
  })();
  return FX.segLoading;
}
function fxBgCanvas(id, w, h) {
  const key = id + w + 'x' + h;
  if (FX.bgCache[key]) return FX.bgCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (id === 'custom') {
    if (!FX.customImg) return null;
    const im = FX.customImg; const r = Math.max(w / im.width, h / im.height);
    g.drawImage(im, (w - im.width * r) / 2, (h - im.height * r) / 2, im.width * r, im.height * r);
  } else { const b = CAM_BGS.find((x) => x.id === id); if (!b || !b.draw) return null; b.draw(g, w, h); }
  FX.bgCache[key] = c; return c;
}
function fxLoadCustom() {
  const d = localStorage.getItem('oyunses-cambg'); if (!d) { FX.customImg = null; return; }
  const im = new Image(); im.onload = () => { FX.customImg = im; FX.bgCache = {}; }; im.src = d;
}
fxLoadCustom();

// bir kareyi işle: filtre + arka plan
const FXW = { small: null, tmp: null };
function fxDraw(g, src, w, h) {
  const set = fxSettings();
  const filt = (CAM_FILTERS.find((f) => f.id === set.filter) || CAM_FILTERS[0]).css;
  const bg = CAM_BGS.find((b) => b.id === set.bg) || CAM_BGS[0];
  // segmentasyonu ~15 kare/sn çalıştır, son maskeyi kullan
  if (bg.id !== 'none' && FX.segReady && !FX.segBusy && Date.now() - FX.maskAt > 60) {
    FX.segBusy = true;
    if (!FXW.small) FXW.small = document.createElement('canvas');
    FXW.small.width = 256; FXW.small.height = Math.round(256 * h / w);
    FXW.small.getContext('2d').drawImage(src, 0, 0, FXW.small.width, FXW.small.height);
    FX.seg.send({ image: FXW.small }).catch(() => {}).finally(() => { FX.segBusy = false; });
  }
  const useMask = bg.id !== 'none' && FX.mask && Date.now() - FX.maskAt < 3000;
  g.save();
  g.filter = filt;
  if (!useMask) { g.drawImage(src, 0, 0, w, h); g.restore(); return; }
  // arka plan
  if (bg.blur) { g.filter = (filt === 'none' ? '' : filt + ' ') + `blur(${bg.blur}px)`; g.drawImage(src, -bg.blur, -bg.blur, w + bg.blur * 2, h + bg.blur * 2); g.filter = filt; }
  else { const bc = fxBgCanvas(bg.id, w, h); if (bc) { g.filter = 'none'; g.drawImage(bc, 0, 0, w, h); g.filter = filt; } else g.drawImage(src, 0, 0, w, h); }
  // kişi: maske ile kesilmiş görüntü
  if (!FXW.tmp) FXW.tmp = document.createElement('canvas');
  const t = FXW.tmp; if (t.width !== w || t.height !== h) { t.width = w; t.height = h; }
  const tg = t.getContext('2d');
  tg.globalCompositeOperation = 'copy'; tg.filter = 'blur(2px)'; tg.drawImage(FX.mask, 0, 0, w, h); tg.filter = 'none';
  tg.globalCompositeOperation = 'source-in'; tg.drawImage(src, 0, 0, w, h);
  tg.globalCompositeOperation = 'source-over';
  g.drawImage(t, 0, 0, w, h);
  g.restore();
}

// ham kameradan işlenmiş akış üret. Arka planda (oyundayken) yavaşlamaması için kare işleyici kullanılır.
function fxPipeline(raw) {
  const track = raw.getVideoTracks()[0];
  const set = track.getSettings(); const w = set.width || 640, h = set.height || 360;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  if (fxNeedsSeg()) fxLoadSeg();
  let stopped = false, out;
  if (window.MediaStreamTrackProcessor && window.MediaStreamTrackGenerator) {
    const proc = new MediaStreamTrackProcessor({ track });
    const gen = new MediaStreamTrackGenerator({ kind: 'video' });
    const reader = proc.readable.getReader(); const writer = gen.writable.getWriter();
    (async () => {
      while (!stopped) {
        const { value: frame, done } = await reader.read().catch(() => ({ done: true }));
        if (done || !frame) break;
        try {
          if (fxSettings().filter === 'none' && fxSettings().bg === 'none') { await writer.write(frame); continue; }
          fxDraw(g, frame, w, h);
          const nf = new VideoFrame(cv, { timestamp: frame.timestamp });
          frame.close(); await writer.write(nf);
        } catch { try { frame.close(); } catch {} }
      }
      try { writer.close().catch(() => {}); } catch {}
    })();
    out = new MediaStream([gen]);
  } else {
    const v = document.createElement('video'); v.muted = true; v.srcObject = raw; v.play().catch(() => {});
    const timer = setInterval(() => { if (stopped) return clearInterval(timer); if (v.readyState >= 2) fxDraw(g, v, w, h); }, 1000 / 24);
    out = cv.captureStream(24);
  }
  out.raw = raw;
  out.stopFx = () => { stopped = true; raw.getTracks().forEach((t) => t.stop()); out.getTracks().forEach((t) => t.stop()); };
  return out;
}
async function fxOpenCamera() {
  const c = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } };
  if (S.camId) c.deviceId = { exact: S.camId };
  let raw;
  try { raw = await navigator.mediaDevices.getUserMedia({ video: c, audio: false }); }
  catch { delete c.deviceId; raw = await navigator.mediaDevices.getUserMedia({ video: c, audio: false }); }
  return fxPipeline(raw);
}

// ---------- video ayarları penceresi (arka plan + filtre, canlı önizleme) ----------
let fxPreview = null;
function fxTile(label, active, onclick, paint) {
  const b = document.createElement('button'); b.className = 'fx-tile' + (active ? ' sel' : '');
  const th = document.createElement('canvas'); th.width = 112; th.height = 63; th.className = 'fx-th';
  try { paint(th.getContext('2d'), 112, 63); } catch {}
  const n = document.createElement('span'); n.textContent = label;
  b.append(th, n); b.onclick = onclick; return b;
}
function fxRenderPicker() {
  const set = fxSettings(); const en = S.lang === 'en';
  const bgBox = $('#fxBgs'); bgBox.innerHTML = '';
  for (const b of CAM_BGS) {
    bgBox.append(fxTile(en ? b.en : b.tr, set.bg === b.id, () => {
      if (b.id === 'custom' && !FX.customImg) { $('#fxBgFile').click(); return; }
      set.bg = b.id; save(); if (b.id !== 'none') fxLoadSeg(); fxRenderPicker();
    }, (g, w, h) => {
      if (b.draw) b.draw(g, w, h);
      else if (b.id === 'custom') { if (FX.customImg) g.drawImage(FX.customImg, 0, 0, w, h); else { g.fillStyle = '#383a40'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5bac1'; g.font = '28px sans-serif'; g.textAlign = 'center'; g.fillText('＋', w / 2, h / 2 + 10); } }
      else if (b.blur) { g.fillStyle = '#4e5058'; g.fillRect(0, 0, w, h); g.filter = `blur(${b.blur / 3}px)`; g.fillStyle = '#9aa0a8'; g.beginPath(); g.arc(w / 2, h * 0.75, h * 0.35, 0, Math.PI * 2); g.fill(); g.filter = 'none'; }
      else { g.fillStyle = '#2b2d31'; g.fillRect(0, 0, w, h); g.strokeStyle = '#80848e'; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2, 12, 0, Math.PI * 2); g.moveTo(w / 2 - 9, h / 2 + 9); g.lineTo(w / 2 + 9, h / 2 - 9); g.stroke(); }
    }));
  }
  const fBox = $('#fxFilters'); fBox.innerHTML = '';
  for (const f of CAM_FILTERS) {
    fBox.append(fxTile(en ? f.en : f.tr, set.filter === f.id, () => { set.filter = f.id; save(); fxRenderPicker(); }, (g, w, h) => {
      g.filter = f.css; const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f6c28b'); gr.addColorStop(0.5, '#5aa9e6'); gr.addColorStop(1, '#7fc8a9'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffe0bd'; g.beginPath(); g.arc(w / 2, h * 0.45, 13, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c0392b'; g.fillRect(w / 2 - 20, h * 0.68, 40, 30);
    }));
  }
  $('#fxClearCustom').classList.toggle('hidden', !FX.customImg);
}
async function openVideoFx() {
  $('#fxModal').classList.remove('hidden');
  fxRenderPicker();
  await fxFillCams();
  const v = $('#fxVideo');
  v.classList.toggle('mirror', !!S.mirrorCam);
  if (st.cam) { v.srcObject = st.cam; $('#fxNote').textContent = 'Kameran açık — değişiklikleri kanaldakiler de anında görür.'; }
  else {
    try { fxPreview = await fxOpenCamera(); v.srcObject = fxPreview; $('#fxNote').textContent = 'Önizleme — kamerayı açtığında bu ayarlarla görünürsün.'; }
    catch { $('#fxNote').textContent = 'Kamera bulunamadı ya da başka bir uygulama kullanıyor.'; }
  }
}
function closeVideoFx() {
  $('#fxModal').classList.add('hidden');
  $('#fxVideo').srcObject = null;
  if (fxPreview) { fxPreview.stopFx(); fxPreview = null; }
}
async function fxFillCams() {
  const sel = $('#fxCam'); sel.innerHTML = '';
  let cams = [];
  try { cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); } catch {}
  if (!cams.length) { sel.innerHTML = '<option>Kamera bulunamadı</option>'; return; }
  for (const d of cams) { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Kamera'; sel.append(o); }
  if (S.camId && cams.some((d) => d.deviceId === S.camId)) sel.value = S.camId;
}
(function bindFx() {
  $('#fxClose').onclick = closeVideoFx;
  $('#fxDone').onclick = closeVideoFx;
  $('#fxModal').addEventListener('mousedown', (e) => { if (e.target.id === 'fxModal') closeVideoFx(); });
  $('#fxCam').onchange = async () => {
    S.camId = $('#fxCam').value; save();
    if (st.cam) { await switchCamera(); $('#fxVideo').srcObject = st.cam; }
    else if (fxPreview) { fxPreview.stopFx(); try { fxPreview = await fxOpenCamera(); $('#fxVideo').srcObject = fxPreview; } catch {} }
  };
  $('#fxBgFile').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('Bir resim dosyası seç.');
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'); const r = Math.min(1, 960 / im.width); c.width = im.width * r; c.height = im.height * r;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      try { localStorage.setItem('oyunses-cambg', c.toDataURL('image/jpeg', 0.82)); } catch { return toast('Resim çok büyük.'); }
      URL.revokeObjectURL(im.src); fxLoadCustom(); fxSettings().bg = 'custom'; save(); fxLoadSeg();
      setTimeout(fxRenderPicker, 150);
    };
    im.src = URL.createObjectURL(f);
  };
  $('#fxClearCustom').onclick = () => { localStorage.removeItem('oyunses-cambg'); FX.customImg = null; FX.bgCache = {}; if (fxSettings().bg === 'custom') fxSettings().bg = 'none'; save(); fxRenderPicker(); };
})();
