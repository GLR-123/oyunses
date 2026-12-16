const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud21-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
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
  const A = await launch('a', 'uA', 'Emre'), B = await launch('b', 'uB', 'Ali'), C = await launch('c', 'uC', 'Can');
  const vis = (w, s) => w.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden') && !!e.offsetParent; }, s);
  const chans = (w) => w.evaluate(() => [...document.querySelectorAll('#channelList .cat-name, #channelList .chan .cname, #channelList .cat .cat-title, #channelList [class*=cat] > .cat-head')].map((e) => e.textContent.trim()).join(' | ') || $('#channelList').innerText.replace(/\n+/g, ' | '));
  // 1 yeni sunucu
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', "Emre'nin Krallığı"); await A.w.fill('#newServerAbout', 'Akşamları PUBG ve GTA 5'); await A.w.click('#createServerBtn'); await sleep(900);
  console.log('1) kanallar:', await chans(A.w));
  console.log('2) seçili kanal:', await txt(A.w, '#chanTitle'), '| davet kodu sol üstte görünür mü:', await vis(A.w, '#inviteBox'));
  const sid = await A.w.evaluate(() => st.sid);
  // 3 hakkında kartı
  await A.w.evaluate(() => openText('hakkinda')); await sleep(500);
  console.log('3) hakkında kartı:', await txt(A.w, '.about-card'), '| sahip yazabilir:', !(await A.w.evaluate(() => $('#msgInput').disabled)));
  await A.w.screenshot({ path: OUT_DIR + 'hakkinda.png' });
  // 4 Ali kodla katılır
  await A.w.evaluate(() => addFriend('uB')); await A.w.evaluate(() => addFriend('uC')); await sleep(400);
  await B.w.evaluate(() => acceptFriend('uA')); await C.w.evaluate(() => acceptFriend('uA')); await sleep(500);
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', sid); await B.w.click('#joinServerBtn'); await sleep(1800);
  console.log('4) Ali açılınca kanal:', await txt(B.w, '#chanTitle'), '| #genel son mesaj:', await B.w.evaluate(() => { const m = [...document.querySelectorAll('#msgList .cm')].pop(); return m && m.innerText.replace(/\n/g, ' '); }));
  await B.w.evaluate(() => openText('duyurular')); await sleep(400);
  console.log('5) Ali #duyurular kilitli:', await B.w.evaluate(() => $('#msgInput').disabled + ' / ' + $('#msgInput').placeholder));
  await A.w.evaluate(() => openText('duyurular')); await sleep(300); await A.w.fill('#msgInput', 'Cuma akşamı turnuva var!'); await A.w.press('#msgInput', 'Enter'); await sleep(800);
  console.log('6) Ali duyuruyu görüyor:', await B.w.evaluate(() => { const m = [...document.querySelectorAll('#msgList .cm')].pop(); return m && m.innerText.replace(/\n/g, ' '); }));
  // 7 sunucu menüsü
  await B.w.click('#serverHead'); await sleep(300);
  console.log('7) Ali menüsü:', await B.w.evaluate(() => $('#userMenu').innerText.replace(/\n+/g, ' / ')));
  await B.w.keyboard.press('Escape'); await B.w.mouse.click(700, 300);
  await A.w.click('#serverHead'); await sleep(300);
  console.log('8) Emre menüsü:', await A.w.evaluate(() => $('#userMenu').innerText.replace(/\n+/g, ' / ')));
  await A.w.screenshot({ path: OUT_DIR + 'sunucu-menu.png' });
  await A.w.click('#userMenu button >> text=İnsanları davet et'); await sleep(400);
  console.log('9) davet penceresi:', await txt(A.w, '#sinvModal .modal-card'));
  await A.w.screenshot({ path: OUT_DIR + 'davet-pencere.png' });
  await A.w.click('.sinv-row:has-text("Can") button'); await sleep(800);
  console.log('10) Can düğmesi:', await A.w.evaluate(() => [...document.querySelectorAll('.sinv-row')].map((r) => r.innerText.replace(/\n/g, ':')).join(' , ')));
  await A.w.click('#sinvClose');
  await C.w.evaluate(() => openDm('uA')); await sleep(700);
  console.log('11) Can DM:', await C.w.evaluate(() => { const r = [...document.querySelectorAll('#dmLog .callrow')].pop(); return r && r.innerText.replace(/\n/g, ' '); }));
  await C.w.click('#dmLog .callrow .join'); await sleep(2000);
  console.log('12) Can katıldı:', await C.w.evaluate(() => Object.keys(st.servers).join(',') + ' / ' + $('#chanTitle').textContent));
  // 13 sunucu ayarları
  await A.w.evaluate((s) => openServerSettings(s), sid); await sleep(300);
  await A.w.fill('#ssAbout', 'Her akşam 21:00 PUBG'); await A.w.click('#ssSave'); await sleep(700);
  await B.w.evaluate(() => openText('hakkinda')); await sleep(500);
  console.log('13) Ali hakkında kartı:', await txt(B.w, '.about-card p'), '| Ali için düzenle düğmesi yok:', !(await B.w.evaluate(() => !!document.querySelector('.about-card button'))));
  // 14 eski usul sunucu: eksik kanallar bir kez eklenir
  await A.w.evaluate(() => Backend.set('servers/ESKI0001', { name: 'Eski Sunucu', owner: 'uA', created: Date.now() - 864e5, members: { uA: true }, channels: { sohbet: { name: 'genel', order: 0, type: 'text' }, genel: { name: 'Genel', order: 1 }, farm: { name: 'Farming', order: 2 } } }).then(() => Backend.set('userServers/uA/ESKI0001', true)));
  await sleep(800); await A.w.evaluate(() => selectServer('ESKI0001')); await sleep(1200);
  console.log('14) eski sunucu kanalları:', await chans(A.w), '| tpl:', await A.w.evaluate(() => st.servers.ESKI0001.tpl));
  await A.w.evaluate(() => { window.confirm = () => true; return Backend.remove('servers/ESKI0001/channels/duyurular'); }); await sleep(600);
  await A.w.evaluate(() => { selectServer(Object.keys(st.servers).find((x) => x !== 'ESKI0001')); }); await sleep(300); await A.w.evaluate(() => selectServer('ESKI0001')); await sleep(900);
  console.log('15) sildiğim #duyurular geri gelmedi:', !(await A.w.evaluate(() => !!st.servers.ESKI0001.channels.duyurular)));
  // 16 kanal menüsünde "sadece ben yazabileyim"
  await A.w.evaluate(() => channelMenu('sohbet', { stopPropagation() {}, preventDefault() {}, clientX: 200, clientY: 200 })); await sleep(200);
  console.log('16) kanal menüsü:', await A.w.evaluate(() => $('#userMenu').innerText.replace(/\n+/g, ' / ')));
  await A.w.keyboard.press('Escape');
  // 17 İngilizce
  await A.w.evaluate(() => { selectServer(Object.keys(st.servers).find((x) => x !== 'ESKI0001')); setLang('en'); }); await sleep(600);
  console.log('17) EN kanallar:', await chans(A.w));
  await A.w.evaluate(() => setLang('tr'));
  console.log(A.logs.concat(B.logs, C.logs).filter((l) => !/peerjs|PeerJS|youtube|Could not connect|ERR_/i.test(l)).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); await C.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1); });
