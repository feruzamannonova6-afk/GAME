/* NEON CORE ULTRA 3D — 3D dvijok.
 * Xarita, qurollar, tana qismlari zarari, botlar, mobil boshqaruv va online sinxronizatsiya.
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) {
    document.body.insertAdjacentHTML('beforeend',
      '<div style="position:fixed;inset:0;display:grid;place-items:center;background:#050b14;color:#e6f4ff;font:16px sans-serif;padding:30px;text-align:center;z-index:99">3D dvigatel yuklanmadi.<br>Internet aloqasini tekshirib, sahifani yangilang.</div>');
    return;
  }

  // =======================================================================
  // 1. KATALOG
  // =======================================================================
  const WEAPONS = {
    rifle: { name: 'Plazma Avtomat', body: 34, legs: 19, mag: 30, reserve: 150, reload: 2.0, rate: 0.115, auto: true, pellets: 1, range: 120, spread: 0.011, recoil: 0.008, scope: false, slot: 'primary', color: 0x1f3b4d },
    ak: { name: 'AK-47 Kiber', body: 38, legs: 21, mag: 30, reserve: 120, reload: 2.3, rate: 0.135, auto: true, pellets: 1, range: 130, spread: 0.014, recoil: 0.012, scope: false, slot: 'primary', color: 0x3b2418 },
    m4: { name: 'M4 Haydovchi', body: 30, legs: 17, mag: 30, reserve: 150, reload: 2.1, rate: 0.105, auto: true, pellets: 1, range: 125, spread: 0.009, recoil: 0.008, scope: false, slot: 'primary', color: 0x22303a },
    awp: { name: 'AWP Snayper', body: 90, legs: 49, mag: 5, reserve: 25, reload: 3.2, rate: 1.35, auto: false, pellets: 1, range: 220, spread: 0.0015, recoil: 0.05, scope: true, zoom: 3, slot: 'primary', color: 0x123d2a },
    sniper: { name: 'Kvant Snayper', body: 75, legs: 41, mag: 8, reserve: 40, reload: 2.6, rate: 0.7, auto: false, pellets: 1, range: 190, spread: 0.002, recoil: 0.035, scope: true, zoom: 2.4, slot: 'primary', color: 0x1b2a45 },
    shotgun: { name: 'Yadro Sochma', body: 18, legs: 10, mag: 6, reserve: 36, reload: 2.8, rate: 0.85, auto: false, pellets: 7, range: 42, spread: 0.055, recoil: 0.03, scope: false, slot: 'primary', color: 0x3d2a12 },
    smg: { name: 'MP5 Tezkor', body: 22, legs: 12, mag: 35, reserve: 180, reload: 1.8, rate: 0.075, auto: true, pellets: 1, range: 90, spread: 0.013, recoil: 0.006, scope: false, slot: 'primary', color: 0x26262e },
    pistol: { name: 'Glock Kiber', body: 26, legs: 14, mag: 17, reserve: 90, reload: 1.5, rate: 0.28, auto: false, pellets: 1, range: 70, spread: 0.012, recoil: 0.014, scope: false, slot: 'secondary', color: 0x2a2f36 },
    knife: { name: 'Kiber Pichoq', body: 55, legs: 30, mag: 1, reserve: 0, reload: 0, rate: 0.5, auto: false, pellets: 1, range: 2.6, spread: 0, recoil: 0.01, scope: false, melee: true, slot: 'melee', color: 0x8899aa }
  };

  const SKIN_COLORS = {
    standard: { main: 0x1f3b4d, accent: 0x22d3ee },
    hyper_crimson: { main: 0x7f1d2d, accent: 0xfb7185 },
    cyber_emerald: { main: 0x064e3b, accent: 0x34d399 },
    galaxy_pulse: { main: 0x3b1d6e, accent: 0xc084fc },
    void_ice: { main: 0x1e3a5f, accent: 0x7dd3fc },
    golden_royal: { main: 0x6b4a09, accent: 0xfbbf24 }
  };

  const KNIFE_COLORS = {
    steel: 0xcbd5e1, neon_edge: 0x22d3ee, dragon_glass: 0xf472b6, toxic_blade: 0x84cc16
  };

  const OUTFIT_COLORS = {
    default: { torso: 0x27405c, legs: 0x1b2b3d, head: 0xd8b08a, accent: 0x22d3ee },
    neon_samurai: { torso: 0x4c1d95, legs: 0x2e1065, head: 0xe9c9a4, accent: 0xa78bfa },
    solar_gold: { torso: 0x8a5b0b, legs: 0x5c3d05, head: 0xe0b184, accent: 0xfbbf24 },
    arctic_void: { torso: 0xc7d7e4, legs: 0x9fb3c8, head: 0xe8c7a8, accent: 0x7dd3fc },
    shadow_ops: { torso: 0x14181f, legs: 0x0b0f14, head: 0x2b2f36, accent: 0xef4444 },
    magma_king: { torso: 0x7c2d12, legs: 0x431407, head: 0xd9a066, accent: 0xfb923c }
  };

  // =======================================================================
  // 2. YORDAMCHI
  // =======================================================================
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function angleLerp(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const $ = (id) => document.getElementById(id);

  // =======================================================================
  // 3. ZONALAR (PUBG uslubida)
  // =======================================================================
  const ZONE_DEFS = {
    erangel: {
      name: 'Erangel', seed: 20240117, sky: 0x8fb9dd, fog: 0x9dc0d8, fogNear: 70, fogFar: 250,
      ground: 0x4c6b3f, road: 0x35322b, wall: 0x6b6a5c, trim: 0x22d3ee,
      districts: [
        { name: 'Pochinki', x: -42, z: -32, r: 26 },
        { name: 'Maktab', x: 36, z: -48, r: 21 },
        { name: 'Harbiy Baza', x: 50, z: 34, r: 25 },
        { name: 'Rozhok', x: -54, z: 42, r: 20 },
        { name: 'Sohil', x: 4, z: 72, r: 19 }
      ]
    },
    miramar: {
      name: 'Miramar', seed: 771203, sky: 0xe3c9a1, fog: 0xdcc39a, fogNear: 60, fogFar: 240,
      ground: 0xb99a63, road: 0x4a4038, wall: 0xb08a5e, trim: 0xfbbf24,
      districts: [
        { name: 'Pecado', x: -38, z: -36, r: 24 },
        { name: 'Hacienda', x: 42, z: -40, r: 22 },
        { name: 'Prison', x: 46, z: 40, r: 23 },
        { name: 'Valle', x: -50, z: 38, r: 21 },
        { name: 'Puerto', x: 6, z: 74, r: 18 }
      ]
    },
    vikendi: {
      name: 'Vikendi', seed: 990321, sky: 0xdceaf5, fog: 0xdbe9f2, fogNear: 55, fogFar: 220,
      ground: 0xd8e6ee, road: 0x6f7a83, wall: 0x9fb3c8, trim: 0x7dd3fc,
      districts: [
        { name: 'Qal\u2018a', x: -40, z: -34, r: 24 },
        { name: 'Dino Park', x: 40, z: -44, r: 22 },
        { name: 'Ko\u2018mir Kon', x: 48, z: 38, r: 22 },
        { name: 'Qishloq', x: -48, z: 40, r: 20 },
        { name: 'Muz Ko\u2018li', x: 2, z: 70, r: 18 }
      ]
    },
    training: {
      name: 'Mashq zonasi', seed: 424242, sky: 0x0d2033, fog: 0x0d2033, fogNear: 40, fogFar: 200,
      ground: 0x2a3b4d, road: 0x1a2634, wall: 0x33475c, trim: 0x22d3ee,
      districts: [{ name: 'Otish maydoni', x: 0, z: 0, r: 40 }]
    }
  };

  const BOT_NAMES = ['Sniper_Wolf', 'Neon_Fox', 'Kiber_Qoplon', 'Shadow_Ali', 'Storm_Zed', 'Pixel_Bek', 'Titan_Ru', 'Ghost_Nod'];

  // =======================================================================
  // 4. HOLAT
  // =======================================================================
  const S = {
    renderer: null, scene: null, camera: null, world: null, raycaster: new T.Raycaster(),
    clock: 0, running: false, mode: 'offline', zone: 'erangel', zoneDef: null,
    aabbs: [], blockers: [], hitTargets: [], tracers: [], effects: [],
    fighters: new Map(), remotes: new Map(), bots: [], targets: [],
    keys: Object.create(null), touch: false, locked: false, dragging: false,
    score: { blue: 0, red: 0 }, timeLeft: 300, targetScore: 20, trainingHits: 0, trainingStreak: 0,
    online: null, lastNetSend: 0, lastHud: 0, lastMap: 0, recoil: 0, bob: 0,
    aimAmount: 0, firing: false, aimHold: false, switchUntil: 0,
    local: null, matchEnded: false, botSeq: 0, loadout: null, user: null,
    viewmodel: null, muzzle: null, listeners: new Map(), respawnIn: 0, hitmarkerTimer: 0
  };

  const local = {
    id: 'local', name: 'Siz', team: 'blue', isLocal: true,
    hp: 100, maxHp: 100, alive: true, kills: 0, deaths: 0,
    pos: new T.Vector3(0, 0, 0), vel: new T.Vector3(), yaw: 0, pitch: 0,
    crouch: false, vy: 0, onGround: true, weaponId: 'rifle',
    ammo: {}, reloading: false, reloadEnd: 0, lastShot: 0, aiming: false,
    avatar: null, hitboxes: []
  };

  function emit(type, payload) {
    const set = S.listeners.get(type);
    if (set) for (const fn of [...set]) {
      try { fn(payload); } catch (e) { console.error('[game]', type, e); }
    }
  }

  // =======================================================================
  // 5. AUDIO (juda yengil sintez)
  // =======================================================================
  let actx = null;
  function sfx(kind) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.connect(g); g.connect(actx.destination);
      if (kind === 'shot') { o.type = 'square'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.08); g.gain.setValueAtTime(0.08, t); }
      else if (kind === 'hit') { o.type = 'triangle'; o.frequency.setValueAtTime(900, t); g.gain.setValueAtTime(0.05, t); }
      else if (kind === 'kill') { o.type = 'sawtooth'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.18); g.gain.setValueAtTime(0.07, t); }
      else if (kind === 'reload') { o.type = 'sine'; o.frequency.setValueAtTime(240, t); g.gain.setValueAtTime(0.04, t); }
      else { o.type = 'sine'; o.frequency.setValueAtTime(400, t); g.gain.setValueAtTime(0.04, t); }
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.start(t); o.stop(t + 0.24);
    } catch (_) {}
  }

  // =======================================================================
  // 6. DUNYO QURILISHI
  // =======================================================================
  function groundTexture(colorHex, seed) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const base = new T.Color(colorHex);
    ctx.fillStyle = '#' + base.getHexString();
    ctx.fillRect(0, 0, 128, 128);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 1600; i++) {
      const col = base.clone().offsetHSL(0, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.22);
      ctx.fillStyle = '#' + col.getHexString();
      ctx.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 2.4, 1 + rnd() * 2.4);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(30, 30);
    return tex;
  }

  function addBox(opts) {
    const { x, z, w, h, d, color, y = 0, collide = true, blocker = true, emissive = 0x000000, opacity = 1 } = opts;
    const mat = new T.MeshStandardMaterial({
      color, roughness: 0.72, metalness: 0.18,
      emissive: new T.Color(emissive), emissiveIntensity: emissive ? 0.35 : 0,
      transparent: opacity < 1, opacity
    });
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    S.world.add(mesh);
    if (blocker) S.blockers.push(mesh);
    if (collide) S.aabbs.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: y + h });
    return mesh;
  }

  function addHouse(cx, cz, w, d, h, wallColor, trimColor) {
    const t = 0.4;
    addBox({ x: cx, z: cz - d / 2 + t / 2, w, d: t, h, color: wallColor });
    const door = 2.4;
    const seg = (w - door) / 2;
    addBox({ x: cx - (door / 2 + seg / 2), z: cz + d / 2 - t / 2, w: seg, d: t, h, color: wallColor });
    addBox({ x: cx + (door / 2 + seg / 2), z: cz + d / 2 - t / 2, w: seg, d: t, h, color: wallColor });
    addBox({ x: cx - w / 2 + t / 2, z: cz, w: t, d: d - 2 * t, h, color: wallColor });
    addBox({ x: cx + w / 2 - t / 2, z: cz, w: t, d: d - 2 * t, h, color: wallColor });
    addBox({ x: cx, z: cz, w: w + 0.5, d: d + 0.5, h: 0.3, y: h, color: 0x1b2733, collide: false, emissive: trimColor });
    addBox({ x: cx - w / 2 + 0.3, z: cz + d / 2 - 0.3, w: 0.35, d: 0.35, h: h + 0.4, y: 0, color: trimColor, collide: false, emissive: trimColor, opacity: 0.85 });
  }

  function addContainer(x, z, w, d, h, color, trim) {
    const mesh = addBox({ x, z, w, d, h, color });
    addBox({ x, z, w: w + 0.12, d: d + 0.12, h: 0.16, y: h, color: trim, collide: false, emissive: trim });
    return mesh;
  }

  function addTree(x, z, scale, rnd) {
    const trunkH = 2.4 * scale;
    const trunk = new T.Mesh(new T.CylinderGeometry(0.22 * scale, 0.3 * scale, trunkH, 6),
      new T.MeshStandardMaterial({ color: 0x4a3624, roughness: 0.9 }));
    trunk.position.set(x, trunkH / 2, z);
    S.world.add(trunk);
    S.blockers.push(trunk);
    S.aabbs.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, h: trunkH });

    const leafColor = new T.Color(S.zoneDef ? S.zoneDef.ground : 0x3f6b3a).offsetHSL(0, 0.1, -0.06).getHex();
    const foliage = new T.Mesh(new T.SphereGeometry(1.7 * scale, 7, 6),
      new T.MeshStandardMaterial({ color: leafColor, roughness: 0.95 }));
    foliage.position.set(x, trunkH + 1.1 * scale, z);
    foliage.scale.y = 1.25;
    S.world.add(foliage);
    S.blockers.push(foliage);
  }

  function addRock(x, z, scale) {
    const rock = new T.Mesh(new T.DodecahedronGeometry(scale, 0),
      new T.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95, flatShading: true }));
    rock.position.set(x, scale * 0.6, z);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    S.world.add(rock);
    S.blockers.push(rock);
    S.aabbs.push({ minX: x - scale * 0.8, maxX: x + scale * 0.8, minZ: z - scale * 0.8, maxZ: z + scale * 0.8, h: scale * 1.2 });
  }

  function addCover(x, z, w, d) {
    addBox({ x, z, w, d, h: 1.15, color: 0x5a6472, emissive: 0x1f6f8b });
  }

  function buildWorld(zoneKey) {
    clearWorld();
    const def = ZONE_DEFS[zoneKey] || ZONE_DEFS.erangel;
    S.zoneDef = def;
    S.zone = zoneKey;

    S.scene.background = new T.Color(def.sky);
    S.scene.fog = new T.Fog(def.fog, def.fogNear, def.fogFar);

    const rnd = mulberry32(def.seed);

    const ground = new T.Mesh(
      new T.PlaneGeometry(240, 240),
      new T.MeshStandardMaterial({ map: groundTexture(def.ground, def.seed), roughness: 1, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    S.world.add(ground);

    // yo'llar
    const roadMat = new T.MeshStandardMaterial({ color: def.road, roughness: 0.95 });
    for (const [rx, rz, rw, rd] of [[0, 0, 12, 200], [0, 0, 200, 10], [46, 20, 8, 120], [-40, -20, 8, 120]]) {
      const road = new T.Mesh(new T.BoxGeometry(rw, 0.06, rd), roadMat);
      road.position.set(rx, 0.03, rz);
      S.world.add(road);
    }

    // chegara devorlari
    const bcol = 0x1e3a4d;
    addBox({ x: 0, z: -118, w: 240, d: 2, h: 7, color: bcol, emissive: def.trim });
    addBox({ x: 0, z: 118, w: 240, d: 2, h: 7, color: bcol, emissive: def.trim });
    addBox({ x: -118, z: 0, w: 2, d: 240, h: 7, color: bcol, emissive: def.trim });
    addBox({ x: 118, z: 0, w: 2, d: 240, h: 7, color: bcol, emissive: def.trim });

    if (zoneKey === 'training') {
      buildTrainingRange(rnd, def);
    } else {
      for (const d of def.districts) buildDistrict(d, def, rnd);
      // tarqoq daraxt va toshlar
      for (let i = 0; i < 46; i++) {
        const x = (rnd() - 0.5) * 200;
        const z = (rnd() - 0.5) * 200;
        if (Math.hypot(x, z) < 16) continue;
        if (rnd() > 0.45) addTree(x, z, 0.8 + rnd() * 0.7, rnd);
        else addRock(x, z, 0.7 + rnd() * 1.3);
      }
      // markazda mashhur "Shelter" bunkeri
      addHouse(0, -6, 16, 12, 4.2, def.wall, def.trim);
      addCover(-9, 6, 5, 1);
      addCover(9, 6, 5, 1);
      addContainer(14, -12, 6, 2.6, 2.6, 0x2f4858, def.trim);
      addContainer(14, -12, 6, 2.6, 2.6, 0x2f4858, def.trim).position.y += 2.7;
    }
  }

  function buildDistrict(d, def, rnd) {
    const houses = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < houses; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = rnd() * d.r * 0.8;
      const x = clamp(d.x + Math.cos(a) * rad, -105, 105);
      const z = clamp(d.z + Math.sin(a) * rad, -105, 105);
      const w = 7 + rnd() * 6;
      const dd = 6 + rnd() * 5;
      addHouse(x, z, w, dd, 3.4 + rnd() * 1.4, def.wall, def.trim);
      if (rnd() > 0.5) addCover(x + w / 2 + 2, z - dd / 2, 3.5, 1);
    }
    const containers = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < containers; i++) {
      const x = clamp(d.x + (rnd() - 0.5) * d.r * 1.6, -105, 105);
      const z = clamp(d.z + (rnd() - 0.5) * d.r * 1.6, -105, 105);
      const h = 2.6;
      addContainer(x, z, 6, 2.6, h, 0x2f4858, def.trim);
      if (rnd() > 0.6) addContainer(x, z, 6, 2.6, h, 0x2f4858, def.trim).position.y += h + 0.1;
    }
    for (let i = 0; i < 6; i++) {
      const x = clamp(d.x + (rnd() - 0.5) * d.r * 1.8, -108, 108);
      const z = clamp(d.z + (rnd() - 0.5) * d.r * 1.8, -108, 108);
      if (rnd() > 0.5) addTree(x, z, 0.9 + rnd() * 0.6, rnd);
      else addBox({ x, z, w: 1.3, d: 1.3, h: 1.2, color: 0x6b5535 });
    }
    // nominal belgisi (neon ustun)
    addBox({ x: d.x, z: d.z, w: 0.5, d: 0.5, h: 9, color: 0x0f2434, emissive: def.trim, collide: false });
  }

  function buildTrainingRange(rnd, def) {
    // otish chizig'i
    addBox({ x: 0, z: 26, w: 34, d: 3, h: 1.15, color: 0x3a4c60, emissive: def.trim });
    for (let i = 0; i < 9; i++) {
      addTarget(-16 + i * 4, -12 - (i % 3) * 8);
    }
    // qurol stendlari va to'siqlar
    addContainer(-26, 10, 6, 2.6, 2.6, 0x2f4858, def.trim);
    addContainer(26, 10, 6, 2.6, 2.6, 0x2f4858, def.trim);
    addCover(-12, 14, 6, 1);
    addCover(12, 14, 6, 1);
    addHouse(0, -44, 18, 12, 4, def.wall, def.trim);
    for (let i = 0; i < 12; i++) {
      addTree((rnd() - 0.5) * 150, (rnd() - 0.5) * 150, 0.9, rnd);
    }
  }

  function addTarget(x, z) {
    const g = new T.Group();
    const board = new T.Mesh(new T.CircleGeometry(0.85, 18),
      new T.MeshStandardMaterial({ color: 0xf1f5f9, emissive: 0x22d3ee, emissiveIntensity: 0.25, side: T.DoubleSide }));
    const ring = new T.Mesh(new T.RingGeometry(0.4, 0.55, 20),
      new T.MeshBasicMaterial({ color: 0xef4444, side: T.DoubleSide }));
    ring.position.z = 0.02;
    g.add(board, ring);
    g.position.set(x, 1.55, z);
    g.userData.target = { alive: true, cooldown: 0 };
    S.world.add(g);
    S.targets.push(g);
    S.hitTargets.push(board);
    board.userData.targetMesh = g;
    return g;
  }

  function clearWorld() {
    if (S.world) {
      S.scene.remove(S.world);
      S.world.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
    S.world = new T.Group();
    S.scene.add(S.world);
    S.aabbs = [];
    S.blockers = [];
    S.hitTargets = [];
    S.targets = [];
    S.fighters.clear();
    S.remotes.clear();
    S.bots = [];
    S.tracers = [];
    S.effects = [];
  }

  // =======================================================================
  // 7. QAHROMONLAR (avatar + hitbox)
  // =======================================================================
  function hitboxMat() {
    return new T.MeshBasicMaterial({ visible: false });
  }

  function buildAvatar(id, outfitId, weaponId, team, opts = {}) {
    const colors = OUTFIT_COLORS[outfitId] || OUTFIT_COLORS.default;
    const teamAccent = team === 'red' ? 0xef4444 : 0x22d3ee;
    const g = new T.Group();
    const hitboxes = [];

    const legsMat = new T.MeshStandardMaterial({ color: colors.legs, roughness: 0.85 });
    const torsoMat = new T.MeshStandardMaterial({ color: colors.torso, roughness: 0.8, emissive: new T.Color(teamAccent), emissiveIntensity: 0.12 });
    const headMat = new T.MeshStandardMaterial({ color: colors.head, roughness: 0.75 });

    const legs = new T.Mesh(new T.BoxGeometry(0.46, 0.82, 0.32), legsMat);
    legs.position.y = 0.43;
    const torso = new T.Mesh(new T.BoxGeometry(0.54, 0.74, 0.34), torsoMat);
    torso.position.y = 1.12;
    const head = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), headMat);
    head.position.y = 1.64;
    const armL = new T.Mesh(new T.BoxGeometry(0.14, 0.62, 0.16), torsoMat);
    armL.position.set(-0.35, 1.12, 0);
    const armR = armL.clone();
    armR.position.x = 0.35;

    const gunMat = new T.MeshStandardMaterial({ color: 0x1b2733, roughness: 0.5, metalness: 0.6 });
    const gun = new T.Mesh(new T.BoxGeometry(0.12, 0.14, 0.85), gunMat);
    gun.position.set(0.28, 1.16, -0.38);

    g.add(legs, torso, head, armL, armR, gun);

    // ko'rinmas hitboxlar (raycast uchun)
    const hbHead = new T.Mesh(new T.SphereGeometry(0.24, 8, 6), hitboxMat());
    hbHead.position.y = 1.64;
    const hbBody = new T.Mesh(new T.BoxGeometry(0.6, 0.8, 0.4), hitboxMat());
    hbBody.position.y = 1.12;
    const hbLegs = new T.Mesh(new T.BoxGeometry(0.5, 0.84, 0.36), hitboxMat());
    hbLegs.position.y = 0.43;
    g.add(hbHead, hbBody, hbLegs);

    const tag = (mesh, zone) => {
      mesh.userData.hit = { ownerId: id, zone };
      S.hitTargets.push(mesh);
      hitboxes.push(mesh);
    };
    tag(hbHead, 'head');
    tag(hbBody, 'body');
    tag(hbLegs, 'legs');

    if (opts.name) {
      const sprite = makeNameTag(opts.name, team);
      sprite.position.y = 2.15;
      g.add(sprite);
      g.userData.tag = sprite;
    }

    S.world.add(g);
    return { group: g, hitboxes };
  }

  function makeNameTag(name, team) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(3,12,22,0.72)';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = team === 'red' ? '#ef4444' : '#22d3ee';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);
    ctx.fillStyle = '#e6f4ff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(name).slice(0, 14), 128, 34);
    const tex = new T.CanvasTexture(c);
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(1.7, 0.42, 1);
    return sprite;
  }

  function makeFighter(opts) {
    const id = opts.id;
    const avatar = buildAvatar(id, opts.outfitId || 'default', opts.weaponId || 'rifle', opts.team || 'red', { name: opts.name });
    const f = {
      id, name: opts.name || id, team: opts.team || 'red', isBot: !!opts.isBot,
      hp: 100, maxHp: 100, alive: true, kills: 0, deaths: 0,
      pos: new T.Vector3(opts.x || 0, 0, opts.z || 0), yaw: opts.yaw || 0, pitch: 0,
      crouch: false, weaponId: opts.weaponId || 'rifle', skill: opts.skill ?? 0.55,
      group: avatar.group, hitboxes: avatar.hitboxes, outfitId: opts.outfitId || 'default',
      think: 0, target: null, aimYaw: opts.yaw || 0, aimPitch: 0, aimPart: 'body',
      wantsFire: false, strafe: 1, strafeTimer: 0, moveTarget: new T.Vector3(opts.x || 0, 0, opts.z || 0),
      mag: (WEAPONS[opts.weaponId] || WEAPONS.rifle).mag, reloading: false, reloadEnd: 0,
      lastShot: 0, respawnAt: 0, retreat: 0, hitFlash: 0
    };
    S.fighters.set(id, f);
    return f;
  }

  function disposeFighter(f) {
    S.world.remove(f.group);
    f.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    for (const hb of f.hitboxes) {
      const i = S.hitTargets.indexOf(hb);
      if (i >= 0) S.hitTargets.splice(i, 1);
    }
    S.fighters.delete(f.id);
  }

  // =======================================================================
  // 8. HARAKAT VA TO'QNASHUV
  // =======================================================================
  function resolveCollision(pos, radius) {
    for (const b of S.aabbs) {
      if (b.h < 0.6) continue;
      const cx = clamp(pos.x, b.minX, b.maxX);
      const cz = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > radius * radius) continue;
      if (d2 > 0.00001) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * radius;
        pos.z = cz + (dz / d) * radius;
      } else {
        const left = Math.abs(pos.x - b.minX);
        const right = Math.abs(b.maxX - pos.x);
        const back = Math.abs(pos.z - b.minZ);
        const front = Math.abs(b.maxZ - pos.z);
        const m = Math.min(left, right, back, front);
        if (m === left) pos.x = b.minX - radius;
        else if (m === right) pos.x = b.maxX + radius;
        else if (m === back) pos.z = b.minZ - radius;
        else pos.z = b.maxZ + radius;
      }
    }
    pos.x = clamp(pos.x, -114, 114);
    pos.z = clamp(pos.z, -114, 114);
  }

  function eyeHeight(f) {
    return f.crouch ? 1.12 : 1.66;
  }

  function randomSpawn(minDistFrom, awayFrom) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 78;
      const p = new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (awayFrom && p.distanceTo(awayFrom) < (minDistFrom || 30)) continue;
      if (blockedAt(p, 0.6)) continue;
      return p;
    }
    return new T.Vector3(0, 0, 30);
  }

  function blockedAt(p, radius) {
    for (const b of S.aabbs) {
      if (b.h < 0.6) continue;
      if (p.x > b.minX - radius && p.x < b.maxX + radius && p.z > b.minZ - radius && p.z < b.maxZ + radius) return true;
    }
    return false;
  }

  // =======================================================================
  // 9. OTISH VA ZARAR
  // =======================================================================
  function spreadDir(dir, spread) {
    if (!spread) return dir.clone();
    const out = dir.clone();
    out.x += (Math.random() - 0.5) * spread * 2;
    out.y += (Math.random() - 0.5) * spread * 2;
    out.z += (Math.random() - 0.5) * spread * 2;
    return out.normalize();
  }

  function castShot(origin, dir, weapon, shooterId) {
    const ray = S.raycaster;
    ray.set(origin, dir);
    ray.far = weapon.range;
    S.scene.updateMatrixWorld(true);
    const targets = S.hitTargets.filter((m) => {
      const hit = m.userData.hit;
      return hit && hit.ownerId !== shooterId;
    });
    const blockHits = ray.intersectObjects(S.blockers, false);
    const targetHits = ray.intersectObjects(targets, false);
    const nearestBlock = blockHits.length ? blockHits[0].distance : Infinity;
    const out = { hits: [], end: null, blocked: false };

    for (const h of targetHits) {
      if (h.distance > nearestBlock) break;
      const info = h.object.userData.hit;
      if (!info) continue;
      out.hits.push({ id: info.ownerId, zone: info.zone, point: h.point.clone(), distance: h.distance });
      if ((weapon.pellets || 1) <= 1) break;
      if (out.hits.length >= (weapon.pellets || 1)) break;
    }

    if (out.hits.length) out.end = out.hits[0].point.clone();
    else if (blockHits.length) { out.end = blockHits[0].point.clone(); out.blocked = true; }
    else out.end = origin.clone().addScaledVector(dir, weapon.range);
    return out;
  }

  function bodyPartPos(f, zone) {
    const base = f.pos;
    if (zone === 'head') return new T.Vector3(base.x, (f.crouch ? 1.18 : 1.64) + base.y, base.z);
    if (zone === 'legs') return new T.Vector3(base.x, 0.45 + base.y, base.z);
    return new T.Vector3(base.x, (f.crouch ? 0.86 : 1.12) + base.y, base.z);
  }

  function applyDamage(target, weapon, zone, attackerId) {
    if (!target || !target.alive) return;
    let dmg;
    if (zone === 'head') dmg = target.hp;
    else if (zone === 'legs') dmg = weapon.legs;
    else dmg = weapon.body;

    target.hp = Math.max(0, target.hp - dmg);
    if (target.isLocal) {
      flashDamage();
      S.recoil += 0.02;
    } else {
      target.hitFlash = 0.18;
      floatText(bodyPartPos(target, zone), '-' + Math.round(dmg), zone === 'head' ? 'head' : '');
    }
    hitmarker();

    if (target.hp <= 0) killFighter(target, attackerId, weapon, zone);
  }

  function killFighter(target, attackerId, weapon, zone) {
    target.alive = false;
    target.deaths++;
    target.group.visible = false;

    const attacker = attackerId === 'local' ? local : S.fighters.get(attackerId);
    if (attacker) attacker.kills++;
    if (attacker && attacker.team !== target.team) {
      S.score[attacker.team] = (S.score[attacker.team] || 0) + 1;
    }
    const zoneLabel = zone === 'head' ? 'bosh' : zone === 'legs' ? 'oyoq' : 'tana';
    addKillFeed(`${attacker ? attacker.name : '?'} \u2620 ${target.name}`, `${weapon.name} \u00b7 ${zoneLabel}`);
    if (attacker && attacker.isLocal) sfx('kill');
    emit('kill', { killer: attacker ? attacker.name : '?', victim: target.name, weapon: weapon.name, zone });

    if (target.isBot) {
      target.respawnAt = S.clock + 4;
    } else if (target.isLocal) {
      if (S.online) {
        // server respawn yuboradi
      } else {
        S.respawnIn = 3;
      }
    }
    checkMatchEnd();
  }

  function checkMatchEnd() {
    if (S.matchEnded || S.online) return;
    if (S.mode === 'training') return;
    const blue = S.score.blue || 0;
    const red = S.score.red || 0;
    if (blue >= S.targetScore || red >= S.targetScore || S.timeLeft <= 0) {
      finishMatch(blue === red ? 'draw' : blue > red ? 'blue' : 'red');
    }
  }

  function finishMatch(winner) {
    if (S.matchEnded) return;
    S.matchEnded = true;
    S.running = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const result = {
      winner,
      score: { ...S.score },
      kills: local.kills,
      deaths: local.deaths,
      trainingHits: S.trainingHits,
      mode: S.mode
    };
    emit('end', result);
  }

  // =======================================================================
  // 10. EFFEKTLAR
  // =======================================================================
  function addTracer(from, to, color) {
    const geo = new T.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new T.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const line = new T.Line(geo, mat);
    S.world.add(line);
    S.tracers.push({ line, ttl: 0.09 });
  }

  function muzzleFlash(pos) {
    const light = new T.PointLight(0x9be8ff, 2.2, 14);
    light.position.copy(pos);
    S.world.add(light);
    S.effects.push({ obj: light, ttl: 0.06, kind: 'light' });
    const sprite = new T.Mesh(new T.SphereGeometry(0.09, 6, 5), new T.MeshBasicMaterial({ color: 0xfff3b0 }));
    sprite.position.copy(pos);
    S.world.add(sprite);
    S.effects.push({ obj: sprite, ttl: 0.07, kind: 'mesh' });
  }

  function spawnImpact(point, color) {
    const mesh = new T.Mesh(new T.SphereGeometry(0.07, 5, 4), new T.MeshBasicMaterial({ color: color || 0xffe08a }));
    mesh.position.copy(point);
    S.world.add(mesh);
    S.effects.push({ obj: mesh, ttl: 0.18, kind: 'mesh' });
  }

  function floatText(worldPos, text, cls) {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = `position:fixed;z-index:22;pointer-events:none;font-weight:800;font-size:${cls === 'head' ? '18px' : '14px'};` +
      `color:${cls === 'head' ? '#fda4af' : '#fde68a'};text-shadow:0 2px 8px #000;transition:transform .5s ease,opacity .5s ease;`;
    document.body.appendChild(el);
    const v = worldPos.clone().project(S.camera);
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    requestAnimationFrame(() => {
      el.style.transform = 'translate(-50%,-32px)';
      el.style.opacity = '0';
    });
    setTimeout(() => el.remove(), 560);
  }

  function hitmarker() {
    const el = $('hitmarker');
    if (!el) return;
    el.classList.add('on');
    S.hitmarkerTimer = 0.12;
    sfx('hit');
  }

  function flashDamage() {
    const el = $('dmg-flash');
    if (!el) return;
    el.style.opacity = '1';
    setTimeout(() => { el.style.opacity = '0'; }, 120);
  }

  function addKillFeed(text, meta) {
    const feed = $('killfeed');
    if (!feed) return;
    const row = document.createElement('div');
    row.className = 'kf';
    const b = document.createElement('div');
    b.textContent = text;
    b.style.fontWeight = '700';
    row.appendChild(b);
    if (meta) {
      const m = document.createElement('div');
      m.textContent = meta;
      m.style.color = '#8ba7c2';
      m.style.fontSize = '10.5px';
      row.appendChild(m);
    }
    feed.appendChild(row);
    setTimeout(() => row.remove(), 5200);
    while (feed.children.length > 6) feed.removeChild(feed.firstChild);
  }

  // =======================================================================
  // 11. QURALLAR (mahalliy o'yinchi)
  // =======================================================================
  function slots() {
    const primary = (S.loadout && S.loadout.weaponId) || 'rifle';
    return [primary, 'pistol', 'knife'];
  }

  function currentWeapon() {
    return WEAPONS[local.weaponId] || WEAPONS.rifle;
  }

  function ensureAmmo() {
    for (const id of slots()) {
      const def = WEAPONS[id];
      if (!def) continue;
      if (!local.ammo[id]) local.ammo[id] = { mag: def.mag, reserve: def.reserve };
    }
  }

  function switchWeapon(idOrIndex) {
    const list = slots();
    let id = idOrIndex;
    if (typeof idOrIndex === 'number') id = list[clamp(idOrIndex, 0, list.length - 1)];
    if (!WEAPONS[id]) return;
    if (local.weaponId === id) return;
    local.weaponId = id;
    local.reloading = false;
    S.switchUntil = S.clock + 0.32;
    S.aimHold = false;
    buildViewmodel();
    updateHUD();
    sfx('switch');
  }

  function cycleWeapon() {
    const list = slots();
    const i = list.indexOf(local.weaponId);
    switchWeapon(list[(i + 1) % list.length]);
  }

  function startReload() {
    const w = currentWeapon();
    const ammo = local.ammo[local.weaponId];
    if (!ammo || w.melee) return;
    if (local.reloading) return;
    if (ammo.mag >= w.mag || ammo.reserve <= 0) return;
    local.reloading = true;
    local.reloadEnd = S.clock + w.reload;
    $('reload-hint')?.classList.remove('hidden');
    sfx('reload');
  }

  function finishReload() {
    const w = currentWeapon();
    const ammo = local.ammo[local.weaponId];
    local.reloading = false;
    $('reload-hint')?.classList.add('hidden');
    if (!ammo) return;
    const need = w.mag - ammo.mag;
    const take = Math.min(need, ammo.reserve);
    ammo.mag += take;
    ammo.reserve -= take;
    updateHUD();
  }

  function fire() {
    const w = currentWeapon();
    if (!local.alive || S.matchEnded) return;
    if (local.reloading || S.clock < S.switchUntil) return;
    const now = S.clock;
    if (now - local.lastShot < w.rate) return;
    const ammo = local.ammo[local.weaponId];
    if (!w.melee) {
      if (!ammo || ammo.mag <= 0) {
        startReload();
        return;
      }
      ammo.mag--;
    }
    local.lastShot = now;

    const origin = new T.Vector3(local.pos.x, local.pos.y + eyeHeight(local), local.pos.z);
    const baseDir = new T.Vector3(0, 0, -1).applyQuaternion(S.camera.quaternion).normalize();
    const spread = w.spread * (local.crouch ? 0.6 : 1) * (S.aimAmount > 0.5 ? 0.35 : 1) * (local.onGround ? 1 : 1.6);

    S.recoil += w.recoil;
    muzzleFlash(origin.clone().addScaledVector(baseDir, 0.6));

    const hitReport = [];
    let endPoint = origin.clone().addScaledVector(baseDir, w.range);
    for (let i = 0; i < (w.pellets || 1); i++) {
      const dir = spreadDir(baseDir, spread);
      const shot = castShot(origin, dir, w, 'local');
      if (i === 0) endPoint = shot.end;
      addTracer(origin.clone().addScaledVector(dir, 0.5), shot.end, w.melee ? 0xffffff : 0x9be8ff);
      for (const h of shot.hits) {
        const target = S.fighters.get(h.id);
        if (!target) continue;
        hitReport.push({ id: h.id, zone: h.zone });
        if (!S.online) applyDamage(target, w, h.zone, 'local');
        else floatText(h.point, '-' + (h.zone === 'head' ? 'KILL' : Math.round(w.body)), h.zone === 'head' ? 'head' : '');
        spawnImpact(h.point, 0xff7b7b);
      }
      // mashq nishonlari
      if (shot.end && shot.hits.length === 0) {
        for (const t of S.targets) {
          if (!t.userData.target.alive) continue;
          if (shot.end.distanceTo(t.position) < 1.1) {
            hitTrainingTarget(t);
            break;
          }
        }
      }
    }
    sfx('shot');
    updateHUD();

    if (S.online) {
      S.online.send('shot', {
        weaponId: local.weaponId,
        origin: { x: origin.x, y: origin.y, z: origin.z },
        dir: { x: baseDir.x, y: baseDir.y, z: baseDir.z },
        hits: hitReport.slice(0, 8)
      });
    }
    if (!w.melee && ammo && ammo.mag === 0) startReload();
  }

  function hitTrainingTarget(t) {
    if (!t.userData.target.alive) return;
    t.userData.target.alive = false;
    t.visible = false;
    S.trainingHits++;
    S.trainingStreak++;
    addKillFeed(`Nishon urildi \u00b7 ${S.trainingHits}`, `Ketma-ket: ${S.trainingStreak}`);
    hitmarker();
    setTimeout(() => {
      if (!S.running) return;
      t.userData.target.alive = true;
      t.visible = true;
      t.position.x = clamp(t.position.x + (Math.random() - 0.5) * 3, -20, 20);
    }, 1200);
  }

  // =======================================================================
  // 12. BOTLAR
  // =======================================================================
  function spawnBot(opts = {}) {
    const name = BOT_NAMES[S.botSeq % BOT_NAMES.length];
    S.botSeq++;
    const weaponPool = ['rifle', 'ak', 'm4', 'smg', 'sniper', 'shotgun', 'pistol'];
    const weaponId = opts.weaponId || weaponPool[Math.floor(Math.random() * weaponPool.length)];
    const spawn = opts.pos || randomSpawn(26, local.pos);
    const f = makeFighter({
      id: 'bot_' + S.botSeq + '_' + Math.random().toString(36).slice(2, 6),
      name: name,
      team: 'red',
      isBot: true,
      weaponId,
      skill: opts.skill ?? (0.42 + Math.random() * 0.35),
      x: spawn.x,
      z: spawn.z,
      yaw: Math.random() * Math.PI * 2,
      outfitId: ['default', 'shadow_ops', 'neon_samurai', 'solar_gold'][Math.floor(Math.random() * 4)]
    });
    f.mag = (WEAPONS[weaponId] || WEAPONS.rifle).mag;
    f.group.position.set(spawn.x, 0, spawn.z);
    S.bots.push(f);
    return f;
  }

  function nearestEnemyOf(f) {
    let best = null;
    let bestDist = Infinity;
    const candidates = [];
    if (!f.isLocal) candidates.push(local);
    for (const other of S.fighters.values()) {
      if (other.id === f.id) continue;
      if (other.isBot) candidates.push(other);
    }
    for (const c of candidates) {
      if (!c.alive) continue;
      if (c.team === f.team) continue;
      const d = f.pos.distanceTo(c.pos);
      if (d < bestDist && d < 110) {
        bestDist = d;
        best = c;
      }
    }
    return best ? { enemy: best, dist: bestDist } : null;
  }

  function hasLOS(from, to) {
    const dir = new T.Vector3().subVectors(to, from);
    const dist = dir.length();
    if (dist < 0.6) return true;
    dir.normalize();
    const ray = S.raycaster;
    ray.set(from, dir);
    ray.far = dist - 0.4;
    const hits = ray.intersectObjects(S.blockers, false);
    return hits.length === 0;
  }

  function botThink(bot) {
    const found = nearestEnemyOf(bot);
    const eye = new T.Vector3(bot.pos.x, eyeHeight(bot), bot.pos.z);
    bot.target = null;

    if (found) {
      const enemyPos = new T.Vector3(found.enemy.pos.x, eyeHeight(found.enemy), found.enemy.pos.z);
      if (hasLOS(eye, enemyPos)) {
        bot.target = found.enemy;
        const w = WEAPONS[bot.weaponId] || WEAPONS.rifle;
        const desired = w.melee ? 1.6 : w.pellets > 1 ? 8 : w.scope ? 34 : 18;
        bot.desired = desired;
        const dist = found.dist;
        // nishon qismini tanlash
        const r = Math.random();
        const headChance = 0.08 + bot.skill * 0.22;
        bot.aimPart = r < headChance ? 'head' : r < headChance + 0.62 ? 'body' : 'legs';

        const aimPoint = bodyPartPos(found.enemy, bot.aimPart);
        const err = (1 - bot.skill) * 0.09 + dist * 0.0008;
        aimPoint.x += (Math.random() - 0.5) * err * 6;
        aimPoint.y += (Math.random() - 0.5) * err * 4;
        aimPoint.z += (Math.random() - 0.5) * err * 6;

        const toAim = aimPoint.sub(eye);
        bot.aimYaw = Math.atan2(-toAim.x, -toAim.z);
        bot.aimPitch = Math.atan2(toAim.y, Math.hypot(toAim.x, toAim.z));

        // masofani saqlash
        const dirTo = new T.Vector3(found.enemy.pos.x - bot.pos.x, 0, found.enemy.pos.z - bot.pos.z).normalize();
        let move = new T.Vector3(0, 0, 0);
        if (dist > desired + 6) move.add(dirTo);
        else if (dist < desired - 6) move.sub(dirTo);
        bot.strafeTimer -= 0.2;
        if (bot.strafeTimer <= 0) {
          bot.strafe = Math.random() > 0.5 ? 1 : -1;
          bot.strafeTimer = 1 + Math.random() * 1.6;
        }
        move.add(new T.Vector3(-dirTo.z, 0, dirTo.x).multiplyScalar(bot.strafe * 0.75));
        if (move.lengthSq() > 0) bot.moveTarget.copy(bot.pos).addScaledVector(move.normalize(), 6);
        bot.crouch = dist > 22 && Math.random() < 0.35;

        const aimErr = Math.abs(((bot.aimYaw - bot.yaw + Math.PI) % (Math.PI * 2)) - Math.PI);
        bot.wantsFire = aimErr < 0.14 && dist <= w.range;
        if (bot.hp < 28 && Math.random() < 0.4) {
          bot.retreat = 2.5;
          bot.moveTarget.copy(bot.pos).addScaledVector(dirTo, -10);
        }
      } else {
        bot.wantsFire = false;
        bot.crouch = false;
        bot.moveTarget.set(found.enemy.pos.x, 0, found.enemy.pos.z);
      }
    } else {
      bot.wantsFire = false;
      bot.crouch = false;
      if (Math.random() < 0.3) {
        const p = randomSpawn(0, local.pos);
        bot.moveTarget.set(p.x, 0, p.z);
      }
    }

    if (bot.retreat > 0) bot.retreat -= 0.2;

    // avtomatik qayta o'qlash
    const w = WEAPONS[bot.weaponId] || WEAPONS.rifle;
    if (!w.melee) {
      if (bot.mag <= 0) startBotReload(bot);
      else if (!bot.target && bot.mag < w.mag * 0.4 && Math.random() < 0.5) startBotReload(bot);
    }
  }

  function startBotReload(bot) {
    const w = WEAPONS[bot.weaponId] || WEAPONS.rifle;
    if (bot.reloading) return;
    bot.reloading = true;
    bot.reloadEnd = S.clock + w.reload * (0.85 + Math.random() * 0.3);
    bot.wantsFire = false;
  }

  function botFire(bot) {
    const w = WEAPONS[bot.weaponId] || WEAPONS.rifle;
    if (S.clock - bot.lastShot < w.rate * 1.25) return;
    if (bot.reloading) return;
    if (!w.melee) {
      if (bot.mag <= 0) { startBotReload(bot); return; }
      bot.mag--;
    }
    bot.lastShot = S.clock;
    const origin = new T.Vector3(bot.pos.x, eyeHeight(bot), bot.pos.z);
    const aim = bodyPartPos(bot.target, bot.aimPart);
    const dir = aim.sub(origin).normalize();
    const spread = (w.spread + (1 - bot.skill) * 0.02) * (bot.crouch ? 0.8 : 1);
    const shot = castShot(origin, spreadDir(dir, spread), w, bot.id);
    muzzleFlash(origin.clone().addScaledVector(dir, 0.6));
    addTracer(origin.clone().addScaledVector(dir, 0.5), shot.end, 0xff9a9a);
    for (const h of shot.hits) {
      const victim = h.id === 'local' ? local : S.fighters.get(h.id);
      if (!victim) continue;
      if (victim.team === bot.team) continue;
      applyDamage(victim, w, h.zone, bot.id);
      spawnImpact(h.point, 0xffb4b4);
    }
    if (!w.melee && bot.mag === 0) startBotReload(bot);
  }

  function updateBot(bot, dt) {
    if (!bot.alive) {
      if (bot.respawnAt && S.clock >= bot.respawnAt) {
        const p = randomSpawn(30, local.pos);
        bot.pos.set(p.x, 0, p.z);
        bot.hp = bot.maxHp;
        bot.alive = true;
        bot.group.visible = true;
        bot.mag = (WEAPONS[bot.weaponId] || WEAPONS.rifle).mag;
        bot.reloading = false;
        bot.moveTarget.copy(bot.pos);
        bot.respawnAt = 0;
      }
      return;
    }

    if (bot.reloading && S.clock >= bot.reloadEnd) {
      bot.reloading = false;
      bot.mag = (WEAPONS[bot.weaponId] || WEAPONS.rifle).mag;
    }

    bot.think -= dt;
    if (bot.think <= 0) {
      botThink(bot);
      bot.think = 0.16 + Math.random() * 0.14;
    }

    if (bot.retreat > 0) {
      bot.crouch = false;
    }

    // harakat
    const toMove = new T.Vector3().subVectors(bot.moveTarget, bot.pos);
    toMove.y = 0;
    const dist = toMove.length();
    if (dist > 1.2) {
      toMove.normalize();
      const speed = (bot.retreat > 0 ? 6.4 : bot.crouch ? 2.2 : 4.6) * dt;
      bot.pos.addScaledVector(toMove, speed);
      resolveCollision(bot.pos, 0.42);
      bot.yaw = angleLerp(bot.yaw, Math.atan2(-toMove.x, -toMove.z), 1 - Math.exp(-9 * dt));
    }
    if (bot.target) {
      bot.yaw = angleLerp(bot.yaw, bot.aimYaw, 1 - Math.exp(-10 * dt));
      bot.pitch = angleLerp(bot.pitch, bot.aimPitch, 1 - Math.exp(-10 * dt));
      if (bot.wantsFire) botFire(bot);
    }

    bot.group.position.set(bot.pos.x, 0, bot.pos.z);
    bot.group.rotation.y = bot.yaw;
    const crouchScale = bot.crouch ? 0.72 : 1;
    bot.group.scale.y = lerp(bot.group.scale.y, crouchScale, 1 - Math.exp(-8 * dt));
    if (bot.hitFlash > 0) {
      bot.hitFlash -= dt;
      bot.group.position.x += (Math.random() - 0.5) * 0.05;
    }
  }

  // =======================================================================
  // 13. MAHALLIY O'YINCHI
  // =======================================================================
  function updateLocal(dt) {
    if (!local.alive) {
      if (S.respawnIn > 0) {
        S.respawnIn -= dt;
        if (S.respawnIn <= 0 && !S.online) respawnLocal(randomSpawn(30));
      }
      return;
    }

    // klaviatura / joystick
    let fwd = 0, side = 0;
    if (S.keys['w'] || S.keys['arrowup']) fwd += 1;
    if (S.keys['s'] || S.keys['arrowdown']) fwd -= 1;
    if (S.keys['a'] || S.keys['arrowleft']) side -= 1;
    if (S.keys['d'] || S.keys['arrowright']) side += 1;
    if (S.joy) { fwd += S.joy.y; side += S.joy.x; }
    const len = Math.hypot(fwd, side);
    if (len > 1) { fwd /= len; side /= len; }

    const sprint = !!S.keys['shift'] && fwd > 0 && !local.crouch;
    let speed = local.crouch ? 2.3 : sprint ? 7.4 : 4.7;
    if (S.aimAmount > 0.5) speed *= 0.55;

    const sin = Math.sin(local.yaw), cos = Math.cos(local.yaw);
    const dx = (-sin * fwd + cos * side) * speed * dt;
    const dz = (-cos * fwd - sin * side) * speed * dt;
    local.pos.x += dx;
    local.pos.z += dz;
    resolveCollision(local.pos, 0.42);

    // sakrash
    if (S.keys[' '] && local.onGround) {
      local.vy = 5.6;
      local.onGround = false;
    }
    if (!local.onGround) {
      local.vy -= 15 * dt;
      local.pos.y += local.vy * dt;
      if (local.pos.y <= 0) { local.pos.y = 0; local.vy = 0; local.onGround = true; }
    }

    // qurol
    if (local.reloading && S.clock >= local.reloadEnd) finishReload();
    if (S.firing) fire();

    // tarmoqqa holat
    if (S.online && S.clock - S.lastNetSend > 0.066) {
      S.lastNetSend = S.clock;
      S.online.send('state', {
        x: +local.pos.x.toFixed(2),
        y: +local.pos.y.toFixed(2),
        z: +local.pos.z.toFixed(2),
        yaw: +local.yaw.toFixed(3),
        crouch: local.crouch,
        weaponId: local.weaponId
      });
    }
  }

  function respawnLocal(pos) {
    local.pos.copy(pos || randomSpawn(20));
    local.pos.y = 0;
    local.hp = local.maxHp;
    local.alive = true;
    local.vy = 0;
    local.reloading = false;
    ensureAmmo();
    for (const id of Object.keys(local.ammo)) {
      const def = WEAPONS[id];
      if (def) local.ammo[id] = { mag: def.mag, reserve: def.reserve };
    }
    $('reload-hint')?.classList.add('hidden');
    updateHUD();
  }

  // =======================================================================
  // 14. KAMERA VA QUROL KO'RINISHI
  // =======================================================================
  function buildViewmodel() {
    if (S.viewmodel) {
      S.camera.remove(S.viewmodel);
      S.viewmodel.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      S.viewmodel = null;
    }
    const w = currentWeapon();
    const skin = SKIN_COLORS[(S.loadout && S.loadout.skinId) || 'standard'] || SKIN_COLORS.standard;
    const knifeColor = KNIFE_COLORS[(S.loadout && S.loadout.knifeSkinId) || 'steel'] || 0xcbd5e1;
    const g = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: w.melee ? knifeColor : skin.main, roughness: 0.42, metalness: 0.65 });
    const accentMat = new T.MeshStandardMaterial({ color: skin.accent, emissive: new T.Color(skin.accent), emissiveIntensity: 0.6 });

    if (w.melee) {
      const blade = new T.Mesh(new T.BoxGeometry(0.05, 0.1, 0.42), mat);
      blade.position.set(0, 0, -0.16);
      const handle = new T.Mesh(new T.BoxGeometry(0.07, 0.14, 0.12), new T.MeshStandardMaterial({ color: 0x22262e }));
      handle.position.set(0, 0, 0.08);
      g.add(blade, handle);
      g.position.set(0.22, -0.2, -0.36);
      g.rotation.set(0.1, -0.2, -0.35);
    } else {
      const body = new T.Mesh(new T.BoxGeometry(0.09, 0.11, w.scope ? 0.72 : 0.5), mat);
      body.position.set(0, 0, -0.1);
      const barrel = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, w.scope ? 0.55 : 0.34, 8), mat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, w.scope ? -0.5 : -0.4);
      const mag = new T.Mesh(new T.BoxGeometry(0.06, 0.16, 0.08), accentMat);
      mag.position.set(0, -0.12, -0.02);
      const grip = new T.Mesh(new T.BoxGeometry(0.05, 0.12, 0.07), new T.MeshStandardMaterial({ color: 0x1a2029 }));
      grip.position.set(0, -0.1, 0.12);
      g.add(body, barrel, mag, grip);
      if (w.scope) {
        const scope = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.26, 10), new T.MeshStandardMaterial({ color: 0x11161d }));
        scope.rotation.x = Math.PI / 2;
        scope.position.set(0, 0.1, -0.12);
        g.add(scope);
      }
      g.position.set(0.24, -0.2, -0.42);
      g.rotation.set(0.02, -0.06, 0);
    }
    S.camera.add(g);
    S.viewmodel = g;
    const flash = new T.Mesh(new T.SphereGeometry(0.06, 6, 5),
      new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0 }));
    flash.position.set(0, 0.02, w.scope ? -0.78 : -0.6);
    g.add(flash);
    S.muzzle = flash;
  }

  function updateCamera(dt) {
    S.aimAmount = lerp(S.aimAmount, S.aimHold && local.alive ? 1 : 0, 1 - Math.exp(-14 * dt));
    S.recoil = lerp(S.recoil, 0, 1 - Math.exp(-8 * dt));

    const w = currentWeapon();
    const scoped = w.scope && S.aimAmount > 0.6;
    const baseFov = window.innerWidth < 700 ? 82 : 76;
    const targetFov = scoped ? baseFov / (w.zoom || 2.2) : baseFov - S.aimAmount * 6;
    S.camera.fov = lerp(S.camera.fov, targetFov, 1 - Math.exp(-16 * dt));
    S.camera.updateProjectionMatrix();

    const moving = (S.keys['w'] || S.keys['a'] || S.keys['s'] || S.keys['d'] || S.joy) ? 1 : 0;
    S.bob += dt * (moving ? (local.crouch ? 6 : 11) : 2.5);
    const bobY = Math.sin(S.bob) * (moving ? 0.028 : 0.008) * (1 - S.aimAmount * 0.7);
    const bobX = Math.cos(S.bob * 0.5) * (moving ? 0.02 : 0.004) * (1 - S.aimAmount * 0.7);

    S.camera.position.set(
      local.pos.x + bobX,
      local.pos.y + eyeHeight(local) + bobY,
      local.pos.z
    );
    S.camera.rotation.order = 'YXZ';
    S.camera.rotation.y = local.yaw;
    S.camera.rotation.x = local.pitch + S.recoil;

    if (S.viewmodel) {
      const vm = S.viewmodel;
      const aimPos = new T.Vector3(scoped ? 0 : 0.02, scoped ? -0.06 : -0.12, -0.3);
      const hipPos = new T.Vector3(0.24, -0.2, -0.42);
      vm.position.lerpVectors(hipPos, aimPos, S.aimAmount);
      vm.position.y += Math.sin(S.bob) * 0.006;
      vm.rotation.z = lerp(0, 0.02, S.aimAmount);
      vm.visible = !(w.scope && S.aimAmount > 0.8);
    }
    const scopeEl = $('scope');
    if (scopeEl) scopeEl.style.opacity = scoped ? '1' : '0';
  }

  // =======================================================================
  // 15. REMOTE O'YINCHILAR (online)
  // =======================================================================
  function addRemote(p) {
    if (S.remotes.has(p.id)) return S.remotes.get(p.id);
    const f = makeFighter({
      id: p.id,
      name: p.username || 'O\u2018yinchi',
      team: p.team || 'red',
      weaponId: p.weaponId || 'rifle',
      x: p.x || 0,
      z: p.z || 0,
      yaw: p.yaw || 0,
      outfitId: p.outfitId || 'default'
    });
    f.targetPos = new T.Vector3(p.x || 0, 0, p.z || 0);
    f.targetYaw = p.yaw || 0;
    f.targetCrouch = !!p.crouch;
    f.hp = p.hp ?? 100;
    f.group.position.set(p.x || 0, 0, p.z || 0);
    S.remotes.set(p.id, f);
    return f;
  }

  function removeRemote(id) {
    const f = S.remotes.get(id);
    if (!f) return;
    disposeFighter(f);
    S.remotes.delete(id);
  }

  function updateRemotes(dt) {
    const k = 1 - Math.exp(-12 * dt);
    for (const f of S.remotes.values()) {
      if (f.targetPos) {
        f.pos.x = lerp(f.pos.x, f.targetPos.x, k);
        f.pos.z = lerp(f.pos.z, f.targetPos.z, k);
        f.pos.y = lerp(f.pos.y, f.targetPos.y || 0, k);
      }
      f.yaw = angleLerp(f.yaw, f.targetYaw || 0, 1 - Math.exp(-14 * dt));
      f.crouch = !!f.targetCrouch;
      f.group.position.set(f.pos.x, f.pos.y, f.pos.z);
      f.group.rotation.y = f.yaw;
      f.group.scale.y = lerp(f.group.scale.y, f.crouch ? 0.72 : 1, 1 - Math.exp(-9 * dt));
      f.group.visible = f.alive;
      if (f.hitFlash > 0) f.hitFlash -= dt;
    }
  }

  // =======================================================================
  // 16. HUD
  // =======================================================================
  function updateHUD() {
    const w = currentWeapon();
    const ammo = local.ammo[local.weaponId] || { mag: 0, reserve: 0 };
    const hpEl = $('hud-hp-val');
    if (hpEl) hpEl.textContent = String(Math.round(local.hp));
    const fill = $('hud-hp-fill');
    if (fill) fill.style.width = clamp((local.hp / local.maxHp) * 100, 0, 100) + '%';
    const wname = $('hud-weapon');
    if (wname) wname.textContent = w.name;
    const ammoEl = $('hud-ammo');
    if (ammoEl) {
      if (w.melee) ammoEl.innerHTML = '\u221e<small>pichoq</small>';
      else ammoEl.innerHTML = `${ammo.mag}<small>/${ammo.reserve}</small>`;
    }
    const slotsEl = $('weapon-slots');
    if (slotsEl) {
      const list = slots();
      if (slotsEl.children.length !== list.length) {
        slotsEl.innerHTML = '';
        list.forEach((id, i) => {
          const b = document.createElement('button');
          b.className = 'slot';
          b.type = 'button';
          b.dataset.idx = String(i);
          b.addEventListener('click', () => switchWeapon(i));
          slotsEl.appendChild(b);
        });
      }
      list.forEach((id, i) => {
        const el = slotsEl.children[i];
        if (!el) return;
        el.textContent = `${i + 1} ${WEAPONS[id] ? WEAPONS[id].name.split(' ')[0] : id}`;
        el.classList.toggle('on', id === local.weaponId);
      });
    }
    const timerEl = $('hud-timer');
    if (timerEl) {
      if (S.mode === 'training') timerEl.textContent = `${S.trainingHits} nishon`;
      else {
        const t = Math.max(0, Math.ceil(S.timeLeft));
        timerEl.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      }
    }
    const sb = $('hud-score-blue');
    if (sb) sb.textContent = String(S.score.blue || 0);
    const sr = $('hud-score-red');
    if (sr) sr.textContent = String(S.score.red || 0);
    const pc = $('hud-players');
    if (pc) pc.textContent = `${S.fighters.size + 1} o'yinchi`;
    const cross = $('crosshair');
    if (cross) {
      const spreadPx = 6 + (1 - S.aimAmount) * 8 + (S.firing ? 6 : 0);
      cross.style.transform = `translate(-50%,-50%) scale(${1 + spreadPx / 26})`;
      cross.style.opacity = S.aimAmount > 0.85 && w.scope ? '0' : '0.92';
    }
    if (S.hitmarkerTimer > 0) {
      S.hitmarkerTimer -= 0.016;
      if (S.hitmarkerTimer <= 0) $('hitmarker')?.classList.remove('on');
    }
  }

  function drawMinimap() {
    const canvas = $('minimap');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const scale = size / 240;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(4,14,24,0.72)';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.fillStyle = 'rgba(56,189,248,0.10)';
    for (const b of S.aabbs) {
      if (b.h < 1.2) continue;
      ctx.fillRect(b.minX * scale, b.minZ * scale, (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    }
    ctx.restore();

    const toMap = (x, z) => [size / 2 + x * scale, size / 2 + z * scale];

    // nishonlar
    for (const t of S.targets) {
      if (!t.userData.target.alive) continue;
      const [x, y] = toMap(t.position.x, t.position.z);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    for (const f of S.fighters.values()) {
      if (f.isLocal || !f.alive) continue;
      const [x, y] = toMap(f.pos.x, f.pos.z);
      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = f.team === local.team ? '#34d399' : '#ef4444';
      ctx.fill();
    }

    const [px, py] = toMap(local.pos.x, local.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-local.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
    ctx.restore();
  }

  // =======================================================================
  // 17. O'YIN SIKLI
  // =======================================================================
  let lastFrame = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const t = now / 1000;
    const dt = Math.min(0.05, Math.max(0.001, t - (lastFrame || t)));
    lastFrame = t;
    if (!S.running) {
      S.renderer.render(S.scene, S.camera);
      return;
    }
    S.clock += dt;

    if (S.mode !== 'training' && S.mode !== 'online') {
      S.timeLeft = Math.max(0, S.timeLeft - dt);
    }

    updateLocal(dt);
    for (const bot of S.bots) updateBot(bot, dt);
    updateRemotes(dt);
    updateCamera(dt);

    // effektlar
    for (let i = S.tracers.length - 1; i >= 0; i--) {
      const tr = S.tracers[i];
      tr.ttl -= dt;
      tr.line.material.opacity = Math.max(0, tr.ttl / 0.09);
      if (tr.ttl <= 0) {
        S.world.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        S.tracers.splice(i, 1);
      }
    }
    for (let i = S.effects.length - 1; i >= 0; i--) {
      const ef = S.effects[i];
      ef.ttl -= dt;
      if (ef.ttl <= 0) {
        S.world.remove(ef.obj);
        if (ef.kind === 'mesh') {
          ef.obj.geometry.dispose();
          ef.obj.material.dispose();
        }
        S.effects.splice(i, 1);
      }
    }

    if (S.clock - S.lastHud > 0.08) {
      S.lastHud = S.clock;
      updateHUD();
    }
    if (S.clock - S.lastMap > 0.14) {
      S.lastMap = S.clock;
      drawMinimap();
    }
    if (!S.online) checkMatchEnd();

    S.renderer.render(S.scene, S.camera);
  }

  // =======================================================================
  // 18. KIRISH (klaviatura, sichqoncha, sensor)
  // =======================================================================
  function setupInput() {
    const canvas = $('scene');

    window.addEventListener('keydown', (e) => {
      if (!S.running) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'shift', 'c', 'r', 'q', '1', '2', '3', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
      }
      S.keys[k] = true;
      if (k === 'r') startReload();
      if (k === 'c') { local.crouch = !local.crouch; }
      if (k === 'q') cycleWeapon();
      if (k === '1') switchWeapon(0);
      if (k === '2') switchWeapon(1);
      if (k === '3') switchWeapon(2);
      if (k === 'escape' && document.pointerLockElement) document.exitPointerLock();
    });
    window.addEventListener('keyup', (e) => {
      S.keys[e.key.toLowerCase()] = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!S.running) return;
      if (e.button === 0) S.firing = true;
      if (e.button === 2) S.aimHold = true;
      if (!S.touch && !document.pointerLockElement) {
        canvas.requestPointerLock?.();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) S.firing = false;
      if (e.button === 2) S.aimHold = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      S.locked = document.pointerLockElement === canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (!S.running) return;
      if (!S.locked && !S.dragging) return;
      const sens = 0.0022 * (S.aimAmount > 0.5 ? 0.55 : 1);
      local.yaw -= e.movementX * sens;
      local.pitch = clamp(local.pitch - e.movementY * sens, -1.35, 1.35);
    });

    // sensor (mobil)
    const joyBase = $('joy-base');
    const joyKnob = $('joy-knob');
    const lookPad = $('look-pad');
    S.joy = null;

    function joyStart(e) {
      e.preventDefault();
      const rect = joyBase.getBoundingClientRect();
      S.joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width / 2 };
      S.joy = { x: 0, y: 0 };
      joyMove(e);
    }
    function joyMove(e) {
      if (!S.joy) return;
      const p = e.touches ? e.touches[0] : e;
      const dx = p.clientX - S.joyCenter.x;
      const dy = p.clientY - S.joyCenter.y;
      const r = S.joyCenter.r;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / r);
      S.joy.x = (dx / d) * k;
      S.joy.y = -(dy / d) * k;
      joyKnob.style.transform = `translate(${S.joy.x * r * 0.6}px, ${-S.joy.y * r * 0.6}px)`;
    }
    function joyEnd() {
      S.joy = null;
      joyKnob.style.transform = '';
    }
    if (joyBase) {
      joyBase.addEventListener('touchstart', joyStart, { passive: false });
      joyBase.addEventListener('touchmove', joyMove, { passive: false });
      joyBase.addEventListener('touchend', joyEnd);
      joyBase.addEventListener('touchcancel', joyEnd);
      joyBase.addEventListener('mousedown', joyStart);
      window.addEventListener('mousemove', (e) => { if (S.joy) joyMove(e); });
      window.addEventListener('mouseup', () => { if (S.joy) joyEnd(); });
    }

    let lookId = null;
    let lastLook = null;
    if (lookPad) {
      lookPad.addEventListener('touchstart', (e) => {
        const t = e.changedTouches[0];
        lookId = t.identifier;
        lastLook = { x: t.clientX, y: t.clientY };
        e.preventDefault();
      }, { passive: false });
      lookPad.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier !== lookId) continue;
          const dx = t.clientX - lastLook.x;
          const dy = t.clientY - lastLook.y;
          lastLook = { x: t.clientX, y: t.clientY };
          const sens = 0.0042 * (S.aimAmount > 0.5 ? 0.55 : 1);
          local.yaw -= dx * sens;
          local.pitch = clamp(local.pitch - dy * sens, -1.35, 1.35);
        }
        e.preventDefault();
      }, { passive: false });
      lookPad.addEventListener('touchend', () => { lookId = null; });
    }

    const bindHold = (id, on, off) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('touchstart', (e) => { e.preventDefault(); on(); }, { passive: false });
      el.addEventListener('touchend', (e) => { e.preventDefault(); off && off(); }, { passive: false });
      el.addEventListener('touchcancel', () => off && off());
      el.addEventListener('mousedown', (e) => { e.preventDefault(); on(); });
      el.addEventListener('mouseup', () => off && off());
      el.addEventListener('mouseleave', () => off && off());
    };
    const bindTap = (id, fn) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
      el.addEventListener('click', (e) => { e.preventDefault(); fn(); });
    };

    bindHold('btn-fire', () => { S.firing = true; }, () => { S.firing = false; });
    bindHold('btn-aim', () => { S.aimHold = true; }, () => { S.aimHold = false; });
    bindTap('btn-jump', () => { if (local.onGround) { local.vy = 5.6; local.onGround = false; } });
    bindTap('btn-crouch', () => { local.crouch = !local.crouch; $('btn-crouch')?.classList.toggle('on', local.crouch); });
    bindTap('btn-reload', startReload);
    bindTap('btn-switch', cycleWeapon);
    bindTap('btn-chat', () => {
      const qc = $('quick-chat');
      qc?.classList.toggle('on');
      if (qc?.classList.contains('on')) $('quick-chat-input')?.focus();
    });
    bindTap('btn-voice', () => emit('voice:toggle', {}));

    // sichqoncha bilan burish (pointer lock bo'lmasa)
    canvas.addEventListener('mousedown', () => { S.dragging = true; });
    window.addEventListener('mouseup', () => { S.dragging = false; });
  }

  function setupRenderer() {
    const canvas = $('scene');
    S.renderer = new T.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
    S.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    S.renderer.setSize(window.innerWidth, window.innerHeight);
    if (T.sRGBEncoding !== undefined) S.renderer.outputEncoding = T.sRGBEncoding;

    S.scene = new T.Scene();
    S.camera = new T.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.08, 400);
    S.scene.add(S.camera);

    const hemi = new T.HemisphereLight(0xdff1ff, 0x334455, 0.95);
    S.scene.add(hemi);
    const dir = new T.DirectionalLight(0xffffff, 0.85);
    dir.position.set(60, 90, 40);
    S.scene.add(dir);
    const amb = new T.AmbientLight(0x88aacc, 0.35);
    S.scene.add(amb);

    S.world = new T.Group();
    S.scene.add(S.world);

    window.addEventListener('resize', () => {
      S.camera.aspect = window.innerWidth / window.innerHeight;
      S.camera.updateProjectionMatrix();
      S.renderer.setSize(window.innerWidth, window.innerHeight);
      S.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    });

    S.touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
    if (S.touch) document.body.classList.add('touch');
  }

  // =======================================================================
  // 19. OMMAVIY API
  // =======================================================================
  const Game = {
    WEAPONS,
    SKIN_COLORS,
    OUTFIT_COLORS,
    KNIFE_COLORS,
    ZONE_DEFS,

    init() {
      setupRenderer();
      setupInput();
      requestAnimationFrame(loop);
      return this;
    },

    on(type, fn) {
      if (!S.listeners.has(type)) S.listeners.set(type, new Set());
      S.listeners.get(type).add(fn);
    },

    setProfile(user) {
      S.user = user || null;
      if (user) local.name = user.username || 'Siz';
      const eq = (user && user.equipped) || {};
      S.loadout = {
        weaponId: eq.weaponId && WEAPONS[eq.weaponId] ? eq.weaponId : 'rifle',
        skinId: eq.skinId || 'standard',
        outfitId: eq.outfitId || 'default',
        knifeSkinId: eq.knifeSkinId || 'steel'
      };
      local.weaponId = S.loadout.weaponId;
      local.ammo = {};
      ensureAmmo();
      buildViewmodel();
    },

    setLoadout(loadout) {
      S.loadout = { ...(S.loadout || {}), ...(loadout || {}) };
      if (S.loadout.weaponId && WEAPONS[S.loadout.weaponId]) local.weaponId = S.loadout.weaponId;
      ensureAmmo();
      buildViewmodel();
      updateHUD();
    },

    isRunning() { return S.running; },

    startSolo(opts = {}) {
      S.online = null;
      S.mode = opts.mode || 'tdm';
      S.matchEnded = false;
      S.score = { blue: 0, red: 0 };
      S.trainingHits = 0;
      S.trainingStreak = 0;
      S.targetScore = opts.targetScore || 20;
      S.timeLeft = opts.duration || 300;
      S.botSeq = 0;
      local.kills = 0;
      local.deaths = 0;
      local.team = 'blue';
      local.alive = true;
      local.crouch = false;
      local.pitch = 0;
      local.hp = local.maxHp;
      local.ammo = {};
      ensureAmmo();

      buildWorld(opts.zone || 'erangel');
      const spawn = randomSpawn(0);
      local.pos.set(spawn.x, 0, spawn.z);
      local.yaw = Math.random() * Math.PI * 2;

      if (S.mode === 'training') {
        S.timeLeft = 0;
      } else {
        const count = opts.bots ?? 6;
        for (let i = 0; i < count; i++) spawnBot({ pos: randomSpawn(28, local.pos) });
      }
      buildViewmodel();
      $('hud')?.classList.remove('hidden');
      const modeLabel = S.mode === 'training' ? 'MASHQ ZONASI' : 'BOT JANGI';
      const modeEl = $('hud-mode');
      if (modeEl) modeEl.textContent = modeLabel;
      S.running = true;
      S.lastFrame = 0;
      lastFrame = 0;
      updateHUD();
      return true;
    },

    startOnline(opts = {}) {
      const room = opts.room || {};
      S.mode = 'online';
      S.online = { send: opts.send, room, myId: opts.myId };
      S.matchEnded = false;
      S.score = room.score || { blue: 0, red: 0 };
      S.timeLeft = room.duration || 300;
      S.targetScore = room.targetScore || 10;
      local.id = opts.myId || 'local';
      local.team = opts.team || 'blue';
      local.kills = 0;
      local.deaths = 0;
      local.alive = true;
      local.hp = local.maxHp;
      local.pitch = 0;
      local.crouch = false;
      local.ammo = {};
      ensureAmmo();

      buildWorld(room.zone || 'erangel');
      const spawn = randomSpawn(0);
      local.pos.set(spawn.x, 0, spawn.z);

      for (const f of [...S.remotes.values()]) disposeFighter(f);
      S.remotes.clear();
      for (const m of room.members || []) {
        if (m.id === local.id) continue;
        addRemote({ id: m.id, username: m.username, team: m.team, x: spawn.x, z: spawn.z });
      }
      buildViewmodel();
      $('hud')?.classList.remove('hidden');
      const modeEl = $('hud-mode');
      if (modeEl) modeEl.textContent = (room.modeName || 'ONLINE').toUpperCase();
      S.running = true;
      lastFrame = 0;
      updateHUD();
      return true;
    },

    netSpawns(spawns) {
      for (const sp of spawns || []) {
        if (sp.id === local.id) {
          local.pos.set(sp.x, 0, sp.z);
          local.yaw = sp.yaw || 0;
          local.alive = true;
          local.hp = local.maxHp;
          S.respawnIn = 0;
        } else {
          const f = S.remotes.get(sp.id);
          if (f) {
            f.targetPos.set(sp.x, 0, sp.z);
            f.targetYaw = sp.yaw || 0;
            f.pos.set(sp.x, 0, sp.z);
          }
        }
      }
    },

    netState(players) {
      if (!S.running) return;
      const seen = new Set();
      for (const p of players || []) {
        if (p.id === local.id) {
          if (typeof p.hp === 'number') local.hp = p.hp;
          if (p.team) local.team = p.team;
          continue;
        }
        seen.add(p.id);
        const f = S.remotes.get(p.id) || addRemote(p);
        f.targetPos.set(p.x, p.y || 0, p.z);
        f.targetYaw = p.yaw || 0;
        f.targetCrouch = !!p.crouch;
        if (p.weaponId && WEAPONS[p.weaponId]) f.weaponId = p.weaponId;
        f.hp = p.hp ?? f.hp;
        f.alive = p.alive !== false;
        f.team = p.team || f.team;
      }
      for (const id of [...S.remotes.keys()]) {
        if (!seen.has(id)) removeRemote(id);
      }
    },

    netDamage(ev) {
      if (!ev) return;
      if (ev.targetId === local.id) {
        local.hp = Math.max(0, ev.hp ?? local.hp - (ev.damage || 0));
        flashDamage();
        if (ev.hp <= 0) {
          local.alive = false;
          local.deaths++;
          $('reload-hint')?.classList.add('hidden');
        }
        updateHUD();
        return;
      }
      const f = S.remotes.get(ev.targetId);
      if (f) {
        f.hp = ev.hp ?? f.hp;
        f.hitFlash = 0.18;
        floatText(bodyPartPos(f, ev.zone || 'body'), '-' + Math.round(ev.damage || 0), ev.zone === 'head' ? 'head' : '');
      }
      if (ev.shooterId === local.id) hitmarker();
    },

    netKill(ev) {
      if (!ev) return;
      const isMe = ev.killerId === local.id;
      addKillFeed(`${ev.killerName} \u2620 ${ev.victimName}`, `${(WEAPONS[ev.weaponId] || {}).name || ev.weaponId} \u00b7 ${ev.zone === 'head' ? 'bosh' : ev.zone === 'legs' ? 'oyoq' : 'tana'}`);
      if (ev.victimId === local.id) {
        local.alive = false;
        local.deaths++;
      }
      if (isMe) {
        local.kills++;
        sfx('kill');
      }
      const victim = S.remotes.get(ev.victimId);
      if (victim) {
        victim.alive = false;
        victim.hp = 0;
        victim.group.visible = false;
      }
      if (ev.score) S.score = { ...ev.score };
      updateHUD();
    },

    netRespawn(p) {
      if (!p) return;
      if (p.id === local.id) {
        local.pos.set(p.x, 0, p.z);
        local.yaw = p.yaw || 0;
        local.hp = p.hp ?? local.maxHp;
        local.alive = true;
        local.vy = 0;
        S.recoil = 0;
        ensureAmmo();
        updateHUD();
        return;
      }
      const f = S.remotes.get(p.id);
      if (f) {
        f.alive = true;
        f.hp = p.hp ?? f.maxHp;
        f.pos.set(p.x, 0, p.z);
        f.targetPos.set(p.x, 0, p.z);
        f.targetYaw = p.yaw || 0;
        f.group.visible = true;
      }
    },

    netShotFx(p) {
      if (!p || !p.origin) return;
      const origin = new T.Vector3(p.origin.x, p.origin.y, p.origin.z);
      const dir = new T.Vector3(p.dir.x, p.dir.y, p.dir.z).normalize();
      const weapon = WEAPONS[p.weaponId] || WEAPONS.rifle;
      const end = origin.clone().addScaledVector(dir, Math.min(weapon.range, 120));
      muzzleFlash(origin.clone().addScaledVector(dir, 0.6));
      addTracer(origin.clone().addScaledVector(dir, 0.5), end, 0xffb4b4);
    },

    netEnd(payload) {
      if (!payload) return;
      S.matchEnded = true;
      S.running = false;
      if (document.pointerLockElement) document.exitPointerLock();
      if (payload.score) S.score = { ...payload.score };
      emit('end', {
        winner: payload.winner,
        score: payload.score,
        kills: local.kills,
        deaths: local.deaths,
        rewards: payload.rewards || [],
        mode: 'online'
      });
    },

    setScore(score) {
      if (score) S.score = { blue: score.blue || 0, red: score.red || 0 };
      updateHUD();
    },

    setTimeLeft(sec) {
      S.timeLeft = Math.max(0, Number(sec) || 0);
    },

    setRoom(room) {
      if (!room) return;
      S.online = S.online || {};
      S.online.room = room;
      if (room.score) S.score = { blue: room.score.blue || 0, red: room.score.red || 0 };
      if (room.modeName) {
        const modeEl = $('hud-mode');
        if (modeEl) modeEl.textContent = room.modeName.toUpperCase();
      }
      updateHUD();
    },

    localPlayer() {
      return {
        id: local.id,
        name: local.name,
        team: local.team,
        hp: local.hp,
        alive: local.alive,
        kills: local.kills,
        deaths: local.deaths,
        pos: { x: local.pos.x, z: local.pos.z },
        weaponId: local.weaponId
      };
    },

    setHealth(hp) {
      local.hp = clamp(hp, 0, local.maxHp);
      updateHUD();
    },

    stop() {
      S.running = false;
      S.firing = false;
      S.aimHold = false;
      S.online = null;
      S.matchEnded = false;
      S.joy = null;
      if (document.pointerLockElement) document.exitPointerLock();
      $('hud')?.classList.add('hidden');
      $('scope').style.opacity = '0';
      $('killfeed').innerHTML = '';
      $('quick-chat')?.classList.remove('on');
      clearWorld();
    },

    hideHud() { $('hud')?.classList.add('hidden'); },
    showHud() { $('hud')?.classList.remove('hidden'); },

    damageTable() {
      return Object.entries(WEAPONS).map(([id, w]) => ({
        id,
        name: w.name,
        head: 'o\u2018lim',
        body: w.body,
        legs: w.legs,
        mag: w.mag,
        auto: w.auto
      }));
    },

    pushQuickChat(text, from) {
      const log = $('quick-chat-log');
      if (!log) return;
      const row = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = (from || '?') + ': ';
      b.style.color = '#22d3ee';
      row.appendChild(b);
      row.appendChild(document.createTextNode(text));
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
      while (log.children.length > 30) log.removeChild(log.firstChild);
    }
  };

  window.Game = Game;
})();
