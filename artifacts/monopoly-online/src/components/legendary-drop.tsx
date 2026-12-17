import { useEffect, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { sfx } from "@/lib/sfx";

/** Leader prizes that get the full-screen reveal instead of the quiet result card. */
export const LEGENDARY_LEADER_SLUGS = new Set(["avatar_leader_q43723"]) // Benjamin Netanyahu;

const TEXT: Record<Lang, { kicker: string; close: string }> = {
  uk: { kicker: "Легендарний дроп", close: "Натисни, щоб закрити" },
  ru: { kicker: "Легендарный дроп", close: "Нажми, чтобы закрыть" },
  en: { kicker: "Legendary drop", close: "Tap to close" },
  he: { kicker: "פרס אגדי", close: "הקש לסגירה" },
  ka: { kicker: "ლეგენდარული პრიზი", close: "შეეხე დასახურად" },
  "es-MX": { kicker: "Premio legendario", close: "Toca para cerrar" },
};

const AUTO_CLOSE_MS = 9000;
const CONFETTI_COLORS = ["#F5C518", "#FFF3B0", "#EF4444", "#3B82F6", "#22C55E", "#EC4899", "#FFFFFF", "#A855F7"];
/** Phone buzz pattern (ms on/off): drum roll, a heavy hit, then a fanfare rhythm. */
const VIBRATION = [40, 30, 40, 30, 40, 30, 320, 120, 90, 60, 90, 60, 450];

type Piece = { x: number[]; y: number[]; rotate: number; flip: number; w: number; h: number; round: boolean; color: string; delay: number; duration: number };

/** Two confetti cannons from the bottom corners, then a rain from the top. */
function makeConfetti(): Piece[] {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const pieces: Piece[] = [];
  const pick = () => CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
  const size = () => {
    const round = Math.random() < 0.25;
    const w = 6 + Math.random() * 8;
    return { round, w, h: round ? w : w * (0.4 + Math.random() * 0.5) };
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 70; i += 1) {
      const startX = side * (vw / 2 - 20);
      const peakX = startX - side * (vw * (0.15 + Math.random() * 0.55));
      const peakY = -vh * (0.35 + Math.random() * 0.5);
      pieces.push({
        x: [startX, peakX, peakX - side * (40 + Math.random() * 120)],
        y: [vh / 2 + 20, peakY, vh / 2 + 60],
        rotate: (Math.random() - 0.5) * 1440,
        flip: 2 + Math.floor(Math.random() * 6),
        color: pick(),
        delay: 0.5 + Math.random() * 0.35,
        duration: 2.6 + Math.random() * 1.6,
        ...size(),
      });
    }
  }
  for (let i = 0; i < 90; i += 1) {
    const x = (Math.random() - 0.5) * vw;
    pieces.push({
      x: [x, x + (Math.random() - 0.5) * 160, x + (Math.random() - 0.5) * 260],
      y: [-vh / 2 - 30, 0, vh / 2 + 60],
      rotate: (Math.random() - 0.5) * 1080,
      flip: 2 + Math.floor(Math.random() * 6),
      color: pick(),
      delay: 1.2 + Math.random() * 2.2,
      duration: 3 + Math.random() * 2.5,
      ...size(),
    });
  }
  return pieces;
}

