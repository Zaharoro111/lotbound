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


/** Note name (C4, F#5, Bb3) to frequency. */
function hz(name: string): number {
  const m = name.match(/^([A-G])(#|b)?(\d)$/);
  if (!m) return 440;
  const base = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1] as "C"]!;
  const semis = base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
}

type Voice = "trumpet" | "clarinet" | "zurna" | "guitar" | "accordion" | "bass";

/** One instrument note: an oscillator through a low-pass filter with vibrato and an envelope. */
function voice(kind: Voice, freq: number, start: number, dur: number, gain: number, bendTo?: number) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + start;
  const osc = a.ctx.createOscillator();
  const filter = a.ctx.createBiquadFilter();
  const g = a.ctx.createGain();
  const shape: Record<Voice, OscillatorType> = { trumpet: "sawtooth", clarinet: "square", zurna: "sawtooth", guitar: "triangle", accordion: "sawtooth", bass: "sine" };
  const cutoff: Record<Voice, number> = { trumpet: 2600, clarinet: 1700, zurna: 3800, guitar: 2400, accordion: 1500, bass: 600 };
  osc.type = shape[kind];
  osc.frequency.setValueAtTime(freq, t);
  if (bendTo) osc.frequency.exponentialRampToValueAtTime(bendTo, t + dur);
  filter.type = "lowpass";
  filter.frequency.value = cutoff[kind];
  if (kind === "trumpet" || kind === "clarinet" || kind === "zurna" || kind === "accordion") {
    const lfo = a.ctx.createOscillator();
    const depth = a.ctx.createGain();
    lfo.frequency.value = kind === "zurna" ? 7 : 5.5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(freq * (kind === "accordion" ? 0.004 : 0.012), t + Math.min(0.25, dur));
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  const attack = kind === "guitar" || kind === "bass" ? 0.005 : 0.03;
  const release = kind === "guitar" ? dur : Math.min(0.08, dur * 0.3);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  if (kind === "guitar") g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  else {
    g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  osc.connect(filter).connect(g).connect(a.out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** A drum hit: a pitched thump with a short noise slap on top. */
function drum(start: number, gain: number, low = true) {
  if (low) tone(110, start, 0.18, gain, "sine", 50);
  noise(start, low ? 0.08 : 0.05, gain * (low ? 0.6 : 0.9), low ? 400 : 2200);
}

/** Plays a line of [note or "-" for a rest, beats] at the given beat length; returns its length in seconds. */
function line(kind: Voice, notes: [string, number][], beat: number, start: number, gain: number, legato = 0.92): number {
  let at = start;
  for (const [name, beats] of notes) {
    if (name !== "-") voice(kind, hz(name), at, beats * beat * legato, gain);
    at += beats * beat;
  }
  return at - start;
}

/** Players whose win at the table gets its own tune instead of the usual fanfare. */
const WINNER_THEMES: Record<string, "mexican" | "klezmer" | "georgian"> = {
  anal_deboshyr: "mexican",
  "маму єбав": "klezmer",
  "маму ебал": "klezmer",
  "хуйло": "georgian",
};

export function winnerTheme(username: string | null | undefined): "mexican" | "klezmer" | "georgian" | null {
  if (!username) return null;
  return WINNER_THEMES[username.trim().toLowerCase()] ?? null;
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
  /** Mariachi: two trumpets in thirds over an oom-pa-pa guitar waltz. */
  mexican() {
    const beat = 0.3;
    const lead: [string, number][] = [
      ["E5", 1], ["C#5", 1], ["A4", 1], ["B4", 1], ["C#5", 1], ["D5", 1], ["E5", 2], ["F#5", 1], ["E5", 3],
      ["D5", 1], ["B4", 1], ["G#4", 1], ["A4", 1], ["B4", 1], ["C#5", 1], ["B4", 1], ["G#4", 1], ["E5", 1], ["A5", 3],
    ];
    const second: [string, number][] = [
      ["C#5", 1], ["A4", 1], ["E4", 1], ["G#4", 1], ["A4", 1], ["B4", 1], ["C#5", 2], ["D5", 1], ["C#5", 3],
      ["B4", 1], ["G#4", 1], ["E4", 1], ["F#4", 1], ["G#4", 1], ["A4", 1], ["G#4", 1], ["E4", 1], ["B4", 1], ["C#5", 3],
    ];
    line("trumpet", lead, beat, 0, 0.13);
    line("trumpet", second, beat, 0, 0.08);
    const chords: [string, string[]][] = [
      ["A2", ["C#4", "E4", "A4"]], ["E2", ["B3", "D4", "G#4"]], ["A2", ["C#4", "E4", "A4"]], ["A2", ["C#4", "E4", "A4"]],
      ["E2", ["B3", "D4", "G#4"]], ["A2", ["C#4", "E4", "A4"]], ["E2", ["B3", "D4", "G#4"]], ["A2", ["C#4", "E4", "A4"]],
    ];
    chords.forEach(([root, triad], bar) => {
      const at = bar * 3 * beat;
      voice("bass", hz(root), at, beat * 0.9, 0.22);
      for (const b of [1, 2]) for (const n of triad) voice("guitar", hz(n), at + b * beat, beat * 0.8, 0.05);
    });
    // The closing shake and a "grito" whoop.
    voice("trumpet", hz("A5"), 24 * beat, 0.9, 0.12, hz("A5") * 1.03);
    voice("trumpet", hz("C#6"), 24 * beat + 0.9, 0.5, 0.1, hz("A6"));
  },
  /** Klezmer in the freygish mode: a crying clarinet over oom-pah, and the second time round faster. */
  klezmer() {
    const phrase: [string, number][] = [
      ["A4", 1], ["Bb4", 1], ["A4", 1], ["G4", 1], ["F#4", 1], ["G4", 1], ["A4", 2],
      ["A4", 1], ["Bb4", 1], ["C5", 1], ["Bb4", 1], ["A4", 3], ["-", 1],
      ["G4", 1], ["A4", 1], ["Bb4", 1], ["A4", 1], ["G4", 1], ["F#4", 1], ["Eb4", 1], ["F#4", 1], ["D4", 3], ["-", 1],
    ];
    let at = 0;
    for (const beat of [0.24, 0.17]) {
      const length = line("clarinet", phrase, beat, at, 0.12, 0.85);
      // A sob (krekhts) slide at the end of each phrase.
      voice("clarinet", hz("A4"), at + 7 * beat, beat * 0.6, 0.08, hz("G4"));
      const bars = Math.round(length / (2 * beat));
      for (let bar = 0; bar < bars; bar += 1) {
        const minor = bar % 4 === 2;
        const t0 = at + bar * 2 * beat;
        voice("bass", hz(minor ? "G2" : "D3"), t0, beat * 0.7, 0.22);
        for (const n of minor ? ["G3", "Bb3", "D4"] : ["D4", "F#4", "A4"]) voice("accordion", hz(n), t0 + beat, beat * 0.6, 0.035);
        drum(t0, 0.1);
      }
      at += length;
    }
    voice("clarinet", hz("D5"), at, 0.7, 0.12, hz("D4"));
  },
  /** Lezginka: a fast doli drum, a shrill zurna and a pushing accordion. */
  georgian() {
    const beat = 0.15;
    const zurna: [string, number][] = [
      ["A4", 2], ["A4", 1], ["C5", 2], ["B4", 1], ["A4", 2], ["G4", 1], ["A4", 3],
      ["E5", 2], ["D5", 1], ["C5", 2], ["B4", 1], ["C5", 2], ["B4", 1], ["A4", 3],
      ["A4", 2], ["B4", 1], ["C5", 2], ["D5", 1], ["E5", 2], ["G5", 1], ["E5", 3],
      ["D5", 2], ["C5", 1], ["B4", 2], ["G4", 1], ["A4", 6],
    ];
    const length = line("zurna", zurna, beat, 0, 0.1, 0.95);
    const bars = Math.round(length / (6 * beat));
    for (let bar = 0; bar < bars; bar += 1) {
      const t0 = bar * 6 * beat;
      // The doli: DUM . tek DUM tek tek
      drum(t0, 0.32);
      drum(t0 + 2 * beat, 0.12, false);
      drum(t0 + 3 * beat, 0.26);
      drum(t0 + 4 * beat, 0.12, false);
      drum(t0 + 5 * beat, 0.14, false);
      const chord = bar % 2 === 0 ? ["A3", "C4", "E4"] : ["G3", "B3", "D4"];
      for (const off of [1, 4]) for (const n of chord) voice("accordion", hz(n), t0 + off * beat, beat * 1.6, 0.04);
      voice("bass", hz(bar % 2 === 0 ? "A2" : "G2"), t0, beat * 2, 0.2);
    }
    drum(length, 0.4);
    voice("zurna", hz("A5"), length, 0.8, 0.09, hz("A5") * 1.02);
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
