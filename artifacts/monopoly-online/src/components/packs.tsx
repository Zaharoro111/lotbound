import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Crown, Gem, Sparkles, Ticket, X } from "lucide-react";
import { Link } from "wouter";
import {
  getGetCurrentPlayerQueryKey, getGetBattlePassQueryKey, useGetCurrentPlayer, type PlayerProfile,
} from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------- api (routes/inventory.ts)

export interface Pack {
  id: number;
  itemId: number;
  itemName: string;
  slug: string;
  category: string;
  rarity: string;
  gemsReward: number;
  coinsReward: number;
  vipDays: number;
  createdAt: string;
}
interface Opened {
  player: PlayerProfile;
  contents: { itemName: string; slug: string; category: string; gems: number; coins: number; vipDays: number; battlePass: boolean };
}

export const PACKS_KEY = ["inventory-packs"];
async function call<T>(path: string, method = "GET"): Promise<T> {
  const res = await fetch(`/api${path}`, { method, credentials: "include" });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as T;
}
export function usePacks(enabled = true) {
  return useQuery({ queryKey: PACKS_KEY, queryFn: () => call<Pack[]>("/inventory/packs"), enabled, refetchInterval: 15000 });
}

// ---------------------------------------------------------------- texts

const TX = {
  uk: {
    arrived: "Вам прийшов набір!", thanks: "Дякуємо за підтримку 💛", open: "Відкрити", later: "Пізніше, у інвентар",
    tap: "Натисніть, щоб відкрити", got: "Ви отримали", collect: "Забрати", gems: "кристалів", coins: "монет",
    vip: "VIP на {n} днів", pass: "Преміум-пропуск", in_inv: "Набір лежить в інвентарі",
  },
  ru: {
    arrived: "Вам пришёл набор!", thanks: "Спасибо за поддержку 💛", open: "Открыть", later: "Позже, в инвентарь",
    tap: "Нажмите, чтобы открыть", got: "Вы получили", collect: "Забрать", gems: "кристаллов", coins: "монет",
    vip: "VIP на {n} дней", pass: "Премиум-пропуск", in_inv: "Набор лежит в инвентаре",
  },
  en: {
    arrived: "A pack has arrived!", thanks: "Thank you for the support 💛", open: "Open", later: "Later, keep it",
    tap: "Tap to open", got: "You got", collect: "Collect", gems: "gems", coins: "coins",
    vip: "VIP for {n} days", pass: "Premium pass", in_inv: "The pack is in your inventory",
  },
};
export function usePackT() {
  const { lang } = useI18n();
  return TX[(lang === "uk" || lang === "ru" ? lang : "en") as "uk" | "ru" | "en"];
}
export type PackT = ReturnType<typeof usePackT>;

// ---------------------------------------------------------------- the box

const RARITY_COLOR: Record<string, [string, string]> = {
  common: ["#F5C518", "#D9A90C"],
  rare: ["#38BDF8", "#0EA5E9"],
  epic: ["#A855F7", "#7C3AED"],
  legendary: ["#F97316", "#EA580C"],
};
export function packColors(p: { category: string; rarity: string }) {
  if (p.category === "vip") return RARITY_COLOR.common!;
  if (p.category === "currency") return RARITY_COLOR.rare!;
  return RARITY_COLOR[p.rarity] ?? RARITY_COLOR.epic!;
}

