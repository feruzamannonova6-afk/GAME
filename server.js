'use strict';

/**
 * NEON CORE ULTRA 3D — online server.
 *
 * - Statik o'yin fayllarini beradi.
 * - Akkauntlar, tanga, do'kon, keyslar, do'stlar, pul/sovg'a.
 * - WebSocket orqali 1v1 / 2v2 / 4 kishi jamoaviy xonalar, yozma chat,
 *   ovozli chat signaling (WebRTC) va server tomonda zarar hisoblash.
 */

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');

const ROOT = __dirname;
const GAME_FILE = 'index.html';
const DEFAULT_DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');

// ===========================================================================
// 1. O'YIN KATALOGI (server — yagona haqiqat manbai)
// ===========================================================================

const WEAPONS = {
  rifle: { name: 'Plazma Avtomat', body: 32, legs: 18, mag: 30, reload: 2.0, rate: 0.12, auto: true, pellets: 1, range: 120, price: 0 },
  ak: { name: 'AK-47 Kiber', body: 38, legs: 21, mag: 30, reload: 2.3, rate: 0.14, auto: true, pellets: 1, range: 130, price: 450 },
  m4: { name: 'M4 Haydovchi', body: 30, legs: 17, mag: 30, reload: 2.1, rate: 0.11, auto: true, pellets: 1, range: 125, price: 400 },
  awp: { name: 'AWP Snayper', body: 90, legs: 49, mag: 5, reload: 3.2, rate: 1.3, auto: false, pellets: 1, range: 180, price: 900 },
  sniper: { name: 'Kvant Snayper', body: 75, legs: 41, mag: 8, reload: 2.6, rate: 0.7, auto: false, pellets: 1, range: 170, price: 700 },
  shotgun: { name: 'Yadro Sochma', body: 70, legs: 38, mag: 6, reload: 2.8, rate: 0.8, auto: false, pellets: 6, range: 45, price: 550 },
  smg: { name: 'MP5 Tezkor', body: 24, legs: 13, mag: 35, reload: 1.8, rate: 0.08, auto: true, pellets: 1, range: 90, price: 350 },
  pistol: { name: 'Glock Kiber', body: 26, legs: 14, mag: 17, reload: 1.5, rate: 0.28, auto: false, pellets: 1, range: 70, price: 0 },
  knife: { name: 'Kiber Pichoq', body: 55, legs: 30, mag: 1, reload: 0, rate: 0.55, auto: false, pellets: 1, range: 2.6, price: 0, melee: true }
};

const OUTFITS = {
  default: { name: 'Standart Zirh', price: 0 },
  neon_samurai: { name: 'Neon Samuray', price: 200 },
  solar_gold: { name: 'Quyosh Oltini', price: 350 },
  arctic_void: { name: 'Qutb Bo\u2018shlig\u2018i', price: 500 },
  shadow_ops: { name: 'Soya Operativ', price: 650 },
  magma_king: { name: 'Magma Qiroli', price: 800 }
};

const SKINS = {
  standard: { name: 'Standart Skin', price: 0 },
  hyper_crimson: { name: 'Qizil Alanga', price: 180 },
  cyber_emerald: { name: 'Zumrad Kiber', price: 300 },
  galaxy_pulse: { name: 'Galaktika Impuls', price: 450 },
  void_ice: { name: 'Muz Bo\u2018shlig\u2018i', price: 520 },
  golden_royal: { name: 'Oltin Qirollik', price: 700 }
};

const KNIFE_SKINS = {
  steel: { name: 'Po\u2018lat Pichoq', price: 0 },
  neon_edge: { name: 'Neon Tillo', price: 250 },
  dragon_glass: { name: 'Ajdaho Shishasi', price: 600 },
  toxic_blade: { name: 'Zaharli Tig\u2018', price: 420 }
};

const CASES = {
  bronze: {
    name: 'Bronza Keys',
    price: 300,
    pool: [
      { kind: 'coins', amount: 120, weight: 34, label: '120 tanga' },
      { kind: 'coins', amount: 250, weight: 24, label: '250 tanga' },
      { kind: 'skin', id: 'hyper_crimson', weight: 16, label: 'Skin: Qizil Alanga' },
      { kind: 'outfit', id: 'neon_samurai', weight: 12, label: 'Kiyim: Neon Samuray' },
      { kind: 'knifeSkin', id: 'neon_edge', weight: 9, label: 'Pichoq: Neon Tillo' },
      { kind: 'coins', amount: 700, weight: 5, label: '700 tanga' }
    ]
  },
  gold: {
    name: 'Oltin Keys',
    price: 800,
    pool: [
      { kind: 'coins', amount: 300, weight: 30, label: '300 tanga' },
      { kind: 'skin', id: 'cyber_emerald', weight: 20, label: 'Skin: Zumrad Kiber' },
      { kind: 'weapon', id: 'smg', weight: 14, label: 'Qurol: MP5 Tezkor' },
      { kind: 'weapon', id: 'ak', weight: 12, label: 'Qurol: AK-47 Kiber' },
      { kind: 'outfit', id: 'solar_gold', weight: 12, label: 'Kiyim: Quyosh Oltini' },
      { kind: 'knifeSkin', id: 'toxic_blade', weight: 8, label: 'Pichoq: Zaharli Tig\u2018' },
      { kind: 'weapon', id: 'awp', weight: 4, label: 'Qurol: AWP Snayper' }
    ]
  },
  elite: {
    name: 'Elita Keys',
    price: 1500,
    pool: [
      { kind: 'skin', id: 'galaxy_pulse', weight: 22, label: 'Skin: Galaktika Impuls' },
      { kind: 'weapon', id: 'sniper', weight: 18, label: 'Qurol: Kvant Snayper' },
      { kind: 'outfit', id: 'arctic_void', weight: 16, label: 'Kiyim: Qutb Bo\u2018shlig\u2018i' },
      { kind: 'weapon', id: 'shotgun', weight: 14, label: 'Qurol: Yadro Sochma' },
      { kind: 'knifeSkin', id: 'dragon_glass', weight: 12, label: 'Pichoq: Ajdaho Shishasi' },
      { kind: 'outfit', id: 'magma_king', weight: 10, label: 'Kiyim: Magma Qiroli' },
      { kind: 'skin', id: 'golden_royal', weight: 8, label: 'Skin: Oltin Qirollik' }
    ]
  }
};

const MODES = {
  '1v1': { name: '1 vs 1', maxPlayers: 2, teamSize: 1, targetScore: 10, duration: 240 },
  '2v2': { name: '2 vs 2', maxPlayers: 4, teamSize: 2, targetScore: 15, duration: 300 },
  coop4: { name: '4 kishi birga', maxPlayers: 4, teamSize: 4, targetScore: 30, duration: 360 },
  practice: { name: 'Mashq zonasi', maxPlayers: 1, teamSize: 1, targetScore: 0, duration: 0 }
};

