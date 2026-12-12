import { useSyncExternalStore } from "react";

/**
 * New Year mood: snowfall and a garland in the lobby, a winter tune on every page.
 * Each part can be turned off in Settings; the choice is kept in this browser.
 */
export type WinterPrefs = { snow: boolean; garland: boolean; music: boolean };

const KEY = "lotbound-winter";
const DEFAULTS: WinterPrefs = { snow: true, garland: true, music: true };
const listeners = new Set<() => void>();

function read(): WinterPrefs {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<WinterPrefs>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current = read();

export function setWinterPref<K extends keyof WinterPrefs>(key: K, value: WinterPrefs[K]) {
  current = { ...current, [key]: value };
  try { window.localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

export function useWinterPrefs(): WinterPrefs {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => current,
    () => DEFAULTS,
  );
}

// ---------------------------------------------------------------- music
// "Jingle Bells" (James Lord Pierpont, 1857; public domain), played with
// synthesized bells, bass and sleigh bells, so no audio file is needed.

type Note = [string | null, number]; // note name (null = rest), length in beats
const VERSE: Note[] = [
  ["G3", 1], ["E4", 1], ["D4", 1], ["C4", 1], ["G3", 3], ["G3", 0.5], ["G3", 0.5],
  ["G3", 1], ["E4", 1], ["D4", 1], ["C4", 1], ["A3", 4],
  ["A3", 1], ["F4", 1], ["E4", 1], ["D4", 1], ["B3", 4],
  ["G4", 1], ["G4", 1], ["F4", 1], ["D4", 1], ["E4", 4],
  ["G3", 1], ["E4", 1], ["D4", 1], ["C4", 1], ["G3", 4],
  ["G3", 1], ["E4", 1], ["D4", 1], ["C4", 1], ["A3", 3], ["A3", 1],
  ["A3", 1], ["F4", 1], ["E4", 1], ["D4", 1], ["G4", 1], ["G4", 1], ["G4", 1], ["G4", 1],
  ["A4", 1], ["G4", 1], ["F4", 1], ["D4", 1], ["C4", 2], ["G4", 2],
];
const CHORUS_A: Note[] = [
  ["E4", 1], ["E4", 1], ["E4", 2], ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["G4", 1], ["C4", 1.5], ["D4", 0.5], ["E4", 4],
  ["F4", 1], ["F4", 1], ["F4", 1.5], ["F4", 0.5], ["F4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["E4", 0.5],
];
const CHORUS: Note[] = [
  ...CHORUS_A,
  ["E4", 1], ["D4", 1], ["D4", 1], ["E4", 1], ["D4", 2], ["G4", 2],
  ...CHORUS_A,
  ["G4", 1], ["G4", 1], ["F4", 1], ["D4", 1], ["C4", 4],
];
const SONG: Note[] = [...VERSE, ...CHORUS, ...CHORUS, [null, 4]];
// One bass note per bar (4 beats), following the harmony: verse, then the chorus twice.
const VERSE_BASS = ["C3", "C3", "C3", "F2", "F2", "G2", "G2", "C3", "C3", "C3", "C3", "F2", "F2", "G2", "G2", "C3"];
const CHORUS_BASS = ["C3", "C3", "C3", "C3", "F2", "C3", "D3", "G2", "C3", "C3", "C3", "C3", "F2", "C3", "G2", "C3"];
const BASS = [...VERSE_BASS, ...CHORUS_BASS, ...CHORUS_BASS, "C3"];

const BPM = 152;
const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
const freq = (n: string) => 440 * 2 ** ((SEMITONES[n[0]!]! + (Number(n.slice(-1)) - 4) * 12) / 12);

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let timer: number | null = null;
let playing = false;
// While a room's own album is playing, the winter tune stays quiet.
let suppressed = false;

function bell(f: number, t: number, len: number, gain: number) {
  const c = ctx!, o = out!;
  for (const [mult, g] of [[1, 1], [2, 0.35], [3.01, 0.12]] as const) {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = "sine";
    osc.frequency.value = f * mult;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain * g, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.35, len * 1.6));
    osc.connect(env).connect(o);
    osc.start(t);
    osc.stop(t + Math.max(0.4, len * 1.7));
  }
}

function bass(f: number, t: number, len: number) {
  const c = ctx!, o = out!;
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = "triangle";
  osc.frequency.value = f;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.32, t + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.9);
  osc.connect(env).connect(o);
  osc.start(t);
  osc.stop(t + len);
}

let noise: AudioBuffer | null = null;
function sleighBell(t: number, gain: number) {
  const c = ctx!, o = out!;
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noise;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7000;
  const env = c.createGain();
  env.gain.setValueAtTime(gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  src.connect(hp).connect(env).connect(o);
  src.start(t);
  src.stop(t + 0.15);
}

let noteIndex = 0;
let nextTime = 0;
let beatInSong = 0;

function schedule() {
  if (!ctx || !playing) return;
  const beat = 60 / BPM;
  while (nextTime < ctx.currentTime + 0.4) {
    const [name, len] = SONG[noteIndex]!;
    if (name) bell(freq(name), nextTime, len * beat, 0.22);
    // Bass on each bar start, sleigh bells on every beat.
    for (let b = Math.ceil(beatInSong - 1e-6); b < beatInSong + len - 1e-6; b++) {
      const at = nextTime + (b - beatInSong) * beat;
      if (b % 4 === 0) { const bn = BASS[Math.floor(b / 4) % BASS.length]!; bass(freq(bn), at, beat * 2); }
      sleighBell(at, b % 2 === 0 ? 0.05 : 0.03);
    }
    nextTime += len * beat;
    beatInSong += len;
    noteIndex++;
    if (noteIndex >= SONG.length) { noteIndex = 0; beatInSong = 0; }
  }
}

/** Starts the looped tune; returns false if the browser still blocks audio (no click yet). */
export function startWinterMusic(): boolean {
  if (typeof window === "undefined") return false;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor || suppressed) return false;
  if (!ctx) {
    ctx = new Ctor();
    out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  if (playing) return true;
  playing = true;
  out!.gain.setTargetAtTime(0.16, ctx.currentTime, 0.3);
  noteIndex = 0; beatInSong = 0;
  nextTime = ctx.currentTime + 0.15;
  schedule();
  timer = window.setInterval(schedule, 100);
  return ctx.state === "running";
}

export function stopWinterMusic() {
  playing = false;
  if (timer !== null) { window.clearInterval(timer); timer = null; }
  if (ctx && out) out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
}

/** Silences the winter tune while another player (the room album) is open; it resumes on the next click. */
export function suppressWinterMusic(on: boolean) {
  suppressed = on;
  if (on) stopWinterMusic();
}

export const isWinterMusicRunning = () => playing && ctx?.state === "running";
