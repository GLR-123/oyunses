// OyunSes web / telefon paketini dist-web/ klasörüne üretir.
// Kullanım: node build/web.js   → sonra dist-web/ içeriği GitHub Pages'e (gh-pages dalı) gönderilir: node build/web-deploy.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-web');
const pkg = require(path.join(root, 'package.json'));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const copy = (rel, dst = rel) => { const s = path.join(root, rel), d = path.join(out, dst); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.cpSync(s, d, { recursive: true }); };

// masaüstü paketine giren arayüz dosyaları (main.js, preload.js, remote.js hariç: onlar Electron'a özel)
const skip = new Set(['main.js', 'preload.js', 'remote.js', 'index.html', 'package.json']);
for (const f of pkg.build.files) {
  if (skip.has(f)) continue;
  if (f.endsWith('/**')) copy(f.slice(0, -3)); else copy(f);
}
for (const f of ['web.js']) copy(f);
for (const f of fs.readdirSync(path.join(root, 'web'))) copy(path.join('web', f), f);
// service worker'a sürüm yaz: her yeni sürümde eski önbellek silinir
const swp = path.join(out, 'sw.js');
fs.writeFileSync(swp, fs.readFileSync(swp, 'utf8').replace('__VERSION__', pkg.version));

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
// web için güvenlik politikası: Google ile girişin açılır penceresi için Google adresleri eklenir
html = html.replace("script-src 'self' 'wasm-unsafe-eval'", "script-src 'self' 'wasm-unsafe-eval' https://apis.google.com https://www.gstatic.com")
  .replace('frame-src https://*.firebaseapp.com', 'frame-src https://*.firebaseapp.com https://accounts.google.com https://*.google.com');
const head = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<meta name="theme-color" content="#1e1f22">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="OyunSes">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  '<link rel="icon" href="icon-192.png">',
].join('\n');
html = html.replace('</head>', head + '\n</head>');
// web katmanı her şeyden önce yüklenir
const firstScript = html.indexOf('<script');
html = html.slice(0, firstScript) + `<script src="version.js"></script>\n  <script src="web.js"></script>\n  ` + html.slice(firstScript);
fs.writeFileSync(path.join(out, 'version.js'), `window.OYUNSES_WEB_VERSION = ${JSON.stringify(pkg.version)};\n`);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
fs.writeFileSync(path.join(out, '404.html'), '<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=./"><title>OyunSes</title>');

const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`dist-web hazır: sürüm ${pkg.version}, ${(size(out) / 1048576).toFixed(1)} MB`);
