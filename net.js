/* NEON CORE ULTRA 3D — tarmoq qatlami (REST + WebSocket + HTTP long-poll zaxira). */
(function () {
  'use strict';

  const listeners = new Map();
  const state = {
    token: null,
    user: null,
    catalog: null,
    ws: null,
    sid: null,
    polling: false,
    transport: 'ws',
    connected: false,
    reconnecting: false,
    queue: [],
    attempts: 0
  };

  function on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => listeners.get(type).delete(fn);
  }

  function emit(type, payload) {
    const set = listeners.get(type);
    if (set) for (const fn of [...set]) {
      try { fn(payload); } catch (err) { console.error('[net] listener', type, err); }
    }
    const any = listeners.get('*');
    if (any) for (const fn of [...any]) {
      try { fn(type, payload); } catch (err) { console.error('[net] listener *', err); }
    }
  }

  function dispatch(msg) {
    if (!msg || !msg.type) return;
    emit(msg.type, msg);
    emit('message', msg);
  }

  async function api(path, options = {}) {
    const opts = { method: options.method || 'GET', headers: {} };
    if (state.token) opts.headers.Authorization = 'Bearer ' + state.token;
    if (options.body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(options.body);
    }
    let res;
    try {
      res = await fetch(path, opts);
    } catch (_) {
      throw new Error('Serverga ulanib bo\u2018lmadi');
    }
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (res.status === 401 && state.token) {
      state.token = null;
      state.user = null;
      localStorage.removeItem('neon.token');
      emit('auth:expired');
    }
    if (!res.ok) throw new Error(data.error || `Xato (${res.status})`);
    return data;
  }

  function saveToken(token) {
    state.token = token;
    if (token) localStorage.setItem('neon.token', token);
    else localStorage.removeItem('neon.token');
  }

  function wsUrl() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/ws?token=${encodeURIComponent(state.token)}`;
  }

  function connect() {
    if (!state.token) return Promise.reject(new Error('Token yo\u2018q'));
    if (state.connected) return Promise.resolve();
    if (state.transport === 'poll') return startPolling();

    return new Promise((resolve, reject) => {
      let settled = false;
      let opened = false;
      let ws;

      const fallback = () => {
        if (settled) return;
        settled = true;
        state.ws = null;
        state.transport = 'poll';
        startPolling().then(resolve, (err) => reject(err));
      };

      try {
        ws = new WebSocket(wsUrl());
      } catch (_) {
        fallback();
        return;
      }
      state.ws = ws;

      const timer = setTimeout(() => {
        if (opened) return;
        try { ws.close(); } catch (_) {}
        fallback();
      }, 5000);

      ws.onopen = () => {
        opened = true;
        clearTimeout(timer);
        state.transport = 'ws';
        state.connected = true;
        state.attempts = 0;
        emit('open', { transport: 'ws' });
        flushQueue();
        if (!settled) { settled = true; resolve(); }
      };

      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (_) { return; }
        dispatch(msg);
      };

      ws.onerror = () => {
        if (opened) return;
        clearTimeout(timer);
        fallback();
      };

      ws.onclose = () => {
        clearTimeout(timer);
        const wasConnected = opened || state.connected;
        state.ws = null;
        if (!settled) { fallback(); return; }
        state.connected = false;
        emit('close', {});
        if (state.token && wasConnected) scheduleReconnect();
      };
    });
  }

  async function startPolling() {
    if (state.polling) return;
    const open = await api('/api/rt/open', { method: 'POST', body: { token: state.token } });
    state.sid = open.sid;
    state.polling = true;
    state.transport = 'poll';
    state.connected = true;
    state.attempts = 0;
    emit('open', { transport: 'poll' });
    flushQueue();
    pollLoop();
  }

  async function pollLoop() {
    while (state.polling && state.sid) {
      const sid = state.sid;
      try {
        const res = await fetch(`/api/rt/poll?sid=${encodeURIComponent(sid)}`, {
          headers: state.token ? { Authorization: 'Bearer ' + state.token } : {}
        });
        if (res.status === 410) {
          state.polling = false;
          state.sid = null;
          state.connected = false;
          emit('close', {});
          if (state.token) scheduleReconnect();
          return;
        }
        if (!res.ok) throw new Error('poll ' + res.status);
        const data = await res.json();
        for (const msg of data.messages || []) dispatch(msg);
      } catch (_) {
        if (!state.polling) return;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }

  function scheduleReconnect() {
    if (state.reconnecting) return;
    state.reconnecting = true;
    const delay = Math.min(8000, 600 * Math.pow(1.6, state.attempts++));
    setTimeout(async () => {
      state.reconnecting = false;
      if (!state.token) return;
      try {
        if (state.transport === 'poll') await startPolling();
        else await connect();
        emit('reconnected', {});
      } catch (_) {
        scheduleReconnect();
      }
    }, delay);
  }

  function rawSend(msg) {
    if (state.ws && state.ws.readyState === 1) {
      state.ws.send(JSON.stringify(msg));
      return true;
    }
    if (state.polling && state.sid) {
      fetch('/api/rt/send', {
        method: 'POST',
        headers: Object.assign(
          { 'Content-Type': 'application/json' },
          state.token ? { Authorization: 'Bearer ' + state.token } : {}
        ),
        body: JSON.stringify({ sid: state.sid, msg })
      }).catch(() => {});
      return true;
    }
    return false;
  }

  // Xabarlar ulanish tayyor bo'lguncha navbatda turadi (WS rad etilib long-poll
  // ga o'tish oynasida bosilgan tugmalar yo'qolmasligi uchun).
  function flushQueue() {
    if (!state.queue.length) return;
    const pending = state.queue.splice(0, state.queue.length);
    for (const msg of pending) rawSend(msg);
  }

  function send(type, payload = {}) {
    const msg = { type, ...payload };
    if (rawSend(msg)) return true;
    state.queue.push(msg);
    if (state.queue.length > 40) state.queue.shift();
    if (!state.connected && !state.reconnecting && state.token) {
      connect().catch(() => {});
    }
    return false;
  }

  function disconnect() {
    state.token = null;
    state.polling = false;
    if (state.sid) {
      const sid = state.sid;
      state.sid = null;
      fetch('/api/rt/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid })
      }).catch(() => {});
    }
    if (state.ws) {
      try { state.ws.close(); } catch (_) {}
      state.ws = null;
    }
    state.connected = false;
    state.user = null;
    state.transport = 'ws';
    state.queue.length = 0;
  }

  async function register(username, password, ownerCode) {
    const data = await api('/api/register', { method: 'POST', body: { username, password, ownerCode } });
    saveToken(data.token);
    state.user = data.user;
    return data.user;
  }

  async function login(username, password) {
    const data = await api('/api/login', { method: 'POST', body: { username, password } });
    saveToken(data.token);
    state.user = data.user;
    return data.user;
  }

  async function me() {
    const data = await api('/api/me');
    state.user = data.user;
    return data.user;
  }

  async function logout() {
    try { await api('/api/logout', { method: 'POST' }); } catch (_) {}
    disconnect();
  }

  async function catalog() {
    if (state.catalog) return state.catalog;
    state.catalog = await api('/api/catalog');
    return state.catalog;
  }

  state.token = localStorage.getItem('neon.token');

  window.Net = {
    state,
    on,
    emit,
    api,
    send,
    connect,
    disconnect,
    register,
    login,
    me,
    logout,
    catalog,
    get user() { return state.user; },
    set user(v) { state.user = v; },
    get connected() { return state.connected; },
    get token() { return state.token; },
    get transport() { return state.transport; }
  };
})();
