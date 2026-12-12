const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud11-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const w = (await app.windows()).find((x) => true) || await app.firstWindow();
  const logs = []; w.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`)); w.on('console', (m) => { if (m.type() === 'error') logs.push(`[${tag}] ${m.text()}`); });
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); }, [uid, name]);
  await w.evaluate(([uid, name]) => { localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); return new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase() } })); setTimeout(res, 200); }; }); }, [uid, name]);
  await w.reload(); await w.waitForSelector("#app:not(.hidden)", {timeout: 20000});
  await app.evaluate(({ ipcMain }) => { global.__notes = []; ipcMain.removeAllListeners('notify'); ipcMain.on('notify', (e, n) => global.__notes.push(n.title + ' | ' + n.body)); });
  return { app, w, logs, notes: () => app.evaluate(() => global.__notes) };
}
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre'), B = await launch('b', 'uB', 'Ali');
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'T'); await A.w.click('#createServerBtn'); await sleep(600);
  const code = (await A.w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(1000);
  // friend
  await A.w.evaluate(() => addFriend('uB')); await sleep(800);
  console.log('B notes after request:', await B.notes());
  await B.w.evaluate(() => acceptFriend('uA')); await sleep(800);
  await A.w.click('#homeBtn'); await sleep(400);
  console.log('A dm list (friend auto):', await A.w.$$eval('#dmList .dm-item', (e) => e.map((x) => x.textContent)));
  // pin
  await A.w.evaluate(() => togglePin('uB')); await sleep(600);
  console.log('A dm list pinned:', await A.w.$$eval('#dmList > *', (e) => e.map((x) => x.textContent)));
  // typing + message + delete
  await A.w.click('#dmList .dm-item'); await sleep(300);
  await B.w.click('#homeBtn'); await sleep(200); await B.w.click('#dmList .dm-item'); await sleep(500);
  await B.w.type('#dmInput', 'merhaba https://example.com bak'); await sleep(700);
  console.log('A typing:', await A.w.textContent('#typingText'));
  await B.w.press('#dmInput', 'Enter'); await sleep(800);
  console.log('A sees link:', await A.w.$$eval('#dmLog .msg a', (e) => e.map((x) => x.textContent)), '| typing after send:', JSON.stringify(await A.w.textContent('#typingText')));
  await B.w.hover('#dmLog .msg'); await B.w.click('#dmLog .msg .del'); await sleep(800);
  console.log('after delete A msgs:', await A.w.$$eval('#dmLog .msg', (e) => e.length));
  // A goes to server view so DM notification should fire
  await A.w.click('#serverList .rail-btn'); await sleep(300);
  await B.w.fill('#dmInput', 'oyuna gel'); await B.w.press('#dmInput', 'Enter'); await sleep(1000);
  console.log('A notes after DM:', await A.notes());
  // call: A calls B (voice)
  await A.w.click('#homeBtn'); await A.w.click('#dmList .dm-item'); await sleep(300);
  await A.w.click('#dmCallBtn'); await sleep(1500);
  console.log('B incoming modal:', await B.w.isVisible('#callModal'), await B.w.textContent('#callType'), '| A title:', await A.w.textContent('#chanTitle'));
  if (await B.w.isVisible('#callModal')) await B.w.click('#callAccept'); else { console.log('  (B sohbeti açık: sohbet içi bant)'); await B.w.click('#dmCallBanner .round.green >> nth=1'); } await sleep(5000);
  console.log('A call connected:', await A.w.evaluate(() => !!(st.call && st.call.connectedAt)), '| B connected:', await B.w.evaluate(() => !!(st.call && st.call.connectedAt)), '| A members:', await A.w.evaluate(() => [...st.members.values()].map((m) => m.name + (m.audio ? ' audio' : ''))));
  console.log('A title:', await A.w.textContent('#chanTitle'), '| view', await A.w.evaluate(() => st.view));
  await A.w.screenshot({ path: OUT_DIR + 'shotCall.png' });
  await sleep(1500);
  await A.w.click('#leaveBtn'); await sleep(2500);
  console.log('after hangup A call:', await A.w.evaluate(() => !!st.call), 'B call:', await B.w.evaluate(() => !!st.call), 'B voice:', await B.w.evaluate(() => !!st.voice));
  console.log('A dm log last:', await A.w.$$eval('#dmLog .msg', (e) => e.slice(-1).map((x) => x.textContent)));
  // decline path: B calls A video, A declines
  await B.w.evaluate(() => startCall('uA', true)); await sleep(1500);
  console.log('A incoming:', await A.w.textContent('#callType'));
  if (await A.w.isVisible('#callModal')) await A.w.click('#callDecline'); else await A.w.click('#dmCallBanner .round.red'); await sleep(1500);
  console.log('B after decline: call', await B.w.evaluate(() => !!st.call), 'cam', await B.w.evaluate(() => !!st.cam), '| toast', await B.w.textContent('#toast'));
  // cancel path: B calls, then cancels -> A missed notification
  await B.w.evaluate(() => startCall('uA', false)); await sleep(1200);
  await B.w.evaluate(() => endCall('hangup')); await sleep(1200);
  console.log('A modal after cancel:', await A.w.isVisible('#callModal'), '| A notes:', (await A.notes()).slice(-2));
  // dnd suppresses
  await A.w.evaluate(() => setMode('dnd')); await sleep(500);
  const before = (await A.notes()).length;
  await B.w.evaluate(() => pushDm('uA', 'dnd test')); await sleep(1000);
  console.log('dnd suppressed:', (await A.notes()).length === before, '| B sees A dnd dot:', await B.w.evaluate(() => modeOf('uA')));
  console.log(A.logs.concat(B.logs).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
