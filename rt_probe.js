const { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:3302';
const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: '3302', DATA_DIR: '/tmp/data3302' }, stdio: ['ignore','pipe','pipe'] });
let log = '';
p.stdout.on('data', d => log += d);
p.stderr.on('data', d => log += d);

const j = (r) => r.json();
const post = (path, body, token) => fetch(base + path, {
  method: 'POST',
  headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
  body: JSON.stringify(body || {})
}).then(async r => ({ status: r.status, data: await r.json() }));

(async () => {
  await new Promise(r => setTimeout(r, 1500));
  const reg = await post('/api/register', { username: 'probe' + Math.floor(Math.random() * 9999), password: 'pass1234' });
  console.log('REGISTER', reg.status, !!reg.data.token);
  const token = reg.data.token;

  const open = await post('/api/rt/open', { token });
  console.log('OPEN', open.status, open.data.sid ? 'sid_ok' : JSON.stringify(open.data));
  const sid = open.data.sid;

  const poll1 = await fetch(`${base}/api/rt/poll?sid=${sid}`, { headers: { Authorization: 'Bearer ' + token } }).then(j);
  console.log('POLL1_TYPES', (poll1.messages || []).map(m => m.type).join(','));

  const created = await post('/api/rt/send', { sid, msg: { type: 'room:create', mode: '1v1', zone: 'erangel', requiresApproval: false } }, token);
  console.log('SEND', created.status, created.data.ok);

  const poll2 = await fetch(`${base}/api/rt/poll?sid=${sid}`, { headers: { Authorization: 'Bearer ' + token } }).then(j);
  const types2 = (poll2.messages || []).map(m => m.type);
  console.log('POLL2_TYPES', types2.join(','));
  const roomUpdate = (poll2.messages || []).find(m => m.type === 'room:update');
  console.log('ROOM_CODE', roomUpdate && roomUpdate.room ? roomUpdate.room.code : 'MISSING');

  // long-poll wake test: start poll, then send chat
  const pending = fetch(`${base}/api/rt/poll?sid=${sid}`, { headers: { Authorization: 'Bearer ' + token } }).then(j);
  setTimeout(() => post('/api/rt/send', { sid, msg: { type: 'chat', text: 'salom' } }, token), 400);
  const woke = await pending;
  console.log('LONGPOLL_WOKE', (woke.messages || []).map(m => m.type).join(','));

  const closeRes = await post('/api/rt/close', { sid }, token);
  console.log('CLOSE', closeRes.status);
  const afterClose = await fetch(`${base}/api/rt/poll?sid=${sid}`).then(r => r.status);
  console.log('POLL_AFTER_CLOSE', afterClose);

  p.kill();
  process.exit(0);
})().catch(err => { console.log('FAIL', err.message); console.log('SERVER_LOG', log.slice(0, 600)); p.kill(); process.exit(1); });
