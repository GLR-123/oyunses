// Yalnızca test: Firebase yerine yerel bir WebSocket sunucusu (test/mock-server.js)
window.makeMockBackend = function () {
  const ws = new WebSocket('ws://127.0.0.1:9124');
  const subs = new Map(); let n = 0; const pending = []; let authCb = null;
  ws.onopen = () => pending.splice(0).forEach((m) => ws.send(m));
  ws.onmessage = (e) => { const m = JSON.parse(e.data); const cb = subs.get(m.id); if (cb) cb(m.val); };
  const sendMsg = (o) => { const s = JSON.stringify(o); ws.readyState === 1 ? ws.send(s) : pending.push(s); };
  const user = JSON.parse(localStorage.getItem('oyunses-mock'));
  return {
    onAuth(cb) { authCb = cb; cb(localStorage.getItem('mock-logged') ? user : null); },
    async login() { localStorage.setItem('mock-logged', '1'); authCb(user); },
    async logout() { localStorage.removeItem('mock-logged'); },
    async loginWithPassword(name, pw) {
      const a = await this.get('mockAuth/' + name);
      if (!a || a.pw !== pw) throw { code: 'auth/invalid-credential' };
      const prof = (await this.get('users/' + a.uid)) || {};
      const u = { uid: a.uid, name: prof.name || name, photo: prof.photo || '' };
      localStorage.setItem('oyunses-mock', JSON.stringify(u)); localStorage.setItem('mock-logged', '1');
      localStorage.setItem('mock-pw-' + a.uid, name); authCb(u);
    },
    hasPassword() { return !!localStorage.getItem('mock-pw-' + JSON.parse(localStorage.getItem('oyunses-mock')).uid); },
    googleEmail() { return 'test@gmail.com'; },
    async linkPassword(name, pw) {
      const uid = JSON.parse(localStorage.getItem('oyunses-mock')).uid;
      const a = await this.get('mockAuth/' + name);
      if (a && a.uid !== uid) throw { code: 'auth/email-already-in-use' };
      await this.set('mockAuth/' + name, { uid, pw }); localStorage.setItem('mock-pw-' + uid, name);
    },
    async unlinkPassword() { const uid = JSON.parse(localStorage.getItem('oyunses-mock')).uid; const n = localStorage.getItem('mock-pw-' + uid); if (n) await this.set('mockAuth/' + n, null); localStorage.removeItem('mock-pw-' + uid); },
    async changePassword(pw) { const uid = JSON.parse(localStorage.getItem('oyunses-mock')).uid; const n = localStorage.getItem('mock-pw-' + uid); await this.set('mockAuth/' + n, { uid, pw }); },
    async reauthGoogle() {},
    on(path, cb) { const id = ++n; subs.set(id, cb); sendMsg({ op: 'on', id, path }); return () => { subs.delete(id); sendMsg({ op: 'off', id }); }; },
    get(path) { return new Promise((res) => { const id = ++n; subs.set(id, (v) => { subs.delete(id); res(v); }); sendMsg({ op: 'get', id, path }); }); },
    async set(path, val) { sendMsg({ op: 'set', path, val }); },
    async update(path, val) { sendMsg({ op: 'update', path, val }); },
    async remove(path) { sendMsg({ op: 'set', path, val: null }); },
    async removeOnDisconnect(path) { sendMsg({ op: 'odr', path }); },
    async cancelOnDisconnect(path) { sendMsg({ op: 'odc', path }); },
    async setOnDisconnect(path, val) { sendMsg({ op: 'ods', path, val }); },
    async push(path, val) { const k = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); sendMsg({ op: 'set', path: path + '/' + k, val }); },
    onLast(path, n, cb) { return this.on(path, (v) => { const e = Object.entries(v || {}).slice(-n); cb(e.length ? Object.fromEntries(e) : null); }); },
    onConnected(cb) { setTimeout(() => cb(true), 100); return () => {}; },
  };
};
