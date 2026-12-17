import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

/** Card width plus gap: one step of the reel. */
const CARD = 104;
const STEP = CARD + 8;
/** Cards before the prize (the run-up) and after it (so the reel never ends in empty space). */
export const REEL_BEFORE = 34;
export const REEL_AFTER = 10;
const SPIN_MS = 5600;
const LANDED_HOLD_MS = 1300;

/** Builds a full reel: random fillers on both sides, the prize at a fixed index. */
export function buildReel<T>(prize: T, filler: () => T): { items: T[]; winnerIndex: number } {
  const items = Array.from({ length: REEL_BEFORE + 1 + REEL_AFTER }, (_, i) => (i === REEL_BEFORE ? prize : filler()));
  return { items, winnerIndex: REEL_BEFORE };
}

type Tone = "gold" | "blue" | "green";
const TONES: Record<Tone, { frame: string; glow: string; line: string }> = {
  gold: { frame: "border-secondary/40", glow: "shadow-[0_0_28px_rgba(245,197,24,0.75)] border-primary", line: "bg-primary shadow-[0_0_16px_rgba(245,197,24,0.95)]" },
  blue: { frame: "border-sky-400/40", glow: "shadow-[0_0_28px_rgba(56,189,248,0.75)] border-sky-300", line: "bg-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.95)]" },
  green: { frame: "border-emerald-400/40", glow: "shadow-[0_0_28px_rgba(52,211,153,0.75)] border-emerald-300", line: "bg-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.95)]" },
};

/**
 * Horizontal case-opening reel. It decelerates onto the prize (landing at a random spot inside
 * the card, like a real wheel), ticks as cards pass the pointer, keeps cards visible on both
 * sides, then lights the prize up for a moment before reporting it.
 */
export function SpinReel<T>({
  runId,
  items,
  winnerIndex,
  renderItem,
  onDone,
  tone = "gold",
  height = "h-36",
  testid,
}: {
  runId: string;
  items: T[];
  winnerIndex: number;
  renderItem: (item: T, state: { winner: boolean; landed: boolean }) => ReactNode;
  onDone: () => void;
  tone?: Tone;
  height?: string;
  testid?: string;
}) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const [landed, setLanded] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  const palette = TONES[tone];

  useEffect(() => {
    setLanded(false);
    x.set(0);
    // Land somewhere inside the prize card, never exactly on its centre or on a border.
    const jitter = (Math.random() - 0.5) * (CARD * 0.7);
    const target = -(winnerIndex * STEP + CARD / 2 + jitter);
    let lastCard = 0;
    const unsubscribe = x.on("change", (value) => {
      const card = Math.floor((-value + CARD / 2) / STEP);
      if (card !== lastCard) {
        lastCard = card;
        sfx.tick();
      }
    });
    let hold = 0;
    const controls = animate(x, target, {
      duration: reduceMotion ? 0.35 : SPIN_MS / 1000,
      ease: [0.08, 0.72, 0.12, 1],
      onComplete: () => {
        setLanded(true);
        sfx.coin();
        hold = window.setTimeout(() => done.current(), reduceMotion ? 200 : LANDED_HOLD_MS);
      },
    });
    return () => {
      controls.stop();
      unsubscribe();
      window.clearTimeout(hold);
    };
  }, [runId, winnerIndex, reduceMotion, x]);

  return (
    <div
      className={cn("relative mt-5 overflow-hidden rounded-xl border bg-[radial-gradient(ellipse_at_center,#13233A_0%,#0A111B_70%)] shadow-inner", height, palette.frame)}
      data-testid={testid}
    >
      {/* Pointer: a glowing line with a notch above and below. */}
      <div className={cn("pointer-events-none absolute inset-y-0 left-1/2 z-30 w-[3px] -translate-x-1/2 rounded-full", palette.line)} />
      <div className="pointer-events-none absolute left-1/2 top-0 z-30 h-0 w-0 -translate-x-1/2 border-x-[9px] border-t-[12px] border-x-transparent border-t-primary drop-shadow-[0_0_6px_rgba(245,197,24,0.9)]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-30 h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[12px] border-x-transparent border-b-primary drop-shadow-[0_0_6px_rgba(245,197,24,0.9)]" />
      {/* Soft fade at both edges so the cards slide in and out of view. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-20 bg-gradient-to-r from-[#0A111B] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-20 bg-gradient-to-l from-[#0A111B] to-transparent" />

      {/* The outer box centres the row vertically; the inner one slides it (both use transform). */}
      <div className="absolute left-1/2 top-1/2 -translate-y-1/2">
      <motion.div style={{ x }} className="flex gap-2">
        {items.map((item, i) => {
          const winner = i === winnerIndex;
          return (
            <motion.div
              key={`${runId}-${i}`}
              animate={landed ? (winner ? { scale: 1.08, y: 0, opacity: 1 } : { scale: 0.94, opacity: 0.45 }) : { scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className={cn(
                "relative grid w-[104px] shrink-0 place-items-center rounded-lg border bg-card/95 p-2 text-center shadow-md",
                height === "h-32" ? "h-28" : "h-32",
                landed && winner ? palette.glow : "border-border",
              )}
            >
              {landed && winner && (
                <motion.span
                  initial={{ opacity: 0.9, scale: 0.6 }}
                  animate={{ opacity: 0, scale: 1.8 }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 rounded-lg border-2 border-primary"
                />
              )}
              {renderItem(item, { winner, landed })}
            </motion.div>
          );
        })}
      </motion.div>
      </div>
    </div>
  );
}
