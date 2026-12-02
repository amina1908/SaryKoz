/**
 * Supabase backend for SaryKoz — same methods as LocalBackend in js/storage.js.
 *
 * TEMPLATE: it is ready to use but must be tested on your own Supabase project.
 * Setup (see DEVICE_API.md, part 3):
 *   1. Create a project at supabase.com, run the SQL from DEVICE_API.md.
 *   2. Put url + anonKey into js/config.js and set BACKEND: 'supabase'.
 */
import { defaultGame, StorageError } from '../storage.js';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

const toScan = (r) => ({
  id: r.id, deviceId: r.device_id, firmware: r.firmware, source: r.source, takenAt: r.taken_at, eye: r.eye,
  metrics: r.metrics || {}, image: r.image || undefined, note: r.note || '', createdAt: r.created_at,
});
const toSurvey = (r) => ({
  id: r.id, symptoms: r.symptoms || [], level: r.level, reasons: r.reasons || [], duration: r.duration, eyes: r.eyes, note: r.note || '', createdAt: r.created_at,
});

export class SupabaseBackend {
  constructor(cfg, emit) {
    if (!cfg.url || !cfg.anonKey) throw new Error('Supabase url/anonKey missing in js/config.js');
    this.cfg = cfg; this.emit = emit; this.user = null;
  }

  async init() {
    const { createClient } = await import(SDK_URL);
    this.sb = createClient(this.cfg.url, this.cfg.anonKey);
    const { data } = await this.sb.auth.getSession();
    await this._setUser(data.session?.user || null);
    this.sb.auth.onAuthStateChange(async (_e, session) => { await this._setUser(session?.user || null); this.emit('auth'); });
  }

  async _setUser(authUser) {
    if (!authUser) { this.user = null; return; }
    const { data } = await this.sb.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
    const meta = authUser.user_metadata || {};
    this.user = {
      id: authUser.id, email: authUser.email,
      firstName: data?.first_name ?? meta.firstName ?? '', lastName: data?.last_name ?? meta.lastName ?? '', phone: data?.phone ?? meta.phone ?? '',
      createdAt: authUser.created_at,
    };
  }

  currentUser() { return this.user; }
  _uid() { if (!this.user) throw new StorageError('auth_required'); return this.user.id; }
  _check(error) { if (error) throw new StorageError(error.code || 'db_error', error.message); }

  async register({ firstName, lastName, phone, email, password }) {
    const { data, error } = await this.sb.auth.signUp({ email, password, options: { data: { firstName, lastName, phone } } });
    if (error) throw new StorageError(/registered/i.test(error.message) ? 'email_taken' : 'db_error', error.message);
    if (data.user) {
      // profile row is created by the SQL trigger; we update it to be safe
      await this.sb.from('profiles').upsert({ id: data.user.id, first_name: firstName, last_name: lastName, phone });
      await this._setUser(data.user);
    }
    this.emit('auth');
    return this.user;
  }

  async login(email, password) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw new StorageError('bad_credentials', error.message);
    await this._setUser(data.user); this.emit('auth');
    return this.user;
  }

  async logout() { await this.sb.auth.signOut(); this.user = null; this.emit('auth'); }

  async updateProfile(patch) {
    const id = this._uid();
    const { error } = await this.sb.from('profiles').update({ first_name: patch.firstName, last_name: patch.lastName, phone: patch.phone }).eq('id', id);
    this._check(error);
    Object.assign(this.user, patch); this.emit('auth');
    return this.user;
  }

  async addScan(scan) {
    const row = { user_id: this._uid(), device_id: scan.deviceId, firmware: scan.firmware, source: scan.source, taken_at: scan.takenAt, eye: scan.eye, metrics: scan.metrics, image: scan.image || null, note: scan.note || '' };
    const { data, error } = await this.sb.from('scans').insert(row).select().single();
    this._check(error); this.emit('scans');
    return toScan(data);
  }
  async listScans() {
    if (!this.user) return [];
    const { data, error } = await this.sb.from('scans').select('*').order('taken_at', { ascending: true }).limit(1000);
    this._check(error); return data.map(toScan);
  }
  async updateScan(id, patch) {
    const { data, error } = await this.sb.from('scans').update({ note: patch.note }).eq('id', id).select().single();
    this._check(error); this.emit('scans'); return toScan(data);
  }
  async deleteScan(id) { const { error } = await this.sb.from('scans').delete().eq('id', id); this._check(error); this.emit('scans'); }

  async addSurvey(s) {
    const row = { user_id: this._uid(), symptoms: s.symptoms, level: s.level, reasons: s.reasons, duration: s.duration, eyes: s.eyes, note: s.note };
    const { data, error } = await this.sb.from('surveys').insert(row).select().single();
    this._check(error); this.emit('surveys'); return toSurvey(data);
  }
  async listSurveys() {
    if (!this.user) return [];
    const { data, error } = await this.sb.from('surveys').select('*').order('created_at', { ascending: true });
    this._check(error); return data.map(toSurvey);
  }

  async getGame() {
    if (!this.user) return null;
    const { data, error } = await this.sb.from('game_state').select('state').eq('user_id', this.user.id).maybeSingle();
    this._check(error);
    return { ...defaultGame(), ...(data?.state || {}) };
  }
  async saveGame(game) {
    const { error } = await this.sb.from('game_state').upsert({ user_id: this._uid(), state: game, updated_at: new Date().toISOString() });
    this._check(error); this.emit('game'); return game;
  }

  async listDevices() {
    if (!this.user) return [];
    const { data, error } = await this.sb.from('devices').select('*');
    this._check(error);
    return data.map((d) => ({ deviceId: d.device_id, firmware: d.firmware, kind: d.kind, lastSeenAt: d.last_seen_at }));
  }
  async saveDevice(dev) {
    const { error } = await this.sb.from('devices').upsert({ user_id: this._uid(), device_id: dev.deviceId, firmware: dev.firmware, kind: dev.kind, last_seen_at: new Date().toISOString() }, { onConflict: 'user_id,device_id' });
    this._check(error); this.emit('devices'); return dev;
  }
}
