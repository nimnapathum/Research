/**
 * 8-bit sound effects synthesized with the Web Audio API: no audio files to download.
 * Silent until the visitor turns sound on (which also satisfies the browser's gesture rule).
 */

export type Sfx = 'boop' | 'jump' | 'happy' | 'surprised' | 'sleepy' | 'talk' | 'page' | 'spin' | 'success' | 'step' | 'land' | 'whoosh' | 'pew' | 'jet' | 'hit' | 'suit';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = false;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on && !ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ctx.destination);
    } catch {
      enabled = false;
    }
  }
  if (on) void ctx?.resume();
}

function tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; to?: number; vol?: number } = {}) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = opts.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.8, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/* Short bursts of filtered noise, for the jetpack */
let noiseBuf: AudioBuffer | null = null;
function noise(dur: number, freq: number, vol: number) {
  if (!ctx || !master) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  const g = ctx.createGain();
  const t0 = ctx.currentTime;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(bp).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

let lastTalk = 0;

export function play(sfx: Sfx) {
  if (!enabled || !ctx) return;
  switch (sfx) {
    case 'boop':
      tone(660, 0, 0.08, { to: 990 });
      break;
    case 'jump':
      tone(280, 0, 0.18, { to: 880 });
      break;
    case 'happy':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.1));
      break;
    case 'success':
      [784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.14, { type: 'triangle', vol: 0.9 }));
      break;
    case 'surprised':
      tone(880, 0, 0.06, { to: 1320 });
      tone(1320, 0.08, 0.08, { to: 1760 });
      break;
    case 'sleepy':
      tone(392, 0, 0.5, { type: 'triangle', to: 196, vol: 0.5 });
      break;
    case 'spin':
      tone(200, 0, 0.3, { type: 'sawtooth', to: 600, vol: 0.3 });
      break;
    case 'step':
      tone(150 + Math.random() * 40, 0, 0.035, { type: 'triangle', vol: 0.18 });
      break;
    case 'land':
      tone(170, 0, 0.1, { type: 'triangle', to: 80, vol: 0.7 });
      break;
    case 'whoosh':
      tone(900, 0, 0.25, { type: 'sawtooth', to: 220, vol: 0.18 });
      break;
    case 'pew':
      tone(1400, 0, 0.09, { type: 'square', to: 420, vol: 0.35 });
      break;
    case 'jet':
      noise(0.11, 700 + Math.random() * 300, 0.5);
      break;
    case 'hit':
      tone(220, 0, 0.07, { type: 'square', to: 110, vol: 0.5 });
      noise(0.08, 2000, 0.4);
      break;
    case 'suit':
      // A rising teleport shimmer, then a soft seal-click as the suit closes
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.16, { type: 'triangle', vol: 0.5 }));
      tone(180, 0, 0.42, { type: 'sawtooth', to: 1400, vol: 0.12 });
      noise(0.3, 3200, 0.25);
      tone(1568, 0.4, 0.08, { type: 'square', vol: 0.3 });
      break;
    case 'page':
      tone(1200, 0, 0.03, { type: 'triangle', vol: 0.4 });
      break;
    case 'talk': {
      // a few soft blips, rate limited so long lines do not chatter
      const now = performance.now();
      if (now - lastTalk < 300) return;
      lastTalk = now;
      for (let i = 0; i < 4; i++) tone(420 + Math.random() * 260, i * 0.07, 0.05, { type: 'square', vol: 0.25 });
      break;
    }
  }
}