function Confetti() {
  const pieces = useMemo(makeConfetti, []);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden" style={{ perspective: 600 }}>
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/2"
          style={{ width: p.w, height: p.h, marginLeft: -p.w / 2, marginTop: -p.h / 2, background: p.color, borderRadius: p.round ? "50%" : 2 }}
          initial={{ x: p.x[0], y: p.y[0], rotate: 0, rotateX: 0, opacity: 0 }}
          animate={{ x: p.x, y: p.y, rotate: p.rotate, rotateX: p.flip * 360, opacity: [0, 1, 1, 0] }}
          transition={{
            delay: p.delay,
            duration: p.duration,
            x: { delay: p.delay, duration: p.duration, times: [0, 0.35, 1], ease: "easeOut" },
            y: { delay: p.delay, duration: p.duration, times: [0, 0.35, 1], ease: ["easeOut", "easeIn"] },
            opacity: { delay: p.delay, duration: p.duration, times: [0, 0.05, 0.85, 1] },
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
}

export function LegendaryDrop({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  const { lang } = useI18n();
  const tx = TEXT[lang] ?? TEXT.en;
  const reduceMotion = useReducedMotion();

  // Spark directions are fixed per reveal so they do not jump on re-render.
  const sparks = useMemo(
    () => Array.from({ length: reduceMotion ? 0 : 46 }, (_, i) => {
      const angle = (i / 46) * Math.PI * 2 + Math.random() * 0.25;
      const dist = 180 + Math.random() * 260;
      return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, size: 4 + Math.random() * 7, delay: 0.55 + Math.random() * 0.25 };
    }),
    [reduceMotion],
  );

  useEffect(() => {
    sfx.legendary();
    // Phones buzz along with the reveal; desktops and iOS Safari simply ignore this.
    const buzz = window.setTimeout(() => navigator.vibrate?.(VIBRATION), 250);
    const timer = window.setTimeout(onClose, AUTO_CLOSE_MS);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(buzz);
      navigator.vibrate?.(0);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${tx.kicker}: ${name}`}
      className="fixed inset-0 z-[200] grid cursor-pointer place-items-center overflow-hidden bg-black/85"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      data-testid="legendary-drop"
    >
      {/* Rotating light rays behind everything. */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[200vmax] w-[200vmax] -translate-x-1/2 -translate-y-1/2"
          style={{ background: "repeating-conic-gradient(from 0deg, rgba(245,197,24,0.20) 0deg 7deg, transparent 7deg 18deg)", maskImage: "radial-gradient(circle, black 0%, transparent 55%)", WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 55%)" }}
          initial={{ opacity: 0, rotate: 0 }}
          animate={{ opacity: 1, rotate: 360 }}
          transition={{ opacity: { delay: 0.5, duration: 0.6 }, rotate: { duration: 24, ease: "linear", repeat: Infinity } }}
        />
      )}

      {/* Shake the whole stage when the photo lands. */}
      <motion.div
        className="relative flex flex-col items-center px-6 text-center"
        animate={reduceMotion ? undefined : {
          x: [0, -26, 22, -18, 15, -11, 8, -5, 2, 0, 0, -10, 9, -6, 3, 0],
          y: [0, 14, -12, 10, -8, 6, -4, 3, -1, 0, 0, 6, -5, 3, -1, 0],
          rotate: [0, -1.5, 1.2, -0.9, 0.6, -0.3, 0, 0, 0, 0, 0, -0.6, 0.5, -0.2, 0, 0],
        }}
        transition={{ delay: 0.5, duration: 1.1, times: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.82, 0.86, 0.9, 0.94, 0.97, 1] }}
      >
        <motion.div
          className="mb-5 font-display text-sm font-bold uppercase tracking-[0.5em] text-[#F5C518] sm:text-base"
          initial={{ opacity: 0, y: -20, letterSpacing: "1.2em" }}
          animate={{ opacity: 1, y: 0, letterSpacing: "0.5em" }}
          transition={{ delay: 0.15, duration: 0.7, ease: "easeOut" }}
        >
          {tx.kicker}
        </motion.div>

        <div className="relative">
          {sparks.map((s, i) => (
            <motion.span
              key={i}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 rounded-full bg-[#FFD54A] shadow-[0_0_10px_#F5C518]"
              style={{ width: s.size, height: s.size, marginLeft: -s.size / 2, marginTop: -s.size / 2 }}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              animate={{ x: s.x, y: s.y, opacity: [0, 1, 1, 0], scale: [0.4, 1.2, 1, 0.3] }}
              transition={{ delay: s.delay, duration: 1.6, ease: "easeOut" }}
            />
          ))}

          <motion.div
            className="relative h-48 w-48 rounded-full sm:h-64 sm:w-64"
            initial={reduceMotion ? { opacity: 0 } : { scale: 0, rotate: -200, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { scale: [0, 1.22, 1], rotate: 0, opacity: 1 }}
            transition={{ delay: 0.35, duration: 0.8, ease: [0.2, 1.4, 0.4, 1] }}
          >
            <motion.div
              aria-hidden="true"
              className="absolute -inset-3 rounded-full"
              style={{ background: "conic-gradient(#F5C518, #FFF3B0, #B8860B, #F5C518, #FFF3B0, #B8860B, #F5C518)" }}
              animate={reduceMotion ? undefined : { rotate: 360, boxShadow: ["0 0 40px 8px rgba(245,197,24,.55)", "0 0 90px 24px rgba(245,197,24,.9)", "0 0 40px 8px rgba(245,197,24,.55)"] }}
              transition={{ rotate: { duration: 4, ease: "linear", repeat: Infinity }, boxShadow: { duration: 1.6, repeat: Infinity } }}
            />
            <div className="absolute inset-0 overflow-hidden rounded-full border-4 border-[#0B1220] bg-[#0B1220]">
              <AvatarArtwork slug={slug} />
            </div>
          </motion.div>
        </div>

        <motion.div
          className="mt-8 bg-gradient-to-b from-[#FFF3B0] via-[#F5C518] to-[#B8860B] bg-clip-text font-display text-3xl font-extrabold text-transparent drop-shadow-[0_2px_12px_rgba(245,197,24,.45)] sm:text-5xl"
          initial={{ opacity: 0, scale: 2.2 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.05, duration: 0.45, ease: "easeOut" }}
        >
          {name}
        </motion.div>

        <motion.div
          className="mt-6 text-xs text-white/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.2 }}
        >
          {tx.close}
        </motion.div>
      </motion.div>

      {!reduceMotion && <Confetti />}

      {/* White flash at the moment of impact. */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.85, 0] }}
          transition={{ delay: 0.5, duration: 0.5, times: [0, 0.15, 1] }}
        />
      )}
    </motion.div>
  );
}
