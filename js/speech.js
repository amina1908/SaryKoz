/**
 * Voice guidance via Web Speech API. If no voice exists for the chosen language,
 * hasVoice() returns false and the page shows captions only.
 */
import { LOCALES } from './i18n.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voices = [];

function loadVoices() { voices = synth ? synth.getVoices() : []; }
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export function onVoicesChanged(cb) { if (synth) synth.addEventListener?.('voiceschanged', cb); }

export function voiceFor(lang) {
  if (!synth) return null;
  if (!voices.length) loadVoices();
  const code = LOCALES[lang] || lang;
  return voices.find((v) => v.lang === code)
    || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(lang))
    || null;
}

export function hasVoice(lang) { return !!voiceFor(lang); }

export function speak(text, lang) {
  if (!synth) return false;
  const voice = voiceFor(lang);
  if (!voice) return false;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = 0.95; u.pitch = 1.1;
  synth.speak(u);
  return true;
}

export function stopSpeaking() { if (synth) synth.cancel(); }
