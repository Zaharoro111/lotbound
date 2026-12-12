import { useRef, type ReactNode } from "react";
import { BoardTokens } from "./board-tokens";
import {
  Anchor,
  Atom,
  Award,
  BookOpen,
  Bot,
  Cake,
  CakeSlice,
  CircleDot,
  Cog,
  Cpu,
  Crown,
  Dices,
  Factory,
  Film,
  Flag,
  Flame,
  Flower2,
  Footprints,
  Gamepad2,
  Gavel,
  Gem,
  Hotel,
  IceCreamCone,
  Lock,
  Mail,
  PawPrint,
  Pizza,
  Scissors,
  Shield,
  Star,
  Truck,
  Trophy,
  Umbrella,
  Utensils,
  UtensilsCrossed,
  Wheat,
} from "lucide-react";
import { Sparkles } from "lucide-react";
import { useModeText } from "@/lib/modes";
import type { BoardTile, GamePlayer } from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

export const GROUP_COLORS: Record<string, string> = {
  fastfood: "#E04538",
  fashion: "#D91E63",
  sweets: "#8B5A3C",
  retail: "#8E44AD",
  logistics: "#2E8B57",
  entertainment: "#F59E0B",
  industry: "#0EA5E9",
  hospitality: "#2563EB",
  tech: "#0D9488",
  luxury: "#334155",
  guild: "#B8A252",
  // fallbacks
  brown: "#8B5A3C",
  light_blue: "#0EA5E9",
  pink: "#D91E63",
  orange: "#F59E0B",
  red: "#E04538",
  yellow: "#EAB308",
  green: "#2E8B57",
  dark_blue: "#2563EB",
};

export const GROUP_LABELS_UK: Record<string, string> = {
  fastfood: "Фастфуд",
  fashion: "Мода та стиль",
  sweets: "Солодощі",
  retail: "Роздріб",
  logistics: "Логістика",
  entertainment: "Розваги",
  industry: "Промисловість",
  hospitality: "Готельний бізнес",
  tech: "Високі технології",
  luxury: "Люкс та антикваріат",
  guild: "Торгова гільдія",
};

export function groupColor(g: string): string {
  if (!g) return "#334155";
  if (g.startsWith("#")) return g;
  return GROUP_COLORS[g.toLowerCase()] ?? "#475569";
}

