import { Hammer, X } from "lucide-react";
import type { GameState, GamePlayer, BoardTile } from "@workspace/api-client-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n-context";
import { GROUP_LABELS_UK, groupColor } from "@/components/board";
import { formatRentoriaMoney } from "@/components/shell";
import { cn } from "@/lib/utils";
import { useActions } from "@/components/game/use-game-actions";

export function buildRuleForTile(board: BoardTile[], tile: BoardTile, playerId: number, canBuildThisTurn: boolean) {
  const group = board.filter(
    (candidate) => candidate.type === "property" && candidate.colorGroup === tile.colorGroup,
  );
  const ownsMonopoly =
    group.length > 0 && group.every((candidate) => candidate.ownerPlayerId === playerId && !candidate.isMortgaged);
  const lowestLevel = group.length > 0 ? Math.min(...group.map((candidate) => candidate.houses)) : 0;
  return {
    ownsMonopoly,
    canBuildThisTurn,
    canBuild: canBuildThisTurn && ownsMonopoly && !tile.isMortgaged && tile.houses < 5 && tile.houses === lowestLevel,
  };
}

/**
 * Exact Rentoria Property Detail Modal (matching the Млинцева / Фастфуд screenshot!)
 */
export function PropertyCardModal({
  tile,
  tileLabel,
  g,
  mine,
  roomId,
  onClose,
}: {
  tile: BoardTile | null;
  tileLabel: string;
  g: GameState;
  mine: GamePlayer | null;
  roomId: number;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const a = useActions(roomId);
  if (!tile) return null;

  const isProperty = tile.type === "property";
  const isGuild = tile.type === "railroad";
  const owner = g.players.find((p) => p.id === tile.ownerPlayerId) ?? null;
  const isMine = !!mine && tile.ownerPlayerId === mine.id;
  const canBuildThisTurn = !!mine &&
    mine.id === g.currentTurnGamePlayerId &&
    g.turnPhase !== "waiting" &&
    g.turnPhase !== "finished" &&
    mine.lastBuildTurnNumber !== g.turnNumber;
  const buildRule = mine
    ? buildRuleForTile(g.board, tile, mine.id, canBuildThisTurn)
    : { ownsMonopoly: false, canBuild: false, canBuildThisTurn: false };
  const headerBg = isProperty || isGuild ? groupColor(tile.colorGroup) : "#2B3D52";
  const categoryLabel = tile.type === "jackpot" || tile.type === "property_gamble"
    ? t("mode_fun_badge")
    : GROUP_LABELS_UK[tile.colorGroup] ?? tile.type;

  const monopolyRows = isProperty
    ? [
        { lvl: 0, label: "Базовий:", rent: tile.baseRent * 2 },
        { lvl: 1, label: "1 рівень:", rent: tile.baseRent * 5 },
        { lvl: 2, label: "2 рівень:", rent: tile.baseRent * 15 },
        { lvl: 3, label: "3 рівень:", rent: tile.baseRent * 45 },
        { lvl: 4, label: "4 рівень:", rent: tile.baseRent * 90 },
        { lvl: 5, label: "5 рівень:", rent: tile.baseRent * 135 },
      ]
    : isGuild
      ? [
          { lvl: 1, label: "1 гільдія:", rent: 25000 },
          { lvl: 2, label: "2 гільдії:", rent: 50000 },
          { lvl: 3, label: "3 гільдії:", rent: 100000 },
          { lvl: 4, label: "4 гільдії:", rent: 200000 },
        ]
      : [];

  return (
    <Dialog open={!!tile} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[360px] p-0 overflow-hidden bg-[#1D2938] border-[#2E4057] gap-0">
        {/* Colored Header Bar */}
        <div style={{ backgroundColor: headerBg }} className="px-5 py-4 text-white">
          <div className="font-display text-lg leading-tight">{tileLabel}</div>
          <div className="text-xs text-white/85 mt-0.5">{categoryLabel}</div>
        </div>

        <div className="p-5 space-y-3 text-sm">
          {tile.price > 0 ? (
            <>
              <div className="flex justify-between items-center border-b border-white/10 pb-2">
                <span className="text-[#94A9C0]">Вартість придбання:</span>
                <span className="font-mono font-bold text-white">{formatRentoriaMoney(tile.price)}</span>
              </div>
              {tile.baseRent > 0 && (
                <div className="flex justify-between items-center border-b border-white/10 pb-2">
                  <span className="text-[#94A9C0]">Базова оренда:</span>
                  <span className="font-mono font-bold text-white">{formatRentoriaMoney(tile.baseRent)}</span>
                </div>
              )}
              {tile.houseCost > 0 && (
                <div className="flex justify-between items-center border-b border-white/10 pb-2">
                  <span className="text-[#94A9C0]">Побудувати філію:</span>
                  <span className="font-mono font-bold text-white">{formatRentoriaMoney(tile.houseCost)}</span>
                </div>
              )}

              {monopolyRows.length > 0 && (
                <div className="pt-1">
                  <div className="text-[11px] uppercase tracking-wider text-[#94A9C0] font-bold mb-1.5">
                    {isGuild ? "ОРЕНДА ГІЛЬДІЙ:" : "ОРЕНДА ГРУПИ:"}
                  </div>
                  <div className="rounded-md bg-[#141E2B] border border-white/5 p-3 space-y-1.5 text-xs">
                    {monopolyRows.map((row) => (
                      <div
                        key={row.label}
                        className={cn(
                          "flex justify-between items-center",
                          isProperty && tile.houses === row.lvl && owner ? "text-[#F5C518] font-bold" : "text-[#C5D5E6]",
                        )}
                      >
                        <span>{row.label}</span>
                        <span className="font-mono font-bold">{formatRentoriaMoney(row.rent)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center border-t border-white/10 pt-2.5">
                <span className="text-[#94A9C0]">Закласти:</span>
                <span className="font-mono font-bold text-white">
                  {formatRentoriaMoney(Math.floor(tile.price * 0.5))}
                </span>
              </div>

              {owner && (
                <div className="flex justify-between items-center text-xs pt-1">
                  <span className="text-[#94A9C0]">Власник:</span>
                  <span className="font-bold" style={{ color: owner.color }}>
                    {owner.username} {tile.isMortgaged ? `(${t("mortgaged")})` : ""}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-[#94A9C0] py-2">
              {tile.type === "property_gamble"
                ? t("mode_property_gamble_hint")
                : tile.type === "jackpot"
                  ? (
                    <div className="space-y-2">
                      <p>{t("jackpot_hint")}</p>
                      <div className="flex justify-between border-t border-white/10 pt-2">
                        <span>{t("jackpot_prize_pool")}</span>
                        <strong className="font-mono text-[#F5C518]">{formatRentoriaMoney(g.jackpotPool)}</strong>
                      </div>
                    </div>
                  )
                  : `Спеціальна клітинка поля Lotbound (#{tile.index}).`}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {isMine && isProperty && tile.houses < 5 && (
              <button
                onClick={() => a.build.mutate({ roomId, data: { tileIndex: tile.index } })}
                disabled={a.build.isPending || !buildRule.canBuild}
                title={t(
                  !buildRule.canBuildThisTurn
                    ? "build_once_per_turn_hint"
                    : buildRule.ownsMonopoly
                      ? "build_evenly_hint"
                      : "build_monopoly_hint",
                )}
                className="h-9 px-4 rounded bg-[#22C55E] hover:bg-[#16A34A] text-white font-bold text-xs flex items-center gap-1.5"
                data-testid={`button-build-${tile.index}`}
              >
                <Hammer className="h-3.5 w-3.5" />
                {t("build")}
              </button>
            )}
            {isMine && isProperty && tile.houses < 5 && !buildRule.canBuild && (
              <p className="basis-full text-center text-[11px] text-[#94A9C0]">
                {t(
                  !buildRule.canBuildThisTurn
                    ? "build_once_per_turn_hint"
                    : buildRule.ownsMonopoly
                      ? "build_evenly_hint"
                      : "build_monopoly_hint",
                )}
              </p>
            )}
            {isMine && (
              <button
                onClick={() => a.mortgage.mutate({ roomId, data: { tileIndex: tile.index } })}
                disabled={a.mortgage.isPending}
                className="h-9 px-4 rounded bg-[#F59E0B] hover:bg-[#D97706] text-[#0B1220] font-bold text-xs"
                data-testid={`button-mortgage-${tile.index}`}
              >
                {tile.isMortgaged ? t("unmortgage") : t("mortgage")}
              </button>
            )}
            <button
              onClick={onClose}
              className="h-9 px-5 rounded bg-[#3B8BD6] hover:bg-[#4B9CE8] text-white font-bold text-xs flex items-center gap-1.5"
              data-testid="button-close-tile"
            >
              <X className="h-3.5 w-3.5" />
              Закрити
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
