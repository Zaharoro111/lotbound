import { useEffect, useRef, useState } from "react";
import { Music, Music2 } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { WINTER_MUSIC_EVENT, isWinterMusicRunning, setWinterPref, startWinterMusic, stopWinterMusic, useWinterPrefs } from "@/lib/winter";

/** Light snowfall on a canvas behind the page content; it never catches clicks. */
function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, last = performance.now();
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const count = Math.round(Math.min(90, (w * h) / 22000) * (reduce ? 0.4 : 1));
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 0.8 + Math.random() * 2.2, vy: 18 + Math.random() * 32,
      drift: Math.random() * Math.PI * 2, sway: 8 + Math.random() * 18, a: 0.35 + Math.random() * 0.5,
    }));
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * (reduce ? 0.4 : 1);
      last = now;
      c.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.drift += dt * 0.8;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        const x = f.x + Math.sin(f.drift) * f.sway;
        c.beginPath();
        c.fillStyle = `rgba(255,255,255,${f.a})`;
        c.arc(x, f.y, f.r, 0, Math.PI * 2);
        c.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-30" data-testid="winter-snow" />;
}

const BULBS = ["#FF4D5E", "#FFD54A", "#4ADE80", "#60A5FA", "#F472B6"];

/** A string of twinkling lights along the top and both sides of the window. */
function Garland() {
  const top = Array.from({ length: 28 }, (_, i) => i);
  const side = Array.from({ length: 12 }, (_, i) => i);
  const bulb = (i: number, style: React.CSSProperties) => (
    <span key={i} className="winter-bulb absolute h-2.5 w-2 rounded-full" style={{ ...style, background: BULBS[i % BULBS.length], color: BULBS[i % BULBS.length], animationDelay: `${(i % 7) * 0.35}s` }} />
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden" data-testid="winter-garland">
      {/* wire along the top, sagging between hooks */}
      <svg className="absolute inset-x-0 top-[62px] h-6 w-full" viewBox="0 0 1000 24" preserveAspectRatio="none">
        <path d={Array.from({ length: 14 }, (_, i) => `${i ? "" : "M0 2 "}Q${i * 71.4 + 35.7} 20 ${(i + 1) * 71.4} 2`).join(" ")} fill="none" stroke="#2D5A3A" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      {top.map((i) => {
        const x = (i + 0.5) / top.length;
        const seg = (x * 14) % 1;
        const sag = 4 * seg * (1 - seg);
        return bulb(i, { left: `calc(${x * 100}% - 4px)`, top: `${64 + sag * 14}px` });
      })}
      {side.map((i) => bulb(100 + i, { left: 3, top: `${12 + i * 7.4}%` }))}
      {side.map((i) => bulb(200 + i, { right: 3, top: `${15 + i * 7.4}%` }))}
    </div>
  );
}

const TX: Record<Lang, { on: string; off: string; song: string }> = {
  uk: { on: "Увімкнути музику", off: "Вимкнути музику", song: "Jingle Bells — Kevin MacLeod" },
  ru: { on: "Включить музыку", off: "Выключить музыку", song: "Jingle Bells — Kevin MacLeod" },
  en: { on: "Turn music on", off: "Turn music off", song: "Jingle Bells — Kevin MacLeod" },
  he: { on: "הפעל מוזיקה", off: "כבה מוזיקה", song: "Jingle Bells — Kevin MacLeod" },
  ka: { on: "მუსიკის ჩართვა", off: "მუსიკის გამორთვა", song: "Jingle Bells — Kevin MacLeod" },
  "es-MX": { on: "Activar música", off: "Apagar música", song: "Jingle Bells — Kevin MacLeod" },
};

/**
 * Header button for the winter tune. It lives in the site header, so the music keeps
 * playing on every page and at the game table (browsers allow sound only after a click).
 */
export function MusicToggle() {
  const { lang } = useI18n();
  const tx = TX[lang] ?? TX.en;
  const { music } = useWinterPrefs();
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!music) { stopWinterMusic(); setRunning(false); return; }
    const update = () => setRunning(isWinterMusicRunning());
    window.addEventListener(WINTER_MUSIC_EVENT, update);
    startWinterMusic();
    // Browsers allow sound only after the visitor interacts with the page.
    const onFirst = () => startWinterMusic();
    window.addEventListener("pointerdown", onFirst);
    window.addEventListener("keydown", onFirst);
    return () => {
      window.removeEventListener(WINTER_MUSIC_EVENT, update);
      window.removeEventListener("pointerdown", onFirst);
      window.removeEventListener("keydown", onFirst);
      stopWinterMusic();
    };
  }, [music]);

  const on = music && running;
  return (
    <button type="button" onClick={() => setWinterPref("music", !music)} title={`${music ? tx.off : tx.on} · ${tx.song}`} aria-label={music ? tx.off : tx.on}
      className={cn("relative h-9 px-2.5 rounded-md border flex items-center transition-colors",
        on ? "border-primary/60 bg-primary/10 text-primary" : "border-border bg-card/70 text-muted-foreground hover:text-foreground")}
      data-testid="button-winter-music">
      {on ? <Music2 className="h-4 w-4 winter-note" /> : <Music className="h-4 w-4 opacity-70" />}
      {!music && <span className="absolute left-1/2 top-1/2 h-0.5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded bg-current" />}
    </button>
  );
}

/** New Year mood for the lobby: snow and garland (music is in the header), each switchable in Settings. */
export function WinterDecor() {
  const { snow, garland } = useWinterPrefs();
  return (
    <>
      {snow && <Snowfall />}
      {garland && <Garland />}
    </>
  );
}
