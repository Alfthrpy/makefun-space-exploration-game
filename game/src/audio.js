// All sound is synthesized with WebAudio: no audio files, no network. The context is
// created on the first user gesture; every call before that is a silent no-op, so the
// headless screenshot runs stay quiet and the game never crashes without audio.
let ctx = null;
let master = null;
let thrustNodes = null;
let padNodes = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  startPad();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  const c = ensure();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export function blip() {
  tone(880, 0.08, 'square', 0.12);
}

export function scanTick() {
  tone(1200, 0.05, 'sine', 0.08);
}

export function chime() {
  tone(660, 0.5, 'sine', 0.16);
  tone(880, 0.5, 'sine', 0.14, 0.09);
  tone(1320, 0.7, 'sine', 0.12, 0.18);
}

export function thud() {
  tone(120, 0.25, 'sine', 0.3, 0, 40);
}

export function buySound() {
  tone(520, 0.12, 'triangle', 0.16);
  tone(780, 0.18, 'triangle', 0.14, 0.08);
}

export function errorSound() {
  tone(180, 0.15, 'square', 0.1);
}

export function setThrust(on) {
  const c = ensure();
  if (!c || !master) return;
  try {
    if (on && !thrustNodes) {
      const len = c.sampleRate * 1;
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = c.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(0.14, c.currentTime + 0.1);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      thrustNodes = { src, gain };
    } else if (!on && thrustNodes) {
      const { src, gain } = thrustNodes;
      thrustNodes = null;
      gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.12);
      src.stop(c.currentTime + 0.2);
    }
  } catch {
    thrustNodes = null;
  }
}

export function startPad() {
  const c = ensure();
  if (!c || !master || padNodes) return;
  try {
    const gain = c.createGain();
    gain.gain.value = 0.045;
    gain.connect(master);
    const oscs = [55, 55.6, 110.3].map((freq) => {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    padNodes = { oscs, lfo };
  } catch {
    padNodes = null;
  }
}
