const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud20-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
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
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'Bizim Ekip'); await A.w.click('#createServerBtn'); await sleep(700);
  const code = (await A.w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(900);
  for (const X of [B, C]) { await A.w.evaluate((u) => addFriend(u), X === B ? 'uB' : 'uC'); }
  await sleep(500); await B.w.evaluate(() => acceptFriend('uA')); await C.w.evaluate(() => acceptFriend('uA')); await sleep(800);
  const vis = (w, s) => w.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden'); }, s);
  const menu = (w) => w.evaluate(() => $('#ddMenu').innerText.replace(/\n+/g, ' / '));
  // 1 çağır düğmesi ses dışında görünmez
  console.log('1) invite btn visible before voice:', await A.w.isVisible('#inviteBtn'));
  await A.w.click('.chan:not(.text) .chan-row'); await sleep(2500);
  console.log('2) after voice:', await A.w.isVisible('#inviteBtn'));
  await A.w.click('#inviteBtn'); await sleep(400);
  console.log('3) menu:', await menu(A.w));
  // 4 Ali'yi çağır -> Ali'de pencere
  await A.w.click('#ddMenu .dd-i >> text=Ali'); await sleep(1200);
  await A.w.screenshot({ path: OUT_DIR + 'cagir-menu.png' });
  console.log('4) A menu after:', await menu(A.w));
  await B.w.screenshot({ path: OUT_DIR + 'cagri-gelen.png' });
  console.log('5) B modal:', await vis(B.w, '#vinvModal'), '| üye değil notu (görünmemeli):', await vis(B.w, '#vinvJoinNote'), '|', await txt(B.w, '#vinvText'), '| B notes:', JSON.stringify((await B.notes()).slice(-1)));
  await B.w.click('#vinvJoin'); await sleep(3500);
  console.log('6) B in voice:', await B.w.evaluate(() => st.voice && st.voice.kind + ':' + vinvChannelName(st.voice.sid, st.voice.cid)), '| A cards:', await A.w.$$eval('.pcard .plabel', (e) => e.map((x) => x.textContent).join(',')));
  console.log('7) A chat:', await A.w.evaluate(() => $('#chatLog').innerText.split('\n').filter(Boolean).slice(-3).join(' / ')));
  await A.w.evaluate(() => inviteToVoice('uB')); await sleep(300);
  console.log('8) re-invite toast:', await A.w.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).pop()));
  // 9 reddetme
  await B.w.evaluate(() => leaveVoice()); await sleep(1500);
  await A.w.evaluate(() => { VI.out.uB = null; delete VI.out.uB; inviteToVoice('uB'); }); await sleep(1200);
  await B.w.click('#vinvDecline'); await sleep(1200);
  console.log('9) A state after decline:', await A.w.evaluate(() => VI.out.uB.state), '| B modal hidden:', !(await vis(B.w, '#vinvModal')));
  // 10 sunucuda olmayan Can
  await sleep(4200);
  await A.w.click('#inviteBtn'); await sleep(400);
  console.log('10) menu (Can görünmeli):', await menu(A.w));
  await A.w.click('#ddMenu .dd-i >> text=Can'); await sleep(1500); await A.w.keyboard.press('Escape');
  console.log('11) C modal:', await vis(C.w, '#vinvModal'), '| join note:', await vis(C.w, '#vinvJoinNote'), '| C servers:', await C.w.evaluate(() => Object.keys(st.servers).length));
  await C.w.evaluate(() => openDm('uA')); await sleep(700);
  console.log('12) C DM row:', await C.w.evaluate(() => { const r = [...document.querySelectorAll('#dmLog .callrow')].pop(); return r && r.innerText.replace(/\n/g, ' '); }));
  await C.w.click('#dmLog .callrow .join'); await sleep(4000);
  console.log('13) C joined:', await C.w.evaluate(() => Object.keys(st.servers).length + ' sunucu, ses=' + !!st.voice + ', modal açık=' + !$('#vinvModal').classList.contains('hidden')), '| A state:', await A.w.evaluate(() => VI.out.uC.state));
  console.log('14) A cards:', await A.w.$$eval('.pcard .plabel', (e) => e.map((x) => x.textContent).join(',')));
  // 15 cevapsız (30 sn)
  await A.w.evaluate(() => inviteToVoice('uB')); await sleep(33000);
  console.log('15) A state after 30s:', await A.w.evaluate(() => VI.out.uB.state), '| B modal hidden:', !(await vis(B.w, '#vinvModal')));
  await sleep(4500);
  // 16 çağıran sesten çıkınca çağrı iptal
  await A.w.evaluate(() => inviteToVoice('uB')); await sleep(1200);
  const before = await vis(B.w, '#vinvModal');
  await A.w.evaluate(() => leaveVoice()); await sleep(1500);
  console.log('16) B modal before/after A left:', before, '/', await vis(B.w, '#vinvModal'));
  // 17 engelli
  await A.w.click('.chan:not(.text) .chan-row'); await sleep(2500);
  await B.w.evaluate(() => { window.confirm = () => true; return blockUser('uA'); }); await sleep(800);
  await A.w.evaluate(() => { delete VI.out.uB; inviteToVoice('uB'); }); await sleep(1500);
  console.log('17) blocked -> A state:', await A.w.evaluate(() => VI.out.uB && VI.out.uB.state), '| B modal:', await vis(B.w, '#vinvModal'));
  // 18 sağ tık menüsünde "Sese çağır"
  await A.w.evaluate(() => showUserMenu('uB', { stopPropagation() {} })); await sleep(200);
  console.log('18) user menu:', await A.w.evaluate(() => $('#userMenu').innerText.replace(/\n+/g, ' / ')));
  // 19 İngilizce
  await A.w.evaluate(() => { hideUserMenu(); setLang('en'); }); await sleep(300); await A.w.click('#inviteBtn'); await sleep(300);
  console.log('19) EN menu:', await menu(A.w), '| btn title:', await A.w.getAttribute('#inviteBtn', 'title'));
  await A.w.evaluate(() => setLang('tr'));
  console.log(A.logs.concat(B.logs, C.logs).filter((l) => !/peerjs|PeerJS|youtube|Could not connect|ERR_/i.test(l)).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); await C.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1); });
