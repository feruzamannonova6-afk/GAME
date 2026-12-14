/* NEON CORE ULTRA 3D — tarmoq qatlami (REST + WebSocket). */
(function () {
  'use strict';

  const listeners = new Map();
  const state = {
    token: null,
    user: null,
    catalog: null,
    ws: null,
    connected: false,
    reconnecting: false,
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

  function connect() {
    if (!state.token) return Promise.reject(new Error('Token yo\u2018q'));
    if (state.ws && (state.ws.readyState === 0 || state.ws.readyState === 1)) return Promise.resolve();
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws?token=${encodeURIComponent(state.token)}`;
    return new Promise((resolve, reject) => {
      let settled = false;
      let ws;
      try { ws = new WebSocket(url); } catch (err) { return reject(err); }
      state.ws = ws;
      ws.onopen = () => {
        state.connected = true;
        state.attempts = 0;
        emit('open', {});
        if (!settled) { settled = true; resolve(); }
      };
      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (_) { return; }
        if (!msg || !msg.type) return;
        emit(msg.type, msg);
        emit('message', msg);
      };
      ws.onclose = () => {
        const wasConnected = state.connected;
        state.connected = false;
        state.ws = null;
        emit('close', {});
        if (!settled) { settled = true; reject(new Error('Ulanish rad etildi')); return; }
        if (state.token && wasConnected) scheduleReconnect();
      };
      ws.onerror = () => {
        if (!settled) { settled = true; reject(new Error('WebSocket xatosi')); }
      };
    });
  }

  function scheduleReconnect() {
    if (state.reconnecting) return;
    state.reconnecting = true;
    const delay = Math.min(8000, 600 * Math.pow(1.6, state.attempts++));
    setTimeout(() => {
      state.reconnecting = false;
      if (!state.token) return;
      connect().then(() => emit('reconnected', {})).catch(() => scheduleReconnect());
    }, delay);
  }

  function send(type, payload = {}) {
    if (!state.ws || state.ws.readyState !== 1) return false;
    state.ws.send(JSON.stringify({ type, ...payload }));
    return true;
  }

  function disconnect() {
    state.token = null;
    if (state.ws) {
      try { state.ws.close(); } catch (_) {}
      state.ws = null;
    }
    state.connected = false;
    state.user = null;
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
    get token() { return state.token; }
  };
})();
