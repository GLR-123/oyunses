const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/ud12-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const w = await app.firstWindow();
  const logs = []; w.on('pageerror', (e) => logs.push(`[${tag}] PAGEERROR ${e.message}`));
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); }, [uid, name]);
  await w.reload(); await w.waitForSelector('#login:not(.hidden)');
  return { app, w, logs };
}
const vis = (w, s) => w.isVisible(s);
(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre Güler');
  await A.w.click('#googleBtn');
  await A.w.waitForSelector('#setup:not(.hidden)'); await sleep(800);
  console.log('A setup shown, suggested:', await A.w.inputValue('#setupUser'), '|', await A.w.textContent('#setupUserHint'));
  await A.w.fill('#setupPass', 'kisa'); await A.w.fill('#setupPass2', 'kisa'); await A.w.click('#setupBtn');
  console.log('short pw error:', await A.w.textContent('#setupError'));
  await A.w.fill('#setupPass', 'GizliSifre1'); await A.w.fill('#setupPass2', 'GizliSifre1'); await A.w.click('#setupBtn');
  await A.w.waitForSelector('#app:not(.hidden)'); await sleep(300);
  console.log('A in app, toast:', await A.w.textContent('#toast'));
  await A.w.click('#addServerBtn'); await A.w.fill('#newServerName', 'Bizim Ekip'); await A.w.click('#createServerBtn'); await sleep(600);
  // logout -> login with username
  await A.w.evaluate(async () => { await Backend.logout(); });
  await A.w.reload(); await A.w.waitForSelector('#login:not(.hidden)');
  console.log('prefilled user:', await A.w.inputValue('#loginUser'));
  await A.w.fill('#loginPass', 'yanlis123'); await A.w.click('#passLoginBtn'); await sleep(600);
  console.log('wrong pw:', await A.w.textContent('#loginError'));
  await A.w.fill('#loginPass', 'GizliSifre1'); await A.w.click('#passLoginBtn');
  await A.w.waitForSelector('#app:not(.hidden)'); await sleep(800);
  console.log('A via password -> uid', await A.w.evaluate(() => st.user.uid), '| server kept:', await A.w.textContent('#serverName'), '| setup hidden', !(await vis(A.w, '#setup')));

  // second user with same Google name
  const B = await launch('b', 'uB', 'Emre Güler');
  await B.w.click('#googleBtn'); await B.w.waitForSelector('#setup:not(.hidden)'); await sleep(800);
  const bName = await B.w.inputValue('#setupUser');
  console.log('B suggested:', bName);
  await B.w.fill('#setupUser', 'emre.guler'); await B.w.dispatchEvent('#setupUser', 'input'); await sleep(700);
  console.log('B taken check:', await B.w.textContent('#setupUserHint'));
  await B.w.fill('#setupUser', 'ali.yilmaz'); await B.w.dispatchEvent('#setupUser', 'input'); await sleep(700);
  await B.w.fill('#setupPass', 'AliSifre123'); await B.w.fill('#setupPass2', 'AliSifre123'); await B.w.click('#setupBtn');
  await B.w.waitForSelector('#app:not(.hidden)');
  // B adds A by username
  await B.w.click('#homeBtn'); await B.w.fill('#addFriendUser', '@emre.guler'); await B.w.click('#addFriendBtn'); await sleep(800);
  console.log('B add by name:', await B.w.textContent('#addFriendHint'));
  await B.w.fill('#addFriendUser', 'yokboylebiri'); await B.w.click('#addFriendBtn'); await sleep(500);
  console.log('B unknown:', await B.w.textContent('#addFriendHint'));
  await sleep(500);
  console.log('A got request from:', await A.w.evaluate(() => Object.entries(st.friends).map(([u, x]) => (st.users[u] && st.users[u].username) + ':' + x)));

  // A changes username and password
  await A.w.click('#settingsBtn'); await sleep(300);
  console.log('A account pane:', await A.w.textContent('#accUser'), '|', await A.w.textContent('#accPassState'));
  await A.w.click('#accUserBtn'); await A.w.fill('#accNewUser', 'emre'); await A.w.dispatchEvent('#accNewUser', 'input'); await sleep(600);
  await A.w.fill('#accNewPass', 'YeniSifre99'); await A.w.fill('#accNewPass2', 'YeniSifre99'); await A.w.click('#accSave'); await sleep(1000);
  console.log('A after rename:', await A.w.textContent('#accUser'), '| toast', await A.w.textContent('#toast'));
  await A.w.click('#accPassBtn'); await A.w.fill('#accNewPass', 'SonSifre777'); await A.w.fill('#accNewPass2', 'SonSifre777'); await A.w.click('#accSave'); await sleep(800);
  console.log('A pw change toast:', await A.w.textContent('#toast'));
  await A.w.evaluate(async () => { await Backend.logout(); }); await A.w.reload(); await A.w.waitForSelector('#login:not(.hidden)');
  await A.w.fill('#loginUser', 'emre.guler'); await A.w.fill('#loginPass', 'SonSifre777'); await A.w.click('#passLoginBtn'); await sleep(600);
  console.log('old name login:', await A.w.textContent('#loginError'));
  await A.w.fill('#loginUser', 'emre'); await A.w.fill('#loginPass', 'SonSifre777'); await A.w.click('#passLoginBtn');
  await A.w.waitForSelector('#app:not(.hidden)'); await sleep(500);
  console.log('new name login uid:', await A.w.evaluate(() => st.user.uid + ' @' + st.username));
  await A.w.screenshot({ path: OUT_DIR + 'shotAcc.png' });
  console.log(A.logs.concat(B.logs).join('\n') || 'no errors');
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
