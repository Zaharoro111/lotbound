import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Dices } from "lucide-react";
import { cn } from "@/lib/utils";
import { serverNow, syncServerClock } from "@/lib/server-clock";

export function RentoriaActionBtn({
  children,
  onClick,
  pending,
  disabled,
  icon: Icon,
  testid,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pending?: boolean;
  disabled?: boolean;
  icon: typeof Dices;
  testid: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={pending || disabled}
      data-testid={testid}
      className="h-10 sm:h-8 px-3 sm:px-3.5 rounded bg-[#3B8BD6] hover:bg-[#4B9CE8] active:scale-[0.97] text-white font-bold text-xs flex items-center gap-1.5 shadow-[0_2px_10px_rgba(59,139,214,0.4)] transition-all disabled:opacity-50"
    >
      <Icon className={cn("h-3.5 w-3.5", pending && "animate-spin")} />
      {children}
    </button>
  );
}

export const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Mirrors the server's MIN_TURN_TIMER_SEC. */
const MIN_TURN_TIMER_SEC = 10;

/**
 * Seconds left in the current turn: counts down from the room's turn timer to 0.
 * At 0 the server knocks the player out. Shows "—" when no timer applies
 * (a bot's turn, an auction, a finished turn). Ticks on its own, so the rest of
 * the game page does not re-render every second.
 */
export function TurnCountdown({ startedAt, limitSec, active }: { startedAt: string; limitSec: number; active: boolean }) {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    syncServerClock();
    const interval = window.setInterval(() => setNow(serverNow()), 250);
    return () => window.clearInterval(interval);
  }, []);
  const started = Date.parse(startedAt);
  if (!active || !Number.isFinite(started)) return <>—</>;
  const limit = Math.max(MIN_TURN_TIMER_SEC, Math.floor(limitSec) || 0);
  const left = Math.max(0, Math.ceil((started + limit * 1000 - now) / 1000));
  return (
    <span className={cn(left <= 10 && "text-red-500 animate-pulse")} data-testid="turn-seconds-left">
      {left}
    </span>
  );
}

export function DiceFace({ value, dieNumber, rollKey }: { value: number; dieNumber: number; rollKey: string }) {
  return (
    <motion.div
      key={`${rollKey}-${value}`}
      initial={{ rotate: -100, scale: 0.65, y: -8 }}
      animate={{ rotate: 0, scale: 1, y: 0 }}
      transition={{ duration: 1, ease: "easeInOut" }}
      aria-label={value > 0 ? `Die ${dieNumber}: ${value}` : `Die ${dieNumber}: not rolled`}
      data-testid={`die-face-${dieNumber}`}
      data-value={value || ""}
      className="grid h-10 w-10 grid-cols-3 grid-rows-3 gap-[3px] rounded-[9px] border border-white/80 bg-gradient-to-br from-white to-[#C9D5E5] p-[6px] shadow-[0_4px_10px_rgba(0,0,0,0.35),inset_0_-2px_0_rgba(0,0,0,0.12)] sm:h-11 sm:w-11"
    >
      {value > 0 ? (
        Array.from({ length: 9 }, (_, index) => (
          <span
            key={index}
            className={cn("m-auto h-1.5 w-1.5 rounded-full sm:h-[7px] sm:w-[7px]", DICE_PIPS[value]?.includes(index) ? "bg-[#152234]" : "bg-transparent")}
          />
        ))
      ) : (
        <span className="col-span-3 row-span-3 grid place-items-center font-display text-lg text-[#152234]">?</span>
      )}
    </motion.div>
  );
}
