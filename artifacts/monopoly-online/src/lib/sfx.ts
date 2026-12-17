/**
 * Small game sound effects synthesized with the Web Audio API, so the game
 * needs no audio files. Muted state is remembered in localStorage.
 */

const MUTE_KEY = "lotbound-sfx-muted";
const listeners = new Set<(muted: boolean) => void>();

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = typeof window !== "undefined" && window.localStorage?.getItem(MUTE_KEY) === "1";
let lastStepAt = 0;

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (muted || typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  // Browsers start audio suspended until the page has been clicked.
  if (ctx.state === "suspended") void ctx.resume();
  if (ctx.state !== "running") return null;
  return { ctx, out: master! };
}

if (typeof window !== "undefined") {
  const unlock = () => {
    if (ctx?.state === "suspended") void ctx.resume();
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
}

function tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = "sine", endFreq?: number) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + start;
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(start: number, dur: number, gain: number, filterFreq: number) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + start;
  const len = Math.max(1, Math.floor(a.ctx.sampleRate * dur));
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const filter = a.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.2;
  const g = a.ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.out);
  src.start(t);
}

export const sfx = {
  /** Soft wooden tap when a token lands on a tile. */
  step() {
    const now = performance.now();
    if (now - lastStepAt < 60) return;
    lastStepAt = now;
    const f = 520 + Math.random() * 90;
    tone(f, 0, 0.07, 0.18, "triangle", f * 0.6);
    noise(0, 0.03, 0.08, 2400);
  },
  /** Louder landing after a long jump. */
  land() {
    tone(240, 0, 0.16, 0.3, "triangle", 120);
    noise(0, 0.06, 0.14, 1200);
  },
  /** Dice rattling on the table. */
  dice() {
    for (let i = 0; i < 6; i += 1) {
      const at = i * 0.07 + Math.random() * 0.03;
      noise(at, 0.035, 0.22 - i * 0.025, 1800 + Math.random() * 1400);
      tone(900 + Math.random() * 500, at, 0.03, 0.05, "square");
    }
  },
  /** Drum roll, impact and a brass fanfare for the legendary leader reveal. */
  legendary() {
    for (let i = 0; i < 14; i += 1) noise(i * 0.032, 0.05, 0.12 + i * 0.012, 260 + i * 25);
    tone(70, 0.5, 0.9, 0.5, "sine", 35);
    noise(0.5, 0.5, 0.35, 140);
    const fanfare: [number, number, number][] = [[392, 0.62, 0.16], [523, 0.8, 0.16], [659, 0.98, 0.16], [784, 1.16, 0.75]];
    for (const [f, at, dur] of fanfare) {
      tone(f, at, dur, 0.16, "sawtooth");
      tone(f * 1.005, at, dur, 0.09, "square");
    }
    for (const f of [523, 659, 784, 1046]) tone(f, 1.16, 1.4, 0.07, "triangle");
    for (let i = 0; i < 8; i += 1) tone(1800 + Math.random() * 1600, 1.2 + i * 0.09, 0.18, 0.05, "sine");
  },
  /** Money received. */
  coin() {
    tone(1318, 0, 0.12, 0.16, "sine");
    tone(1976, 0.07, 0.22, 0.14, "sine");
  },
  /** Money paid. */
  pay() {
    tone(392, 0, 0.14, 0.14, "triangle", 330);
    tone(294, 0.09, 0.2, 0.12, "triangle", 247);
  },
  /** Victory fanfare: a rising arpeggio, a held major chord and a sparkle on top. */
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((f, i) => {
      tone(f, i * 0.12, 0.22, 0.2, "triangle");
      tone(f * 2, i * 0.12, 0.12, 0.05, "sine");
    });
    for (const f of [523.25, 659.25, 783.99, 1046.5]) tone(f, 0.55, 1.3, 0.12, "triangle");
    tone(261.63, 0.55, 1.4, 0.16, "sine"); // C4 underneath
    for (let i = 0; i < 7; i += 1) tone(2093 + i * 260, 0.6 + i * 0.07, 0.12, 0.05, "sine");
    noise(0.55, 0.25, 0.08, 6000);
  },
  /** End of the match for everyone who did not win: a calm, resolving chord. */
  matchOver() {
    tone(392, 0, 0.3, 0.16, "triangle");
    tone(329.63, 0.18, 0.3, 0.15, "triangle");
    for (const f of [261.63, 329.63, 392]) tone(f, 0.38, 1.1, 0.1, "triangle");
  },
  /** Very short tick while a number counts up. */
  tick() {
    const now = performance.now();
    if (now - lastStepAt < 45) return;
    lastStepAt = now;
    tone(1568 + Math.random() * 200, 0, 0.035, 0.05, "sine");
  },
  isMuted() {
    return muted;
  },
  setMuted(value: boolean) {
    muted = value;
    try {
      window.localStorage?.setItem(MUTE_KEY, value ? "1" : "0");
    } catch {
      // Private mode: keep the choice for this visit only.
    }
    listeners.forEach((fn) => fn(value));
  },
  subscribe(fn: (muted: boolean) => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};
