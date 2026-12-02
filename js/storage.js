/**
 * SaryKoz storage — THE ONLY module that touches user data.
 * ---------------------------------------------------------
 * Every page talks to `storage` (exported below) and never to localStorage directly.
 * Today the data lives in the browser (LocalBackend). To move to a real database,
 * set `BACKEND` in js/config.js to 'supabase' or 'firebase' and fill in the keys —
 * the backend classes in js/backends/ implement exactly the same methods.
 *
 * Public API (all methods return Promises, except currentUser() and on()):
 *
 *   init()                                  -> load session
 *   currentUser()                           -> { id, firstName, lastName, phone, email, createdAt } | null
 *   register({ firstName, lastName, phone, email, password })
 *   login(email, password)
 *   logout()
 *   updateProfile(patch)
 *
 *   addScan(scan) / listScans() / updateScan(id, patch) / deleteScan(id)
 *   addSurvey(survey) / listSurveys()
 *   getGame() / saveGame(game)
 *   listDevices() / saveDevice(device)
 *
 *   on(event, callback)   events: 'auth', 'scans', 'surveys', 'game', 'devices'
 *
 * Scan object (normalized, see DEVICE_API.md):
 *   { id, deviceId, source: 'device'|'demo'|'manual', takenAt (ISO), eye: 'left'|'right'|'both',
 *     metrics: { scleraYellowness, redness, moisture, blinkRate, lidTwitch }, image?, note, createdAt }
 */

import { config } from './config.js';

/* ---------------- helpers ---------------- */

export function uid(prefix = '') {
  const rnd = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  return prefix + rnd;
}

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // very old browsers / insecure context fallback (demo only)
  let h = 0; for (const b of data) h = (h * 31 + b) | 0; return `x${h}`;
}

export class StorageError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

export function defaultGame() {
  return {
    coins: 20,           // welcome bonus
    xp: 0,
    owned: ['color-purple', 'bg-room'],
    equipped: { color: 'color-purple', bg: 'bg-room', hat: null, glasses: null, extra: null },
    petName: '',
    tasks: { date: null, done: [] },
    streak: 0,
    lastActiveDate: null,
    activeDays: [],       // ISO dates (YYYY-MM-DD) when at least one task was done
    lastFedAt: null,
    log: [],              // [{ at, amount, reason }]
  };
}

/* ---------------- Local backend (localStorage) ---------------- */

const DB_KEY = 'sk_db_v1';

class LocalBackend {
  constructor() {
    this.db = this._read();
    this.user = null;
    // keep several open tabs in sync
    window.addEventListener('storage', (e) => {
      if (e.key !== DB_KEY) return;
      this.db = this._read();
      this._loadSession();
      emit('auth'); emit('scans'); emit('surveys'); emit('game'); emit('devices');
    });
  }

