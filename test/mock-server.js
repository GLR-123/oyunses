const { WebSocketServer } = require('ws');
const tree = {};
const subs = []; // {ws,id,path}
const split = (p) => p.split('/').filter(Boolean);
function getAt(p) { let o = tree; for (const k of split(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; }
function setAt(p, v) {
  const ks = split(p); let o = tree;
  for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {}; o = o[ks[i]]; }
  if (v === null || v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v));
}
function notify(p) {
  const a = split(p).join('/');
  for (const s of subs) { const b = split(s.path).join('/'); if (a.startsWith(b) || b.startsWith(a) || a === '' ) s.ws.send(JSON.stringify({ id: s.id, val: getAt(s.path) })); }
}
module.exports = function start(port = 9124) {
  const wss = new WebSocketServer({ port, host: '127.0.0.1' });
  wss.on('connection', (ws) => {
    const odr = new Set(); const ods = new Map();
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.op === 'on') { subs.push({ ws, id: m.id, path: m.path }); ws.send(JSON.stringify({ id: m.id, val: getAt(m.path) })); }
      else if (m.op === 'off') { const i = subs.findIndex((s) => s.ws === ws && s.id === m.id); if (i >= 0) subs.splice(i, 1); }
      else if (m.op === 'get') ws.send(JSON.stringify({ id: m.id, val: getAt(m.path) }));
      else if (m.op === 'set') { setAt(m.path, m.val); notify(m.path); }
      else if (m.op === 'update') { for (const [k, v] of Object.entries(m.val)) setAt(m.path + '/' + k, v); notify(m.path); }
      else if (m.op === 'odr') odr.add(m.path);
      else if (m.op === 'odc') odr.delete(m.path);
      else if (m.op === 'ods') ods.set(m.path, m.val);
    });
    ws.on('close', () => { for (let i = subs.length - 1; i >= 0; i--) if (subs[i].ws === ws) subs.splice(i, 1); for (const p of odr) { setAt(p, null); notify(p); } for (const [p, v] of ods) { setAt(p, v); notify(p); } });
  });
  return { tree, wss };
};
