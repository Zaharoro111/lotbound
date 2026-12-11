import { useEffect, useState } from "react";
import { Handshake } from "lucide-react";
import type { GameState, GamePlayer } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/lib/i18n-context";
import { groupColor } from "@/components/board";
import { formatRentoriaMoney } from "@/components/shell";
import { cn } from "@/lib/utils";
import { useActions } from "@/components/game/use-game-actions";

export function TradeModal({
  open,
  onOpenChange,
  g,
  mine,
  roomId,
  initialTargetId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  g: GameState;
  mine: GamePlayer;
  roomId: number;
  initialTargetId: number | null;
}) {
  const { t, tile } = useI18n();
  const a = useActions(roomId);
  const others = g.players.filter((p) => p.id !== mine.id && !p.isBankrupt);
  const [to, setTo] = useState<number | null>(initialTargetId);
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [give, setGive] = useState<number[]>([]);
  const [get, setGet] = useState<number[]>([]);

  useEffect(() => {
    if (initialTargetId != null) setTo(initialTargetId);
  }, [initialTargetId]);

  const target = to ?? others[0]?.id ?? null;
  const toggle = (arr: number[], set: (v: number[]) => void, i: number) =>
    set(arr.includes(i) ? arr.filter((x) => x !== i) : [...arr, i]);
  const mineTiles = g.board.filter((b) => b.ownerPlayerId === mine.id);
  const theirTiles = g.board.filter((b) => b.ownerPlayerId === target);
  const tradeItemLabel = (cash: number, tileIndices: number[]) => {
    const items: string[] = [];
    if (cash > 0) items.push(formatRentoriaMoney(cash));
    if (tileIndices.length > 0) items.push(tileIndices.map((index) => tile(index)).join(", "));
    return items.length > 0 ? items.join(" + ") : "—";
  };

  const send = () => {
    if (target == null) return;
    a.trade.mutate(
      {
        roomId,
        data: {
          toGamePlayerId: target,
          offerCash,
          offerTileIndices: give,
          requestCash,
          requestTileIndices: get,
        },
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          setGive([]);
          setGet([]);
          setOfferCash(0);
          setRequestCash(0);
        },
      },
    );
  };

  const pendingList = g.pendingTrades.filter((x) => x.status === "pending");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-[#162231] border-[#2A3B50]">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <Handshake className="h-5 w-5 text-[#22C55E]" />
            {t("tab_trades")}
          </DialogTitle>
        </DialogHeader>

        {pendingList.length > 0 && (
          <div className="space-y-2 border-b border-border pb-3">
            {pendingList.map((x) => {
              const forMe = x.toGamePlayerId === mine.id;
              return (
                <div key={x.id} className="rounded bg-[#111A26] p-2.5 text-xs flex items-center justify-between gap-2" data-testid={`trade-offer-${x.id}`}>
                  <div className="min-w-0 space-y-1">
                    <div>
                      <span className="font-bold">{x.fromUsername}</span> → <span className="font-bold">{x.toUsername}</span>
                    </div>
                    <div className="space-y-0.5 break-words text-[11px] text-muted-foreground">
                      <div>
                        <span className="font-semibold text-[#4ADE80]">{x.fromUsername} {t("trade_offers")}:</span>{" "}
                        {tradeItemLabel(x.offerCash, x.offerTileIndices)}
                      </div>
                      <div>
                        <span className="font-semibold text-[#F5C518]">{x.toUsername} {t("trade_requests")}:</span>{" "}
                        {tradeItemLabel(x.requestCash, x.requestTileIndices)}
                      </div>
                    </div>
                  </div>
                  {forMe && (
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => a.respond.mutate({ roomId, tradeId: x.id, data: { accept: true } })}
                        className="h-7 px-2.5 rounded bg-[#22C55E] text-white font-bold"
                      >
                        {t("accept")}
                      </button>
                      <button
                        onClick={() => a.respond.mutate({ roomId, tradeId: x.id, data: { accept: false } })}
                        className="h-7 px-2.5 rounded border border-border"
                      >
                        {t("reject")}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <Label className="text-xs">{t("trade_with")}</Label>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {others.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setTo(p.id);
                    setGet([]);
                  }}
                  className={cn(
                    "h-8 px-3 rounded border text-xs font-bold flex items-center gap-1.5",
                    target === p.id ? "border-[#3B8BD6] bg-[#3B8BD6]/20 text-white" : "border-border text-muted-foreground",
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                  {p.username}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4ADE80]">{t("you_give")}</div>
              <Input
                type="number"
                min={0}
                step={50000}
                value={offerCash}
                onChange={(e) => setOfferCash(Number(e.target.value))}
                className="h-8 font-mono text-xs"
              />
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {mineTiles.map((b) => (
                  <label key={b.index} className="flex items-center gap-2 text-xs py-0.5 cursor-pointer">
                    <Checkbox checked={give.includes(b.index)} onCheckedChange={() => toggle(give, setGive, b.index)} />
                    <span className="h-3 w-1.5 rounded-full" style={{ background: groupColor(b.colorGroup) }} />
                    {tile(b.index)}
                  </label>
                ))}
                {!mineTiles.length && <div className="text-xs text-muted-foreground">—</div>}
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#F5C518]">{t("you_get")}</div>
              <Input
                type="number"
                min={0}
                step={50000}
                value={requestCash}
                onChange={(e) => setRequestCash(Number(e.target.value))}
                className="h-8 font-mono text-xs"
              />
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {theirTiles.map((b) => (
                  <label key={b.index} className="flex items-center gap-2 text-xs py-0.5 cursor-pointer">
                    <Checkbox checked={get.includes(b.index)} onCheckedChange={() => toggle(get, setGet, b.index)} />
                    <span className="h-3 w-1.5 rounded-full" style={{ background: groupColor(b.colorGroup) }} />
                    {tile(b.index)}
                  </label>
                ))}
                {!theirTiles.length && <div className="text-xs text-muted-foreground">—</div>}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <button
            onClick={send}
            disabled={a.trade.isPending || target == null}
            className="h-9 px-5 rounded bg-[#3B8BD6] hover:bg-[#4B9CE8] text-white font-bold text-xs"
            data-testid="button-send-trade"
          >
            {t("send_offer")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
