const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud23-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const w = (await app.windows()).find((x) => true) || await app.firstWindow();
  const logs = []; w.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`)); w.on('console', (m) => { if (m.type() === 'error') logs.push(`[${tag}] ${m.text()}`); });
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); }, [uid, name]);
  await w.evaluate(([uid, name]) => { localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); return new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase() } })); setTimeout(res, 200); }; }); }, [uid, name]);
  await w.reload(); await w.waitForSelector("#app:not(.hidden)", {timeout: 20000});
  await app.evaluate(({ ipcMain }) => { global.__notes = []; ipcMain.removeAllListeners('notify'); ipcMain.on('notify', (e, n) => global.__notes.push(n.title + ' | ' + n.body)); });
  return { app, w, logs, notes: () => app.evaluate(() => global.__notes) };
}
const txt = (w, s) => w.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s);
// ---- web / telefon sürümü ----
const http = require('http');
function serve(dir, port) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.json': 'application/json', '.tflite': 'application/octet-stream', '.data': 'application/octet-stream', '.binarypb': 'application/octet-stream' };
  return http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !require('fs').existsSync(f)) { res.writeHead(404); return res.end('yok'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); require('fs').createReadStream(f).pipe(res);
  }).listen(port);
}
async function launchWeb(tag, uid, name, w, h, mobile) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, 'web-host-main.js'), '--no-sandbox', `--user-data-dir=/tmp/ud23-${tag}`, 'http://127.0.0.1:8765/', String(w), String(h), mobile ? 'mobile' : 'desktop'] });
  const pg = await app.firstWindow(); const logs = [];
  pg.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`));
  pg.on('console', (m) => { if (m.type() === 'error') logs.push(`[${tag}] ${m.text().slice(0, 160)}`); });
  await pg.waitForLoadState('domcontentloaded');
  await pg.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); }, [uid, name]);
  await pg.evaluate(([uid, name]) => new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase(), since: Date.now() } })); ws.send(JSON.stringify({ op: 'set', path: 'usernames/' + name.toLowerCase(), val: uid })); setTimeout(res, 200); }; }), [uid, name]);
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)', { timeout: 20000 });
  return { app, w: pg, logs };
}
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124);
  const dist = path.join(APP_DIR, 'dist-web');
  require('child_process').execSync('node build/web.js', { cwd: APP_DIR });
  require('fs').mkdirSync(path.join(dist, 'test'), { recursive: true }); require('fs').copyFileSync(path.join(__dirname, 'mock-backend.js'), path.join(dist, 'test', 'mock-backend.js'));
  serve(dist, 8765); await sleep(400);
  // giriş ekranı (oturum yok)
  const L = await _electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, 'web-host-main.js'), '--no-sandbox', '--user-data-dir=/tmp/ud23-l', 'http://127.0.0.1:8765/', '390', '844', 'mobile'] });
  const lw = await L.firstWindow(); await lw.waitForSelector('#login:not(.hidden), #loginScreen:not(.hidden), .login-card', { timeout: 15000 }).catch(() => {}); await sleep(800);
  await lw.screenshot({ path: OUT_DIR + 'tel-giris.png' });
  console.log('0) giriş ekranı (telefon):', await lw.evaluate(() => document.documentElement.className + ' | native.isWeb=' + window.native.isWeb + ' | sürüm=' + window.OYUNSES_WEB_VERSION));
  await L.close();

  const P = await launchWeb('p', 'uA', 'Emre', 390, 844, true);   // telefondaki Emre
  const D = await launch('d', 'uB', 'Ali');                        // bilgisayardaki Ali (masaüstü uygulama)
  const w = P.w;
  console.log('1) telefon: web modu:', await w.evaluate(() => [window.IS_WEB, window.IS_MOBILE, getComputedStyle(document.querySelector('.rail')).position, document.querySelector('.m-nav').offsetParent !== null].join(',')));
  await w.screenshot({ path: OUT_DIR + 'tel-1-acilis.png' });
  // menü
  await w.click('.content .m-nav, #homePanel .m-nav >> visible=true'); await sleep(400);
  console.log('2) menü açıldı:', await w.evaluate(() => document.body.classList.contains('m-drawer')));
  await w.screenshot({ path: OUT_DIR + 'tel-2-menu.png' });
  await w.click('#addServerBtn'); await sleep(300); await w.fill('#newServerName', 'Bizim Ekip'); await w.click('#createServerBtn'); await sleep(1000);
  const sid = await w.evaluate(() => st.sid);
  await w.evaluate(() => document.body.classList.add('m-drawer')); await sleep(300);
  await w.screenshot({ path: OUT_DIR + 'tel-3-sunucu-menu.png' });
  await w.click('.chan.text .chan-row >> text=genel'); await sleep(500);
  console.log('3) kanal seçince menü kapandı:', !(await w.evaluate(() => document.body.classList.contains('m-drawer'))), '| başlık:', await w.evaluate(() => $('#chanTitle').textContent));
  // Ali masaüstünden katılır, mesajlaşma
  await D.w.click('#addServerBtn'); await D.w.fill('#joinCode', sid); await D.w.click('#joinServerBtn'); await sleep(1500);
  await w.fill('#msgInput', 'telefondan selam 📱'); await w.press('#msgInput', 'Enter'); await sleep(900);
  await D.w.fill('#msgInput', 'bilgisayardan aleyküm selam'); await D.w.press('#msgInput', 'Enter'); await sleep(1000);
  console.log('4) Ali telefonun mesajını gördü:', await D.w.evaluate(() => [...document.querySelectorAll('#msgList .cm .text')].map((x) => x.textContent).join(' / ')));
  await w.screenshot({ path: OUT_DIR + 'tel-4-sohbet.png' });
  // ses
  await w.evaluate(() => document.body.classList.add('m-drawer')); await sleep(300);
  await w.click('.chan:not(.text) .chan-row'); await D.w.click('.chan:not(.text) .chan-row'); await sleep(4000);
  console.log('5) seste: telefon kartları:', await w.$$eval('.pcard .plabel', (e) => e.map((x) => x.textContent).join(',')), '| Ali kartları:', await D.w.$$eval('.pcard .plabel', (e) => e.map((x) => x.textContent).join(',')), '| ekran paylaş gizli:', !(await w.isVisible('#screenBtn')));
  await w.screenshot({ path: OUT_DIR + 'tel-5-ses.png' });
  await w.click('#screenBtn', { force: true, timeout: 2000 }).catch(() => {});
  await w.click('#camBtn'); await sleep(2500);
  console.log('6) telefon kamerası Ali\'de:', await D.w.evaluate(() => document.querySelectorAll('.pcard.cam').length));
  await w.click('#camBtn'); await sleep(500);
  // üyeler ve ayarlar
  await w.click('[data-m=members]'); await sleep(400);
  console.log('7) üye listesi açıldı:', await w.evaluate(() => document.body.classList.contains('m-members')), await w.evaluate(() => $('#memberPanel').innerText.split('\n').filter(Boolean).slice(0, 4).join(' / ')));
  await w.click('#mScrim', { position: { x: 30, y: 400 } }); await sleep(300);
  await w.evaluate(() => openSettings('account')); await sleep(500);
  console.log('8) ayar sekmeleri:', await w.$$eval('.set-tab', (e) => e.filter((x) => x.offsetParent).map((x) => x.textContent.trim().replace(/\s+\d+$/, '')).join(' | ')));
  await w.screenshot({ path: OUT_DIR + 'tel-6-ayarlar.png' });
  await w.click('#settingsClose');
  // özel mesaj
  await w.evaluate(() => addFriend('uB')); await sleep(400); await D.w.evaluate(() => acceptFriend('uA')); await sleep(600);
  await w.evaluate(() => openDm('uB')); await sleep(600);
  await w.fill('#dmInput', 'akşam oynuyor muyuz?'); await w.press('#dmInput', 'Enter'); await sleep(800);
  await w.screenshot({ path: OUT_DIR + 'tel-7-ozel-mesaj.png' });
  console.log('9) Ali DM:', await D.w.evaluate(() => { openDm('uA'); return new Promise((r) => setTimeout(() => r([...document.querySelectorAll('#dmLog .msg .text')].map((x) => x.textContent).pop()), 600)); }));
  // bilgisayardaki tarayıcı (geniş ekran): masaüstü düzeni
  const B = await launchWeb('b', 'uC', 'Can', 1280, 800, false);
  console.log('10) bilgisayar tarayıcısı: menü düğmesi gizli:', !(await B.w.isVisible('.m-nav')), '| ekran paylaş görünür (seste):', await B.w.evaluate(() => getComputedStyle($('#screenBtn')).display));
  console.log(P.logs.concat(D.logs, B.logs).filter((l) => !/peerjs|PeerJS|youtube|Could not connect|ERR_|favicon/i.test(l)).join('\n') || 'no errors');
  await P.app.close(); await D.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); process.exit(1); });