  _read() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      const db = raw ? JSON.parse(raw) : null;
      if (db && db.users && db.data) return db;
    } catch (_) { /* corrupted or blocked */ }
    return { version: 1, users: {}, data: {}, session: null };
  }

  _write() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(this.db)); }
    catch (e) { throw new StorageError('quota', 'Local storage is full'); }
  }

  _loadSession() {
    const id = this.db.session;
    const u = id && this.db.users[id];
    this.user = u ? publicUser(u) : null;
  }

  _bucket() {
    if (!this.user) throw new StorageError('auth_required');
    const id = this.user.id;
    if (!this.db.data[id]) this.db.data[id] = { scans: [], surveys: [], game: defaultGame(), devices: [] };
    return this.db.data[id];
  }

  async init() { this._loadSession(); }
  currentUser() { return this.user; }

  async register({ firstName, lastName, phone, email, password }) {
    const mail = String(email).trim().toLowerCase();
    if (Object.values(this.db.users).some((u) => u.email === mail)) throw new StorageError('email_taken');
    const salt = uid();
    const user = {
      id: uid('u_'), firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim(), email: mail,
      salt, passwordHash: await hashPassword(password, salt), createdAt: new Date().toISOString(),
    };
    this.db.users[user.id] = user;
    this.db.session = user.id;
    this._write(); this._loadSession(); this._bucket(); this._write();
    emit('auth');
    return this.user;
  }

  async login(email, password) {
    const mail = String(email).trim().toLowerCase();
    const u = Object.values(this.db.users).find((x) => x.email === mail);
    if (!u) throw new StorageError('bad_credentials');
    if ((await hashPassword(password, u.salt)) !== u.passwordHash) throw new StorageError('bad_credentials');
    this.db.session = u.id; this._write(); this._loadSession();
    emit('auth');
    return this.user;
  }

  async logout() { this.db.session = null; this._write(); this.user = null; emit('auth'); }

  async updateProfile(patch) {
    if (!this.user) throw new StorageError('auth_required');
    const u = this.db.users[this.user.id];
    ['firstName', 'lastName', 'phone'].forEach((k) => { if (patch[k] !== undefined) u[k] = String(patch[k]).trim(); });
    this._write(); this._loadSession(); emit('auth');
    return this.user;
  }

  /* scans */
  async addScan(scan) {
    const b = this._bucket();
    const rec = { id: uid('s_'), note: '', createdAt: new Date().toISOString(), ...scan };
    b.scans.push(rec);
    b.scans.sort((a, c) => new Date(a.takenAt) - new Date(c.takenAt));
    // keep local storage small: only last 30 photos are stored
    const withImg = b.scans.filter((s) => s.image);
    withImg.slice(0, Math.max(0, withImg.length - 30)).forEach((s) => { delete s.image; });
    this._write(); emit('scans');
    return rec;
  }
  async listScans() { return this.user ? [...this._bucket().scans] : []; }
  async updateScan(id, patch) {
    const s = this._bucket().scans.find((x) => x.id === id);
    if (!s) throw new StorageError('not_found');
    Object.assign(s, patch); this._write(); emit('scans'); return s;
  }
  async deleteScan(id) {
    const b = this._bucket(); b.scans = b.scans.filter((x) => x.id !== id); this._write(); emit('scans');
  }

  /* questionnaires */
  async addSurvey(survey) {
    const b = this._bucket();
    const rec = { id: uid('q_'), createdAt: new Date().toISOString(), ...survey };
    b.surveys.push(rec); this._write(); emit('surveys'); return rec;
  }
  async listSurveys() { return this.user ? [...this._bucket().surveys] : []; }

  /* game: coins, tasks, pet */
  async getGame() { return this.user ? { ...defaultGame(), ...structuredClone(this._bucket().game) } : null; }
  async saveGame(game) { this._bucket().game = structuredClone(game); this._write(); emit('game'); return game; }

  /* devices */
  async listDevices() { return this.user ? [...this._bucket().devices] : []; }
  async saveDevice(device) {
    const b = this._bucket();
    const i = b.devices.findIndex((d) => d.deviceId === device.deviceId);
    const rec = { ...(i >= 0 ? b.devices[i] : {}), ...device, lastSeenAt: new Date().toISOString() };
    if (i >= 0) b.devices[i] = rec; else b.devices.push(rec);
    this._write(); emit('devices'); return rec;
  }
}

function publicUser(u) {
  const { passwordHash, salt, ...rest } = u; // never expose secrets to pages
  return rest;
}

/* ---------------- event bus ---------------- */

const listeners = {};
function emit(event) { (listeners[event] || []).forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }

/* ---------------- backend selection ---------------- */

let backend;
async function createBackend() {
  switch (config.BACKEND) {
    case 'supabase': {
      const { SupabaseBackend } = await import('./backends/supabase.js');
      return new SupabaseBackend(config.supabase, emit);
    }
    case 'firebase': {
      const { FirebaseBackend } = await import('./backends/firebase.js');
      return new FirebaseBackend(config.firebase, emit);
    }
    default:
      return new LocalBackend();
  }
}

let ready;
export const storage = {
  init() {
    if (!ready) ready = (async () => { backend = await createBackend(); await backend.init(); })();
    return ready;
  },
  currentUser: () => (backend ? backend.currentUser() : null),
  register: (d) => backend.register(d),
  login: (e, p) => backend.login(e, p),
  logout: () => backend.logout(),
  updateProfile: (p) => backend.updateProfile(p),

  addScan: (s) => backend.addScan(s),
  listScans: () => backend.listScans(),
  updateScan: (id, p) => backend.updateScan(id, p),
  deleteScan: (id) => backend.deleteScan(id),

  addSurvey: (s) => backend.addSurvey(s),
  listSurveys: () => backend.listSurveys(),

  getGame: () => backend.getGame(),
  saveGame: (g) => backend.saveGame(g),

  listDevices: () => backend.listDevices(),
  saveDevice: (d) => backend.saveDevice(d),

  on(event, cb) { (listeners[event] = listeners[event] || []).push(cb); return () => { listeners[event] = listeners[event].filter((x) => x !== cb); }; },
};
