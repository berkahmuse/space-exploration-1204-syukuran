// The Glass Ocean — procedural WebAudio. No audio files: every sound is
// synthesised, so the game ships silent until the player first touches a
// key, then hums with sonar, drill whine and the Heart's slow beat.

let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbient();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A low two-oscillator wash with a slow filter LFO: the sound of a whole
// ocean pressing on ice, kept quiet enough to think over.
function startAmbient() {
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  oscA.type = "sine"; oscA.frequency.value = 54;
  oscB.type = "triangle"; oscB.frequency.value = 81.5;
  filter.type = "lowpass"; filter.frequency.value = 220; filter.Q.value = 0.6;
  gain.gain.value = 0.035;
  lfo.frequency.value = 0.07; lfoGain.gain.value = 70;
  lfo.connect(lfoGain).connect(filter.frequency);
  oscA.connect(filter); oscB.connect(filter);
  filter.connect(gain).connect(master);
  oscA.start(); oscB.start(); lfo.start();
  ambientNodes = { oscA, oscB, lfo };
}

export const sfx = {
  sonar() { tone(880, 0.9, "sine", 0.10, 660); tone(1760, 0.5, "sine", 0.03, 1320, 0.02); },
  scanTick(p) { tone(520 + p * 480, 0.08, "triangle", 0.05); },
  sampled() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, "triangle", 0.09, null, i * 0.09)); },
  bump() { tone(90, 0.22, "square", 0.10, 55); tone(180, 0.12, "sawtooth", 0.04, 90); },
  vent() { tone(340, 0.4, "sine", 0.05, 520); },
  alarm() { tone(740, 0.16, "square", 0.05); tone(740, 0.16, "square", 0.05, null, 0.22); },
  heart() { tone(58, 0.5, "sine", 0.16, 44); tone(58, 0.4, "sine", 0.10, 44, 0.28); },
  win() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, "triangle", 0.10, null, i * 0.13)); },
  lose() { [330, 262, 196, 131].forEach((f, i) => tone(f, 0.7, "sine", 0.10, null, i * 0.18)); },
  click() { tone(660, 0.07, "triangle", 0.06); },
};
