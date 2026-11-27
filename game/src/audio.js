// audio.js — all sound is synthesised with WebAudio: an engine drone that
// follows the throttle, wind that follows the speed, and short blips for
// rings, landings and crashes. No audio file is loaded. Starts on the first
// user gesture, as browsers require.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    windSource: null,
    windGain: null,
    muted: false,
    started: false,
  };
}

export function ensureAudio(audio) {
  if (audio.started || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = audio.muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Engine: two detuned sawtooths through a low-pass filter.
    const engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 82.5;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.05;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();
    // Wind: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();
    audio.ctx = ctx;
    audio.master = master;
    audio.engineOsc = engineOsc;
    audio.engineOsc2 = engineOsc2;
    audio.engineGain = engineGain;
    audio.windGain = windGain;
    audio.started = true;
  } catch (err) {
    audio.started = false;
  }
}

export function updateAudio(audio, plane) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const throttle = plane.fuel <= 0 ? 0 : plane.throttle;
  audio.engineOsc.frequency.setTargetAtTime(48 + throttle * 70, t, 0.1);
  audio.engineOsc2.frequency.setTargetAtTime(72 + throttle * 105, t, 0.1);
  audio.engineGain.gain.setTargetAtTime(0.03 + throttle * 0.06, t, 0.1);
  const wind = Math.min(0.16, Math.max(0, (plane.speed - 20) / 400));
  audio.windGain.gain.setTargetAtTime(plane.airborne ? wind : 0, t, 0.2);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master && audio.ctx) {
    audio.master.gain.setTargetAtTime(audio.muted ? 0 : 0.5, audio.ctx.currentTime, 0.05);
  }
  return audio.muted;
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playRing(audio) {
  blip(audio, 880, 0.35, 'sine', 0.25);
  blip(audio, 1318, 0.4, 'sine', 0.2, 0.09);
}

export function playLanding(audio) {
  blip(audio, 523, 0.3, 'sine', 0.25);
  blip(audio, 659, 0.3, 'sine', 0.25, 0.12);
  blip(audio, 784, 0.5, 'sine', 0.25, 0.24);
}

export function playCrash(audio) {
  if (!audio.started || !audio.ctx) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(30, t + 0.5);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.35, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + 0.65);
}

export function playTakeoff(audio) {
  blip(audio, 440, 0.25, 'triangle', 0.2);
  blip(audio, 660, 0.3, 'triangle', 0.2, 0.1);
}
