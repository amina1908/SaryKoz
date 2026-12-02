import { boot, esc, toast } from '../app.js';
import { t, getLang, applyTranslations } from '../i18n.js';
import { EXERCISES } from '../data/exercises.js';
import { createFace } from '../eye-character.js';
import { speak, hasVoice, stopSpeaking, onVoicesChanged } from '../speech.js';
import { completeTask } from '../game.js';

const $ = (id) => document.getElementById(id);
const players = [];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function fmt(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function voiceOn() { return $('voice').checked && hasVoice(getLang()); }

function updateVoiceStatus() {
  const ok = hasVoice(getLang());
  $('voice-status').textContent = ok ? t('exercises.voiceOk') : t('exercises.voiceMissing');
}

class Player {
  constructor(ex, card) {
    this.ex = ex; this.card = card;
    this.face = createFace(card.querySelector('.ex-svg'));
    this.caption = card.querySelector('.ex-caption');
    this.timer = card.querySelector('.ex-timer');
    this.bar = card.querySelector('.ex-progress i');
    this.btn = card.querySelector('[data-act="toggle"]');
    this.elapsed = 0; this.playing = false; this.lastCue = null; this.done = false;
    this.btn.addEventListener('click', () => (this.playing ? this.pause() : this.play()));
    card.querySelector('[data-act="restart"]').addEventListener('click', () => { this.reset(); this.play(); });
    this.render(0);
  }

  play() {
    players.forEach((p) => p !== this && p.pause());
    if (this.done) this.reset();
    this.playing = true; this.last = performance.now();
    this.lastCue = null;
    this.setBtn();
    this.loop = (now) => {
      if (!this.playing) return;
      this.elapsed += (now - this.last) / 1000; this.last = now;
      if (this.elapsed >= this.ex.duration) { this.finish(); return; }
      this.render(this.elapsed);
      requestAnimationFrame(this.loop);
    };
    requestAnimationFrame(this.loop);
  }

  pause() {
    if (!this.playing) return;
    this.playing = false; stopSpeaking(); this.setBtn();
    this.caption.textContent = t('exercises.paused');
  }

  reset() { this.playing = false; this.elapsed = 0; this.done = false; this.lastCue = null; this.render(0); this.setBtn(); }

  async finish() {
    this.playing = false; this.done = true; this.elapsed = this.ex.duration;
    this.face.update({ open: 1 });
    this.caption.textContent = t('exercises.cues.done');
    if (voiceOn()) speak(t('exercises.cues.done'), getLang());
    this.timer.textContent = fmt(0); this.bar.style.width = '100%';
    this.setBtn();
    const coins = await completeTask('exercise');
    if (!coins) toast(t('exercises.wellDone'), { icon: '👏' });
  }

  setBtn() {
    const key = this.playing ? 'exercises.pause' : (this.done ? 'exercises.again' : (this.elapsed > 0 ? 'exercises.resume' : 'exercises.start'));
    this.btn.textContent = `${this.playing ? '⏸' : '▶'} ${t(key)}`;
    this.btn.setAttribute('aria-pressed', String(this.playing));
  }

  render(time) {
    const st = this.ex.frame(time);
    this.face.update(reduceMotion && !this.playing ? { ...st, open: 1 } : st);
    this.timer.textContent = fmt(this.ex.duration - time);
    this.bar.style.width = `${(time / this.ex.duration) * 100}%`;
    if (!this.playing) {
      if (!this.done) this.caption.textContent = time > 0 ? t('exercises.paused') : t('exercises.pressStart');
      return;
    }
    if (st.cue !== this.lastCue) {
      this.lastCue = st.cue;
      const text = t(`exercises.cues.${st.cue}`);
      this.caption.textContent = text;
      if (voiceOn()) speak(text, getLang());
    }
  }

  relabel() {
    this.setBtn();
    if (this.done) this.caption.textContent = t('exercises.cues.done');
    else if (this.playing && this.lastCue) this.caption.textContent = t(`exercises.cues.${this.lastCue}`);
    else this.render(this.elapsed);
  }
}

function renderList() {
  $('list').innerHTML = EXERCISES.map((ex, i) => `
    <article class="card ex-card" id="ex-${ex.id}">
      <div class="flex-between">
        <h3 class="mb-0">${ex.ico} <span data-i18n="exercises.items.${ex.id}.name"></span></h3>
        <span class="badge">${i + 1}/${EXERCISES.length}</span>
      </div>
      <div class="ex-stage">
        <div class="ex-svg" style="width:100%;height:100%"></div>
        <span class="ex-timer" aria-live="off">0:00</span>
        <div class="ex-caption" aria-live="polite"></div>
      </div>
      <div class="ex-progress"><i></i></div>
      <div class="ex-controls">
        <button class="btn btn-primary btn-sm" type="button" data-act="toggle"></button>
        <button class="btn btn-ghost btn-sm" type="button" data-act="restart" data-i18n="exercises.restart"></button>
        <span class="badge badge-y">⏱ ${ex.duration} <span data-i18n="exercises.sec"></span></span>
        <span class="badge">${ex.reps}</span>
      </div>
      <p class="muted small mb-0" data-i18n="exercises.items.${ex.id}.desc"></p>
      <details><summary class="small" style="cursor:pointer;font-weight:800;color:var(--purple-700)" data-i18n="exercises.howTo"></summary>
        <p class="small mt-1 mb-0" data-i18n="exercises.items.${ex.id}.how"></p>
        <p class="small muted mt-1 mb-0"><b data-i18n="exercises.benefit"></b> <span data-i18n="exercises.items.${ex.id}.benefit"></span></p>
      </details>
    </article>`).join('');
  applyTranslations($('list'));
  EXERCISES.forEach((ex) => players.push(new Player(ex, document.getElementById(`ex-${ex.id}`))));
}

async function main() {
  await boot();
  renderList();
  updateVoiceStatus();
  onVoicesChanged(updateVoiceStatus);
  try { $('voice').checked = localStorage.getItem('sk_voice') !== '0'; } catch (_) { /* ignore */ }
  $('voice').addEventListener('change', () => {
    try { localStorage.setItem('sk_voice', $('voice').checked ? '1' : '0'); } catch (_) { /* ignore */ }
    if (!$('voice').checked) stopSpeaking();
  });
  document.addEventListener('langchange', () => { stopSpeaking(); updateVoiceStatus(); players.forEach((p) => p.relabel()); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) players.forEach((p) => p.pause()); });
  const hash = location.hash.slice(1);
  if (hash) document.getElementById(hash)?.scrollIntoView();
}

main();
