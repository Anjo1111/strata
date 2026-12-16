// ---------- audio: Kenney samples (sounds.js) with small synth fallbacks, plus vibration ----------
let AC = null, master = null, noiseBuf = null, VOL = 0.8;
const SBUF = {}, SLAST = {};
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = S.muted ? 0 : VOL * 0.55; master.connect(AC.destination);
    for (const name in SND) {
      const bin = atob(SND[name]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      AC.decodeAudioData(buf.buffer).then(b => { SBUF[name] = b; }, () => { /* keep the synth fallback */ });
    }
  } catch (e) { AC = null; }
}
function setVolume(v) { VOL = v; if (master) master.gain.value = v * 0.55; }
// play a sample; min = shortest gap between two plays of the same sound, in seconds
function play(name, vol = 1, rate = 1, min = 0.04) {
  if (!AC || S.muted || VOL <= 0) return true;
  const b = SBUF[name]; if (!b) return false;
  const t = AC.currentTime; if (SLAST[name] && t - SLAST[name] < min) return true; SLAST[name] = t;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(master); s.start(t);
  return true;
}
function tone(f, dur, type = 'triangle', vol = 0.25, when = 0, slide = 0) {
  if (!AC || S.muted) return;
  const t = AC.currentTime + when, o = AC.createOscillator(), v = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(v); v.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, when = 0) {
  if (!AC || S.muted) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + when, s = AC.createBufferSource(), f = AC.createBiquadFilter(), v = AC.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(v); v.connect(master); s.start(t); s.stop(t + dur + 0.02);
}
const jit = (a = 0.1) => 1 - a + Math.random() * 2 * a;
const SFX = {
  tap(c, k) { if (!play('pick', 0.55, jit(0.08) * (1 + Math.min(c, 30) * 0.008) * (1 - k * 0.02), 0.03)) { noise(0.06, 0.5, 900 + k * 300); tone(240 * Math.pow(2, Math.min(c, 24) / 24), 0.06, 'triangle', 0.12); } },
  hurry() { if (!play('hurry', 0.5, jit(0.06), 0.08)) tone(520, 0.06, 'triangle', 0.2, 0, 1.5); },
  sell() { if (!play('coins', 0.42, jit(0.05), 0.25)) { tone(1319, 0.06, 'triangle', 0.1); tone(1976, 0.14, 'triangle', 0.1, 0.05); } },
  coins() { if (!play('coinsBig', 0.6, 1, 0.2)) SFX.buy(); },
  buy() { if (!play('buy', 0.5, jit(0.03), 0.05)) [523, 659, 784].forEach((f, i) => tone(f, 0.08, 'triangle', 0.3, i * 0.04)); },
  fanfare() { if (!play('jMilestone', 0.55, 1, 0.3)) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.3 : 0.1, 'triangle', 0.18, i * 0.08)); },
  unlock() { noise(0.6, 0.35, 180); if (!play('jUnlock', 0.6, 1, 0.5)) SFX.fanfare(); },
  hire() { if (!play('jContract', 0.5, 1.05, 0.3)) SFX.fanfare(); },
  ability() { if (!play('ability', 0.6, 1, 0.2)) [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.09, 'sawtooth', 0.07, i * 0.05)); },
  geode() { if (!play('geode', 0.65, 1, 0.1)) [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'triangle', 0.25, i * 0.06)); },
  gem() { if (!play('gem', 0.6, jit(0.05), 0.1)) tone(1568, 0.15, 'triangle', 0.2); },
  deny() { if (!play('deny', 0.45, 1, 0.12)) tone(150, 0.12, 'square', 0.1, 0, 0.7); },
  rumble() { noise(0.8, 0.7, 120); noise(0.5, 0.4, 260, 0.15); },
  smelt() { noise(0.4, 0.25, 500); tone(180, 0.3, 'sawtooth', 0.05, 0, 1.4); },
  click() { if (!play('click', 0.45, 1, 0.03)) tone(880, 0.04, 'triangle', 0.15); },
  select() { if (!play('select', 0.5, 1, 0.03)) tone(1100, 0.03, 'triangle', 0.12); },
  open() { play('open', 0.4, 1, 0.1); },
  close() { play('close', 0.35, 1, 0.1); },
  drop() { play('drop', 0.3, jit(0.1), 0.15); },
  ach() { if (!play('jAch', 0.55, 1, 0.5)) SFX.fanfare(); },
  contract() { if (!play('jContract', 0.55, 1, 0.3)) SFX.fanfare(); },
  mission() { if (!play('jMission', 0.55, 1, 0.3)) SFX.fanfare(); },
  prestige() { if (!play('jPrestige', 0.65, 1, 0.5)) SFX.fanfare(); },
};
// short buzzes on phones that support it (Android Chrome)
function vibrate(p) { try { if (S.set && S.set.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* not supported */ } }
