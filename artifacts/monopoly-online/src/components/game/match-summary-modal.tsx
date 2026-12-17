import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { motion, useReducedMotion } from "framer-motion";
import { Clock, Crown, Dices, Skull, Trophy, Wallet } from "lucide-react";
import type { GamePlayer, GameState } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n-context";
import { formatRentoriaMoney } from "@/components/shell";
import { sfx, winnerTheme } from "@/lib/sfx";
import { cn } from "@/lib/utils";

const COUNT_MS = 2200;
const CONFETTI_COLORS = ["#F5C518", "#22C55E", "#3B82F6", "#EF4444", "#A855F7", "#06B6D4", "#ffffff"];

/** Same formula as the server's calculateNetWorth: cash + streets (half if mortgaged) + branches − debt. */
function netWorth(g: GameState, p: GamePlayer): number {
  const assets = g.board
    .filter((t) => t.ownerPlayerId === p.id)
    .reduce((sum, t) => sum + (t.isMortgaged ? Math.floor(t.price * 0.5) : t.price) + t.houses * t.houseCost, 0);
  return p.cash + assets - p.debt;
}

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Counts from 0 up to `target` with an ease-out curve, ticking softly as it goes. */
function useCountUp(target: number, run: boolean, reduced: boolean): number {
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (!run) return;
    if (reduced) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) {
        if (p < 0.85) sfx.tick();
        frame = requestAnimationFrame(step);
      } else {
        sfx.coin();
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, run, reduced]);
  return value;
}

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        duration: 2.2 + Math.random() * 1.6,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() - 0.5) * 900,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 10,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {pieces.map((c) => (
        <motion.span
          key={c.id}
          className="absolute top-0 rounded-[2px]"
          style={{ left: `${c.left}%`, width: c.w, height: c.h, backgroundColor: c.color }}
          initial={{ y: -30, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: 620, x: c.drift, rotate: c.spin, opacity: [1, 1, 0] }}
          transition={{ duration: c.duration, delay: c.delay, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

/**
 * End-of-match window: who won, how long the match lasted, the winner's final
 * capital counted up with a fanfare, and the final standings. Opens once per
 * room for every viewer when the last player is left standing.
 */
export function MatchSummaryModal({ g, meGamePlayerId }: { g: GameState; meGamePlayerId: number | null }) {
  const { t } = useI18n();
  const reduced = !!useReducedMotion();
  const winner = g.players.find((p) => p.id === g.winnerGamePlayerId) ?? null;
  const finished = g.turnPhase === "finished" && !!winner;
  const seenKey = `lotbound-summary-seen-${g.room.id}`;
  const [open, setOpen] = useState(false);
  const played = useRef(false);

  useEffect(() => {
    if (!finished) return;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(seenKey) === "1";
    } catch {
      // Storage blocked: show it anyway.
    }
    if (!seen) setOpen(true);
  }, [finished, seenKey]);

  const iWon = !!winner && winner.id === meGamePlayerId;
  useEffect(() => {
    if (!open || played.current) return;
    played.current = true;
    // Some players have their own victory tune, heard by the whole table.
    const theme = winnerTheme(winner?.username);
    if (theme) sfx[theme]();
    else if (iWon || meGamePlayerId === null) sfx.victory();
    else sfx.matchOver();
  }, [open, iWon, meGamePlayerId, winner?.username]);

  const capital = winner ? (g.winnerNetWorth ?? netWorth(g, winner)) : 0;
  const shown = useCountUp(capital, open, reduced);

  if (!finished || !winner) return null;

  const started = Date.parse(String(g.matchStartedAt ?? g.room.createdAt));
  const ended = g.finishedAt ? Date.parse(String(g.finishedAt)) : Date.now();
  const duration = Number.isFinite(started) && Number.isFinite(ended) ? formatDuration(ended - started) : "—";

  const standings = [...g.players].sort((a, b) => {
    if (a.id === winner.id) return -1;
    if (b.id === winner.id) return 1;
    if (a.isBankrupt !== b.isBankrupt) return a.isBankrupt ? 1 : -1;
    return netWorth(g, b) - netWorth(g, a);
  });

  const close = () => {
    setOpen(false);
    try {
      window.sessionStorage.setItem(seenKey, "1");
    } catch {
      // Ignore.
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <DialogContent
        className="max-w-md overflow-hidden border-[#F5C518]/40 bg-[#101A26] p-0 sm:rounded-2xl"
        data-testid="match-summary"
      >
        {!reduced && <Confetti />}
        <div className="relative bg-gradient-to-b from-[#F5C518]/20 to-transparent px-6 pb-4 pt-7 text-center">
          <motion.div
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#F5C518] text-[#101A26] shadow-[0_0_45px_rgba(245,197,24,0.55)]"
            initial={reduced ? false : { scale: 0, rotate: -25 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 13, delay: 0.1 }}
          >
            <Trophy className="h-10 w-10" />
          </motion.div>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-[#94A9C0]">{t("match_over")}</p>
          <DialogTitle asChild>
            <motion.h2
              className="mt-1 font-display text-2xl font-extrabold text-white"
              initial={reduced ? false : { y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.35 }}
              data-testid="match-summary-title"
            >
              {iWon ? t("you_won") : `${t("winner_is")}: ${winner.username}`}
            </motion.h2>
          </DialogTitle>

          <div className="mt-5 text-[11px] font-bold uppercase tracking-wider text-[#94A9C0]">{t("final_capital")}</div>
          <motion.div
            className="mt-1 font-mono text-4xl font-extrabold tabular-nums text-[#F5C518] drop-shadow-[0_0_18px_rgba(245,197,24,0.45)]"
            initial={reduced ? false : { scale: 0.8 }}
            animate={{ scale: [0.8, 1, shown === capital ? 1.08 : 1, 1] }}
            transition={{ duration: 0.4 }}
            data-testid="match-summary-capital"
          >
            {formatRentoriaMoney(shown)}
          </motion.div>
        </div>

        <div className="relative grid grid-cols-3 gap-2 px-5">
          {[
            { icon: Clock, label: t("match_duration"), value: duration, id: "duration" },
            { icon: Dices, label: t("turns_played"), value: String(g.turnNumber), id: "turns" },
            { icon: Wallet, label: t("final_cash"), value: formatRentoriaMoney(winner.cash), id: "cash" },
          ].map(({ icon: Icon, label, value, id }, i) => (
            <motion.div
              key={id}
              className="rounded-xl border border-[#2A3B50] bg-[#162231] px-2 py-2.5 text-center"
              initial={reduced ? false : { y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.1 }}
            >
              <Icon className="mx-auto h-4 w-4 text-[#94A9C0]" />
              <div className="mt-1 truncate font-mono text-sm font-bold text-white" data-testid={`match-summary-${id}`}>
                {value}
              </div>
              <div className="text-[10px] leading-tight text-[#94A9C0]">{label}</div>
            </motion.div>
          ))}
        </div>

        <div className="relative px-5 pb-2 pt-4">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#94A9C0]">{t("standings")}</div>
          <ol className="space-y-1" data-testid="match-summary-standings">
            {standings.map((p, i) => (
              <motion.li
                key={p.id}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm",
                  p.id === winner.id ? "bg-[#F5C518]/15" : "bg-[#162231]",
                )}
                initial={reduced ? false : { x: -16, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.8 + i * 0.08 }}
              >
                <span className="w-5 text-center font-mono font-bold text-[#94A9C0]">{i + 1}</span>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                <span className={cn("flex-1 truncate font-semibold", p.isBankrupt ? "text-[#94A9C0] line-through" : "text-white")}>
                  {p.username}
                  {p.id === meGamePlayerId && <span className="ms-1 text-xs text-[#94A9C0]">({t("you")})</span>}
                </span>
                {p.id === winner.id ? (
                  <Crown className="h-4 w-4 text-[#F5C518]" />
                ) : p.isBankrupt ? (
                  <span className="flex items-center gap-1 text-xs text-red-400">
                    <Skull className="h-3.5 w-3.5" />
                    {t("eliminated")}
                  </span>
                ) : (
                  <span className="font-mono text-xs text-[#94A9C0]">{formatRentoriaMoney(netWorth(g, p))}</span>
                )}
              </motion.li>
            ))}
          </ol>
        </div>

        <div className="relative flex gap-2 px-5 pb-5 pt-3">
          <button
            type="button"
            onClick={close}
            className="flex-1 rounded-xl border border-[#2A3B50] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#1C2B3D]"
            data-testid="button-summary-view-board"
          >
            {t("view_board")}
          </button>
          <Link
            href="/"
            onClick={close}
            className="flex-1 rounded-xl bg-[#F5C518] px-3 py-2.5 text-center text-sm font-bold text-[#101A26] hover:brightness-110"
            data-testid="button-summary-lobby"
          >
            {t("back_to_lobby")}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
