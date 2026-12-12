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
// "Jingle Bells" by Kevin MacLeod (incompetech.com), licensed under Creative Commons
// Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/); credited in Settings.
export const WINTER_TRACK_CREDIT = {
  title: "Jingle Bells",
  author: "Kevin MacLeod",
  authorUrl: "https://incompetech.com",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};

let audio: HTMLAudioElement | null = null;
// While a room's own album is playing, the winter tune stays quiet.
let suppressed = false;
/** Fired on window whenever the tune starts or stops, so buttons can update. */
export const WINTER_MUSIC_EVENT = "lotbound-winter-music";

function track(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(`${import.meta.env.BASE_URL}music/jingle-bells-kevin-macleod.mp3`);
    audio.loop = true;
    audio.volume = 0.35;
    audio.preload = "none";
    const ping = () => window.dispatchEvent(new Event(WINTER_MUSIC_EVENT));
    audio.addEventListener("playing", ping);
    audio.addEventListener("pause", ping);
  }
  return audio;
}

/** Starts the looped tune. Browsers allow sound only after the visitor's first click or key press. */
export function startWinterMusic(): void {
  if (typeof window === "undefined" || suppressed) return;
  const a = track();
  if (!a.paused) return;
  a.play().catch(() => { /* blocked until the visitor interacts with the page */ });
}

export function stopWinterMusic() {
  audio?.pause();
}

/** Silences the winter tune while another player (the room album) is open; it resumes on the next click. */
export function suppressWinterMusic(on: boolean) {
  suppressed = on;
  if (on) stopWinterMusic();
}

export const isWinterMusicRunning = () => !!audio && !audio.paused;
