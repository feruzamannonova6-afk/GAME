/* NEON CORE ULTRA 3D — klient boshqaruvi.
 * Akkaunt, do'stlar, do'kon, keyslar, xona lobbisi, chat, ovozli chat (WebRTC)
 * va 3D dvijok (engine.js) bilan tarmoq (net.js) o'rtasidagi bog'lovchi.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const G = window.Game;
  const Net = window.Net;

  const state = {
    catalog: null,
    me: null,
    room: null,
    friends: { friends: [], incoming: [], outgoing: [] },
    shopTab: 'weapon',
    inMatch: false,
    lastSolo: null,
    bound: false
  };

  const voice = {
    on: false,
    stream: null,
    pcs: new Map(),
    audios: new Map(),
    pending: new Map()
  };

  // =========================================================================
  // Yordamchi
  // =========================================================================
  function toast(message, kind) {
    const layer = $('toast-layer');
    if (!layer || !message) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = message;
    layer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function showScreen(name) {
    const map = { auth: 'screen-auth', hub: 'screen-hub', room: 'screen-room' };
    for (const key of Object.keys(map)) {
      const el = $(map[key]);
      if (!el) continue;
      el.classList.toggle('hidden', key !== name);
    }
    if (name !== 'hub') closeModals();
  }

  function closeModals() {
    for (const id of ['modal-shop', 'modal-cases', 'modal-gift', 'modal-profile']) {
      $(id)?.classList.add('hidden');
    }
  }

  function openModal(id) {
    $(id)?.classList.remove('hidden');
  }

  function label(kind, id) {
    const c = state.catalog;
    if (!c) return id;
    const bucket =
      kind === 'weapon' ? c.weapons :
      kind === 'outfit' ? c.outfits :
      kind === 'skin' ? c.skins :
      kind === 'knifeSkin' ? c.knifeSkins : null;
    return (bucket && bucket[id] && bucket[id].name) || id;
  }

  function price(kind, id) {
    const c = state.catalog;
    if (!c) return 0;
    const bucket =
      kind === 'weapon' ? c.weapons :
      kind === 'outfit' ? c.outfits :
      kind === 'skin' ? c.skins :
      kind === 'knifeSkin' ? c.knifeSkins : null;
    return (bucket && bucket[id] && bucket[id].price) || 0;
  }

  function coinText(user) {
    if (!user) return '0';
    return user.unlimited ? '\u221E' : String(user.coins);
  }

  // =========================================================================
  // Profil / hub
  // =========================================================================
  function applyUser(user) {
    if (!user) return;
    state.me = user;
    Net.user = user;

    const coinsEl = $('hub-coins');
    if (coinsEl) coinsEl.textContent = coinText(user);

    const nameEl = $('hub-username');
    if (nameEl) nameEl.textContent = user.username;

    const pill = $('hub-user-pill');
    if (pill) pill.classList.toggle('owner', Boolean(user.owner));

    const profName = $('profile-name');
    if (profName) profName.textContent = user.username;

    const avatar = $('profile-avatar');
    if (avatar) avatar.textContent = (user.username || '?').slice(0, 1).toUpperCase();

    const meta = $('profile-meta');
    if (meta) meta.textContent = 'LVL ' + user.level + (user.owner ? ' \u00b7 EGASI' : '');

    const ownerBadge = $('profile-owner-badge');
    if (ownerBadge) ownerBadge.classList.toggle('hidden', !user.owner);

    const setText = (id, value) => {
      const el = $(id);
      if (el) el.textContent = value;
    };
    setText('stat-kills', user.kills);
    setText('stat-wins', user.wins);
    setText('stat-matches', user.matches);
    setText('pf-name', user.username);
    setText('pf-coins', user.unlimited ? '\u221E cheksiz' : user.coins);
    setText('pf-level', user.level);

    const eq = user.equipped || {};
    setText('eq-weapon', label('weapon', eq.weaponId || 'rifle'));
    setText('eq-skin', label('skin', eq.skinId || 'standard'));
    setText('eq-outfit', label('outfit', eq.outfitId || 'default'));
    setText('eq-knife', label('knifeSkin', eq.knifeSkinId || 'steel'));

    if (G) G.setProfile(user);
  }

  async function refreshUser() {
    try {
      const user = await Net.me();
      applyUser(user);
      return user;
    } catch (err) {
      return null;
    }
  }

  async function refreshLeaderboard() {
    const box = $('leaderboard');
    if (!box) return;
    try {
      const data = await Net.api('/api/leaderboard');
      const list = data.leaderboard || [];
      box.innerHTML = '';
      if (!list.length) {
        box.innerHTML = '<div class="tiny muted">Hozircha natija yo\u2018q.</div>';
        return;
      }
      list.forEach((row, i) => {
        const item = document.createElement('div');
        item.className = 'list-item';
        const pos = document.createElement('b');
        pos.textContent = '#' + (i + 1);
        pos.style.color = i === 0 ? '#fbbf24' : '#8ba7c2';
        const name = document.createElement('span');
        name.className = 'grow';
        name.textContent = row.username + (row.owner ? ' \u2605' : '');
        const kills = document.createElement('span');
        kills.className = 'pill tiny';
        kills.textContent = row.kills + ' kill';
        item.append(pos, name, kills);
        box.appendChild(item);
      });
    } catch (err) {
      box.innerHTML = '<div class="tiny muted">Reytingni yuklab bo\u2018lmadi.</div>';
    }
  }

  // =========================================================================
  // Do'stlar
  // =========================================================================
  function renderFriends() {
    const box = $('friends-list');
    const reqBox = $('friend-requests');
    const countEl = $('friend-count');
    if (!box) return;
    const data = state.friends || { friends: [], incoming: [] };
    if (countEl) countEl.textContent = String((data.friends || []).length);

    box.innerHTML = '';
    if (!(data.friends || []).length) {
      box.innerHTML = '<div class="tiny muted">Do\u2018stlar yo\u2018q. Ism bo\u2018yicha qo\u2018shing.</div>';
    }
    (data.friends || []).forEach((f) => {
      const item = document.createElement('div');
      item.className = 'list-item';

      const dot = document.createElement('span');
      dot.className = 'dot' + (f.online ? ' on' : '');

      const name = document.createElement('span');
      name.className = 'grow';
      name.textContent = f.username + (f.owner ? ' \u2605' : '');

      const invite = document.createElement('button');
      invite.className = 'btn sm ghost';
      invite.type = 'button';
      invite.textContent = '\u2694';
      invite.title = 'Xonaga taklif qilish';
      invite.onclick = () => {
        if (!state.room) return toast('Avval xona yarating', 'warn');
        Net.send('room:invite', { username: f.username });
      };

      const gift = document.createElement('button');
      gift.className = 'btn sm ghost';
      gift.type = 'button';
      gift.textContent = '\uD83C\uDF81';
      gift.title = 'Sovg\u2018a / pul yuborish';
      gift.onclick = () => openGift(f.username);

      const del = document.createElement('button');
      del.className = 'btn sm ghost';
      del.type = 'button';
      del.textContent = '\u2715';
      del.title = 'Do\u2018stlikni uzish';
      del.onclick = async () => {
        try {
          const res = await Net.api('/api/friends/remove', { method: 'POST', body: { username: f.username } });
          state.friends = res;
          renderFriends();
          toast('Do\u2018stlik uzildi');
        } catch (err) {
          toast(err.message, 'warn');
        }
      };

      item.append(dot, name, invite, gift, del);
      box.appendChild(item);
    });

    if (!reqBox) return;
    reqBox.innerHTML = '';
    const incoming = data.incoming || [];
    if (!incoming.length) {
      reqBox.innerHTML = '<div class="tiny muted">Yangi so\u2018rov yo\u2018q.</div>';
      return;
    }
    incoming.forEach((f) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      const name = document.createElement('span');
      name.className = 'grow';
      name.textContent = f.username;
      const ok = document.createElement('button');
      ok.className = 'btn sm';
      ok.type = 'button';
      ok.textContent = 'Qabul';
      ok.onclick = async () => {
        try {
          const res = await Net.api('/api/friends/accept', { method: 'POST', body: { username: f.username } });
          state.friends = res.friends || state.friends;
          renderFriends();
          toast(f.username + ' do\u2018st bo\u2018ldi');
        } catch (err) {
          toast(err.message, 'warn');
        }
      };
      item.append(name, ok);
      reqBox.appendChild(item);
    });
  }

  async function refreshFriends() {
    try {
      state.friends = await Net.api('/api/friends');
      renderFriends();
    } catch (err) {
      /* jim */
    }
  }

  // =========================================================================
  // Do'kon
  // =========================================================================
  function renderShop() {
    const grid = $('shop-grid');
    if (!grid || !state.catalog) return;
    const kind = state.shopTab;
    const owned = (state.me && state.me.inventory) || {};
    const ownedIds =
      kind === 'weapon' ? owned.weapons || [] :
      kind === 'skin' ? owned.skins || [] :
      kind === 'knifeSkin' ? owned.knifeSkins || [] :
      owned.outfits || [];
    const bucket =
      kind === 'weapon' ? state.catalog.weapons :
      kind === 'skin' ? state.catalog.skins :
      kind === 'knifeSkin' ? state.catalog.knifeSkins :
      state.catalog.outfits;

    grid.innerHTML = '';
    Object.keys(bucket || {}).forEach((id) => {
      const item = bucket[id];
      const card = document.createElement('div');
      card.className = 'item';

      const swatch = document.createElement('div');
      swatch.className = 'swatch';
      swatch.style.background = swatchColor(kind, id);

      const nm = document.createElement('div');
      nm.className = 'nm';
      nm.textContent = item.name;

      const pr = document.createElement('div');
      pr.className = 'pr';
      pr.textContent = item.price ? item.price + ' \uD83E\uDE99' : 'Bepul';

      const extra = document.createElement('div');
      extra.className = 'dmg';
      if (kind === 'weapon') {
        extra.textContent = 'Tana ' + item.body + ' \u00b7 Oyoq ' + item.legs + ' \u00b7 Bosh o\u2018lim \u00b7 ' + item.mag + ' o\u2018q';
      } else {
        extra.textContent = ownedIds.includes(id) ? 'Sizda bor' : 'Sotib olish mumkin';
      }

      const btn = document.createElement('button');
      btn.className = 'btn sm block';
      btn.type = 'button';
      const isOwned = ownedIds.includes(id) || (state.me && state.me.unlimited);
      if (isOwned) {
        btn.textContent = 'Tanlash';
        btn.onclick = () => equip(kind, id);
      } else {
        btn.textContent = 'Sotib olish';
        btn.onclick = () => buy(kind, id);
      }

      card.append(swatch, nm, pr, extra, btn);
      grid.appendChild(card);
    });
  }

  function swatchColor(kind, id) {
    if (kind === 'weapon') {
      return {
        rifle: 'linear-gradient(140deg,#0ea5e9,#1e3a8a)',
        ak: 'linear-gradient(140deg,#f59e0b,#7c2d12)',
        m4: 'linear-gradient(140deg,#22d3ee,#0f766e)',
        awp: 'linear-gradient(140deg,#a78bfa,#312e81)',
        sniper: 'linear-gradient(140deg,#38bdf8,#1e1b4b)',
        shotgun: 'linear-gradient(140deg,#fb7185,#7f1d1d)',
        smg: 'linear-gradient(140deg,#34d399,#065f46)',
        pistol: 'linear-gradient(140deg,#94a3b8,#334155)',
        knife: 'linear-gradient(140deg,#e2e8f0,#64748b)'
      }[id] || 'linear-gradient(140deg,#334155,#0f172a)';
    }
    if (kind === 'outfit') {
      return {
        default: 'linear-gradient(140deg,#1e3a52,#0b1220)',
        neon_samurai: 'linear-gradient(140deg,#f43f5e,#7c3aed)',
        solar_gold: 'linear-gradient(140deg,#fbbf24,#b45309)',
        arctic_void: 'linear-gradient(140deg,#e0f2fe,#38bdf8)',
        shadow_ops: 'linear-gradient(140deg,#334155,#020617)',
        magma_king: 'linear-gradient(140deg,#f97316,#7f1d1d)'
      }[id] || 'linear-gradient(140deg,#1e3a52,#0b1220)';
    }
    if (kind === 'knifeSkin') {
      return {
        steel: 'linear-gradient(140deg,#cbd5e1,#475569)',
        neon_edge: 'linear-gradient(140deg,#22d3ee,#a855f7)',
        dragon_glass: 'linear-gradient(140deg,#f43f5e,#0ea5e9)',
        toxic_blade: 'linear-gradient(140deg,#a3e635,#166534)'
      }[id] || 'linear-gradient(140deg,#cbd5e1,#475569)';
    }
    return {
      standard: 'linear-gradient(140deg,#22d3ee,#0ea5e9)',
      hyper_crimson: 'linear-gradient(140deg,#ef4444,#7f1d1d)',
      cyber_emerald: 'linear-gradient(140deg,#34d399,#065f46)',
      galaxy_pulse: 'linear-gradient(140deg,#8b5cf6,#ec4899)',
      void_ice: 'linear-gradient(140deg,#e0f2fe,#60a5fa)',
      golden_royal: 'linear-gradient(140deg,#fbbf24,#92400e)'
    }[id] || 'linear-gradient(140deg,#22d3ee,#0ea5e9)';
  }

  async function buy(kind, id) {
    try {
      const res = await Net.api('/api/shop/buy', { method: 'POST', body: { kind, itemId: id } });
      applyUser(res.user);
      renderShop();
      toast('Sotib olindi: ' + label(kind, id));
    } catch (err) {
      toast(err.message, 'warn');
    }
  }

  async function equip(kind, id) {
    const body = {};
    if (kind === 'weapon') body.weaponId = id;
    if (kind === 'outfit') body.outfitId = id;
    if (kind === 'skin') body.skinId = id;
    if (kind === 'knifeSkin') body.knifeSkinId = id;
    try {
      const res = await Net.api('/api/profile/equip', { method: 'POST', body });
      applyUser(res.user);
      renderShop();
      toast('Jihozlandi: ' + label(kind, id));
    } catch (err) {
      toast(err.message, 'warn');
    }
  }

  // =========================================================================
  // Keyslar
  // =========================================================================
  function renderCases() {
    const grid = $('case-grid');
    if (!grid || !state.catalog) return;
    grid.innerHTML = '';
    Object.keys(state.catalog.cases || {}).forEach((id) => {
      const c = state.catalog.cases[id];
      const card = document.createElement('div');
      card.className = 'case-card';
      const h = document.createElement('div');
      h.style.fontSize = '20px';
      h.textContent = '\uD83C\uDF81';
      const nm = document.createElement('div');
      nm.style.fontWeight = '800';
      nm.style.margin = '6px 0';
      nm.textContent = c.name;
      const pr = document.createElement('div');
      pr.className = 'tiny';
      pr.style.color = '#fbbf24';
      pr.textContent = c.price + ' tanga';
      const btn = document.createElement('button');
      btn.className = 'btn sm gold block';
      btn.type = 'button';
      btn.style.marginTop = '10px';
      btn.textContent = 'Ochish';
      btn.onclick = () => openCase(id);
      card.append(h, nm, pr, btn);
      grid.appendChild(card);
    });
  }

  async function openCase(caseId) {
    const box = $('case-open');
    try {
      if (box) box.innerHTML = '<div class="tiny muted">Ochilmoqda\u2026</div>';
      const res = await Net.api('/api/cases/open', { method: 'POST', body: { caseId } });
      applyUser(res.user);
      if (box) {
        box.innerHTML = '';
        const title = document.createElement('div');
        title.className = 'case-reward';
        title.textContent = res.reward.label;
        const sub = document.createElement('div');
        sub.className = 'tiny muted';
        sub.textContent = 'Yutuq qo\u2018shildi';
        box.append(title, sub);
      }
      toast('Yutuq: ' + res.reward.label);
      renderShop();
    } catch (err) {
      if (box) box.innerHTML = '';
      toast(err.message, 'warn');
    }
  }

  // =========================================================================
  // Sovg'a / pul yuborish
  // =========================================================================
  function openGift(username) {
    const sel = $('gift-friend');
    if (!sel) return;
    sel.innerHTML = '';
    const list = state.friends.friends || [];
    if (!list.length) return toast('Avval do\u2018st qo\u2018shing', 'warn');
    list.forEach((f) => {
      const opt = document.createElement('option');
      opt.value = f.username;
      opt.textContent = f.username + (f.owner ? ' \u2605' : '');
      sel.appendChild(opt);
    });
    if (username) sel.value = username;
    fillGiftItems();
    updateGiftKind();
    openModal('modal-gift');
  }

  function fillGiftItems() {
    const sel = $('gift-item');
    if (!sel || !state.me) return;
    const inv = state.me.inventory || {};
    sel.innerHTML = '';
    const groups = [
      ['weapon', inv.weapons || []],
      ['skin', inv.skins || []],
      ['outfit', inv.outfits || []],
      ['knifeSkin', inv.knifeSkins || []]
    ];
    let total = 0;
    groups.forEach(([kind, ids]) => {
      ids.forEach((id) => {
        const opt = document.createElement('option');
        opt.value = kind + ':' + id;
        opt.textContent = label(kind, id);
        sel.appendChild(opt);
        total++;
      });
    });
    if (!total) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Buyum yo\u2018q';
      sel.appendChild(opt);
    }
  }

  function updateGiftKind() {
    const kind = $('gift-kind')?.value || 'coins';
    $('gift-coins-wrap')?.classList.toggle('hidden', kind !== 'coins');
    $('gift-item-wrap')?.classList.toggle('hidden', kind !== 'item');
  }

  async function sendGift() {
    const username = $('gift-friend')?.value;
    const kind = $('gift-kind')?.value || 'coins';
    if (!username) return toast('Do\u2018st tanlang', 'warn');
    try {
      if (kind === 'coins') {
        const amount = Math.round(Number($('gift-amount')?.value));
        if (!Number.isFinite(amount) || amount < 1) return toast('Summa noto\u2018g\u2018ri', 'warn');
        const res = await Net.api('/api/friends/send', {
          method: 'POST',
          body: { username, kind: 'coins', amount }
        });
        if (res.user) applyUser(res.user);
        toast(username + ' ga ' + amount + ' tanga yuborildi');
      } else {
        const raw = $('gift-item')?.value || '';
        if (!raw) return toast('Buyum tanlang', 'warn');
        const [itemKind, itemId] = raw.split(':');
        const res = await Net.api('/api/friends/send', {
          method: 'POST',
          body: { username, kind: 'item', itemKind, itemId }
        });
        if (res.user) applyUser(res.user);
        toast(username + ' ga ' + label(itemKind, itemId) + ' yuborildi');
      }
      $('modal-gift')?.classList.add('hidden');
    } catch (err) {
      toast(err.message, 'warn');
    }
  }

  // =========================================================================
  // Xonalar
  // =========================================================================
  function renderRooms(list) {
    const box = $('rooms-list');
    if (!box) return;
    box.innerHTML = '';
    if (!list || !list.length) {
      box.innerHTML = '<div class="tiny muted">Ochiq xona yo\u2018q. O\u2018zingiz yarating.</div>';
      return;
    }
    list.forEach((r) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      const info = document.createElement('span');
      info.className = 'grow';
      info.innerHTML =
        '<b>' + r.code + '</b> \u00b7 ' + r.modeName +
        '<span class="tiny muted"> \u00b7 ' + r.players + '/' + r.maxPlayers + ' \u00b7 ' + r.zone + '</span>';
      const join = document.createElement('button');
      join.className = 'btn sm';
      join.type = 'button';
      join.textContent = 'Kirish';
      join.onclick = () => Net.send('room:join', { code: r.code });
      item.append(info, join);
      box.appendChild(item);
    });
  }

  function renderRoom(room) {
    if (!room) return;
    state.room = room;
    if (G) G.setRoom(room);
    showScreen('room');

    const code = $('room-code');
    if (code) code.textContent = room.code;
    const modePill = $('room-mode-pill');
    if (modePill) modePill.textContent = room.modeName;
    const zonePill = $('room-zone-pill');
    if (zonePill) zonePill.textContent = room.zone;
    const chatState = $('room-chat-state');
    if (chatState) chatState.textContent = room.members.length + ' o\u2018yinchi';

    const me = room.members.find((m) => m.id === (state.me && state.me.id));
    const isHost = Boolean(me && me.isHost);

    const blue = $('team-blue');
    const red = $('team-red');
    if (blue) {
      blue.innerHTML = '<div class="team-head blue">KO\u2018K JAMOA</div>';
      room.members.filter((m) => m.team === 'blue').forEach((m) => blue.appendChild(playerCard(m)));
    }
    if (red) {
      red.innerHTML = '<div class="team-head red">QIZIL JAMOA</div>';
      room.members.filter((m) => m.team === 'red').forEach((m) => red.appendChild(playerCard(m)));
    }

    const readyBtn = $('btn-ready');
    if (readyBtn) {
      readyBtn.textContent = me && me.ready ? 'TAYYOR \u2713' : 'TAYYORMAN';
      readyBtn.classList.toggle('gold', Boolean(me && me.ready));
    }
    const startBtn = $('btn-start');
    if (startBtn) {
      startBtn.disabled = !isHost;
      startBtn.textContent = isHost ? 'JANGNI BOSHLASH' : 'HOST KUTILMOQDA';
    }

    const reqCount = $('room-req-count');
    if (reqCount) reqCount.textContent = String((room.requests || []).length);

    const reqBox = $('room-requests');
    if (reqBox) {
      reqBox.innerHTML = '';
      const requests = room.requests || [];
      if (!requests.length) {
        reqBox.innerHTML = '<div class="tiny muted">So\u2018rov yo\u2018q.</div>';
      }
      requests.forEach((r) => {
        const item = document.createElement('div');
        item.className = 'list-item';
        const nm = document.createElement('span');
        nm.className = 'grow';
        nm.textContent = r.username;
        if (isHost) {
          const ok = document.createElement('button');
          ok.className = 'btn sm';
          ok.type = 'button';
          ok.textContent = 'Qabul';
          ok.onclick = () => Net.send('room:approve', { playerId: r.id });
          const no = document.createElement('button');
          no.className = 'btn sm ghost';
          no.type = 'button';
          no.textContent = '\u2715';
          no.onclick = () => Net.send('room:reject', { playerId: r.id });
          item.append(nm, ok, no);
        } else {
          item.append(nm);
        }
        reqBox.appendChild(item);
      });
    }
  }

  function playerCard(m) {
    const card = document.createElement('div');
    card.className = 'pcard ' + (m.team === 'red' ? 'red' : 'blue');
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = (m.username || '?').slice(0, 1).toUpperCase();
    const info = document.createElement('div');
    info.className = 'grow';
    const nm = document.createElement('div');
    nm.style.fontWeight = '700';
    nm.style.fontSize = '13px';
    nm.textContent = m.username + (m.owner ? ' \u2605' : '');
    const meta = document.createElement('div');
    meta.className = 'tiny muted';
    meta.textContent = (m.isHost ? 'HOST \u00b7 ' : '') + (m.ready ? 'tayyor' : 'kutmoqda');
    info.append(nm, meta);
    card.append(avatar, info);
    return card;
  }

  // =========================================================================
  // Jang
  // =========================================================================
  function startSolo(mode) {
    if (!G) return;
    const zone = $('solo-zone')?.value || 'erangel';
    state.lastSolo = { mode, zone };
    closeModals();
    showScreen('game');
    state.inMatch = true;
    G.startSolo({ mode, zone, bots: mode === 'training' ? 0 : 6 });
  }

  function startOnlineMatch(room, spawns) {
    if (!G) return;
    const me = room.members.find((m) => m.id === (state.me && state.me.id));
    if (!me) return;
    closeModals();
    showScreen('game');
    state.inMatch = true;
    G.startOnline({
      room,
      myId: me.id,
      team: me.team,
      send: (type, payload) => Net.send(type, payload)
    });
    if (spawns) G.netSpawns(spawns);
  }

  function showResult(payload) {
    state.inMatch = false;
    const modal = $('modal-result');
    if (!modal) return;
    const winner = payload.winner;
    const title = $('result-title');
    if (title) {
      const iWon = winner === 'draw' ? null : winner === 'blue';
      title.textContent = winner === 'draw' ? 'DURRANG' : iWon === null ? 'JANG TUGADI' : 'JANG TUGADI';
    }
    const score = $('result-score');
    if (score) score.textContent = (payload.score?.blue ?? 0) + ' : ' + (payload.score?.red ?? 0);
    const stats = $('result-stats');
    if (stats) stats.textContent = (payload.kills || 0) + ' kill / ' + (payload.deaths || 0) + ' o\u2018lim';

    const mine = (payload.rewards || []).find((r) => state.me && r.id === state.me.id);
    const rewardEl = $('result-reward');
    if (rewardEl) rewardEl.textContent = '+' + (mine ? mine.coins : 0) + ' \uD83E\uDE99';

    const box = $('result-rewards');
    if (box) {
      box.innerHTML = '';
      (payload.rewards || []).forEach((r) => {
        const item = document.createElement('div');
        item.className = 'list-item';
        const nm = document.createElement('span');
        nm.className = 'grow';
        nm.textContent = r.username + (r.won ? ' \uD83C\uDFC6' : '');
        const coins = document.createElement('span');
        coins.className = 'pill tiny gold';
        coins.textContent = '+' + r.coins;
        item.append(nm, coins);
        box.appendChild(item);
      });
    }
    modal.classList.remove('hidden');
    refreshUser();
  }

  // =========================================================================
  // Ovozli chat (WebRTC mesh)
  // =========================================================================
  function voiceSupported() {
    return Boolean(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  function ensurePeer(peerId) {
    if (voice.pcs.has(peerId)) return voice.pcs.get(peerId);
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    voice.pcs.set(peerId, pc);
    if (voice.stream) {
      for (const track of voice.stream.getTracks()) pc.addTrack(track, voice.stream);
    }
    pc.onicecandidate = (ev) => {
      if (ev.candidate) Net.send('voice:signal', { targetId: peerId, data: { candidate: ev.candidate } });
    };
    pc.ontrack = (ev) => {
      let audio = voice.audios.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        voice.audios.set(peerId, audio);
      }
      audio.srcObject = ev.streams[0];
    };
    return pc;
  }

  async function callPeer(peerId) {
    try {
      const pc = ensurePeer(peerId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      Net.send('voice:signal', { targetId: peerId, data: { sdp: pc.localDescription } });
    } catch (err) {
      console.warn('[voice] offer', err);
    }
  }

  async function toggleVoice() {
    if (!voiceSupported()) return toast('Bu qurilmada ovozli chat qo\u2018llanmaydi', 'warn');
    const btn = $('btn-voice-room');
    if (voice.on) {
      voice.on = false;
      Net.send('voice:leave', {});
      if (voice.stream) voice.stream.getTracks().forEach((t) => t.stop());
      voice.stream = null;
      for (const pc of voice.pcs.values()) pc.close();
      voice.pcs.clear();
      for (const audio of voice.audios.values()) audio.remove();
      voice.audios.clear();
      if (btn) btn.textContent = '\uD83C\uDF99 Ovozli chat';
      toast('Ovozli chat o\u2018chirildi');
      return;
    }
    try {
      voice.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      voice.on = true;
      Net.send('voice:join', { on: true });
      if (btn) btn.textContent = '\uD83D\uDD34 Ovoz yoniq';
      toast('Ovozli chat yoniq');
    } catch (err) {
      toast('Mikrofonga ruxsat berilmadi', 'warn');
    }
  }

  async function handleVoiceSignal(msg) {
    if (!voice.on || !msg || !msg.from) return;
    const pc = ensurePeer(msg.from);
    const data = msg.data || {};
    try {
      if (data.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        if (data.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          Net.send('voice:signal', { targetId: msg.from, data: { sdp: pc.localDescription } });
        }
      } else if (data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      }
    } catch (err) {
      console.warn('[voice] signal', err);
    }
  }

  // =========================================================================
  // Tarmoq hodisalari
  // =========================================================================
  function bindNet() {
    if (state.bound) return;
    state.bound = true;

    Net.on('welcome', (msg) => {
      const el = $('online-count');
      if (el) el.textContent = msg.online + ' online';
      const chat = $('chat-online');
      if (chat) chat.textContent = msg.online + ' online';
      if (msg.user) applyUser(msg.user);
      Net.send('rooms:list');
    });

    Net.on('presence', (msg) => {
      const el = $('online-count');
      if (el) el.textContent = msg.online + ' online';
      const chat = $('chat-online');
      if (chat) chat.textContent = msg.online + ' online';
    });

    Net.on('rooms:list', (msg) => renderRooms(msg.rooms));

    Net.on('room:update', (msg) => {
      if (!msg.room) return;
      renderRoom(msg.room);
      if (msg.notice) toast(msg.notice);
      if (msg.room.state === 'live' && !state.inMatch) startOnlineMatch(msg.room, null);
    });

    Net.on('room:left', () => {
      state.room = null;
      showScreen('hub');
      Net.send('rooms:list');
    });

    Net.on('room:request', (msg) => {
      toast(msg.from + ' xonaga kirishni so\u2018radi');
    });

    Net.on('room:invite', (msg) => {
      toast(msg.from + ' sizni ' + msg.modeName + ' xonasiga taklif qildi: ' + msg.roomCode);
      if (window.confirm(msg.from + ' sizni xonaga taklif qildi. Qo\u2018shilasizmi?')) {
        Net.send('room:join', { code: msg.roomCode });
      }
    });

    Net.on('match:start', (msg) => {
      if (!msg.room) return;
      startOnlineMatch(msg.room, msg.spawns);
    });

    Net.on('state', (msg) => { if (G) G.netState(msg.players); });
    Net.on('shotfx', (msg) => { if (G) G.netShotFx(msg); });
    Net.on('damage', (msg) => { if (G) G.netDamage(msg); });
    Net.on('kill', (msg) => { if (G) G.netKill(msg); });
    Net.on('respawn', (msg) => { if (G) G.netRespawn(msg); });

    Net.on('match:end', (msg) => {
      if (G) G.netEnd(msg);
      showResult(msg);
    });

    Net.on('chat', (msg) => {
      const box = msg.scope === 'lobby' ? $('lobby-chat-log') : $('room-chat-log');
      if (!box) return;
      const row = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = (msg.from || '?') + ': ';
      b.style.color = '#22d3ee';
      row.appendChild(b);
      row.appendChild(document.createTextNode(msg.text || ''));
      box.appendChild(row);
      box.scrollTop = box.scrollHeight;
      while (box.children.length > 60) box.removeChild(box.firstChild);
    });

    Net.on('notice', (msg) => toast(msg.message));
    Net.on('error', (msg) => toast(msg.error || 'Xato', 'warn'));

    Net.on('economy:update', (msg) => {
      if (!state.me) return;
      state.me.coins = msg.coins;
      state.me.unlimited = msg.unlimited;
      applyUser(state.me);
    });

    Net.on('friends:update', (msg) => {
      state.friends = {
        friends: msg.friends || [],
        incoming: msg.incoming || [],
        outgoing: msg.outgoing || []
      };
      renderFriends();
    });

    Net.on('friends:request', (msg) => toast(msg.from + ' do\u2018stlik so\u2018rovi yubordi'));

    Net.on('gift', (msg) => {
      toast(msg.from + ' sovg\u2018a yubordi: ' + (msg.kind === 'coins' ? msg.amount + ' tanga' : label(msg.kind, msg.itemId)));
      refreshUser();
    });

    Net.on('voice:peers', (msg) => {
      if (!voice.on) return;
      for (const peer of msg.peers || []) callPeer(peer.id);
    });

    Net.on('voice:peer-joined', (msg) => {
      if (!voice.on || !msg.on) return;
      callPeer(msg.id);
    });

    Net.on('voice:peer-left', (msg) => {
      const pc = voice.pcs.get(msg.id);
      if (pc) { try { pc.close(); } catch (_) {} voice.pcs.delete(msg.id); }
      const audio = voice.audios.get(msg.id);
      if (audio) { audio.remove(); voice.audios.delete(msg.id); }
    });

    Net.on('voice:signal', handleVoiceSignal);

    Net.on('close', () => {
      const el = $('room-chat-state');
      if (el) el.textContent = 'uzildi';
    });

    Net.on('reconnected', () => {
      toast('Qayta ulandi');
      Net.send('rooms:list');
    });

    Net.on('auth:expired', () => {
      showScreen('auth');
      toast('Sessiya tugadi, qaytadan kiring', 'warn');
    });
  }

  // =========================================================================
  // UI hodisalari
  // =========================================================================
  function bindUI() {
    // --- auth ---
    let authMode = 'login';
    const tabs = { login: $('tab-login'), register: $('tab-register') };
    const setAuthMode = (mode) => {
      authMode = mode;
      tabs.login?.classList.toggle('on', mode === 'login');
      tabs.register?.classList.toggle('on', mode === 'register');
      const submit = $('auth-submit');
      if (submit) submit.textContent = mode === 'login' ? 'KIRISH' : 'AKKAUNT YARATISH';
      const err = $('auth-err');
      if (err) err.textContent = '';
    };
    tabs.login?.addEventListener('click', () => setAuthMode('login'));
    tabs.register?.addEventListener('click', () => setAuthMode('register'));
    setAuthMode('login');

    $('auth-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const username = $('auth-username')?.value.trim();
      const password = $('auth-password')?.value;
      const errEl = $('auth-err');
      const submit = $('auth-submit');
      if (errEl) errEl.textContent = '';
      if (!username || !password) {
        if (errEl) errEl.textContent = 'Ism va parolni kiriting';
        return;
      }
      if (submit) { submit.disabled = true; submit.textContent = '\u2026'; }
      try {
        const user = authMode === 'login'
          ? await Net.login(username, password)
          : await Net.register(username, password);
        applyUser(user);
        await boot();
      } catch (err) {
        if (errEl) errEl.textContent = err.message;
      } finally {
        if (submit) {
          submit.disabled = false;
          submit.textContent = authMode === 'login' ? 'KIRISH' : 'AKKAUNT YARATISH';
        }
      }
    });

    $('btn-guest')?.addEventListener('click', async () => {
      const name = 'mehmon' + Math.floor(1000 + Math.random() * 9000);
      const pass = 'parol' + Math.floor(1000 + Math.random() * 9000);
      try {
        const user = await Net.register(name, pass);
        applyUser(user);
        await boot();
      } catch (err) {
        toast(err.message, 'warn');
      }
    });

    // --- hub ---
    document.querySelectorAll('[data-solo]').forEach((btn) => {
      btn.addEventListener('click', () => startSolo(btn.getAttribute('data-solo')));
    });

    $('btn-create-room')?.addEventListener('click', () => {
      Net.send('room:create', {
        mode: $('room-mode')?.value || '1v1',
        zone: $('room-zone')?.value || 'erangel',
        requiresApproval: Boolean($('room-approval')?.checked)
      });
    });

    $('btn-join-code')?.addEventListener('click', () => {
      const code = window.prompt('Xona kodini kiriting (masalan AB12C)');
      if (code && code.trim()) Net.send('room:join', { code: code.trim().toUpperCase() });
    });

    $('btn-refresh-rooms')?.addEventListener('click', () => Net.send('rooms:list'));
    $('btn-refresh-lb')?.addEventListener('click', refreshLeaderboard);

    $('lobby-chat-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = $('lobby-chat-input');
      const text = input?.value.trim();
      if (!text) return;
      Net.send('chat', { scope: 'lobby', text });
      input.value = '';
    });

    $('friend-add-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const input = $('friend-add-input');
      const username = input?.value.trim();
      if (!username) return;
      try {
        const res = await Net.api('/api/friends/request', { method: 'POST', body: { username } });
        input.value = '';
        toast(res.accepted ? username + ' do\u2018st bo\u2018ldi' : 'So\u2018rov yuborildi');
        refreshFriends();
      } catch (err) {
        toast(err.message, 'warn');
      }
    });

    // --- modal ochish ---
    $('btn-open-shop')?.addEventListener('click', () => { renderShop(); openModal('modal-shop'); });
    $('btn-open-cases')?.addEventListener('click', () => { renderCases(); openModal('modal-cases'); });
    $('btn-open-profile')?.addEventListener('click', () => { renderDamageTable(); openModal('modal-profile'); });
    $('btn-gift-open')?.addEventListener('click', () => openGift());
    $('btn-send-gift')?.addEventListener('click', sendGift);
    $('gift-kind')?.addEventListener('change', updateGiftKind);

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-close');
        $(id)?.classList.add('hidden');
      });
    });

    $('shop-tabs')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-kind]');
      if (!btn) return;
      state.shopTab = btn.getAttribute('data-kind');
      document.querySelectorAll('#shop-tabs button').forEach((b) => b.classList.toggle('on', b === btn));
      renderShop();
    });

    $('btn-reset-loadout')?.addEventListener('click', async () => {
      try {
        const res = await Net.api('/api/profile/equip', {
          method: 'POST',
          body: { outfitId: 'default', weaponId: 'rifle', skinId: 'standard', knifeSkinId: 'steel' }
        });
        applyUser(res.user);
        toast('Jihoz standartga qaytdi');
      } catch (err) {
        toast(err.message, 'warn');
      }
    });

    $('btn-logout')?.addEventListener('click', async () => {
      await Net.logout();
      state.me = null;
      showScreen('auth');
    });

    // --- room ---
    $('btn-ready')?.addEventListener('click', () => {
      const me = state.room?.members.find((m) => m.id === (state.me && state.me.id));
      Net.send('room:ready', { ready: !(me && me.ready) });
    });

    $('btn-start')?.addEventListener('click', () => Net.send('room:start', {}));

    $('btn-leave-room')?.addEventListener('click', () => {
      if (G) G.stop();
      Net.send('room:leave', {});
      state.room = null;
      showScreen('hub');
      Net.send('rooms:list');
    });

    $('btn-copy-code')?.addEventListener('click', async () => {
      const code = state.room?.code;
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        toast('Kod nusxalandi: ' + code);
      } catch (_) {
        toast('Kod: ' + code);
      }
    });

    $('btn-invite-friend')?.addEventListener('click', () => {
      const list = state.friends.friends || [];
      if (!list.length) return toast('Avval do\u2018st qo\u2018shing', 'warn');
      const names = list.map((f) => f.username);
      const pick = window.prompt('Kimni taklif qilamiz?\n' + names.join(', '));
      if (pick && pick.trim()) Net.send('room:invite', { username: pick.trim() });
    });

    $('btn-voice-room')?.addEventListener('click', toggleVoice);

    $('room-chat-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = $('room-chat-input');
      const text = input?.value.trim();
      if (!text) return;
      Net.send('chat', { scope: 'room', text });
      input.value = '';
    });

    // --- result ---
    $('btn-play-again')?.addEventListener('click', () => {
      $('modal-result')?.classList.add('hidden');
      if (state.room) {
        Net.send('room:ready', { ready: true });
        showScreen('room');
      } else if (state.lastSolo) {
        startSolo(state.lastSolo.mode);
      } else {
        showScreen('hub');
      }
    });

    $('btn-back-hub')?.addEventListener('click', () => {
      $('modal-result')?.classList.add('hidden');
      if (G) G.stop();
      if (state.room) Net.send('room:leave', {});
      state.room = null;
      showScreen('hub');
      Net.send('rooms:list');
      refreshUser();
    });

    // --- 3D dvijok hodisalari ---
    if (G) {
      G.on('end', (payload) => showResult(payload));
      G.on('voice:toggle', toggleVoice);
    }

    // --- mobil boshqaruv ko'rinishi ---
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;
    const mobile = $('mobile-ui');
    if (mobile) mobile.classList.toggle('hidden', !isTouch);
  }

  function renderDamageTable() {
    const table = $('dmg-table');
    if (!table || !G) return;
    const tbody = table.querySelector('tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    G.damageTable().forEach((row) => {
      const tr = document.createElement('tr');
      const cells = [row.name, row.head, String(row.body), String(row.legs)];
      cells.forEach((value) => {
        const td = document.createElement('td');
        td.textContent = value;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  // =========================================================================
  // Ishga tushirish
  // =========================================================================
  async function boot() {
    bindNet();
    try {
      state.catalog = await Net.catalog();
    } catch (err) {
      toast('Katalog yuklanmadi: ' + err.message, 'warn');
    }
    try {
      const user = await Net.me();
      applyUser(user);
    } catch (err) {
      showScreen('auth');
      return;
    }
    showScreen('hub');
    try {
      await Net.connect();
    } catch (err) {
      toast('Online ulanish yo\u2018q: ' + err.message, 'warn');
    }
    refreshLeaderboard();
    refreshFriends();
    Net.send('rooms:list');
  }

  function start() {
    bindUI();
    if (G) G.init();
    if (Net.token) {
      boot().catch((err) => {
        console.warn('[boot]', err);
        showScreen('auth');
      });
    } else {
      showScreen('auth');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
