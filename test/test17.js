const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name, uname) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud17-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const w = await app.firstWindow(); const logs = []; w.on("pageerror", (e) => console.log(`[${tag}] PAGEERROR ${e.message} ${e.stack.split("\n")[1]}`)); w.on('console', (m) => { if (m.type() === 'error') logs.push(`[${tag}] ${m.text().slice(0, 150)}`); });
  await w.evaluate(([uid, name, un]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('mock-pw-' + uid, un); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); }, [uid, name, uname]);
  await w.evaluate(([uid, name, un]) => new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: un } })); ws.send(JSON.stringify({ op: 'set', path: 'usernames/' + un, val: uid })); setTimeout(res, 200); }; }), [uid, name, uname]);
  await w.reload(); await w.waitForSelector('#app:not(.hidden)', {timeout: 15000}).catch(async()=>{console.log('VISIBLE', await w.evaluate(()=>[...document.querySelectorAll('body > *:not(.hidden)')].map(d=>d.id+':'+d.textContent.trim().slice(0,80)).join(' | ')));});
  await app.evaluate(({ ipcMain }) => { global.__notes = []; ipcMain.removeAllListeners('notify'); ipcMain.on('notify', (e, n) => global.__notes.push(n.title + ' | ' + n.body)); });
  return { app, w, logs, notes: () => app.evaluate(() => global.__notes) };
}
const chans = (w) => w.$$eval('#channelList > *', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
const msgs = (w) => w.$$eval('#msgList .cm', (e) => e.map((x) => x.querySelector('.text').textContent + ([...x.querySelectorAll('.react')].map((r) => ' [' + r.textContent + ']').join('')) + (x.querySelector('.quote') ? ' <yanıt:' + x.querySelector('.quote').textContent + '>' : '') + (x.querySelector('.att-img') ? ' <foto>' : '') + (x.querySelector('.att-file') ? ' <dosya:' + x.querySelector('.att-file').textContent + '>' : '') + (x.querySelector('.thread-link') ? ' <' + x.querySelector('.thread-link').textContent + '>' : '')));
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre', 'emre'), B = await launch('b', 'uB', 'Ali', 'ali');
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'Bizim Ekip'); await A.w.click('#createServerBtn'); await sleep(1200);
  console.log('1) A text-mode:', await A.w.evaluate(() => document.body.classList.contains('text-mode')), '| title:', await A.w.textContent('#chanTitle'), '| chans:', JSON.stringify(await chans(A.w)));
  // category + text channel in it
  await A.w.click('#addChannelBtn'); await A.w.fill('#newCatName', 'Oyunlar'); await A.w.click('#catCreate'); await sleep(500);
  await A.w.fill('#newChannelName', 'GTA Sohbet'); await A.w.click('#channelCreate'); await sleep(800);
  console.log('2) after category+channel:', JSON.stringify(await chans(A.w)), '| title', await A.w.textContent('#chanTitle'));
  const code = (await A.w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(1500);
  console.log('3) B sees:', JSON.stringify(await chans(B.w)), '| B title', await B.w.textContent('#chanTitle'));
  // B goes to #gta-sohbet; A writes mention in #genel
  await B.w.click('.chan.text:has-text("gta-sohbet") .chan-row'); await sleep(400);
  await A.w.click('.chan.text:has-text("genel") .chan-row'); await sleep(400);
  await A.w.fill('#msgInput', 'selam @ali bu akşam GTA? https://example.com'); await A.w.press('#msgInput', 'Enter'); await sleep(1200);
  console.log('4) B channels (unread/mention):', JSON.stringify(await B.w.$$eval('.chan.text', (e) => e.map((x) => x.textContent.trim() + (x.classList.contains('unread') ? ' [okunmadı]' : '')))), '| B notes:', await B.notes());
  await B.w.click('.chan.text:has-text("genel") .chan-row'); await sleep(800);
  console.log('5) B opens #genel msgs:', JSON.stringify(await msgs(B.w)), '| mentioned class:', await B.w.$eval('#msgList .cm', (e) => e.classList.contains('mentioned')), '| mentions left:', await B.w.evaluate(() => Object.keys(CH.mentions).length), '| unread after:', await B.w.evaluate(() => isUnread(CH.sid, CH.cid)));
  // B typing -> A sees
  await B.w.type('#msgInput', 'yaz'); await sleep(800);
  console.log('6) A typing line:', await A.w.textContent('#chanTyping'));
  await B.w.fill('#msgInput', '');
  // B reply + reaction
  await B.w.hover('#msgList .cm'); await B.w.click('#msgList .cm .tools button[title="Yanıtla"]');
  await B.w.fill('#msgInput', 'olur geliyorum'); await B.w.press('#msgInput', 'Enter'); await sleep(600);
  await B.w.evaluate(() => toggleReaction(Object.keys(CH.msgs).sort()[0], '👍')); await sleep(800);
  console.log('7) A msgs after reply+react:', JSON.stringify(await msgs(A.w)));
  // A edits own msg
  await A.w.evaluate(() => { const id = Object.keys(CH.msgs).sort()[0]; return Backend.update(msgPath(id, 'chan'), { text: 'selam @ali bu akşam GTA 21:00? https://example.com', edited: Date.now() }); }); await sleep(800);
  console.log('8) B sees edit:', (await msgs(B.w))[0]);
  // A pins B's msg, pins panel
  await A.w.evaluate(() => togglePinMsg(Object.keys(CH.msgs).sort()[1])); await sleep(600);
  await B.w.click('#pinsBtn'); await sleep(800);
  console.log('9) B pins panel:', await B.w.$$eval('#sideBody .cm .text', (e) => e.map((x) => x.textContent)));
  // thread
  await B.w.evaluate(() => openThread(Object.keys(CH.msgs).sort()[0])); await sleep(400);
  await B.w.fill('#threadInput', 'dizi yanıtı: ben hazırım'); await B.w.press('#threadInput', 'Enter'); await sleep(1000);
  console.log('10) B thread:', await B.w.$$eval('#sideBody .cm .text', (e) => e.map((x) => x.textContent)), '| A link:', (await msgs(A.w))[0]);
  // attachments
  await A.w.setInputFiles('#chatFile', ['/tmp/foto.png', '/tmp/kucuk.txt']); await sleep(1500);
  console.log('11) attach chips:', await A.w.$$eval('.attach-chip span', (e) => e.map((x) => x.textContent)), '| photo size KB:', await A.w.evaluate(() => Math.round(CH.attach[0].data.length / 1024)));
  await A.w.press('#msgInput', 'Enter'); await sleep(1200);
  await A.w.setInputFiles('#chatFile', '/tmp/buyuk.bin'); await sleep(500);
  console.log('12) big file toast:', await A.w.textContent('#toast'), '| chips:', await A.w.$$eval('.attach-chip', (e) => e.length));
  console.log('    B last msg:', (await msgs(B.w)).slice(-1)[0]);
  await B.w.click('#galleryBtn'); await sleep(400);
  console.log('13) B gallery images:', await B.w.$$eval('.gallery img', (e) => e.length));
  // search
  await B.w.fill('#searchInput', 'gta'); await B.w.press('#searchInput', 'Enter'); await sleep(400);
  console.log('14) search results:', await B.w.$$eval('#sideBody .side-item-msg', (e) => e.length), await B.w.textContent('#sideBody .muted'));
  // jump via link
  await B.w.evaluate(() => { closeSide(); document.querySelector('.chan.text:has(.cname)').click; });
  await B.w.click('.chan.text:has-text("gta-sohbet") .chan-row'); await sleep(400);
  const firstId = await A.w.evaluate(() => Object.keys(CH.msgs).sort()[0]);
  await B.w.evaluate((id) => chatJump(CH.sid, Object.entries(st.servers[CH.sid].channels).find(([, c]) => c.name === 'genel')[0], id), firstId); await sleep(1200);
  console.log('15) jump -> title', await B.w.textContent('#chanTitle'), '| flashed:', await B.w.evaluate((id) => !!document.querySelector(`#msgList .cm[data-mid="${id}"].flash`), firstId));
  // delete: B own, A (owner) deletes B's other
  const before = (await msgs(A.w)).length;
  await B.w.evaluate(() => { window.confirm = () => true; }); await A.w.evaluate(() => { window.confirm = () => true; });
  await A.w.evaluate(() => deleteMessage(Object.keys(CH.msgs).sort()[1], 'chan')); await sleep(800);
  console.log('16) A count before/after owner delete:', before, (await msgs(A.w)).length, '| B sees:', (await msgs(B.w)).length);
  // move channel order
  await A.w.evaluate(() => moveChannel(Object.entries(curSrv().channels).find(([, c]) => c.name === 'Genel')[0], -1)); await sleep(600);
  console.log('17) after move:', JSON.stringify(await chans(A.w)));
  // voice still works
  await A.w.click('.chan:not(.text) .chan-row'); await sleep(1000); await B.w.click('.chan:not(.text) .chan-row'); await sleep(5000);
  console.log('18) voice: A members', await A.w.evaluate(() => [...st.members.values()].map((m) => m.name + (m.audio ? ' ses' : ''))), '| A text-mode:', await A.w.evaluate(() => document.body.classList.contains('text-mode')));
  // DM still works
  await B.w.evaluate(() => pushDm('uA', 'özel mesaj testi')); await sleep(800);
  console.log('19) A dmIndex:', await A.w.evaluate(() => st.dmIndex.uB && st.dmIndex.uB.last));
  await A.w.click('.chan.text:has-text("genel") .chan-row'); await sleep(600);
  await A.w.screenshot({ path: OUT_DIR + 'shotText.png' });
  console.log(A.logs.concat(B.logs).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
