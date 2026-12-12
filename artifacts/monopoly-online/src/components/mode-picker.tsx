import { CalendarDays, Coins, Crown, Dices, Flame, Lock, Shuffle, Sparkles, Timer, TrendingDown, Trophy, Zap } from "lucide-react";
import type { ComponentType } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { RoomModeId, RoomModeInfo, RoomModesOverview } from "@/lib/modes";
import { useModeText } from "@/lib/modes";
import { cn } from "@/lib/utils";

const ICONS: Record<RoomModeId, ComponentType<{ className?: string }>> = {
  classic: Dices,
  quick: Timer,
  blitz: Zap,
  high_stakes: Crown,
  crisis: TrendingDown,
  fortune: Sparkles,
  jackpot_fever: Trophy,
  property_gamble: Shuffle,
};

const short = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : `${Math.round(n / 1000)}K`);

/** Mode cards for the create-room dialog: what each mode changes, and what is still locked. */
export function ModePicker({ overview, loading, value, onChange }: {
  overview: RoomModesOverview | undefined;
  loading: boolean;
  value: string;
  onChange: (mode: RoomModeId) => void;
}) {
  const { modeName, modeDesc, ui } = useModeText();
  if (loading || !overview) return <Skeleton className="h-40 mt-1.5" />;
  const selected = overview.modes.find((m) => m.id === value);
  const span = Math.max(1, overview.nextLevelXp - overview.levelXp);
  const progress = Math.min(100, ((overview.xp - overview.levelXp) / span) * 100);
  const allOpen = overview.level >= overview.maxModeLevel || overview.isStaff;

  return (
    <div className="mt-1.5 space-y-2.5">
      <div className="flex items-center gap-3 text-xs text-muted-foreground" data-testid="mode-level">
        <span className="font-bold text-foreground">{ui.level} {overview.level}</span>
        {allOpen ? <span className="text-primary">{ui.all_open}</span> : (
          <>
            <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: `${progress}%` }} /></div>
            <span className="tabular whitespace-nowrap">{overview.xp - overview.levelXp}/{span} XP {ui.xp_to_next}</span>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {overview.modes.map((m) => <ModeTile key={m.id} mode={m} active={m.id === value} onPick={() => onChange(m.id)} name={modeName(m.id)} ui={ui} />)}
      </div>
      {selected && (
        <div className="rounded-md border border-border bg-card/60 p-3 text-xs space-y-2" data-testid="mode-details">
          <p className="text-muted-foreground">{modeDesc(selected.id)}</p>
          <div className="flex flex-wrap gap-1.5">
            <Chip icon={Coins}>{ui.cash} {short(selected.startingCash)}</Chip>
            <Chip icon={Timer}>{ui.turn} {selected.turnTimerSec}s</Chip>
            <Chip icon={Flame}>{ui.start} +{short(selected.startBonus)}</Chip>
            {selected.rentMultiplier !== 1 && <Chip>{ui.rent} ×{selected.rentMultiplier}</Chip>}
            {selected.priceMultiplier !== 1 && <Chip>{ui.prices} ×{selected.priceMultiplier}</Chip>}
            {selected.id === "jackpot_fever" && <Chip icon={Trophy}>{Math.round(selected.jackpotShare * 100)}% {ui.jackpot}</Chip>}
            {!selected.rankedAllowed && <Chip>{ui.casual}</Chip>}
          </div>
        </div>
      )}
    </div>
  );
}

function ModeTile({ mode, active, onPick, name, ui }: {
  mode: RoomModeInfo; active: boolean; onPick: () => void; name: string; ui: ReturnType<typeof useModeText>["ui"];
}) {
  const Icon = ICONS[mode.id] ?? Dices;
  const locked = !mode.available;
  const note = mode.reason === "level"
    ? ui.from_level.replace("{n}", String(mode.minLevel))
    : mode.reason === "weekend"
      ? ui.weekend_only
      : mode.weekendOnly ? ui.weekend_open : null;
  return (
    <button type="button" disabled={locked} onClick={onPick} data-testid={`button-room-mode-${mode.id}`}
      className={cn("relative min-h-[64px] rounded-md border px-2.5 py-2 text-start transition-colors",
        active ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
        locked && "opacity-50 cursor-not-allowed hover:bg-transparent")}>
      <div className={cn("flex items-center gap-1.5 text-sm font-semibold leading-tight", active && "text-primary")}>
        {locked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Icon className="h-3.5 w-3.5 shrink-0" />}
        <span>{name}</span>
      </div>
      {note && (
        <div className={cn("mt-1 text-[10px] flex items-center gap-1", mode.weekendOnly && !locked ? "text-primary" : "text-muted-foreground")}>
          {mode.weekendOnly && <CalendarDays className="h-3 w-3" />}{note}
        </div>
      )}
    </button>
  );
}

function Chip({ icon: Icon, children }: { icon?: ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-semibold tabular">
      {Icon && <Icon className="h-3 w-3 text-primary" />}{children}
    </span>
  );
}