/** A drawn gift box; `open` lifts the lid. */
export function PackBox({ colors, size = 160, open = false, shake = false }: { colors: [string, string]; size?: number; open?: boolean; shake?: boolean }) {
  const [a, b] = colors;
  const reduce = useReducedMotion();
  return (
    <motion.div className="relative" style={{ width: size, height: size }}
      animate={shake && !reduce ? { rotate: [0, -6, 6, -4, 4, 0], scale: [1, 1.04, 1] } : { rotate: 0 }}
      transition={shake ? { duration: 0.9, repeat: Infinity, repeatDelay: 0.6 } : undefined}>
      {/* body */}
      <div className="absolute inset-x-[8%] bottom-0 top-[38%] rounded-b-xl rounded-t-md shadow-2xl"
        style={{ background: `linear-gradient(160deg, ${a}, ${b})`, boxShadow: `0 18px 50px -12px ${a}aa` }}>
        <div className="absolute inset-y-0 left-1/2 w-[16%] -translate-x-1/2 bg-white/85" />
        <div className="absolute inset-x-0 top-0 h-[14%] bg-black/15" />
      </div>
      {/* lid + bow */}
      <motion.div className="absolute inset-x-[2%] top-[24%] h-[18%]" animate={open ? { y: -size * 0.75, rotate: -24, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
        transition={{ duration: 0.55, ease: "easeOut" }}>
        <div className="absolute inset-0 rounded-md" style={{ background: `linear-gradient(180deg, ${a}, ${b})` }} />
        <div className="absolute inset-y-0 left-1/2 w-[16%] -translate-x-1/2 bg-white/90" />
        <div className="absolute -top-[70%] left-1/2 flex -translate-x-1/2 gap-[2px]">
          <div className="h-[0.3em] w-[0.42em] rounded-full border-[0.09em] border-white/95" style={{ fontSize: size / 2.2, transform: "rotate(-25deg)" }} />
          <div className="h-[0.3em] w-[0.42em] rounded-full border-[0.09em] border-white/95" style={{ fontSize: size / 2.2, transform: "rotate(25deg)" }} />
        </div>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- opening

function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 1100);
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v.toLocaleString()}</>;
}

/**
 * Full-screen pack scene: the box drops in and shakes ("arrival"), then bursts open
 * and the contents fly out as cards. Used by the watcher and by the inventory.
 */
export function PackScene({ pack, arrival, onClose }: { pack: Pack; arrival: boolean; onClose: () => void }) {
  const tx = usePackT();
  const qc = useQueryClient();
  const [stage, setStage] = useState<"closed" | "opening" | "open">("closed");
  const [opened, setOpened] = useState<Opened["contents"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const colors = packColors(pack);

  const open = async () => {
    if (stage !== "closed") return;
    setStage("opening");
    try {
      const r = await call<Opened>(`/inventory/packs/${pack.id}/open`, "POST");
      qc.setQueryData(getGetCurrentPlayerQueryKey(), r.player);
      void qc.invalidateQueries({ queryKey: PACKS_KEY });
      void qc.invalidateQueries({ queryKey: getGetBattlePassQueryKey() });
      setOpened(r.contents);
      setTimeout(() => setStage("open"), 650);
    } catch (e) {
      setError((e as Error).message);
      setStage("closed");
    }
  };

  const rewards = opened ? [
    opened.gems > 0 && { icon: <Gem className="h-7 w-7" />, color: "text-sky-300", value: <CountUp to={opened.gems} />, label: tx.gems },
    opened.coins > 0 && { icon: <Coins className="h-7 w-7" />, color: "text-primary", value: <CountUp to={opened.coins} />, label: tx.coins },
    opened.vipDays > 0 && { icon: <Crown className="h-7 w-7" />, color: "text-primary", value: "VIP", label: tx.vip.replace("{n}", String(opened.vipDays)) },
    opened.battlePass && { icon: <Ticket className="h-7 w-7" />, color: "text-fuchsia-300", value: "★", label: tx.pass },
    !["currency", "vip", "battle_pass", "casual_boost"].includes(opened.category) && { icon: <Sparkles className="h-7 w-7" />, color: "text-fuchsia-300", value: "✦", label: opened.itemName },
  ].filter(Boolean) as { icon: ReactNode; color: string; value: ReactNode; label: string }[] : [];

  return createPortal(
    <motion.div className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-black/85 px-4 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="pack-scene">
      <button type="button" onClick={onClose} className="absolute end-4 top-4 rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="close"><X className="h-6 w-6" /></button>

      {/* light rays behind the box */}
      <motion.div className="pointer-events-none absolute h-[900px] w-[900px] rounded-full"
        style={{ background: `repeating-conic-gradient(from 0deg, ${colors[0]}22 0deg 10deg, transparent 10deg 20deg)` }}
        animate={{ rotate: 360, scale: stage === "closed" ? 0.7 : 1.2, opacity: stage === "closed" ? 0.45 : 0.6 }}
        transition={{ rotate: { duration: 40, repeat: Infinity, ease: "linear" }, scale: { duration: 0.6 }, opacity: { duration: 0.6 } }} />
      <motion.div className="pointer-events-none absolute h-72 w-72 rounded-full blur-3xl" style={{ background: colors[0] }}
        animate={{ opacity: stage === "closed" ? 0.25 : 0.4, scale: stage === "closed" ? 1 : 1.5 }} />

      <div className="relative flex max-w-xl flex-col items-center text-center text-white">
        <AnimatePresence mode="wait">
          {stage !== "open" ? (
            <motion.div key="box" className="flex flex-col items-center" exit={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.3 }}>
              <motion.div className="text-xs font-bold uppercase tracking-[0.3em]" style={{ color: colors[0] }}
                initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
                {arrival ? tx.thanks : tx.in_inv}
              </motion.div>
              <motion.h2 className="mt-2 font-display text-3xl md:text-4xl" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}>
                {arrival ? tx.arrived : pack.itemName}
              </motion.h2>
              {arrival && <div className="mt-1 text-white/70">{pack.itemName}</div>}
              <motion.button type="button" onClick={open} className="mt-8 cursor-pointer" data-testid="pack-box"
                initial={arrival ? { y: -500, rotate: -20 } : { scale: 0.6, opacity: 0 }}
                animate={stage === "opening" ? { y: 0, opacity: 1, scale: [1, 1.15, 0.95, 1.25], rotate: [0, -8, 8, 0] } : { y: 0, rotate: 0, scale: 1, opacity: 1 }}
                transition={stage === "opening" ? { duration: 0.6 } : { type: "spring", stiffness: 120, damping: 11 }}>
                <PackBox colors={colors} size={190} shake={stage === "closed"} open={stage === "opening" && !!opened} />
              </motion.button>
              <div className="mt-6 text-sm text-white/60">{tx.tap}</div>
              {error && <div className="mt-3 text-sm text-red-400">{error}</div>}
              <div className="mt-6 flex gap-3">
                <button type="button" onClick={open} disabled={stage !== "closed"} className="gold-btn h-12 rounded-xl px-10 text-lg font-black disabled:opacity-60" data-testid="pack-open">{tx.open}</button>
                {arrival && <button type="button" onClick={onClose} className="h-12 rounded-xl border border-white/25 px-5 text-sm font-semibold text-white/80 hover:bg-white/10" data-testid="pack-later">{tx.later}</button>}
              </div>
            </motion.div>
          ) : (
            <motion.div key="loot" className="flex flex-col items-center" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }}>
              {Array.from({ length: 24 }, (_, i) => (
                <motion.span key={i} className="pointer-events-none absolute left-1/2 top-24 text-2xl"
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
                  animate={{ x: Math.cos((i / 24) * Math.PI * 2) * (180 + (i % 3) * 60), y: Math.sin((i / 24) * Math.PI * 2) * (140 + (i % 4) * 40), opacity: 0, scale: 1.2, rotate: 200 }}
                  transition={{ duration: 1.4, ease: "easeOut" }}>{["💎", "🪙", "✨", "⭐", "💛", "🎲"][i % 6]}</motion.span>
              ))}
              <div className="text-xs font-bold uppercase tracking-[0.3em]" style={{ color: colors[0] }}>{tx.got}</div>
              <h2 className="mt-2 font-display text-3xl">{opened?.itemName}</h2>
              <div className="mt-8 flex flex-wrap justify-center gap-4" data-testid="pack-rewards">
                {rewards.map((r, i) => (
                  <motion.div key={i} className="flex w-40 flex-col items-center rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur"
                    initial={{ y: 60, opacity: 0, rotateY: 90 }} animate={{ y: 0, opacity: 1, rotateY: 0 }} transition={{ delay: 0.15 + i * 0.18, type: "spring", stiffness: 160, damping: 14 }}>
                    <div className={cn("grid h-14 w-14 place-items-center rounded-full bg-white/10", r.color)}>{r.icon}</div>
                    <div className={cn("mt-3 font-display text-2xl font-black tabular", r.color)}>{r.value}</div>
                    <div className="mt-1 text-xs text-white/70">{r.label}</div>
                  </motion.div>
                ))}
              </div>
              <button type="button" onClick={onClose} className="gold-btn mt-10 h-12 rounded-xl px-12 text-lg font-black" data-testid="pack-collect">{tx.collect}</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>,
    document.body,
  );
}

