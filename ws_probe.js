const { spawn } = require('node:child_process');
const WebSocket = require('ws');
const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: '3301', DATA_DIR: '/tmp/data3301' }, stdio: ['ignore','pipe','pipe'] });
let out = '';
p.stdout.on('data', d => { out += d; });
p.stderr.on('data', d => { out += d; });
setTimeout(() => {
  const ws = new WebSocket('ws://127.0.0.1:3301/ws?token=probe');
  ws.on('open', () => console.log('LOCAL_WS=OPEN'));
  ws.on('unexpected-response', (req, res) => console.log('LOCAL_WS=HTTP_' + res.statusCode));
  ws.on('error', (e) => console.log('LOCAL_WS=ERR ' + e.message));
  ws.on('close', (c) => console.log('LOCAL_WS=CLOSED ' + c));
  ws.on('message', (m) => console.log('LOCAL_MSG=' + String(m).slice(0, 200)));
  setTimeout(() => { console.log('SERVER_LOG=' + out.trim().slice(0, 400)); p.kill(); process.exit(0); }, 3000);
}, 1500);
