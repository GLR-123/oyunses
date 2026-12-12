const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud14-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const w = await app.firstWindow(); const logs = []; w.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`));
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); }, [uid, name]);
  await w.evaluate(([uid, name]) => new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase() } })); setTimeout(res, 200); }; }), [uid, name]);
  await w.reload(); await w.waitForSelector("#app:not(.hidden)", {timeout: 20000});
  const pipInfo = () => app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows().find((x) => x.getTitle() === 'OyunSes EiE'); return p ? { vis: p.isVisible(), top: p.isAlwaysOnTop(), focusable: p.isFocusable(), b: p.getBounds() } : null; });
  return { app, w, logs, pipInfo };
}
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre'), B = await launch('b', 'uB', 'Ali');
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'T'); await A.w.click('#createServerBtn'); await sleep(600);
  const code = (await A.w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(800);
  await A.w.click('.chan:not(.text) .chan-row'); await sleep(800); await B.w.click('.chan:not(.text) .chan-row'); await sleep(5000);
  // ses dışında: ekran paylaş düğmesi görünür, sadece Birlikte İzle seçeneği çıkar
  await B.w.click('.chan:not(.text) .chan-row').catch(()=>{});
  console.log('0) A picker in voice:', await A.w.evaluate(async () => { $('#screenBtn').click(); await new Promise(r=>setTimeout(r,800)); const n = document.querySelectorAll('#sourceList .source').length; const w = !!document.querySelector('#pickWatch'); const note = $('#pickNote').classList.contains('hidden'); $('#pickerCancel').click(); return n + ' kaynak, watch=' + w + ', note gizli=' + note; }));
  // file
  await A.w.click('#screenBtn'); await A.w.click('#pickWatch'); await sleep(200);
  await A.w.setInputFiles('#movieFile', '/tmp/film.mp4'); await sleep(1500);
  console.log('A pip window:', JSON.stringify(await A.pipInfo()), '| panel:', await A.w.textContent('#pipTitle'));
  console.log('B ask:', await B.w.isVisible('#pipAsk'), await B.w.textContent('#pipAskText'));
  await sleep(3000);
  await B.w.evaluate(() => { st.fileForAsk = true; }); await B.w.setInputFiles('#movieFile', '/tmp/film.mp4'); await sleep(2000);
  const t = async (X) => X.w.evaluate(() => ({ t: +pipCurrentTime().toFixed(1), playing: st.pip.playing }));
  console.log('after B joins file: A', JSON.stringify(await t(A)), 'B', JSON.stringify(await t(B)));
  await A.w.click('#pipPlay'); await sleep(800);
  console.log('A paused -> A', JSON.stringify(await t(A)), 'B', JSON.stringify(await t(B)));
  await A.w.evaluate(() => pipAction('seek', 20)); await sleep(800);
  console.log('A seek 20 -> A', JSON.stringify(await t(A)), 'B', JSON.stringify(await t(B)));
  await B.w.evaluate(() => pipAction('play')); await sleep(1500);
  console.log('B play -> A', JSON.stringify(await t(A)), 'B', JSON.stringify(await t(B)));
  // edit + resize
  await A.w.evaluate(() => toggleEdit(true)); await sleep(300);
  console.log('edit focusable:', (await A.pipInfo()).focusable);
  await A.w.click('#pipBigger'); await sleep(300);
  console.log('after bigger:', JSON.stringify((await A.pipInfo()).b));
  await A.w.evaluate(() => toggleEdit(false)); await sleep(200);
  console.log('locked focusable:', (await A.pipInfo()).focusable, '| saved bounds:', await A.w.evaluate(() => JSON.stringify(S.pipBounds)));
  // youtube
  await A.w.click('#screenBtn'); await A.w.click('#pickWatch'); await A.w.fill('#ytUrl', 'https://youtu.be/dQw4w9WgXcQ?t=42'); await A.w.click('#ytOpen'); await sleep(1200);
  const ysrc = (X) => X.w.evaluate(() => pipEl('yt').src);
  console.log('A yt src:', await ysrc(A));
  console.log('B yt src:', await ysrc(B), '| B chat:', await B.w.evaluate(() => [...document.querySelectorAll('#chatLog div')].slice(-1).map((x) => x.textContent)));
  console.log('parse bad:', await A.w.evaluate(() => parseYouTube('merhaba')), '| shorts:', JSON.stringify(await A.w.evaluate(() => parseYouTube('youtube.com/shorts/abcDEF12345'))));
  // stream to pip
  await B.w.click('#camBtn'); await sleep(3000);
  await A.w.hover('.pcard.cam'); await A.w.click('.pcard.cam [data-a=pip]'); await sleep(800);
  console.log('A cards:', await A.w.$$eval('.pcard', (e) => e.map((x) => x.querySelector('.plabel').textContent + (x.classList.contains('cam') ? ' [kamera]' : ''))));
  console.log('A pip stream:', await A.w.evaluate(() => st.pip.src && st.pip.src.type + ' ' + !!pipEl('v').srcObject), '| title', await A.w.textContent('#pipTitle'));
  await B.w.click('#camBtn'); await sleep(1500);
  console.log('after B stops cam, A pip:', await A.w.evaluate(() => st.pip.src), '| pip visible', (await A.pipInfo()).vis);
  await A.w.screenshot({ path: OUT_DIR + 'shotPip.png' });
  console.log(A.logs.concat(B.logs).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
