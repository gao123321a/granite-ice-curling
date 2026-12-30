// Tiny WebAudio rink sounds: stone rumble, the clack of granite, crowd hush.
// Everything is synthesised, so the game stays a handful of offline files.

let ctx = null;
let enabled = true;
let rumble = null;

export function setSound(on) { enabled = on; if (!on) stopRumble(); }
export function soundOn() { return enabled; }

function ensure() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function clack(strength = 1) {
  if (!enabled) return;
  const ac = ensure(), t = ac.currentTime;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(Math.min(0.25, 0.1 * strength), t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(gain).connect(ac.destination);
  osc.start(t); osc.stop(t + 0.1);
}

export function startRumble() {
  if (!enabled || rumble) return;
  const ac = ensure();
  const buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const source = ac.createBufferSource();
  source.buffer = buffer; source.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 240;
  const gain = ac.createGain(); gain.gain.value = 0.045;
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start();
  rumble = { source, gain };
}

export function stopRumble() {
  if (!rumble) return;
  try { rumble.source.stop(); } catch { /* already stopped */ }
  rumble = null;
}

export function cheer() {
  if (!enabled) return;
  const ac = ensure(), t = ac.currentTime;
  [523, 659, 784].forEach((freq, i) => {
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + i * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.08, t + i * 0.11 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.32);
    osc.connect(gain).connect(ac.destination);
    osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.36);
  });
}
