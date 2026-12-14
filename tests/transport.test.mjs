import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { createGameServer } = require('../server.js');
const WebSocket = require('ws');

let app;
let base;

before(async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'neon-test-'));
  app = createGameServer({ dataDir });
  await app.ready;
  await new Promise((resolve) => app.server.listen(0, '0.0.0.0', resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
});

after(async () => {
  if (app) await app.close();
});

async function register(prefix) {
  const username = `${prefix}${Math.floor(Math.random() * 1e6)}`;
  const res = await fetch(`${base}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'parol1234' })
  });
  assert.equal(res.status, 201, 'register should succeed');
  const body = await res.json();
  assert.ok(body.token, 'register returns a token');
  return { username, token: body.token };
}

function postJson(path, body, token) {
  return fetch(base + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body || {})
  });
}

/* ---------------- HTTP long-poll transport ---------------- */

async function rtOpen(token) {
  const res = await postJson('/api/rt/open', { token }, token);
  assert.equal(res.status, 200);
  const { sid } = await res.json();
  assert.ok(sid, 'rt/open returns a session id');
  return sid;
}

async function rtPoll(sid, token) {
  const res = await fetch(`${base}/api/rt/poll?sid=${encodeURIComponent(sid)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  assert.equal(res.status, 200);
  return (await res.json()).messages || [];
}

async function rtSend(sid, msg, token) {
  const res = await postJson('/api/rt/send', { sid, msg }, token);
  assert.equal(res.status, 200);
}

test('long-poll transport: welcome, room create, chat broadcast, close', async () => {
  const host = await register('host');
  const guest = await register('guest');

  const hostSid = await rtOpen(host.token);
  const welcome = await rtPoll(hostSid, host.token);
  assert.ok(welcome.some((m) => m.type === 'welcome'), 'client receives welcome');

  await rtSend(hostSid, { type: 'room:create', mode: '1v1', zone: 'erangel', requiresApproval: false }, host.token);
  const created = await rtPoll(hostSid, host.token);
  const roomUpdate = created.find((m) => m.type === 'room:update');
  assert.ok(roomUpdate?.room?.code, 'room:create produces a room code');
  assert.equal(roomUpdate.room.zone, 'erangel', 'selected Erangel zone is kept in the room');
  const code = roomUpdate.room.code;

  const guestSid = await rtOpen(guest.token);
  await rtPoll(guestSid, guest.token);
  await rtSend(guestSid, { type: 'room:join', code }, guest.token);

  const hostAfterJoin = await rtPoll(hostSid, host.token);
  const joined = hostAfterJoin.filter((m) => m.type === 'room:update').pop();
  assert.equal(joined?.room?.members?.length, 2, 'both players are in the room');

  await rtSend(guestSid, { type: 'chat', text: 'salom' }, guest.token);
  const hostChat = await rtPoll(hostSid, host.token);
  const chat = hostChat.find((m) => m.type === 'chat');
  assert.equal(chat?.text, 'salom', 'chat is delivered to the other player');
  assert.equal(chat?.from, guest.username, 'chat carries the sender name');

  await postJson('/api/rt/close', { sid: guestSid }, guest.token);
  const afterClose = await fetch(`${base}/api/rt/poll?sid=${encodeURIComponent(guestSid)}`);
  assert.equal(afterClose.status, 410, 'closed session is rejected');
});

test('long-poll: poll wakes up when a new message arrives', async () => {
  const host = await register('wake');
  const guest = await register('wakeg');
  const hostSid = await rtOpen(host.token);
  const guestSid = await rtOpen(guest.token);
  await rtPoll(hostSid, host.token);
  await rtPoll(guestSid, guest.token);

  await rtSend(hostSid, { type: 'room:create', mode: '2v2', zone: 'miramar', requiresApproval: false }, host.token);
  const created = await rtPoll(hostSid, host.token);
  const createdRoom = created.find((m) => m.type === 'room:update').room;
  assert.equal(createdRoom.zone, 'miramar', 'Miramar zone is kept for a 2v2 room');
  const code = createdRoom.code;

  const pending = rtPoll(hostSid, host.token);
  setTimeout(() => {
    rtSend(guestSid, { type: 'room:join', code }, guest.token).catch(() => {});
  }, 150);
  const messages = await pending;
  assert.ok(
    messages.some((m) => m.type === 'room:update'),
    'pending poll resolves as soon as the guest joins'
  );
});

test('long-poll: invalid token and unknown session are rejected', async () => {
  const open = await postJson('/api/rt/open', { token: 'not-a-real-token' });
  assert.equal(open.status, 401);
  const poll = await fetch(`${base}/api/rt/poll?sid=does-not-exist`);
  assert.equal(poll.status, 410);
});

/* ---------------- WebSocket transport ---------------- */

test('websocket transport: handshake, room create and chat', async () => {
  const host = await register('wshost');
  const guest = await register('wsguest');
  const wsUrl = base.replace('http', 'ws');

  const connect = (token) =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(`${wsUrl}/ws?token=${encodeURIComponent(token)}`);
      const queue = [];
      ws.on('message', (raw) => queue.push(JSON.parse(String(raw))));
      ws.on('open', () => resolve({ ws, queue }));
      ws.on('error', reject);
    });

  const hostWs = await connect(host.token);
  const guestWs = await connect(guest.token);
  await new Promise((r) => setTimeout(r, 150));
  assert.ok(hostWs.queue.some((m) => m.type === 'welcome'), 'ws client receives welcome');

  hostWs.ws.send(JSON.stringify({ type: 'room:create', mode: '1v1', zone: 'vikendi', requiresApproval: false }));
  await new Promise((r) => setTimeout(r, 200));
  const code = hostWs.queue.filter((m) => m.type === 'room:update').pop()?.room?.code;
  assert.ok(code, 'ws room:create returns a code');

  guestWs.ws.send(JSON.stringify({ type: 'room:join', code }));
  await new Promise((r) => setTimeout(r, 200));
  const members = hostWs.queue.filter((m) => m.type === 'room:update').pop()?.room?.members;
  assert.equal(members?.length, 2, 'ws join adds the second player');

  hostWs.ws.send(JSON.stringify({ type: 'chat', text: 'ws salom' }));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(guestWs.queue.filter((m) => m.type === 'chat').pop()?.text, 'ws salom');

  hostWs.ws.close();
  guestWs.ws.close();
});

