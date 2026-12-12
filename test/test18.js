const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud18-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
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
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'Bizim Ekip'); await A.w.click('#createServerBtn'); await sleep(600);
  const code = (await A.w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(1000);
  await A.w.evaluate(() => addFriend('uB')); await sleep(600); await B.w.evaluate(() => acceptFriend('uA')); await sleep(800);
  // 1 voice cards + controls
  await A.w.click('.chan:not(.text) .chan-row'); await B.w.click('.chan:not(.text) .chan-row'); await sleep(3500);
  console.log('1) A cards:', JSON.stringify(await A.w.$$eval('.pcard', (e) => e.map((x) => x.querySelector('.plabel').textContent))), '| tiles hidden', await A.w.evaluate(() => $('#tiles').classList.contains('hidden')), '| vb:', await txt(A.w, '#voiceBar'));
  await A.w.click('#ctlMic'); await sleep(600);
  console.log('2) A ctlMic off:', await A.w.evaluate(() => $('#ctlMic').classList.contains('off') && st.muted), '| B sees A flag:', await B.w.evaluate(() => [...document.querySelectorAll('.pcard')].map((x) => x.querySelector('.plabel').textContent + ':' + x.querySelector('.pflags').textContent).join(',')));
  await A.w.click('#ctlMic'); await sleep(3500);
  console.log('3) signal:', await A.w.evaluate(() => $('#vbSignal').className + ' | ' + $('#vbSignal').title));
  await A.w.click('#vbLeave').catch(() => A.w.evaluate(() => leaveVoice())); await B.w.evaluate(() => leaveVoice()); await sleep(800);
  // 4 DM info strip + profile
  await A.w.evaluate(() => openDm('uB')); await sleep(800);
  console.log('4) A dmInfo:', await txt(A.w, '#dmInfo'), '| profile:', await txt(A.w, '#dmProfile'));
  await A.w.click('#dmProfileBtn'); await sleep(200);
  console.log('5) profile hidden after toggle:', await A.w.evaluate(() => $('#dmProfile').classList.contains('hidden'))); await A.w.click('#dmProfileBtn');
  // 6 NEW separator: B sends while A is away; A opens later
  await A.w.click('#friendsItem').catch(() => A.w.evaluate(() => showFriends())); await sleep(300);
  await A.w.evaluate(() => { st.dmWith = null; });
  await sleep(300);
  await B.w.evaluate(() => openDm('uA')); await sleep(400);
  await B.w.fill('#dmInput', 'merhaba 1'); await B.w.press('#dmInput', 'Enter'); await sleep(400);
  await A.w.evaluate(() => openDm('uB')); await sleep(800);
  await B.w.fill('#dmInput', 'yeni mesaj'); await B.w.press('#dmInput', 'Enter'); await sleep(800);
  await A.w.evaluate(() => { showFriends && showFriends(); st.dmWith = null; }); await sleep(200);
  await B.w.fill('#dmInput', 'okunmamış mesaj'); await B.w.press('#dmInput', 'Enter'); await sleep(800);
  await A.w.evaluate(() => openDm('uB')); await sleep(900);
  console.log('6) A log:', JSON.stringify(await A.w.$$eval('#dmLog > *', (e) => e.map((x) => x.classList.contains('new-sep') ? '--YENİ--' : x.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)))));
  // 7 dm search
  await A.w.fill('#dmSearch', 'okunmamış'); await sleep(300);
  console.log('7) search filtered:', await A.w.$$eval('#dmLog .msg', (e) => e.length)); await A.w.fill('#dmSearch', ''); await A.w.evaluate(() => { st.dmFilter = ''; renderDm(st.lastDmMsgs); });
  // 8 emoji picker search -> DM input
  await A.w.click('#dmEmojiBtn'); await sleep(300);
  await A.w.fill('#epSearch', 'ateş'); await sleep(200);
  const first = await A.w.evaluate(() => { const b = document.querySelector('#epGrid button'); return b && b.textContent; });
  await A.w.press('#epSearch', 'Enter'); await sleep(200);
  console.log('8) emoji search ateş first:', first, '| input:', await A.w.inputValue('#dmInput'), '| pop hidden:', await A.w.evaluate(() => $('#emojiPop').classList.contains('hidden')));
  await A.w.click('#dmEmojiBtn'); await sleep(200);
  console.log('9) frequently used section:', await A.w.evaluate(() => (document.querySelector('#epGrid') || {}).textContent.slice(0, 40))); await A.w.keyboard.press('Escape');
  // 10 call: A calls B -> call-start row & banner on B
  await B.w.evaluate(() => openDm('uA')); await sleep(400);
  await A.w.evaluate(() => startCall('uB', false)); await sleep(2000);
  console.log('10) B banner:', await B.w.evaluate(() => !$('#dmCallBanner').classList.contains('hidden') && $('#dmCallBanner').textContent), '| B callrow:', await txt(B.w, '#dmLog .callrow:last-of-type'));
  await B.w.click('#dmLog .callrow .join'); await sleep(3000);
  console.log('11) B in call:', await B.w.evaluate(() => !!(st.call && st.voice)), '| A connected:', await A.w.evaluate(() => !!(st.call && st.call.connectedAt)));
  await B.w.evaluate(() => openDm('uA')); await sleep(400);
  console.log('12) B banner active:', await B.w.evaluate(() => $('#dmCallBanner').textContent));
  await B.w.click('#dmCallBanner .round.red'); await sleep(1500);
  console.log('13) after hangup A call:', await A.w.evaluate(() => !!st.call), 'B:', await B.w.evaluate(() => !!st.call));
  // 14 block
  await B.w.evaluate(() => { window.confirm = () => true; }); await B.w.evaluate(() => blockUser('uA')); await sleep(1000);
  console.log('14) B blocked:', await B.w.evaluate(() => isBlocked('uA')), '| friend now:', await B.w.evaluate(() => st.friends.uA || 'yok'), '| info:', await txt(B.w, '#dmInfo'));
  await A.w.fill('#dmInput', 'engelli mesaj'); await A.w.press('#dmInput', 'Enter'); await sleep(1000);
  console.log('15) B blocked rows:', await B.w.$$eval('#dmLog .blocked-msg', (e) => e.length), '| B notes:', JSON.stringify((await B.notes()).slice(-2)));
  await A.w.evaluate(() => startCall('uB', false)); await sleep(2000);
  console.log('16) B incoming modal:', await B.w.evaluate(() => !$('#callModal').classList.contains('hidden')), '| A call:', await A.w.evaluate(() => !!st.call));
  await A.w.evaluate(() => endCall('hangup')); await sleep(500);
  await B.w.evaluate(() => unblockUser('uA')); await sleep(600);
  console.log('17) unblocked:', !(await B.w.evaluate(() => isBlocked('uA'))), '| rows:', await B.w.$$eval('#dmLog .blocked-msg', (e) => e.length));
  // 18 find
  await B.w.fill('#dmFind', 'emr'); await sleep(300);
  console.log('18) find list:', JSON.stringify(await B.w.$$eval('#dmList .dm-item .name', (e) => e.map((x) => x.textContent))));
  await B.w.fill('#dmFind', 'zzz'); await sleep(300);
  console.log('19) find none:', await B.w.$$eval('#dmList .dm-item', (e) => e.length)); await B.w.fill('#dmFind', ''); await B.w.evaluate(() => renderDmList());
  // 20 channel reaction via full picker
  await A.w.click('.srv:not(#homeBtn)').catch(() => {}); await A.w.evaluate(() => { selectServer(Object.keys(st.servers)[0]); }); await sleep(600);
  await A.w.evaluate(() => openText(Object.entries(curSrv().channels).find(([, c]) => c.type === 'text')[0])); await sleep(500);
  await A.w.fill('#msgInput', 'tepki testi'); await A.w.press('#msgInput', 'Enter'); await sleep(800);
  await A.w.hover('#msgList .cm'); await A.w.click('#msgList .cm .tools button[title="Tepki ekle"]'); await sleep(300);
  await A.w.fill('#epSearch', 'kalp'); await A.w.press('#epSearch', 'Enter'); await sleep(800);
  console.log('20) reactions:', await A.w.$$eval('#msgList .cm .react, #msgList .cm .react-add', (e) => e.map((x) => x.textContent).join(' ')));
  await A.w.click('#msgList .cm .react-add'); await sleep(200); await A.w.click('#epGrid button >> nth=3'); await sleep(800);
  console.log('21) after + :', await A.w.$$eval('#msgList .cm .react', (e) => e.map((x) => x.textContent).join(' ')));
  await A.w.click('#emojiBtn'); await sleep(200); await A.w.fill('#epSearch', 'party'); await A.w.press('#epSearch', 'Enter'); await sleep(200);
  console.log('22) composer emoji:', await A.w.inputValue('#msgInput'));
  // 23 language
  await A.w.evaluate(() => setLang('en')); await sleep(500);
  console.log('23) EN:', await A.w.getAttribute('#msgInput', 'placeholder'), '|', await A.w.getAttribute('#dmFind', 'placeholder'), '|', await txt(A.w, '[data-pane=account] h2'), '| msg kept:', await txt(A.w, '#msgList .cm .text'));
  await A.w.evaluate(() => openDm('uB')); await sleep(600);
  console.log('24) EN dm info:', await txt(A.w, '#dmInfo'), '| profile:', (await txt(A.w, '#dmProfile')).slice(0, 80));
  await A.w.evaluate(() => setLang('tr')); await sleep(500);
  console.log('25) TR back:', await txt(A.w, '#dmInfo'), '|', await A.w.getAttribute('#dmFind', 'placeholder'));
  const pr = A.w.evaluate(() => askText('Kanalı yeniden adlandır', 'genel')); await sleep(300); await A.w.fill('.modal:not(.hidden) .small-card input', 'sohbet'); await A.w.keyboard.press('Enter'); console.log('26) askText:', await pr);
  console.log(A.logs.concat(B.logs).filter((l) => !/peerjs|PeerJS|youtube/i.test(l)).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1); });
