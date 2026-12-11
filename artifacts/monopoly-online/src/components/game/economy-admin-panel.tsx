import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { GameState, EconomyUpdateInput } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { useActions } from "@/components/game/use-game-actions";

export function EconomyAdminPanel({
  g,
  roomId,
  open,
  onOpenChange,
}: {
  g: GameState;
  roomId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, tile: tileName } = useI18n();
  const { toast } = useToast();
  const a = useActions(roomId);
  const editableTiles = g.board.filter((candidate) =>
    ["property", "railroad", "utility", "tax"].includes(candidate.type),
  );
  const [selectedPlayerId, setSelectedPlayerId] = useState(g.players[0]?.id ?? -1);
  const [cashDraft, setCashDraft] = useState(String(g.players[0]?.cash ?? 0));
  const [selectedTileIndex, setSelectedTileIndex] = useState(editableTiles[0]?.index ?? -1);
  const [priceDraft, setPriceDraft] = useState(String(editableTiles[0]?.price ?? 0));
  const [rentDraft, setRentDraft] = useState(String(editableTiles[0]?.baseRent ?? 0));
  const [houseCostDraft, setHouseCostDraft] = useState(String(editableTiles[0]?.houseCost ?? 0));
  const [startingCashDraft, setStartingCashDraft] = useState(String(g.room.startingCash));
  const [creditLimitDraft, setCreditLimitDraft] = useState(String(g.room.creditLimit));

  const selectedPlayer = g.players.find((candidate) => candidate.id === selectedPlayerId);
  const selectedTile = editableTiles.find((candidate) => candidate.index === selectedTileIndex);
  const rollPlayers = g.players.filter((candidate) => !candidate.isBankrupt);
  const [rollPlayerId, setRollPlayerId] = useState(
    g.currentTurnGamePlayerId ?? rollPlayers[0]?.id ?? -1,
  );
  const [rollTotal, setRollTotal] = useState(7);

  useEffect(() => {
    if (selectedPlayer) setCashDraft(String(selectedPlayer.cash));
  }, [selectedPlayer?.id]);

  useEffect(() => {
    if (!selectedTile) return;
    setPriceDraft(String(selectedTile.price));
    setRentDraft(String(selectedTile.baseRent));
    setHouseCostDraft(String(selectedTile.houseCost));
  }, [selectedTile?.index]);

  useEffect(() => {
    setStartingCashDraft(String(g.room.startingCash));
  }, [g.room.startingCash]);

  useEffect(() => {
    setCreditLimitDraft(String(g.room.creditLimit));
  }, [g.room.creditLimit]);

  useEffect(() => {
    if (!rollPlayers.some((candidate) => candidate.id === rollPlayerId)) {
      setRollPlayerId(g.currentTurnGamePlayerId ?? rollPlayers[0]?.id ?? -1);
    }
  }, [g.currentTurnGamePlayerId, g.players, rollPlayerId]);

  const saveEconomy = (data: EconomyUpdateInput) => {
    a.updateEconomy.mutate(
      { roomId, data },
      { onSuccess: () => toast({ title: t("save") }) },
    );
  };
  const validCash = Number.isSafeInteger(Number(cashDraft)) && Number(cashDraft) >= 0;
  const validPrice = Number.isSafeInteger(Number(priceDraft)) && Number(priceDraft) >= 0;
  const validRent = Number.isSafeInteger(Number(rentDraft)) && Number(rentDraft) >= 0;
  const validHouseCost = Number.isSafeInteger(Number(houseCostDraft)) && Number(houseCostDraft) >= 0;
  const validStartingCash =
    Number.isSafeInteger(Number(startingCashDraft)) &&
    Number(startingCashDraft) >= 100000 &&
    Number(startingCashDraft) <= 10000000;
  const validCreditLimit =
    Number.isSafeInteger(Number(creditLimitDraft)) &&
    Number(creditLimitDraft) >= 0 &&
    Number(creditLimitDraft) <= 5000000;
  const inputClassName = "h-9 border-[#324A68] bg-[#101A26] text-white";
  const labelClassName = "text-xs font-semibold text-[#C7D5E5]";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] max-w-xl overflow-y-auto border-[#2A3B50] bg-[#162231]"
        data-testid="dialog-economy-admin"
      >
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-2 font-display text-[#F5C518]">
            <SlidersHorizontal className="h-5 w-5" />
            {t("admin_economy_title")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <form
            className="space-y-3 rounded-lg border border-[#2A3B50] bg-[#101A26] p-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!selectedPlayer || !validCash) return;
              saveEconomy({ playerCash: { gamePlayerId: selectedPlayer.id, cash: Number(cashDraft) } });
            }}
          >
            <h3 className="text-sm font-bold text-white">{t("admin_cash_amount")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className={labelClassName}>{t("admin_cash_player")}</Label>
                <select
                  value={selectedPlayer?.id ?? ""}
                  onChange={(event) => setSelectedPlayerId(Number(event.target.value))}
                  className={inputClassName + " w-full rounded-md border px-3 text-sm"}
                  data-testid="select-admin-cash-player"
                >
                  {g.players.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.username}{candidate.isBot ? " · Bot" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className={labelClassName}>{t("admin_cash_amount")}</Label>
                <Input
                  type="number"
                  min={0}
                  max={100000000}
                  step={10000}
                  value={cashDraft}
                  onChange={(event) => setCashDraft(event.target.value)}
                  className={inputClassName}
                  data-testid="input-admin-cash"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={a.updateEconomy.isPending || !selectedPlayer || !validCash}
              className="h-9 rounded-md bg-[#F5C518] px-4 text-sm font-bold text-[#121A24] disabled:opacity-50"
              data-testid="button-admin-save-cash"
            >
              {t("save")}
            </button>
          </form>

          <form
            className="space-y-3 rounded-lg border border-[#2A3B50] bg-[#101A26] p-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!rollPlayers.some((candidate) => candidate.id === rollPlayerId)) return;
              saveEconomy({ nextRoll: { gamePlayerId: rollPlayerId, total: rollTotal } });
            }}
          >
            <h3 className="text-sm font-bold text-white">{t("admin_next_roll")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className={labelClassName}>{t("admin_roll_player")}</Label>
                <select
                  value={rollPlayerId}
                  onChange={(event) => setRollPlayerId(Number(event.target.value))}
                  className={inputClassName + " w-full rounded-md border px-3 text-sm"}
                  disabled={rollPlayers.length === 0}
                  data-testid="select-admin-roll-player"
                >
                  {rollPlayers.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.username}{candidate.isBot ? " · Bot" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className={labelClassName}>{t("admin_roll_sum")}</Label>
                <select
                  value={rollTotal}
                  onChange={(event) => setRollTotal(Number(event.target.value))}
                  className={inputClassName + " w-full rounded-md border px-3 text-sm"}
                  data-testid="select-admin-roll-total"
                >
                  {Array.from({ length: 11 }, (_, index) => index + 2).map((total) => (
                    <option key={total} value={total}>{total}</option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-[11px] text-[#94A9C0]">{t("admin_next_roll_hint")}</p>
            <button
              type="submit"
              disabled={a.updateEconomy.isPending || rollPlayers.length === 0}
              className="h-9 rounded-md bg-[#F5C518] px-4 text-sm font-bold text-[#121A24] disabled:opacity-50"
              data-testid="button-admin-set-next-roll"
            >
              {t("admin_set_next_roll")}
            </button>
          </form>

          <form
            className="space-y-3 rounded-lg border border-[#2A3B50] bg-[#101A26] p-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!selectedTile || !validPrice) return;
              if (selectedTile.type === "tax") {
                saveEconomy({ tileEconomy: { tileIndex: selectedTile.index, price: Number(priceDraft) } });
              } else if (validRent && validHouseCost) {
                saveEconomy({
                  tileEconomy: {
                    tileIndex: selectedTile.index,
                    price: Number(priceDraft),
                    baseRent: Number(rentDraft),
                    houseCost: Number(houseCostDraft),
                  },
                });
              }
            }}
          >
            <h3 className="text-sm font-bold text-white">{t("admin_tile_pick")}</h3>
            <div className="space-y-1.5">
              <Label className={labelClassName}>{t("admin_tile_pick")}</Label>
              <select
                value={selectedTile?.index ?? ""}
                onChange={(event) => setSelectedTileIndex(Number(event.target.value))}
                className={inputClassName + " w-full rounded-md border px-3 text-sm"}
                data-testid="select-admin-economy-tile"
              >
                {editableTiles.map((candidate) => (
                  <option key={candidate.index} value={candidate.index}>
                    {tileName(candidate.index)}{candidate.type === "tax" ? ` · ${t("admin_tax")}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className={labelClassName}>
                  {selectedTile?.type === "tax" ? t("admin_tax") : t("admin_price")}
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100000000}
                  step={10000}
                  value={priceDraft}
                  onChange={(event) => setPriceDraft(event.target.value)}
                  className={inputClassName}
                  data-testid="input-admin-tile-price"
                />
              </div>
              {selectedTile?.type !== "tax" && (
                <>
                  <div className="space-y-1.5">
                    <Label className={labelClassName}>{t("admin_rent")}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100000000}
                      step={10000}
                      value={rentDraft}
                      onChange={(event) => setRentDraft(event.target.value)}
                      className={inputClassName}
                      data-testid="input-admin-tile-rent"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={labelClassName}>{t("admin_house_cost")}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100000000}
                      step={10000}
                      value={houseCostDraft}
                      onChange={(event) => setHouseCostDraft(event.target.value)}
                      className={inputClassName}
                      data-testid="input-admin-tile-build-cost"
                    />
                  </div>
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={
                a.updateEconomy.isPending ||
                !selectedTile ||
                !validPrice ||
                (selectedTile.type !== "tax" && (!validRent || !validHouseCost))
              }
              className="h-9 rounded-md bg-[#F5C518] px-4 text-sm font-bold text-[#121A24] disabled:opacity-50"
              data-testid="button-admin-save-tile"
            >
              {t("save")}
            </button>
          </form>

          <section className="space-y-3 rounded-lg border border-[#2A3B50] bg-[#101A26] p-3">
            <h3 className="text-sm font-bold text-white">{t("admin_room_settings")}</h3>
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (validStartingCash) saveEconomy({ startingCash: Number(startingCashDraft) });
              }}
            >
              <Label className={labelClassName}>{t("admin_starting_cash")}</Label>
              <Input
                type="number"
                min={100000}
                max={10000000}
                step={10000}
                value={startingCashDraft}
                onChange={(event) => setStartingCashDraft(event.target.value)}
                disabled={g.room.status !== "waiting"}
                className={inputClassName}
                data-testid="input-admin-starting-cash"
              />
              <p className="text-[11px] text-[#94A9C0]">{t("admin_starting_cash_hint")}</p>
              <button
                type="submit"
                disabled={
                  a.updateEconomy.isPending ||
                  g.room.status !== "waiting" ||
                  !validStartingCash
                }
                className="h-9 rounded-md bg-[#F5C518] px-4 text-sm font-bold text-[#121A24] disabled:opacity-50"
                data-testid="button-admin-save-starting-cash"
              >
                {t("save")}
              </button>
            </form>
            <form
              className="space-y-2 border-t border-[#2A3B50] pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (validCreditLimit) saveEconomy({ creditLimit: Number(creditLimitDraft) });
              }}
            >
              <Label className={labelClassName}>{t("admin_credit_limit")}</Label>
              <Input
                type="number"
                min={0}
                max={5000000}
                step={10000}
                value={creditLimitDraft}
                onChange={(event) => setCreditLimitDraft(event.target.value)}
                className={inputClassName}
                data-testid="input-admin-credit-limit"
              />
              <button
                type="submit"
                disabled={a.updateEconomy.isPending || !validCreditLimit}
                className="h-9 rounded-md bg-[#F5C518] px-4 text-sm font-bold text-[#121A24] disabled:opacity-50"
                data-testid="button-admin-save-credit-limit"
              >
                {t("save")}
              </button>
            </form>
          </section>
        </div>
        <DialogFooter />
      </DialogContent>
    </Dialog>
  );
}