test('approval flow: join request reaches the host and approval adds the player', async () => {
  const host = await register('apv');
  const guest = await register('apvg');
  const hostSid = await rtOpen(host.token);
  const guestSid = await rtOpen(guest.token);
  await rtPoll(hostSid, host.token);
  await rtPoll(guestSid, guest.token);

  await rtSend(hostSid, { type: 'room:create', mode: 'coop4', zone: 'erangel' }, host.token);
  const created = await rtPoll(hostSid, host.token);
  const room = created.find((m) => m.type === 'room:update').room;
  assert.equal(room.requiresApproval, true, 'rooms ask for approval by default');

  await rtSend(guestSid, { type: 'room:join', code: room.code }, guest.token);
  const hostMsgs = await rtPoll(hostSid, host.token);
  const request = hostMsgs.find((m) => m.type === 'room:request');
  assert.ok(request, 'host receives the join request');
  assert.equal(request.from, guest.username, 'request names the asking player');
  const guestNotice = await rtPoll(guestSid, guest.token);
  assert.ok(
    guestNotice.some((m) => m.type === 'notice'),
    'guest is told to wait for approval'
  );

  await rtSend(hostSid, { type: 'room:approve', playerId: request.fromId }, host.token);
  const afterApprove = await rtPoll(hostSid, host.token);
  const updated = afterApprove.filter((m) => m.type === 'room:update').pop();
  assert.equal(updated?.room?.members?.length, 2, 'approved player joins the room');
  const guestAfter = await rtPoll(guestSid, guest.token);
  assert.ok(
    guestAfter.some((m) => m.type === 'room:update'),
    'guest receives the room state after approval'
  );
});