const ZONES = ['erangel', 'miramar', 'vikendi', 'training'];
// Eski nomlar bilan yuborilgan so'rovlar ham ishlashi uchun moslashtirish.
const ZONE_ALIASES = { arena: 'erangel', desert: 'miramar', snow: 'vikendi' };
function normalizeZone(zone) {
  const key = String(zone || '').toLowerCase();
  const mapped = ZONE_ALIASES[key] || key;
  return ZONES.includes(mapped) ? mapped : 'erangel';
}

const START_COINS = 500;

// ===========================================================================
// 2. YORDAMCHI FUNKSIYALAR
// ===========================================================================

const now = () => Date.now();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const randomId = (n = 16) => crypto.randomBytes(n).toString('hex');
const cleanName = (v) => String(v == null ? '' : v).trim().slice(0, 18);
const cleanText = (v, max = 200) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function weightedPick(pool) {
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let roll = Math.random() * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) return entry;
  }
  return pool[pool.length - 1];
}

function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

// ===========================================================================
// 3. BAZA (JSON fayl + xotira)
// ===========================================================================

class Store {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.file = path.join(dataDir, 'db.json');
    this.data = {
      users: {},
      usernames: {},
      tokens: {},
      friendships: [],
      seq: 1
    };
    this.saveTimer = null;
    this.saving = null;
  }

  async load() {
    try {
      await fsp.mkdir(this.dataDir, { recursive: true });
      const raw = await fsp.readFile(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        this.data.users = parsed.users || {};
        this.data.usernames = parsed.usernames || {};
        this.data.tokens = parsed.tokens || {};
        this.data.friendships = Array.isArray(parsed.friendships) ? parsed.friendships : [];
        this.data.seq = Number(parsed.seq) || 1;
      }
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.error('[store] load failed, starting empty:', err.message);
      }
    }
    return this;
  }

  scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.save().catch((err) => console.error('[store] save failed:', err.message));
    }, 250);
  }

  async save() {
    if (this.saving) return this.saving;
    const payload = JSON.stringify(this.data);
    this.saving = fsp
      .mkdir(this.dataDir, { recursive: true })
      .then(() => fsp.writeFile(this.file, payload, 'utf8'))
      .catch((err) => console.error('[store] write failed:', err.message))
      .finally(() => {
        this.saving = null;
      });
    return this.saving;
  }

  nextId() {
    const id = `u${this.data.seq}`;
    this.data.seq += 1;
    return id;
  }
}

// ===========================================================================
// 4. SERVER
// ===========================================================================