// ---------------------------------------------------------------- watcher

const SEEN_KEY = "lotbound-seen-packs";
function seenPacks(): number[] {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as number[]; } catch { return []; }
}

/** Lives in the app shell: when a new pack lands (payment confirmed), shows the arrival scene on any page. */
export function PackWatcher() {
  const { data: me } = useGetCurrentPlayer();
  const packs = usePacks(!!me);
  const [show, setShow] = useState<Pack | null>(null);

  useEffect(() => {
    if (show || !packs.data?.length) return;
    const seen = seenPacks();
    const fresh = packs.data.find((p) => !seen.includes(p.id));
    if (!fresh) return;
    setShow(fresh);
  }, [packs.data, show]);

  // Marked as seen only once closed, so a reload mid-scene shows it again.
  const close = () => {
    if (show) localStorage.setItem(SEEN_KEY, JSON.stringify([...seenPacks(), show.id].slice(-50)));
    setShow(null);
  };
  return <AnimatePresence>{show && <PackScene key={show.id} pack={show} arrival onClose={close} />}</AnimatePresence>;
}

/** Small header button with the number of unopened packs. */
export function InventoryBadge() {
  const { data: me } = useGetCurrentPlayer();
  const packs = usePacks(!!me);
  const n = packs.data?.length ?? 0;
  if (!n) return null;
  return (
    <Link href="/inventory" className="relative grid h-9 w-9 place-items-center rounded-full border border-primary/50 bg-primary/10 text-lg" data-testid="inventory-badge" title="🎁">
      🎁<span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{n}</span>
    </Link>
  );
}
