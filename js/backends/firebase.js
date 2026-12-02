/**
 * Firebase (Auth + Firestore) backend for SaryKoz — same methods as LocalBackend in js/storage.js.
 *
 * TEMPLATE: ready to use but must be tested on your own Firebase project.
 * Data layout:  users/{uid}                 — profile + game state (field `game`)
 *               users/{uid}/scans/{id}
 *               users/{uid}/surveys/{id}
 *               users/{uid}/devices/{deviceId}
 * Security rules are in DEVICE_API.md (part 3).
 */
import { defaultGame, StorageError } from '../storage.js';

const V = '10.12.2';
const BASE = `https://www.gstatic.com/firebasejs/${V}`;

export class FirebaseBackend {
  constructor(cfg, emit) {
    if (!cfg.apiKey || !cfg.projectId) throw new Error('Firebase config missing in js/config.js');
    this.cfg = cfg; this.emit = emit; this.user = null;
  }

  async init() {
    const [{ initializeApp }, auth, fs] = await Promise.all([
      import(`${BASE}/firebase-app.js`), import(`${BASE}/firebase-auth.js`), import(`${BASE}/firebase-firestore.js`),
    ]);
    this.a = auth; this.f = fs;
    const app = initializeApp(this.cfg);
    this.auth = auth.getAuth(app);
    this.db = fs.getFirestore(app);
    await new Promise((resolve) => {
      let first = true;
      auth.onAuthStateChanged(this.auth, async (u) => {
        await this._setUser(u);
        if (first) { first = false; resolve(); } else this.emit('auth');
      });
    });
  }

  async _setUser(u) {
    if (!u) { this.user = null; return; }
    const snap = await this.f.getDoc(this.f.doc(this.db, 'users', u.uid));
    const p = snap.exists() ? snap.data() : {};
    this.user = { id: u.uid, email: u.email, firstName: p.firstName || '', lastName: p.lastName || '', phone: p.phone || '', createdAt: p.createdAt || u.metadata.creationTime };
  }

  currentUser() { return this.user; }
  _uid() { if (!this.user) throw new StorageError('auth_required'); return this.user.id; }
  _col(name) { return this.f.collection(this.db, 'users', this._uid(), name); }

  async register({ firstName, lastName, phone, email, password }) {
    try {
      const cred = await this.a.createUserWithEmailAndPassword(this.auth, email, password);
      await this.f.setDoc(this.f.doc(this.db, 'users', cred.user.uid), { firstName, lastName, phone, email, createdAt: new Date().toISOString(), game: defaultGame() });
      await this._setUser(cred.user); this.emit('auth');
      return this.user;
    } catch (e) {
      throw new StorageError(e.code === 'auth/email-already-in-use' ? 'email_taken' : 'db_error', e.message);
    }
  }

  async login(email, password) {
    try {
      const cred = await this.a.signInWithEmailAndPassword(this.auth, email, password);
      await this._setUser(cred.user); this.emit('auth'); return this.user;
    } catch (e) { throw new StorageError('bad_credentials', e.message); }
  }

  async logout() { await this.a.signOut(this.auth); this.user = null; this.emit('auth'); }

  async updateProfile(patch) {
    await this.f.updateDoc(this.f.doc(this.db, 'users', this._uid()), { firstName: patch.firstName, lastName: patch.lastName, phone: patch.phone });
    Object.assign(this.user, patch); this.emit('auth'); return this.user;
  }

  async addScan(scan) {
    const rec = { note: '', createdAt: new Date().toISOString(), ...scan };
    const ref = await this.f.addDoc(this._col('scans'), rec);
    this.emit('scans'); return { id: ref.id, ...rec };
  }
  async listScans() {
    if (!this.user) return [];
    const snap = await this.f.getDocs(this.f.query(this._col('scans'), this.f.orderBy('takenAt')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  async updateScan(id, patch) {
    await this.f.updateDoc(this.f.doc(this._col('scans'), id), { note: patch.note });
    this.emit('scans'); return { id, ...patch };
  }
  async deleteScan(id) { await this.f.deleteDoc(this.f.doc(this._col('scans'), id)); this.emit('scans'); }

  async addSurvey(s) {
    const rec = { createdAt: new Date().toISOString(), ...s };
    const ref = await this.f.addDoc(this._col('surveys'), rec);
    this.emit('surveys'); return { id: ref.id, ...rec };
  }
  async listSurveys() {
    if (!this.user) return [];
    const snap = await this.f.getDocs(this.f.query(this._col('surveys'), this.f.orderBy('createdAt')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async getGame() {
    if (!this.user) return null;
    const snap = await this.f.getDoc(this.f.doc(this.db, 'users', this.user.id));
    return { ...defaultGame(), ...((snap.exists() && snap.data().game) || {}) };
  }
  async saveGame(game) {
    await this.f.updateDoc(this.f.doc(this.db, 'users', this._uid()), { game });
    this.emit('game'); return game;
  }

  async listDevices() {
    if (!this.user) return [];
    const snap = await this.f.getDocs(this._col('devices'));
    return snap.docs.map((d) => d.data());
  }
  async saveDevice(dev) {
    const rec = { ...dev, lastSeenAt: new Date().toISOString() };
    await this.f.setDoc(this.f.doc(this._col('devices'), dev.deviceId), rec, { merge: true });
    this.emit('devices'); return rec;
  }
}