function createGameServer(options = {}) {
  const dataDir = options.dataDir || DEFAULT_DATA_DIR;
  const ownerNames = new Set(
    String(options.ownerNames || process.env.OWNER_USERNAMES || process.env.OWNER_USERNAME || 'manshu')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const ownerCode = options.ownerCode ?? process.env.OWNER_CODE ?? '';
  const store = new Store(dataDir);
  const rooms = new Map();
  const online = new Map(); // userId -> Set(ws context)

  const isOwnerName = (username) => ownerNames.has(String(username || '').toLowerCase());

  // -------------------------------------------------------------------------
  // Foydalanuvchi modeli
  // -------------------------------------------------------------------------
  function publicUser(user) {
    const unlimited = Boolean(user.owner);
    return {
      id: user.id,
      username: user.username,
      owner: Boolean(user.owner),
      unlimited,
      coins: user.coins,
      kills: user.kills || 0,
      deaths: user.deaths || 0,
      wins: user.wins || 0,
      matches: user.matches || 0,
      level: 1 + Math.floor((user.kills || 0) / 10),
      inventory: {
        outfits: user.outfits || [],
        skins: user.skins || [],
        knifeSkins: user.knifeSkins || [],
        weapons: user.weapons || []
      },
      equipped: user.equipped || {},
      createdAt: user.createdAt
    };
  }

  function findByUsername(username) {
    const key = String(username || '').toLowerCase();
    const id = store.data.usernames[key];
    return id ? store.data.users[id] : null;
  }

  function authUser(req) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return null;
    const userId = store.data.tokens[token];
    if (!userId) return null;
    const user = store.data.users[userId];
    if (!user) return null;
    user.lastSeen = now();
    return user;
  }

  function chargeCoins(user, amount) {
    const cost = Math.max(0, Math.round(Number(amount) || 0));
    if (user.owner) return { ok: true, cost: 0 };
    if (user.coins < cost) return { ok: false, error: 'Tanga yetarli emas' };
    user.coins -= cost;
    store.scheduleSave();
    return { ok: true, cost };
  }

  function addCoins(user, amount) {
    if (user.owner) return;
    user.coins = Math.max(0, Math.round(user.coins + Number(amount || 0)));
    store.scheduleSave();
  }

  function grantItem(user, kind, id) {
    if (kind === 'outfit') {
      if (!user.outfits.includes(id)) user.outfits.push(id);
    } else if (kind === 'skin') {
      if (!user.skins.includes(id)) user.skins.push(id);
    } else if (kind === 'knifeSkin') {
      if (!user.knifeSkins.includes(id)) user.knifeSkins.push(id);
    } else if (kind === 'weapon') {
      if (!user.weapons.includes(id)) user.weapons.push(id);
    }
    store.scheduleSave();
  }

  function ownsItem(user, kind, id) {
    if (user.owner) return true;
    if (kind === 'outfit') return user.outfits.includes(id);
    if (kind === 'skin') return user.skins.includes(id);
    if (kind === 'knifeSkin') return user.knifeSkins.includes(id);
    if (kind === 'weapon') return user.weapons.includes(id);
    return false;
  }

  function takeItem(user, kind, id) {
    if (kind === 'outfit') user.outfits = user.outfits.filter((x) => x !== id);
    if (kind === 'skin') user.skins = user.skins.filter((x) => x !== id);
    if (kind === 'knifeSkin') user.knifeSkins = user.knifeSkins.filter((x) => x !== id);
    if (kind === 'weapon') user.weapons = user.weapons.filter((x) => x !== id);
    store.scheduleSave();
  }

  function friendshipBetween(aId, bId) {
    return store.data.friendships.find(
      (f) =>
        f.status === 'accepted' &&
        ((f.a === aId && f.b === bId) || (f.a === bId && f.b === aId))
    );
  }

  function friendIdsOf(userId) {
    return store.data.friendships
      .filter((f) => f.status === 'accepted' && (f.a === userId || f.b === userId))
      .map((f) => (f.a === userId ? f.b : f.a));
  }

  // -------------------------------------------------------------------------
  // HTTP yordamchilari
  // -------------------------------------------------------------------------
  function sendJson(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'content-length': Buffer.byteLength(body)
    });
    res.end(body);
  }

  function readJson(req, limit = 64 * 1024) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > limit) {
          reject(new Error('So\u2018rov juda katta'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        if (!chunks.length) return resolve({});
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (_) {
          reject(new Error('JSON noto\u2018g\u2018ri'));
        }
      });
      req.on('error', reject);
    });
  }

  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webmanifest': 'application/manifest+json'
  };

  async function serveStatic(req, res, urlPath) {
    let rel = urlPath === '/' ? GAME_FILE : decodeURIComponent(urlPath.replace(/^\/+/, ''));
    rel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
    const full = path.join(ROOT, rel);
    if (!full.startsWith(ROOT)) return sendJson(res, 403, { error: 'Taqiqlangan' });
    try {
      const stat = await fsp.stat(full);
      if (stat.isDirectory()) return sendJson(res, 404, { error: 'Topilmadi' });
      res.writeHead(200, {
        'content-type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
        'content-length': stat.size,
        'cache-control': rel === GAME_FILE ? 'no-cache' : 'public, max-age=300'
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(full).pipe(res);
    } catch (_) {
      sendJson(res, 404, { error: 'Topilmadi' });
    }
  }

  // -------------------------------------------------------------------------
  // Xona (room) modeli
  // -------------------------------------------------------------------------
  function roomPublic(room) {
    const members = [...room.members.values()].map((m) => ({
      id: m.id,
      username: m.username,
      owner: Boolean(m.owner),
      team: m.team,
      ready: m.ready,
      alive: m.alive,
      hp: Math.round(m.hp),
      maxHp: m.maxHp,
      kills: m.kills,
      deaths: m.deaths,
      weaponId: m.weaponId,
      crouch: Boolean(m.crouch),
      voice: Boolean(m.voice),
      isHost: room.hostId === m.id
    }));
    return {
      code: room.code,
      mode: room.mode,
      modeName: MODES[room.mode].name,
      zone: room.zone,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      requiresApproval: room.requiresApproval,
      state: room.state,
      teamSize: MODES[room.mode].teamSize,
      targetScore: MODES[room.mode].targetScore,
      duration: MODES[room.mode].duration,
      score: room.score,
      members,
      requests: [...room.requests.values()].map((r) => ({ id: r.id, username: r.username }))
    };
  }

  function sendTo(ctx, type, payload = {}) {
    if (!ctx || ctx.closed) return;
    try {
      ctx.send({ type, ...payload });
    } catch (err) {
      console.error('[send]', type, err.message);
    }
  }

  function broadcastRoom(room, type, payload = {}, skipId = null) {
    for (const member of room.members.values()) {
      if (skipId && member.id === skipId) continue;
      for (const ctx of online.get(member.id) || []) sendTo(ctx, type, payload);
    }
  }

  function sendToUser(userId, type, payload = {}) {
    for (const ctx of online.get(userId) || []) sendTo(ctx, type, payload);
  }

  function onlineFriendIds(userId) {
    return friendIdsOf(userId).filter((id) => online.has(id));
  }

  function friendsPayload(user) {
    const accepted = friendIdsOf(user.id).map((id) => store.data.users[id]).filter(Boolean);
    const incoming = store.data.friendships
      .filter((f) => f.status === 'pending' && f.to === user.id)
      .map((f) => store.data.users[f.from])
      .filter(Boolean);
    const outgoing = store.data.friendships
      .filter((f) => f.status === 'pending' && f.from === user.id)
      .map((f) => store.data.users[f.to])
      .filter(Boolean);
    const shape = (u) => ({
      id: u.id,
      username: u.username,
      owner: Boolean(u.owner),
      online: online.has(u.id),
      kills: u.kills || 0,
      level: 1 + Math.floor((u.kills || 0) / 10)
    });
    return {
      friends: accepted.map(shape),
      incoming: incoming.map(shape),
      outgoing: outgoing.map(shape)
    };
  }

  function spawnPointFor(room, member) {
    const index = [...room.members.values()].findIndex((m) => m.id === member.id);
    const spread = 74;
    if (room.mode === 'coop4' || room.mode === 'practice') {
      return { x: -spread + 6, z: 12 + (index % 4) * 4, yaw: Math.PI * 0.25 };
    }
    if (room.mode === '1v1') {
      return member.team === 'blue'
        ? { x: -spread + 8, z: 8, yaw: Math.PI * 0.5 }
        : { x: spread - 8, z: -8, yaw: -Math.PI * 0.5 };
    }
    return member.team === 'blue'
      ? { x: -spread + 8, z: 14 - (index % 2) * 6, yaw: Math.PI * 0.5 }
      : { x: spread - 8, z: -14 + (index % 2) * 6, yaw: -Math.PI * 0.5 };
  }

  function assignTeam(room) {
    if (room.mode === 'coop4' || room.mode === 'practice') return 'blue';
    const counts = { blue: 0, red: 0 };
    for (const m of room.members.values()) counts[m.team] = (counts[m.team] || 0) + 1;
    if (room.mode === '1v1') return counts.blue <= counts.red ? 'blue' : 'red';
    const size = MODES[room.mode].teamSize;
    if (counts.blue >= size) return 'red';
    if (counts.red >= size) return 'blue';
    return counts.blue <= counts.red ? 'blue' : 'red';
  }

  function createRoom(host, opts) {
    const mode = MODES[opts.mode] ? opts.mode : '1v1';
    const zone = normalizeZone(opts.zone);
    const code = roomCode();
    const room = {
      code,
      hostId: host.id,
      mode,
      zone,
      maxPlayers: MODES[mode].maxPlayers,
      requiresApproval: opts.requiresApproval !== false,
      state: 'lobby',
      members: new Map(),
      requests: new Map(),
      score: { blue: 0, red: 0 },
      startedAt: 0,
      endsAt: 0,
      botCount: clamp(Number(opts.botCount) || 0, 0, 4)
    };
    rooms.set(code, room);
    const member = makeMember(host, assignTeam(room), true);
    room.members.set(host.id, member);
    return room;
  }

  function makeMember(user, team, ready) {
    const spawn = { x: -68, z: 8, yaw: Math.PI * 0.5 };
    return {
      id: user.id,
      username: user.username,
      owner: Boolean(user.owner),
      team,
      ready: Boolean(ready),
      hp: 120,
      maxHp: 120,
      alive: true,
      kills: 0,
      deaths: 0,
      weaponId: user.equipped?.weaponId && WEAPONS[user.equipped.weaponId] ? user.equipped.weaponId : 'rifle',
      crouch: false,
      voice: false,
      x: spawn.x,
      y: 0,
      z: spawn.z,
      yaw: spawn.yaw,
      lastShot: 0,
      lastStateAt: 0
    };
  }

  function roomOf(ctx) {
    if (!ctx.roomCode) return null;
    return rooms.get(ctx.roomCode) || null;
  }

  function leaveRoom(ctx, reason = '') {
    const room = roomOf(ctx);
    if (!room) return;
    const member = room.members.get(ctx.userId);
    if (!member) {
      ctx.roomCode = null;
      return;
    }
    room.members.delete(ctx.userId);
    ctx.roomCode = null;

    if (room.members.size === 0) {
      rooms.delete(room.code);
      return;
    }
    if (room.hostId === ctx.userId) {
      room.hostId = [...room.members.keys()][0];
    }
    broadcastRoom(room, 'room:update', { room: roomPublic(room), notice: reason || `${member.username} xonadan chiqdi` });
  }

  function startMatch(room) {
    if (room.state === 'live') return;
    room.state = 'live';
    room.score = { blue: 0, red: 0 };
    room.startedAt = now();
    room.endsAt = MODES[room.mode].duration ? room.startedAt + MODES[room.mode].duration * 1000 : 0;

    for (const member of room.members.values()) {
      member.alive = true;
      member.hp = 120;
      member.maxHp = 120;
      member.kills = 0;
      member.deaths = 0;
      const spawn = spawnPointFor(room, member);
      member.x = spawn.x;
      member.z = spawn.z;
      member.yaw = spawn.yaw;
    }

    broadcastRoom(room, 'match:start', {
      room: roomPublic(room),
      serverTime: now(),
      spawns: [...room.members.values()].map((m) => ({
        id: m.id,
        team: m.team,
        x: m.x,
        z: m.z,
        yaw: m.yaw
      }))
    });
    broadcastRoom(room, 'room:update', { room: roomPublic(room) });
  }

  function damageMultiplier(zone) {
    if (zone === 'head') return 'lethal';
    if (zone === 'legs') return 0.55;
    return 1;
  }

  function applyServerDamage(room, shooter, victim, zone, weaponId) {
    const weapon = WEAPONS[weaponId];
    if (!weapon || !victim || !victim.alive) return null;
    if (victim.id === shooter.id) return null;
    if (victim.team === shooter.team && room.mode !== 'practice') return null;

    let dmg;
    const mult = damageMultiplier(zone);
    if (mult === 'lethal') dmg = victim.hp;
    else dmg = Math.max(1, Math.round(weapon.body * mult));

    victim.hp = Math.max(0, victim.hp - dmg);
    const died = victim.hp <= 0;

    const event = {
      targetId: victim.id,
      shooterId: shooter.id,
      zone,
      weaponId,
      damage: dmg,
      hp: Math.round(victim.hp),
      died
    };

    broadcastRoom(room, 'damage', event);

    if (died) {
      victim.alive = false;
      victim.deaths += 1;
      shooter.kills += 1;
      room.score[shooter.team] = (room.score[shooter.team] || 0) + 1;

      const shooterUser = store.data.users[shooter.id];
      const victimUser = store.data.users[victim.id];
      if (shooterUser) shooterUser.kills = (shooterUser.kills || 0) + 1;
      if (victimUser) victimUser.deaths = (victimUser.deaths || 0) + 1;
      store.scheduleSave();

      broadcastRoom(room, 'kill', {
        killerId: shooter.id,
        killerName: shooter.username,
        victimId: victim.id,
        victimName: victim.username,
        weaponId,
        zone,
        score: room.score
      });

      const target = MODES[room.mode].targetScore;
      if (target > 0 && (room.score[shooter.team] >= target)) {
        endMatch(room, shooter.team);
        return event;
      }

      setTimeout(() => {
        const liveRoom = rooms.get(room.code);
        if (!liveRoom || liveRoom.state !== 'live') return;
        const m = liveRoom.members.get(victim.id);
        if (!m) return;
        m.alive = true;
        m.hp = m.maxHp;
        const spawn = spawnPointFor(liveRoom, m);
        m.x = spawn.x;
        m.z = spawn.z;
        m.yaw = spawn.yaw;
        broadcastRoom(liveRoom, 'respawn', {
          id: m.id,
          x: m.x,
          z: m.z,
          yaw: m.yaw,
          hp: m.hp
        });
        broadcastRoom(liveRoom, 'room:update', { room: roomPublic(liveRoom) });
      }, 2000);
    }

    return event;
  }

  function endMatch(room, winnerTeam) {
    if (room.state === 'ended') return;
    room.state = 'ended';
    const winner = winnerTeam === 'draw' ? 'draw' : winnerTeam;
    const rewards = [];
    for (const member of room.members.values()) {
      const user = store.data.users[member.id];
      if (!user) continue;
      const won = winner !== 'draw' && member.team === winner;
      const amount = room.mode === 'practice' ? 0 : won ? 150 : 60;
      user.matches = (user.matches || 0) + 1;
      if (won) user.wins = (user.wins || 0) + 1;
      if (amount) addCoins(user, amount);
      rewards.push({ id: member.id, username: member.username, coins: amount, won });
    }
    store.scheduleSave();
    broadcastRoom(room, 'match:end', {
      winner,
      score: room.score,
      rewards,
      room: roomPublic(room)
    });
    for (const member of room.members.values()) {
      const user = store.data.users[member.id];
      if (user) sendToUser(member.id, 'economy:update', { coins: user.coins, unlimited: Boolean(user.owner) });
    }
    room.state = 'lobby';
    room.score = { blue: 0, red: 0 };
    for (const member of room.members.values()) {
      member.ready = false;
      member.alive = true;
      member.hp = member.maxHp;
    }
    broadcastRoom(room, 'room:update', { room: roomPublic(room) });
  }

  // -------------------------------------------------------------------------
  // HTTP marshrutlari
  // -------------------------------------------------------------------------
  async function handleApi(req, res, url) {
    const route = `${req.method} ${url.pathname}`;

    if (route === 'GET /api/health') {
      return sendJson(res, 200, { ok: true, rooms: rooms.size, online: online.size, uptime: process.uptime() });
    }

    // --- HTTP long-poll transport (WebSocket upgrade bo'lmagan hostlar uchun) ---
    if (route === 'POST /api/rt/open') {
      const body = await readJson(req);
      const uid = store.data.tokens[String(body.token || '')];
      const user = uid ? store.data.users[uid] : null;
      if (!user) return sendJson(res, 401, { error: 'Token yaroqsiz' });
      const session = rtOpen(user);
      return sendJson(res, 200, { sid: session.sid, online: online.size });
    }

    if (route === 'POST /api/rt/send') {
      const body = await readJson(req);
      const session = rtSessions.get(String(body.sid || ''));
      if (!session) return sendJson(res, 410, { error: 'Sessiya topilmadi' });
      session.lastSeen = now();
      const msg = body.msg;
      if (msg && typeof msg.type === 'string') {
        try {
          handleWs(session.ctx, msg);
        } catch (err) {
          console.error('[rt]', msg.type, err);
          sendTo(session.ctx, 'error', { error: 'Server xatosi' });
        }
      }
      return sendJson(res, 200, { ok: true });
    }

    if (route === 'GET /api/rt/poll') {
      const session = rtSessions.get(url.searchParams.get('sid') || '');
      if (!session) return sendJson(res, 410, { error: 'Sessiya topilmadi' });
      session.lastSeen = now();

      const flush = () => {
        if (res.writableEnded) return true;
        if (!session.queue.length) return false;
        const messages = session.queue.splice(0, session.queue.length);
        sendJson(res, 200, { messages });
        return true;
      };

      if (flush()) return;

      let finished = false;
      let timer = null;
      const wake = () => {
        if (finished) return;
        finished = true;
        if (timer) clearTimeout(timer);
        session.waiters.delete(wake);
        if (!flush()) sendJson(res, 200, { messages: [] });
      };
      session.waiters.add(wake);
      timer = setTimeout(wake, 20000);
      timer.unref?.();
      req.on('close', () => {
        finished = true;
        if (timer) clearTimeout(timer);
        session.waiters.delete(wake);
      });
      return;
    }

    if (route === 'POST /api/rt/close') {
      const body = await readJson(req);
      const session = rtSessions.get(String(body.sid || ''));
      if (session) rtClose(session);
      return sendJson(res, 200, { ok: true });
    }

    if (route === 'GET /api/catalog') {
      return sendJson(res, 200, {
        weapons: Object.fromEntries(Object.entries(WEAPONS).map(([id, w]) => [id, { id, ...w }])),
        outfits: Object.fromEntries(Object.entries(OUTFITS).map(([id, o]) => [id, { id, ...o }])),
        skins: Object.fromEntries(Object.entries(SKINS).map(([id, s]) => [id, { id, ...s }])),
        knifeSkins: Object.fromEntries(Object.entries(KNIFE_SKINS).map(([id, s]) => [id, { id, ...s }])),
        cases: Object.fromEntries(Object.entries(CASES).map(([id, c]) => [id, { id, name: c.name, price: c.price }])),
        modes: MODES,
        zones: ZONES
      });
    }

    if (route === 'POST /api/register') {
      const body = await readJson(req);
      const username = cleanName(body.username);
      const password = String(body.password || '');
      if (username.length < 3) return sendJson(res, 400, { error: 'Ism kamida 3 belgi bo\u2018lishi kerak' });
      if (!/^[A-Za-z0-9_.-]+$/.test(username)) return sendJson(res, 400, { error: 'Ismda faqat harf, raqam, _ . - ishlatiladi' });
      if (password.length < 4) return sendJson(res, 400, { error: 'Parol kamida 4 belgi bo\u2018lishi kerak' });
      if (findByUsername(username)) return sendJson(res, 409, { error: 'Bu ism band' });

      const owner = isOwnerName(username);
      if (owner && ownerCode && String(body.ownerCode || '') !== ownerCode) {
        return sendJson(res, 403, { error: 'Egasi kodi noto\u2018g\u2018ri' });
      }

      const salt = randomId(16);
      const id = store.nextId();
      const user = {
        id,
        username,
        salt,
        passHash: hashPassword(password, salt),
        owner,
        coins: START_COINS,
        kills: 0,
        deaths: 0,
        wins: 0,
        matches: 0,
        outfits: ['default'],
        skins: ['standard'],
        knifeSkins: ['steel'],
        weapons: ['rifle', 'pistol', 'knife'],
        equipped: {
          charId: 'vanguard',
          outfitId: 'default',
          weaponId: 'rifle',
          skinId: 'standard',
          knifeSkinId: 'steel'
        },
        createdAt: now(),
        lastSeen: now()
      };
      store.data.users[id] = user;
      store.data.usernames[username.toLowerCase()] = id;
      const token = randomId(24);
      store.data.tokens[token] = id;
      await store.save();
      return sendJson(res, 201, { token, user: publicUser(user) });
    }

    if (route === 'POST /api/login') {
      const body = await readJson(req);
      const user = findByUsername(cleanName(body.username));
      if (!user) return sendJson(res, 401, { error: 'Akkaunt topilmadi' });
      const hash = hashPassword(String(body.password || ''), user.salt);
      if (!safeEqual(hash, user.passHash)) return sendJson(res, 401, { error: 'Parol noto\u2018g\u2018ri' });
      const token = randomId(24);
      store.data.tokens[token] = user.id;
      await store.save();
      return sendJson(res, 200, { token, user: publicUser(user) });
    }

    if (route === 'POST /api/logout') {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : null;
      if (token) delete store.data.tokens[token];
      await store.save();
      return sendJson(res, 200, { ok: true });
    }

    const user = authUser(req);
    if (!user) return sendJson(res, 401, { error: 'Avtorizatsiya kerak' });

    if (route === 'GET /api/me') {
      return sendJson(res, 200, { user: publicUser(user) });
    }

    if (route === 'POST /api/profile/equip') {
      const body = await readJson(req);
      const eq = user.equipped || {};
      if (body.charId) eq.charId = cleanText(body.charId, 24);
      if (body.outfitId) {
        if (!ownsItem(user, 'outfit', body.outfitId)) return sendJson(res, 403, { error: 'Bu kiyim sizda yo\u2018q' });
        eq.outfitId = body.outfitId;
      }
      if (body.weaponId) {
        if (!WEAPONS[body.weaponId]) return sendJson(res, 400, { error: 'Bunday qurol yo\u2018q' });
        if (!ownsItem(user, 'weapon', body.weaponId)) return sendJson(res, 403, { error: 'Bu qurol sizda yo\u2018q' });
        eq.weaponId = body.weaponId;
      }
      if (body.skinId) {
        if (!ownsItem(user, 'skin', body.skinId)) return sendJson(res, 403, { error: 'Bu skin sizda yo\u2018q' });
        eq.skinId = body.skinId;
      }
      if (body.knifeSkinId) {
        if (!ownsItem(user, 'knifeSkin', body.knifeSkinId)) return sendJson(res, 403, { error: 'Bu pichoq skini sizda yo\u2018q' });
        eq.knifeSkinId = body.knifeSkinId;
      }
      user.equipped = eq;
      await store.save();
      return sendJson(res, 200, { user: publicUser(user) });
    }

    if (route === 'POST /api/shop/buy') {
      const body = await readJson(req);
      const id = String(body.itemId || '');
      const kind = String(body.kind || '');
      let price = null;
      if (kind === 'outfit' && OUTFITS[id]) price = OUTFITS[id].price;
      else if (kind === 'skin' && SKINS[id]) price = SKINS[id].price;
      else if (kind === 'knifeSkin' && KNIFE_SKINS[id]) price = KNIFE_SKINS[id].price;
      else if (kind === 'weapon' && WEAPONS[id]) price = WEAPONS[id].price;
      if (price === null) return sendJson(res, 400, { error: 'Buyum topilmadi' });
      if (ownsItem(user, kind, id)) return sendJson(res, 409, { error: 'Bu buyum sizda bor' });
      const paid = chargeCoins(user, price);
      if (!paid.ok) return sendJson(res, 402, { error: paid.error });
      grantItem(user, kind, id);
      await store.save();
      return sendJson(res, 200, { user: publicUser(user), bought: { kind, id }, spent: paid.cost });
    }

    if (route === 'POST /api/cases/open') {
      const body = await readJson(req);
      const caseDef = CASES[String(body.caseId || '')];
      if (!caseDef) return sendJson(res, 400, { error: 'Keys topilmadi' });
      const paid = chargeCoins(user, caseDef.price);
      if (!paid.ok) return sendJson(res, 402, { error: paid.error });
      const reward = weightedPick(caseDef.pool);
      let result;
      if (reward.kind === 'coins') {
        addCoins(user, reward.amount);
        result = { kind: 'coins', amount: reward.amount, label: `${reward.amount} tanga` };
      } else {
        grantItem(user, reward.kind, reward.id);
        result = { kind: reward.kind, id: reward.id, label: reward.label };
      }
      await store.save();
      return sendJson(res, 200, { reward: result, user: publicUser(user), spent: paid.cost });
    }

    if (route === 'GET /api/friends') {
      return sendJson(res, 200, friendsPayload(user));
    }

    if (route === 'POST /api/friends/request') {
      const body = await readJson(req);
      const target = findByUsername(cleanName(body.username));
      if (!target) return sendJson(res, 404, { error: 'O\u2018yinchi topilmadi' });
      if (target.id === user.id) return sendJson(res, 400, { error: 'O\u2018zingizga so\u2018rov yuborib bo\u2018lmaydi' });
      if (friendshipBetween(user.id, target.id)) return sendJson(res, 409, { error: 'Allaqachon do\u2018stlar' });
      const existing = store.data.friendships.find(
        (f) => f.status === 'pending' && f.from === user.id && f.to === target.id
      );
      if (existing) return sendJson(res, 409, { error: 'So\u2018rov allaqachon yuborilgan' });
      const reverse = store.data.friendships.find(
        (f) => f.status === 'pending' && f.from === target.id && f.to === user.id
      );
      if (reverse) {
        reverse.status = 'accepted';
        await store.save();
        sendToUser(target.id, 'friends:update', friendsPayload(target));
        sendToUser(user.id, 'friends:update', friendsPayload(user));
        return sendJson(res, 200, { ok: true, accepted: true });
      }
      store.data.friendships.push({ from: user.id, to: target.id, a: user.id, b: target.id, status: 'pending', at: now() });
      await store.save();
      sendToUser(target.id, 'friends:update', friendsPayload(target));
      sendToUser(target.id, 'friends:request', { from: user.username, fromId: user.id });
      return sendJson(res, 200, { ok: true });
    }

    if (route === 'POST /api/friends/accept') {
      const body = await readJson(req);
      const target = findByUsername(cleanName(body.username));
      if (!target) return sendJson(res, 404, { error: 'O\u2018yinchi topilmadi' });
      const reqEntry = store.data.friendships.find(
        (f) => f.status === 'pending' && f.from === target.id && f.to === user.id
      );
      if (!reqEntry) return sendJson(res, 404, { error: 'So\u2018rov topilmadi' });
      reqEntry.status = 'accepted';
      reqEntry.a = reqEntry.from;
      reqEntry.b = reqEntry.to;
      await store.save();
      sendToUser(target.id, 'friends:update', friendsPayload(target));
      return sendJson(res, 200, { ok: true, friends: friendsPayload(user) });
    }

    if (route === 'POST /api/friends/remove') {
      const body = await readJson(req);
      const target = findByUsername(cleanName(body.username));
      if (!target) return sendJson(res, 404, { error: 'O\u2018yinchi topilmadi' });
      store.data.friendships = store.data.friendships.filter(
        (f) => !((f.a === user.id && f.b === target.id) || (f.a === target.id && f.b === user.id) ||
          (f.from === user.id && f.to === target.id) || (f.from === target.id && f.to === user.id))
      );
      await store.save();
      sendToUser(target.id, 'friends:update', friendsPayload(target));
      return sendJson(res, 200, { ok: true, friends: friendsPayload(user) });
    }

    if (route === 'POST /api/friends/send') {
      const body = await readJson(req);
      const target = findByUsername(cleanName(body.username));
      if (!target) return sendJson(res, 404, { error: 'O\u2018yinchi topilmadi' });
      if (!friendshipBetween(user.id, target.id)) return sendJson(res, 403, { error: 'Faqat do\u2018stlarga yuborish mumkin' });
      const kind = String(body.kind || 'coins');

      if (kind === 'coins') {
        const amount = Math.round(Number(body.amount));
        if (!Number.isFinite(amount) || amount < 1) return sendJson(res, 400, { error: 'Summa noto\u2018g\u2018ri' });
        if (!user.owner && user.coins < amount) return sendJson(res, 402, { error: 'Tanga yetarli emas' });
        if (!user.owner) user.coins -= amount;
        addCoins(target, amount);
        await store.save();
        sendToUser(target.id, 'gift', { from: user.username, kind: 'coins', amount });
        sendToUser(target.id, 'economy:update', { coins: target.coins, unlimited: Boolean(target.owner) });
        return sendJson(res, 200, {
          ok: true,
          sent: { kind, amount },
          user: publicUser(user),
          target: publicUser(target)
        });
      }

      const itemKind = String(body.itemKind || '');
      const itemId = String(body.itemId || '');
      const valid =
        (itemKind === 'outfit' && OUTFITS[itemId]) ||
        (itemKind === 'skin' && SKINS[itemId]) ||
        (itemKind === 'knifeSkin' && KNIFE_SKINS[itemId]) ||
        (itemKind === 'weapon' && WEAPONS[itemId]);
      if (!valid) return sendJson(res, 400, { error: 'Sovg\u2018a buyumi topilmadi' });
      if (!user.owner && !ownsItem(user, itemKind, itemId)) return sendJson(res, 403, { error: 'Bu buyum sizda yo\u2018q' });
      grantItem(target, itemKind, itemId);
      if (!user.owner) takeItem(user, itemKind, itemId);
      await store.save();
      sendToUser(target.id, 'gift', { from: user.username, kind: itemKind, itemId });
      return sendJson(res, 200, {
        ok: true,
        sent: { kind: itemKind, itemId },
        user: publicUser(user),
        target: publicUser(target)
      });
    }

    if (route === 'GET /api/leaderboard') {
      const list = Object.values(store.data.users)
        .map((u) => ({
          username: u.username,
          kills: u.kills || 0,
          wins: u.wins || 0,
          level: 1 + Math.floor((u.kills || 0) / 10),
          owner: Boolean(u.owner)
        }))
        .sort((a, b) => b.kills - a.kills)
        .slice(0, 20);
      return sendJson(res, 200, { leaderboard: list });
    }

    return sendJson(res, 404, { error: 'Marshrut topilmadi' });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Ruxsat yo\u2018q' });
      return await serveStatic(req, res, url.pathname);
    } catch (err) {
      console.error('[http]', err);
      if (!res.headersSent) sendJson(res, 500, { error: 'Server xatosi' });
      else res.end();
    }
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    let token = null;
    try {
      const url = new URL(req.url, 'http://localhost');
      token = url.searchParams.get('token');
    } catch (_) {}
    const userId = token ? store.data.tokens[token] : null;
    const user = userId ? store.data.users[userId] : null;
    if (!user) {
      ws.send(JSON.stringify({ type: 'auth:error', error: 'Token yaroqsiz' }));
      ws.close();
      return;
    }

    const ctx = createClient(user, (payload) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(payload));
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch (_) {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      try {
        handleWs(ctx, msg);
      } catch (err) {
        console.error('[ws]', msg.type, err);
        sendTo(ctx, 'error', { error: 'Server xatosi' });
      }
    });

    ws.on('close', () => destroyClient(ctx));
    ws.on('error', () => destroyClient(ctx));
  });

  // ---------------------------------------------------------------------
  // HTTP long-poll transport. Ba'zi hosting proksilari WebSocket upgrade
  // so'rovini ilovaga o'tkazmaydi; shu sababli bir xil xabar protokoli
  // HTTP orqali ham ishlaydi va mijoz o'zi mos transportni tanlaydi.
  // ---------------------------------------------------------------------
  const rtSessions = new Map(); // sid -> { queue, waiters, lastSeen, ctx }

  function createClient(user, send) {
    const ctx = { userId: user.id, roomCode: null, send, closed: false };
    if (!online.has(user.id)) online.set(user.id, new Set());
    online.get(user.id).add(ctx);
    user.lastSeen = now();
    sendTo(ctx, 'welcome', {
      user: publicUser(user),
      online: online.size,
      modes: MODES,
      zones: ZONES
    });
    broadcastPresence();
    return ctx;
  }

  function destroyClient(ctx) {
    if (!ctx || ctx.closed) return;
    ctx.closed = true;
    const set = online.get(ctx.userId);
    if (set) {
      set.delete(ctx);
      if (!set.size) online.delete(ctx.userId);
    }
    const user = store.data.users[ctx.userId];
    leaveRoom(ctx, `${user ? user.username : 'O\u2018yinchi'} aloqadan uzildi`);
    broadcastPresence();
  }

  function rtWake(session) {
    for (const wake of [...session.waiters]) {
      try { wake(); } catch (_) {}
    }
    session.waiters.clear();
  }

  function rtOpen(user) {
    const session = { sid: randomId(20), queue: [], waiters: new Set(), lastSeen: now(), ctx: null };
    session.ctx = createClient(user, (payload) => {
      session.queue.push(payload);
      if (session.queue.length > 600) session.queue.splice(0, session.queue.length - 600);
      rtWake(session);
    });
    rtSessions.set(session.sid, session);
    return session;
  }

  function rtClose(session) {
    if (!session) return;
    destroyClient(session.ctx);
    rtSessions.delete(session.sid);
    rtWake(session);
  }

  const rtTicker = setInterval(() => {
    const t = now();
    for (const session of [...rtSessions.values()]) {
      if (t - session.lastSeen > 45000) rtClose(session);
    }
  }, 5000);
  rtTicker.unref?.();

  function broadcastPresence() {
    const payload = { online: online.size };
    for (const list of online.values()) {
      for (const ctx of list) sendTo(ctx, 'presence', payload);
    }
  }

  function handleWs(ctx, msg) {
    const user = store.data.users[ctx.userId];
    if (!user) return;

    switch (msg.type) {
      case 'ping':
        return sendTo(ctx, 'pong', { t: msg.t });

      case 'rooms:list': {
        const list = [...rooms.values()]
          .filter((r) => r.state === 'lobby')
          .map((r) => ({
            code: r.code,
            mode: r.mode,
            modeName: MODES[r.mode].name,
            zone: r.zone,
            players: r.members.size,
            maxPlayers: r.maxPlayers,
            host: store.data.users[r.hostId]?.username || '?',
            requiresApproval: r.requiresApproval
          }));
        return sendTo(ctx, 'rooms:list', { rooms: list });
      }

      case 'room:create': {
        leaveRoom(ctx);
        const room = createRoom(user, {
          mode: msg.mode,
          zone: msg.zone,
          requiresApproval: msg.requiresApproval,
          botCount: msg.botCount
        });
        ctx.roomCode = room.code;
        sendTo(ctx, 'room:update', { room: roomPublic(room), notice: `Xona yaratildi: ${room.code}` });
        return;
      }

      case 'room:join': {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) return sendTo(ctx, 'error', { error: 'Xona topilmadi' });
        if (room.state !== 'lobby') return sendTo(ctx, 'error', { error: 'Jang allaqachon boshlangan' });
        if (room.members.size >= room.maxPlayers) return sendTo(ctx, 'error', { error: 'Xona to\u2018la' });
        if (room.members.has(user.id)) {
          ctx.roomCode = code;
          return sendTo(ctx, 'room:update', { room: roomPublic(room) });
        }
        if (room.requiresApproval && room.hostId !== user.id) {
          room.requests.set(user.id, { id: user.id, username: user.username });
          sendToUser(room.hostId, 'room:request', {
            roomCode: room.code,
            from: user.username,
            fromId: user.id
          });
          broadcastRoom(room, 'room:update', { room: roomPublic(room) });
          return sendTo(ctx, 'notice', { message: 'So\u2018rovnoma yuborildi. Host tasdiqlashini kuting.' });
        }
        leaveRoom(ctx);
        const member = makeMember(user, assignTeam(room), false);
        room.members.set(user.id, member);
        ctx.roomCode = room.code;
        broadcastRoom(room, 'room:update', { room: roomPublic(room), notice: `${user.username} qo\u2018shildi` });
        return;
      }

      case 'room:approve': {
        const room = roomOf(ctx);
        if (!room || room.hostId !== user.id) return sendTo(ctx, 'error', { error: 'Faqat host tasdiqlaydi' });
        const requestId = String(msg.playerId || '');
        const pending = room.requests.get(requestId);
        if (!pending) return sendTo(ctx, 'error', { error: 'So\u2018rov topilmadi' });
        if (room.members.size >= room.maxPlayers) return sendTo(ctx, 'error', { error: 'Xona to\u2018la' });
        room.requests.delete(requestId);
        const targetUser = store.data.users[requestId];
        if (!targetUser) return;
        const member = makeMember(targetUser, assignTeam(room), false);
        room.members.set(targetUser.id, member);
        for (const targetCtx of online.get(targetUser.id) || []) {
          if (targetCtx.roomCode && targetCtx.roomCode !== room.code) leaveRoom(targetCtx);
          targetCtx.roomCode = room.code;
          sendTo(targetCtx, 'room:update', { room: roomPublic(room), notice: 'Host sizni qabul qildi!' });
        }
        broadcastRoom(room, 'room:update', { room: roomPublic(room), notice: `${targetUser.username} qabul qilindi` });
        return;
      }

      case 'room:reject': {
        const room = roomOf(ctx);
        if (!room || room.hostId !== user.id) return;
        const requestId = String(msg.playerId || '');
        room.requests.delete(requestId);
        sendToUser(requestId, 'notice', { message: 'Host so\u2018rovnomani rad etdi' });
        broadcastRoom(room, 'room:update', { room: roomPublic(room) });
        return;
      }

      case 'room:leave':
        leaveRoom(ctx, `${user.username} xonadan chiqdi`);
        return sendTo(ctx, 'room:left', {});

      case 'room:ready': {
        const room = roomOf(ctx);
        if (!room) return;
        const member = room.members.get(user.id);
        if (!member) return;
        member.ready = Boolean(msg.ready);
        broadcastRoom(room, 'room:update', { room: roomPublic(room) });
        const allReady = [...room.members.values()].every((m) => m.ready || room.hostId === m.id);
        if (allReady && room.members.size >= (room.mode === 'practice' ? 1 : 2) && room.hostId === user.id) {
          startMatch(room);
        }
        return;
      }

      case 'room:start': {
        const room = roomOf(ctx);
        if (!room) return;
        if (room.hostId !== user.id) return sendTo(ctx, 'error', { error: 'Faqat host boshlaydi' });
        if (room.members.size < (room.mode === 'practice' ? 1 : 2)) {
          return sendTo(ctx, 'error', { error: 'Kamida 2 o\u2018yinchi kerak' });
        }
        startMatch(room);
        return;
      }

      case 'room:invite': {
        const room = roomOf(ctx);
        if (!room) return sendTo(ctx, 'error', { error: 'Avval xona yarating' });
        const target = findByUsername(cleanName(msg.username));
        if (!target) return sendTo(ctx, 'error', { error: 'O\u2018yinchi topilmadi' });
        if (!friendshipBetween(user.id, target.id)) return sendTo(ctx, 'error', { error: 'Faqat do\u2018stni taklif qilish mumkin' });
        sendToUser(target.id, 'room:invite', {
          roomCode: room.code,
          from: user.username,
          mode: room.mode,
          modeName: MODES[room.mode].name,
          zone: room.zone
        });
        return sendTo(ctx, 'notice', { message: `${target.username} ga taklif yuborildi` });
      }

      case 'state': {
        const room = roomOf(ctx);
        if (!room || room.state !== 'live') return;
        const member = room.members.get(user.id);
        if (!member || !member.alive) return;
        const t = now();
        if (t - member.lastStateAt < 25) return;
        member.lastStateAt = t;
        member.x = clamp(Number(msg.x) || 0, -90, 90);
        member.y = clamp(Number(msg.y) || 0, 0, 20);
        member.z = clamp(Number(msg.z) || 0, -90, 90);
        member.yaw = Number(msg.yaw) || 0;
        member.crouch = Boolean(msg.crouch);
        if (msg.weaponId && WEAPONS[msg.weaponId]) member.weaponId = msg.weaponId;
        broadcastRoom(room, 'state', {
          players: [...room.members.values()].map((m) => ({
            id: m.id,
            x: m.x,
            y: m.y,
            z: m.z,
            yaw: m.yaw,
            crouch: m.crouch,
            weaponId: m.weaponId,
            hp: Math.round(m.hp),
            alive: m.alive,
            team: m.team
          }))
        }, user.id);
        return;
      }

      case 'shot': {
        const room = roomOf(ctx);
        if (!room || room.state !== 'live') return;
        const shooter = room.members.get(user.id);
        if (!shooter || !shooter.alive) return;
        const weaponId = String(msg.weaponId || shooter.weaponId);
        const weapon = WEAPONS[weaponId];
        if (!weapon) return;
        const t = now();
        const cooldown = weapon.melee ? 400 : weapon.rate * 1000 * 0.7;
        if (t - shooter.lastShot < cooldown) return;
        shooter.lastShot = t;
        shooter.weaponId = weaponId;

        const hits = Array.isArray(msg.hits) ? msg.hits.slice(0, weapon.pellets + 2) : [];
        broadcastRoom(room, 'shotfx', {
          shooterId: user.id,
          weaponId,
          origin: msg.origin,
          dir: msg.dir,
          hits: hits.map((h) => ({ id: h.id, zone: h.zone }))
        }, user.id);

        for (const hit of hits) {
          const victim = room.members.get(String(hit.id));
          if (!victim) continue;
          const dist = Math.hypot(victim.x - shooter.x, victim.z - shooter.z);
          if (dist > weapon.range + 4) continue;
          const zone = ['head', 'body', 'legs'].includes(hit.zone) ? hit.zone : 'body';
          applyServerDamage(room, shooter, victim, zone, weaponId);
          if (room.state !== 'live') break;
        }
        return;
      }

      case 'chat': {
        const text = cleanText(msg.text, 240);
        if (!text) return;
        const payload = { from: user.username, fromId: user.id, text, ts: now() };
        const room = roomOf(ctx);
        if (msg.scope === 'lobby' || !room) {
          for (const list of online.values()) {
            for (const other of list) sendTo(other, 'chat', { ...payload, scope: 'lobby' });
          }
          return;
        }
        broadcastRoom(room, 'chat', { ...payload, scope: 'room' });
        return;
      }

      case 'voice:join': {
        const room = roomOf(ctx);
        if (!room) return;
        const member = room.members.get(user.id);
        if (!member) return;
        member.voice = msg.on !== false;
        broadcastRoom(room, 'voice:peers', {
          peers: [...room.members.values()]
            .filter((m) => m.voice && m.id !== user.id)
            .map((m) => ({ id: m.id, username: m.username }))
        });
        broadcastRoom(room, 'voice:peer-joined', { id: user.id, username: user.username, on: member.voice });
        broadcastRoom(room, 'room:update', { room: roomPublic(room) });
        return;
      }

      case 'voice:signal': {
        const room = roomOf(ctx);
        if (!room) return;
        const targetId = String(msg.to || '');
        if (!room.members.has(targetId)) return;
        sendToUser(targetId, 'voice:signal', { from: user.id, fromName: user.username, data: msg.data });
        return;
      }

      case 'voice:leave': {
        const room = roomOf(ctx);
        if (!room) return;
        const member = room.members.get(user.id);
        if (member) member.voice = false;
        broadcastRoom(room, 'voice:peer-left', { id: user.id });
        broadcastRoom(room, 'room:update', { room: roomPublic(room) });
        return;
      }

      default:
        return;
    }
  }

  // Vaqt tugashi va davriy yangilanish
  const ticker = setInterval(() => {
    const t = now();
    for (const room of rooms.values()) {
      if (room.state === 'live' && room.endsAt && t >= room.endsAt) {
        const blue = room.score.blue || 0;
        const red = room.score.red || 0;
        endMatch(room, blue === red ? 'draw' : blue > red ? 'blue' : 'red');
      }
    }
  }, 1000);
  ticker.unref?.();

  async function close() {
    clearInterval(ticker);
    clearInterval(rtTicker);
    for (const session of [...rtSessions.values()]) rtClose(session);
    for (const client of wss.clients) {
      try {
        client.terminate();
      } catch (_) {}
    }
    await new Promise((resolve) => wss.close(() => resolve()));
    await new Promise((resolve) => server.close(() => resolve()));
    await store.save();
  }

  return { server, wss, store, rooms, online, close, ready: store.load() };
}

module.exports = { createGameServer, WEAPONS, OUTFITS, SKINS, KNIFE_SKINS, CASES, MODES, ZONES };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const app = createGameServer();
  app.ready
    .then(() => {
      app.server.listen(port, '0.0.0.0', () => {
        console.log(`NEON CORE ULTRA 3D server: http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Server start failed:', err);
      process.exit(1);
    });
}
