const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ env: { ...process.env, OYUNSES_RC_TEST: '1' }, executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud22-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const w = (await app.windows()).find((x) => true) || await app.firstWindow();
  const logs = []; w.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`)); w.on('console', (m) => { if (m.type() === 'error') logs.push(`[${tag}] ${m.text()}`); });
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); }, [uid, name]);
  await w.evaluate(([uid, name]) => { localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); return new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase() } })); setTimeout(res, 200); }; }); }, [uid, name]);
  await w.reload(); await w.waitForSelector("#app:not(.hidden)", {timeout: 20000});
  await app.evaluate(({ ipcMain }) => { global.__notes = []; ipcMain.removeAllListeners('notify'); ipcMain.on('notify', (e, n) => global.__notes.push(n.title + ' | ' + n.body)); });
  return { app, w, logs, notes: () => app.evaluate(() => global.__notes) };
}
const txt = (w, s) => w.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s);
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre'), B = await launch('b', 'uB', 'Ali');
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'Bizim Ekip'); await A.w.click('#createServerBtn'); await sleep(700);
  const sid = await A.w.evaluate(() => st.sid);
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', sid); await B.w.click('#joinServerBtn'); await sleep(1200);
  await A.w.click('.chan:not(.text) .chan-row'); await B.w.click('.chan:not(.text) .chan-row'); await sleep(3500);
  // Ali (B) ekran paylaşır: testte ekran yerine sahte görüntü kullanılır
  const share = (w, full) => w.evaluate(async (full) => { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }); st.screen = s; st.screenMeta = { full, displayId: '' }; for (const m of readyMembers()) sendStream(m.id, 'screen'); renderAll(); }, full);
  await share(B.w, false); await sleep(2500);
  console.log('1) pencere paylaşımında Kontrol iste görünmez:', await A.w.evaluate(() => !document.querySelector('.tile [data-a=rc]')), '| tile var:', await A.w.evaluate(() => document.querySelectorAll('#tiles .tile').length));
  await B.w.evaluate(() => stopShare('screen')); await sleep(1000);
  await share(B.w, true); await sleep(2500);
  console.log('2) tüm ekran → düğme:', await A.w.evaluate(() => { const b = document.querySelector('.tile [data-a=rc]'); return b && b.textContent; }));
  // 3 istek → Ali'de pencere → reddet
  await A.w.hover('#tiles .tile'); await A.w.click('.tile [data-a=rc]'); await sleep(1000);
  console.log('3) A düğme:', await A.w.evaluate(() => document.querySelector('.tile [data-a=rc]').textContent), '| B pencere:', await B.w.evaluate(() => !$('#rcModal').classList.contains('hidden') && $('#rcModal').innerText.replace(/\n+/g, ' / ')));
  await B.w.screenshot({ path: OUT_DIR + 'kontrol-izin.png' });
  await B.w.click('#rcDeny'); await sleep(800);
  console.log('4) reddedildi → A düğme:', await A.w.evaluate(() => document.querySelector('.tile [data-a=rc]').textContent), '| A toast:', await A.w.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).pop()));
  // 5 tekrar iste → izin ver
  await A.w.click('.tile [data-a=rc]'); await sleep(900); await B.w.click('#rcAllow'); await sleep(1200);
  console.log('5) izin → A:', await A.w.evaluate(() => document.querySelector('.tile [data-a=rc]').textContent + ' rc-on=' + document.querySelector('#tiles .tile').classList.contains('rc-on')), '| B ana süreç:', JSON.stringify(await B.app.evaluate(() => global.rcState())));
  // 6 fare ve klavye
  const box = await A.w.evaluate(() => { const v = document.querySelector('#tiles .tile video'); const r = v.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, vw: v.videoWidth, vh: v.videoHeight }; });
  await B.app.evaluate(() => { global.rcTestLog.length = 0; });
  const sc = Math.min(box.w / box.vw, box.h / box.vh); const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  await A.w.mouse.move(cx, cy); await sleep(100); await A.w.mouse.move(cx + 20, cy + 10); await sleep(100);
  await A.w.mouse.down(); await A.w.mouse.up(); await sleep(100);
  await A.w.mouse.click(cx, cy, { button: 'right' }); await sleep(100);
  await A.w.mouse.wheel(0, 100); await sleep(150);
  await A.w.keyboard.press('KeyA'); await A.w.keyboard.press('ArrowLeft'); await sleep(400);
  const log = await B.app.evaluate(() => global.rcTestLog.slice());
  const kinds = log.map((x) => x[0]).reduce((a, k) => ((a[k] = (a[k] || 0) + 1), a), {});
  console.log('6) B tarafına gelenler:', JSON.stringify(kinds), '| fare olayları:', JSON.stringify(log.filter((x) => x[0] === 'mouse').map((x) => x[1].toString(16) + (x[2] ? ':' + x[2] : ''))), '| tuşlar:', JSON.stringify(log.filter((x) => x[0] === 'key').map((x) => x[1].toString(16) + '/' + x[2])));
  const pos = log.filter((x) => x[0] === 'pos'); console.log('7) son imleç konumu (B ekranında):', JSON.stringify(pos[pos.length - 1]), '| B ekran:', JSON.stringify(await B.app.evaluate(({ screen }) => screen.getPrimaryDisplay().bounds)));
  // 7b klavye güvenliği: Windows tuşu gönderilmez; fare ekrandan çıkınca basılı tuş bırakılır; basılı tutulan tuş kendiliğinden bırakılmaz
  await B.app.evaluate(() => { global.rcTestLog.length = 0; });
  await A.w.mouse.move(cx, cy); await A.w.keyboard.press('Meta'); await sleep(200);
  const metaSent = (await B.app.evaluate(() => global.rcTestLog.filter((x) => x[0] === 'key' && x[1] === 0x5b).length));
  await A.w.keyboard.down('ShiftLeft'); await A.w.keyboard.down('KeyW'); await sleep(2600);
  let log2 = await B.app.evaluate(() => global.rcTestLog.slice());
  const shiftUpEarly = log2.some((x) => x[0] === 'key' && x[1] === 0x2a && (x[2] & 2));
  await A.w.mouse.move(5, 300); await sleep(500);
  log2 = await B.app.evaluate(() => global.rcTestLog.slice());
  const shiftUp = log2.some((x) => x[0] === 'key' && x[1] === 0x2a && (x[2] & 2)), wUp = log2.some((x) => x[0] === 'key' && x[1] === 0x11 && (x[2] & 2));
  await A.w.keyboard.up('KeyW'); await A.w.keyboard.up('ShiftLeft');
  console.log('7b) Windows tuşu gönderilmedi:', metaSent === 0, '| 2,6 sn basılı Shift erken bırakılmadı:', !shiftUpEarly, '| fare çıkınca Shift ve W bırakıldı:', shiftUp && wUp);
  // 7c bağlantı kopması benzetimi: tuş basılı kalır, bırakma ve liste gelmez → 1,5 sn sonra karşı taraf kendisi bırakır
  await B.app.evaluate(() => { global.rcTestLog.length = 0; });
  await A.w.evaluate(() => { const m = member([...st.members.keys()][0]); send(m.conn, { t: 'rc-in', e: { k: 'kd', sc: 0x1d, ext: 0 } }); }); await sleep(2200);
  log2 = await B.app.evaluate(() => global.rcTestLog.slice());
  console.log('7c) takılan Ctrl kendiliğinden bırakıldı:', log2.some((x) => x[0] === 'key' && x[1] === 0x1d && (x[2] & 2)));
  await A.w.mouse.move(cx, cy);
  // 8 tile dışına tıklama gönderilmez, çift tık tam ekran yapmaz
  await B.app.evaluate(() => { global.rcTestLog.length = 0; });
  await A.w.mouse.click(5, 5); await sleep(200);
  console.log('8) dışarı tıklama gönderilmedi:', (await B.app.evaluate(() => global.rcTestLog.length)) === 0);
  // 9 Ali şeritten/kısayoldan geri alır
  await B.app.evaluate(() => global.rcTestStop()); await sleep(1000);
  console.log('9) geri alındı → A:', await A.w.evaluate(() => document.querySelector('.tile [data-a=rc]').textContent), '| B ana süreç:', JSON.stringify(await B.app.evaluate(() => global.rcState())), '| B sohbet:', await B.w.evaluate(() => $('#chatLog').innerText.split('\n').filter(Boolean).slice(-1)[0]));
  // 10 kontrol sırasında geri alma sonrası gelen hareketler uygulanmaz
  await B.app.evaluate(() => { global.rcTestLog.length = 0; }); await A.w.evaluate(() => rcSend({ k: 'm', x: 0.5, y: 0.5 })); await A.w.evaluate(() => { const m = member([...st.members.keys()][0]); send(m.conn, { t: 'rc-in', e: { k: 'm', x: 0.1, y: 0.1 } }); }); await sleep(500);
  console.log('10) izin bitince hareket uygulanmadı:', (await B.app.evaluate(() => global.rcTestLog.length)) === 0);
  // 11 tekrar izin, sonra Ali paylaşımı kapatır → kontrol biter
  await A.w.click('.tile [data-a=rc]'); await sleep(900); await B.w.click('#rcAllow'); await sleep(1000);
  await B.w.evaluate(() => stopShare('screen')); await sleep(1500);
  console.log('11) paylaşım kapanınca:', JSON.stringify(await B.app.evaluate(() => global.rcState())), '| A tile:', await A.w.evaluate(() => document.querySelectorAll('#tiles .tile').length));
  // 12 izin verilmişken Emre kontrolü bırakır
  await share(B.w, true); await sleep(2500);
  await A.w.click('.tile [data-a=rc]'); await sleep(900); await B.w.click('#rcAllow'); await sleep(1000);
  await A.w.click('.tile [data-a=rc]'); await sleep(1000);
  console.log('12) Emre bıraktı → B:', JSON.stringify(await B.app.evaluate(() => global.rcState())));
  // 13 cevap verilmezse 30 sn sonra iptal
  await A.w.click('.tile [data-a=rc]'); await sleep(31500);
  console.log('13) 30 sn sonra B penceresi kapandı:', await B.w.evaluate(() => $('#rcModal').classList.contains('hidden')), '| A düğme:', await A.w.evaluate(() => document.querySelector('.tile [data-a=rc]').textContent));
  // 14 kontrol sırasında Emre sesten çıkar
  await A.w.click('.tile [data-a=rc]'); await sleep(900); await B.w.click('#rcAllow'); await sleep(1000);
  await A.w.evaluate(() => leaveVoice()); await sleep(2000);
  console.log('14) Emre çıktı → B:', JSON.stringify(await B.app.evaluate(() => global.rcState())));
  console.log(A.logs.concat(B.logs).filter((l) => !/peerjs|PeerJS|youtube|Could not connect|ERR_/i.test(l)).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1); });
