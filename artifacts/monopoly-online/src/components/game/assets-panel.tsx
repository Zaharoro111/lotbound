import type { GameState, GamePlayer } from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n-context";
import { groupColor } from "@/components/board";
import { formatRentoriaMoney } from "@/components/shell";
import { cn } from "@/lib/utils";
import { buildRuleForTile } from "@/components/game/property-card-modal";
import { useActions } from "@/components/game/use-game-actions";

export function AssetsPanel({
  g,
  mine,
  roomId,
  onInspect,
}: {
  g: GameState;
  mine: GamePlayer;
  roomId: number;
  onInspect: (idx: number) => void;
}) {
  const { t, tile } = useI18n();
  const a = useActions(roomId);
  const owned = g.board.filter((b) => b.ownerPlayerId === mine.id);
  if (!owned.length) return <div className="text-center text-sm text-muted-foreground py-8">{t("no_assets")}</div>;

  return (
    <div className="space-y-2 max-h-[420px] overflow-y-auto">
      {owned.map((b) => {
        const canBuildThisTurn =
          mine.id === g.currentTurnGamePlayerId &&
          g.turnPhase !== "waiting" &&
          g.turnPhase !== "finished" &&
          mine.lastBuildTurnNumber !== g.turnNumber;
        const buildRule = b.type === "property" ? buildRuleForTile(g.board, b, mine.id, canBuildThisTurn) : null;
        return (
          <div
            key={b.index}
            className={cn("rounded-md border border-border bg-[#111A26] p-2.5 flex items-center gap-2.5", b.isMortgaged && "opacity-60")}
          >
            <button
              onClick={() => onInspect(b.index)}
              className="h-8 w-2 rounded-full shrink-0"
              style={{ background: groupColor(b.colorGroup) }}
            />
            <button onClick={() => onInspect(b.index)} className="flex-1 min-w-0 text-start">
              <div className="text-sm font-semibold truncate">{tile(b.index)}</div>
              <div className="text-[11px] text-muted-foreground font-mono">
                {formatRentoriaMoney(b.price)} · {b.houses > 0 ? `${b.houses} рів.` : t("rent")} {b.isMortgaged ? `· ${t("mortgaged")}` : ""}
              </div>
            </button>
            <div className="flex gap-1">
              {b.type === "property" && !b.isMortgaged && b.houses < 5 && (
                <button
                  onClick={() => a.build.mutate({ roomId, data: { tileIndex: b.index } })}
                  disabled={a.build.isPending || !buildRule?.canBuild}
                  title={t(
                    !buildRule?.canBuildThisTurn
                      ? "build_once_per_turn_hint"
                      : buildRule.ownsMonopoly
                        ? "build_evenly_hint"
                        : "build_monopoly_hint",
                  )}
                  className="h-7 px-2 rounded bg-[#22C55E]/20 text-[#4ADE80] hover:bg-[#22C55E]/30 text-xs font-bold disabled:opacity-40"
                >
                  +1
                </button>
              )}
              <button
                onClick={() => a.mortgage.mutate({ roomId, data: { tileIndex: b.index } })}
                className="h-7 px-2 rounded border border-border hover:border-primary text-xs"
              >
                {b.isMortgaged ? t("unmortgage") : t("mortgage")}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