export function formatShortT(n: number): string {
  if (n >= 1000000) {
    const m = n / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (n >= 1000) {
    return `${Math.round(n / 1000)}T`;
  }
  return `${n}`;
}

export function currentTileRent(board: BoardTile[], tile: BoardTile): number {
  if (tile.ownerPlayerId == null || tile.isMortgaged) return 0;
  if (tile.type === "railroad") {
    const count = board.filter(
      (b) => b.type === "railroad" && b.ownerPlayerId === tile.ownerPlayerId && !b.isMortgaged,
    ).length;
    return 25000 * Math.pow(2, Math.max(0, count - 1));
  }
  if (tile.type === "property") {
    if (tile.houses > 0) {
      const mult = [2, 5, 15, 45, 90, 135];
      return tile.baseRent * (mult[Math.min(tile.houses, 5)] ?? 135);
    }
    const group = board.filter((b) => b.colorGroup === tile.colorGroup);
    const hasMonopoly =
      group.length > 0 && group.every((b) => b.ownerPlayerId === tile.ownerPlayerId && !b.isMortgaged);
    return hasMonopoly ? tile.baseRent * 2 : tile.baseRent;
  }
  return 0;
}

/**
 * Exact 14x9 widescreen Rentoria board perimeter (42 tiles):
 * 0 (Top-Left) -> 1..12 (Top) -> 13 (Top-Right) -> 14..20 (Right)
 * -> 21 (Bottom-Right) -> 22..33 (Bottom R->L) -> 34 (Bottom-Left) -> 35..41 (Left B->T)
 */
export function tilePos(i: number): { row: number; col: number } {
  if (i === 0) return { row: 1, col: 1 };
  if (i <= 12) return { row: 1, col: i + 1 };
  if (i === 13) return { row: 1, col: 14 };
  if (i <= 20) return { row: i - 12, col: 14 };
  if (i === 21) return { row: 9, col: 14 };
  if (i <= 33) return { row: 9, col: 14 - (i - 21) };
  if (i === 34) return { row: 9, col: 1 };
  return { row: 9 - (i - 34), col: 1 };
}

function tileSide(i: number): "c" | "t" | "r" | "b" | "l" {
  if (i === 0 || i === 13 || i === 21 || i === 34) return "c";
  if (i < 13) return "t";
  if (i < 21) return "r";
  if (i < 34) return "b";
  return "l";
}

const TILE_ICONS: Record<number, typeof Flag> = {
  0: Flag,
  1: Pizza,
  3: UtensilsCrossed,
  4: CakeSlice,
  6: Shield,
  7: Scissors,
  8: Crown,
  10: Footprints,
  11: Cake,
  12: IceCreamCone,
  13: Lock,
  14: BookOpen,
  15: Flower2,
  16: PawPrint,
  17: Wheat,
  18: Mail,
  20: Truck,
  21: Dices,
  22: Film,
  24: CircleDot,
  25: Gamepad2,
  27: Award,
  28: Factory,
  29: Flame,
  31: Cog,
  32: Hotel,
  33: Utensils,
  34: Umbrella,
  35: Bot,
  36: Cpu,
  37: Atom,
  38: Anchor,
  39: Gavel,
  41: Gem,
};

export function Board({
  board,
  players,
  selected,
  onSelect,
  highlight,
  center,
  jackpotPool = 0,
  rollKey,
  onMovingChange,
}: {
  board: BoardTile[];
  players: GamePlayer[];
  selected: number | null;
  onSelect: (i: number) => void;
  highlight?: number | null;
  center: ReactNode;
  jackpotPool?: number;
  /** Changes on every dice roll, so token moves wait for the dice. */
  rollKey?: string;
  /** Ids of players whose token is still moving. */
  onMovingChange?: (movingPlayerIds: number[]) => void;
}) {
  const { tile, t: tr } = useI18n();
  const { modeName } = useModeText();
  const ownerColor = (id?: number | null) => players.find((p) => p.id === id)?.color ?? null;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<(HTMLElement | null)[]>([]);

  return (
      <div
        ref={gridRef}
        dir="ltr"
        className="relative grid w-full aspect-square sm:aspect-[14/9] min-h-0 gap-[2px] p-[2px] rounded-lg bg-[#0E1722] border border-[#233347] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.85)] select-none"
        style={{
          gridTemplateColumns: "minmax(0,1.45fr) repeat(12,minmax(0,1fr)) minmax(0,1.45fr)",
          gridTemplateRows: "minmax(0,1.45fr) repeat(7,minmax(0,1fr)) minmax(0,1.45fr)",
        }}
      >
        {board.map((t) => {
          const { row, col } = tilePos(t.index);
          const s = tileSide(t.index);
          const owner = ownerColor(t.ownerPlayerId);
          const isPurchasable = t.type === "property" || t.type === "railroad" || t.type === "utility";
          const isSpecialSlate = !isPurchasable && s !== "c";
          const Icon = t.type === "jackpot" ? Trophy : t.key === "tile_fortune" ? Sparkles : TILE_ICONS[t.index];
          const bandColor = isPurchasable ? groupColor(t.colorGroup) : null;
          const rentNow = owner ? currentTileRent(board, t) : 0;
          const stripText = owner ? formatShortT(rentNow) : t.price > 0 ? formatShortT(t.price) : "";
          const label = t.type === "property_gamble"
            ? tr("tile_property_gamble")
            : t.key === "tile_fortune"
              ? modeName("fortune")
            : t.type === "jackpot"
              ? tr("tile_jackpot")
              : tile(t.index);

          return (
            <button
              key={t.index}
              ref={(el) => {
                tileRefs.current[t.index] = el;
              }}
              onClick={() => onSelect(t.index)}
              data-testid={`tile-${t.index}`}
              style={{
                gridRow: row,
                gridColumn: col,
                backgroundColor: isSpecialSlate
                  ? t.type === "property_gamble" || t.type === "jackpot" ? "#3B321C" : "#1D2B3A"
                  : owner
                    ? owner
                    : s === "c"
                      ? "#E8EFF7"
                      : t.type === "railroad"
                        ? "#EFE6D5"
                        : "#F1F5F9",
              }}
              className={cn(
                "relative overflow-hidden transition-all duration-150 hover:brightness-110 hover:z-10 focus:outline-none border border-[#0B131E]/60",
                selected === t.index && "ring-2 ring-[#4D9FEC] z-20",
                highlight === t.index && "ring-2 ring-[#F5C518] z-20",
                t.isMortgaged && "opacity-45 grayscale",
              )}
            >
              {/* Colored outer price/rent strip (Rentoria style!) */}
              {bandColor && stripText && (
                <div
                  style={{ backgroundColor: bandColor }}
                  className={cn(
                    "absolute flex items-center justify-center font-mono font-extrabold text-white tracking-tight leading-none z-10 shadow-sm",
                    s === "t" && "top-0 inset-x-0 h-[22%] text-[clamp(7px,0.72vw,11px)]",
                    s === "b" && "bottom-0 inset-x-0 h-[22%] text-[clamp(7px,0.72vw,11px)]",
                    s === "l" && "start-0 inset-y-0 w-[22%] text-[clamp(7px,0.68vw,10px)]",
                    s === "r" && "end-0 inset-y-0 w-[22%] text-[clamp(7px,0.68vw,10px)]",
                  )}
                >
                  <span className={cn(s === "l" && "-rotate-90", s === "r" && "rotate-90")}>
                    {stripText}
                  </span>
                </div>
              )}

              {/* Special dark slate tiles (Податок, Пропуск, Подія, Назад) */}
              {isSpecialSlate && (
                <div className="absolute inset-0 flex items-center justify-center p-1">
                  <span
                    className={cn(
                      "text-[clamp(7px,0.75vw,11px)] font-semibold tracking-wide whitespace-nowrap",
                      t.type === "property_gamble" ? "text-[#F5C518]" : "text-[#94A9C0]",
                      (s === "t" || s === "b") && "-rotate-90",
                    )}
                  >
                    {label}
                  </span>
                </div>
              )}

              {/* Purchasable tile interior (icon + concise label) */}
              {isPurchasable && (
                <div
                  className={cn(
                    "absolute flex flex-col items-center justify-center text-center p-[6%]",
                    s === "t" && "inset-x-0 bottom-0 top-[22%]",
                    s === "b" && "inset-x-0 top-0 bottom-[22%]",
                    s === "l" && "inset-y-0 end-0 start-[22%]",
                    s === "r" && "inset-y-0 start-0 end-[22%]",
                  )}
                >
                  {Icon && (
                    <Icon
                      className="shrink-0 drop-shadow-sm"
                      style={{
                        width: "clamp(14px, 1.85vw, 28px)",
                        height: "clamp(14px, 1.85vw, 28px)",
                        color: owner ? "#FFFFFF" : bandColor ?? "#1E293B",
                      }}
                    />
                  )}
                  <span
                    className={cn(
                      "text-[clamp(5.5px,0.52vw,8.5px)] font-bold leading-[1.05] mt-0.5 line-clamp-2 px-0.5",
                      owner ? "text-white drop-shadow" : "text-[#1E293B]",
                    )}
                  >
                    {label}
                  </span>
                </div>
              )}

              {/* Corner tiles (Старт, В'язниця, Казино, Джекпот) */}
              {s === "c" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-1.5 text-center">
                  {Icon && (
                    <Icon
                      className="shrink-0"
                      style={{
                        width: "clamp(20px, 2.5vw, 38px)",
                        height: "clamp(20px, 2.5vw, 38px)",
                        color:
                          t.index === 0
                            ? "#E04538"
                            : t.index === 13
                              ? "#334155"
                              : t.index === 21
                                ? "#2563EB"
                              : t.type === "jackpot"
                                ? "#D9A82E"
                                : "#0D9488",
                      }}
                    />
                  )}
                  <span className="text-[clamp(6.5px,0.7vw,10.5px)] font-display text-[#1E293B] mt-1 leading-none">
                    {label}
                  </span>
                  {t.type === "jackpot" && (
                    <span className="text-[clamp(5.5px,0.62vw,9px)] font-mono font-bold text-[#8A5A00] mt-0.5">
                      {formatShortT(jackpotPool)}$
                    </span>
                  )}
                </div>
              )}

              {/* Branch / House Stars (1..5 levels) */}
              {t.houses > 0 && (
                <div
                  className={cn(
                    "absolute flex items-center justify-center gap-[1px] z-20 pointer-events-none",
                    s === "t" && "bottom-[3%] inset-x-0",
                    s === "b" && "top-[3%] inset-x-0",
                    s === "l" && "end-[3%] inset-y-0 flex-col",
                    s === "r" && "start-[3%] inset-y-0 flex-col",
                  )}
                >
                  {/* Stars sit on a small dark pill, so they show on every owner colour
                      (yellow stars used to vanish on a yellow player's tiles). Top level is gold. */}
                  <span className={cn(
                    "flex items-center gap-[1px] rounded-full bg-[#0B1220]/80 p-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.25)]",
                    (s === "l" || s === "r") && "flex-col",
                  )}>
                  {Array.from({ length: Math.min(t.houses, 5) }).map((_, k) => (
                    <Star
                      key={k}
                      strokeWidth={1.5}
                      className={cn(
                        "h-[clamp(9px,0.95vw,14px)] w-[clamp(9px,0.95vw,14px)]",
                        t.houses >= 5 ? "text-[#FFD54A] fill-[#FFD54A]" : "text-white fill-white",
                      )}
                    />
                  ))}
                  </span>
                </div>
              )}

            </button>
          );
        })}

        {/* Inner 12x7 Arena (Chat/Log on left + Player Cards on right, exact Rentoria layout) */}
        <div
          className="relative min-h-0 min-w-0 bg-[#131F2C] overflow-hidden"
          style={{ gridRow: "2 / 9", gridColumn: "2 / 14" }}
        >
          {center}
        </div>

        <BoardTokens
          players={players}
          tileRefs={tileRefs}
          containerRef={gridRef}
          rollKey={rollKey}
          onMovingChange={onMovingChange}
        />
      </div>
  );
}
