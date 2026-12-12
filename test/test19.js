const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud19-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const w = await app.firstWindow(); const logs = [];
  w.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`)); w.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${tag}] ${m.type()} ${m.text().slice(0, 200)}`); });
  await app.evaluate(({ BrowserWindow }) => { const m = BrowserWindow.getAllWindows().find((x) => x.getTitle() === 'OyunSes'); if (m) m.setSize(1280, 800); });
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); }, [uid, name]);
  await w.evaluate(([uid, name]) => new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase() } })); ws.send(JSON.stringify({ op: 'set', path: 'usernames/' + name.toLowerCase(), val: uid })); setTimeout(res, 200); }; }), [uid, name]);
  await w.reload(); await w.waitForSelector('#app:not(.hidden)', { timeout: 20000 });
  return { app, w, logs };
}
const OUT = OUT_DIR; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre'), B = await launch('b', 'uB', 'Ali');
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'Bizim Ekip'); await A.w.click('#createServerBtn'); await sleep(800);
  const code = (await A.w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(1000);
  await A.w.click('.chan:not(.text) .chan-row'); await B.w.click('.chan:not(.text) .chan-row'); await sleep(3500);
  console.log('1) controls:', await A.w.$$eval('.controls button:not(.hidden)', (e) => e.filter((x) => x.offsetParent).map((x) => x.id).join(',')), '| icons:', await A.w.$$eval('.controls svg.ico', (e) => e.length));
  await A.w.screenshot({ path: OUT + '01-ses.png' });
  await A.w.click('#ctlMic'); await sleep(300);
  console.log('2) mic off classes:', await A.w.evaluate(() => [$('#ctlMic').className, $('#muteBtn').className].join(' | ')));
  await A.w.click('#ctlMic');
  await A.w.click('#ctlMicCaret'); await sleep(400);
  console.log('3) mic menu:', await A.w.evaluate(() => $('#ddMenu').innerText.replace(/\n/g, ' / ')));
  await A.w.screenshot({ path: OUT + '02-mikrofon-menu.png' }); await A.w.keyboard.press('Escape'); await A.w.mouse.click(600, 200);
  // soundboard
  await A.w.click('#sbBtn'); await sleep(400);
  console.log('4) sb tiles:', await A.w.$$eval('.sb-tile', (e) => e.length));
  await A.w.screenshot({ path: OUT + '03-ses-panosu.png' });
  await A.w.click('.sb-tile >> text=Ördek'); await sleep(800);
  console.log('5) B chat log:', await B.w.evaluate(() => $('#chatLog').innerText.split('\n').slice(-1)[0]), '| B bubble seen:', await B.w.evaluate(() => !!document.querySelector('.sb-bubble') || 'gone'));
  await A.w.fill('#sbSearch', 'kedi'); await sleep(200);
  console.log('6) search kedi:', await A.w.$$eval('.sb-tile', (e) => e.map((x) => x.textContent).join(',')));
  await A.w.mouse.click(600, 150); await sleep(200);
  // card menu on B's card in A
  await A.w.hover('.pcard:not([data-pid=me])'); await A.w.click('.pcard:not([data-pid=me]) .pmore'); await sleep(300);
  console.log('7) card menu:', await A.w.evaluate(() => $('#ddMenu').innerText.replace(/\n/g, ' / ')));
  await A.w.screenshot({ path: OUT + '04-kisi-menusu.png' });
  await A.w.click('#ddMenu .dd-i >> text=Ses panosunu kapat'); await sleep(200);
  await B.w.evaluate(() => { SB.last = 0; sbPlay('korna'); }); await sleep(600);
  console.log('8) A after disable, last chat:', await A.w.evaluate(() => $('#chatLog').innerText.split('\n').slice(-1)[0]));
  await A.w.mouse.click(600, 150);
  // camera + filters + bg
  await A.w.evaluate(() => { S.camFx = { filter: 'warm', bg: 'blur' }; save(); });
  await A.w.click('#camBtn'); await sleep(6000);
  console.log('9) cam on:', await A.w.evaluate(() => !!st.cam && st.cam.getVideoTracks()[0].readyState), '| seg ready:', await A.w.evaluate(() => FX.segReady), '| mask:', await A.w.evaluate(() => !!FX.mask && Date.now() - FX.maskAt));
  console.log('10) B sees A cam card:', await B.w.evaluate(() => [...document.querySelectorAll('.pcard')].map((x) => x.querySelector('.plabel').textContent + (x.classList.contains('cam') ? '[kamera]' : '')).join(',')));
  await A.w.click('#camCaret'); await sleep(400);
  console.log('11) cam menu:', await A.w.evaluate(() => $('#ddMenu').innerText.replace(/\n/g, ' / ')));
  await A.w.click('#ddMenu .dd-i >> text=Video arka planı ve filtreler'); await sleep(1500);
  await A.w.screenshot({ path: OUT + '05-video-filtre.png' });
  await A.w.click('.fx-tile >> text=Uzay'); await sleep(1500);
  await A.w.screenshot({ path: OUT + '06-arka-plan-uzay.png' });
  await A.w.click('#fxDone'); await sleep(500);
  await B.w.screenshot({ path: OUT + '07-arkadas-gorunum.png' });
  // more menu
  await A.w.click('#moreBtn'); await sleep(300);
  console.log('12) more menu:', await A.w.evaluate(() => $('#ddMenu').innerText.replace(/\n/g, ' / ')));
  await A.w.click('#ddMenu .dd-i >> text=Kanal sohbetini göster'); await sleep(200);
  console.log('13) chat open:', await A.w.evaluate(() => document.body.classList.contains('chat-open')));
  await A.w.mouse.click(600, 150);
  await A.w.screenshot({ path: OUT + '08-sohbet-acik.png' });
  await A.w.click('#camBtn'); await sleep(800);
  console.log('14) cam off:', await A.w.evaluate(() => !st.cam), '| B card cam:', await B.w.evaluate(() => document.querySelectorAll('.pcard.cam').length));
  await A.w.click('#leaveBtn'); await sleep(800);
  console.log('15) A left:', await A.w.evaluate(() => !st.voice));
  console.log(A.logs.concat(B.logs).filter((l) => !/peerjs|PeerJS|youtube|Autofill|DevTools|Electron Security/i.test(l)).slice(0, 15).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); process.exit(1); });
