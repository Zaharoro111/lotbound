import { useEffect, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { sfx } from "@/lib/sfx";

/** Leader prizes that get the full-screen reveal instead of the quiet result card. */
export const LEGENDARY_LEADER_SLUGS = new Set(["avatar_leader_q7747"]);

const TEXT: Record<Lang, { kicker: string; close: string }> = {
  uk: { kicker: "Легендарний дроп", close: "Натисни, щоб закрити" },
  ru: { kicker: "Легендарный дроп", close: "Нажми, чтобы закрыть" },
  en: { kicker: "Legendary drop", close: "Tap to close" },
  he: { kicker: "פרס אגדי", close: "הקש לסגירה" },
  ka: { kicker: "ლეგენდარული პრიზი", close: "შეეხე დასახურად" },
  "es-MX": { kicker: "Premio legendario", close: "Toca para cerrar" },
};

const AUTO_CLOSE_MS = 8000;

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
    const timer = window.setTimeout(onClose, AUTO_CLOSE_MS);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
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
        animate={reduceMotion ? undefined : { x: [0, -14, 12, -9, 7, -4, 0], y: [0, 8, -7, 5, -3, 2, 0] }}
        transition={{ delay: 0.55, duration: 0.6 }}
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
