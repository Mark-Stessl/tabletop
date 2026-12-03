// Spoken announcer for Farbblitz ("Du bist dran!", "Plus zwei!", ...), using the browser's own
// German speech voice (Web Speech API, no files). Silent when sound is muted, when the tab is hidden
// or when the browser has no speech. A new line cuts the previous one off, so it never lags behind.

import { getVolumes, isMuted } from './sound';

let voice: SpeechSynthesisVoice | null | undefined;

function germanVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined) return voice;
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return null; // the list loads late in some browsers: try again next time
  const de = all.filter((v) => v.lang.toLowerCase().startsWith('de'));
  // prefer the natural / online voices, they sound far less robotic
  voice = de.find((v) => /natural|online|google/i.test(v.name)) ?? de[0] ?? null;
  return voice;
}

export function say(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (isMuted() || document.hidden) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  const v = germanVoice();
  if (v) u.voice = v;
  u.rate = 1.08;
  u.pitch = 1.15;
  u.volume = Math.min(1, 0.9 * getVolumes().master);
  synth.speak(u);
}