/* ---------------- REST: economy, cases, friends ---------------- */

test('accounts, shop purchase and case opening update coins', async () => {
  const me = await register('shop');
  const meRes = await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${me.token}` } });
  assert.equal(meRes.status, 200);
  const before = (await meRes.json()).user.coins;

  const catalog = await (await fetch(`${base}/api/catalog`)).json();
  const weapon = Object.values(catalog.weapons).find((w) => w.price > 0 && w.price < before);
  assert.ok(weapon, 'catalog has a purchasable weapon');

  const buy = await postJson('/api/shop/buy', { itemId: weapon.id, kind: 'weapon' }, me.token);
  assert.equal(buy.status, 200, 'purchase succeeds');
  const afterBuy = (await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${me.token}` } })).json()).user;
  assert.equal(afterBuy.coins, before - weapon.price, 'coins are deducted');
  assert.ok(afterBuy.inventory.weapons.includes(weapon.id), 'bought weapon lands in the inventory');
});

test('case opening spends coins and returns a reward', async () => {
  const me = await register('case');
  const catalog = await (await fetch(`${base}/api/catalog`)).json();
  const cases = Object.values(catalog.cases || {});
  assert.ok(cases.length, 'catalog exposes cases');
  const chest = cases.sort((a, b) => a.price - b.price)[0];

  const before = (await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${me.token}` } })).json()).user.coins;
  const opened = await postJson('/api/cases/open', { caseId: chest.id }, me.token);
  assert.equal(opened.status, 200, 'case opening succeeds');
  const body = await opened.json();
  assert.ok(body.reward && body.reward.label, 'case returns a reward');
  const after = (await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${me.token}` } })).json()).user;
  assert.equal(after.coins, before - chest.price + (body.reward.kind === 'coins' ? body.reward.amount : 0), 'case price is charged');
});

test('owner account has unlimited coins and never pays', async () => {
  const res = await fetch(`${base}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'manshu', password: 'parol1234' })
  });
  assert.equal(res.status, 201, 'owner registers');
  const owner = await res.json();
  const info = await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${owner.token}` } })).json();
  assert.equal(info.user.owner, true, 'owner account is flagged');
  assert.equal(info.user.unlimited, true, 'owner is reported as unlimited');

  const catalog = await (await fetch(`${base}/api/catalog`)).json();
  const priciest = Object.values(catalog.weapons).sort((a, b) => b.price - a.price)[0];
  const buy = await postJson('/api/shop/buy', { itemId: priciest.id, kind: 'weapon' }, owner.token);
  assert.equal(buy.status, 409, 'owner already owns every item, so buying is refused');
  const equip = await postJson('/api/profile/equip', { weaponId: priciest.id }, owner.token);
  assert.equal(equip.status, 200, 'owner can equip any weapon without owning it in the list');

  // Owner sends coins to a friend for free and the balance stays untouched.
  const friend = await register('ownfriend');
  await postJson('/api/friends/request', { username: friend.username }, owner.token);
  await postJson('/api/friends/accept', { username: 'manshu' }, friend.token);

  const coinsBefore = (await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${owner.token}` } })).json()).user.coins;
  const gift = await postJson('/api/friends/send', { username: friend.username, kind: 'coins', amount: 5000 }, owner.token);
  assert.equal(gift.status, 200, 'owner can send unlimited coins');
  const after = (await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${owner.token}` } })).json()).user;
  assert.equal(after.coins, coinsBefore, 'owner balance never drops');

  const friendAfter = (await (await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${friend.token}` } })).json()).user;
  assert.equal(friendAfter.coins, 500 + 5000, 'friend receives the full amount');
});
