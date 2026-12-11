import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Gavel } from "lucide-react";
import type { GameState, GamePlayer } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n-context";
import { formatRentoriaMoney } from "@/components/shell";
import { useActions } from "@/components/game/use-game-actions";

export function AuctionStrip({ g, mine, roomId }: { g: GameState; mine: GamePlayer | null; roomId: number }) {
  const { t, tile } = useI18n();
  const a = useActions(roomId);
  const au = g.activeAuction!;
  const [amount, setAmount] = useState(au.currentBid + au.minIncrement);

  useEffect(() => {
    setAmount(au.currentBid + au.minIncrement);
  }, [au.currentBid, au.minIncrement]);

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="bg-[#233246] border-b border-[#F5C518]/50 px-3 py-2 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gavel className="h-4 w-4 text-[#F5C518]" />
          <span className="font-display text-white">{tile(au.tileIndex)}</span>
          <span className="font-mono font-bold text-[#F5C518]" data-testid="text-current-bid">
            {formatRentoriaMoney(au.currentBid)}
          </span>
          <span className="text-[#94A9C0]">({au.highestBidderName ?? t("no_bids")})</span>
        </div>
        <div className="flex items-center gap-1.5">
          {mine && !mine.isBankrupt && (
            <>
              <Input
                type="number"
                value={amount}
                step={20000}
                min={au.currentBid + au.minIncrement}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="h-10 sm:h-7 w-24 sm:w-28 font-mono text-xs bg-[#15202C]"
                data-testid="input-bid"
              />
              <button
                onClick={() => a.bid.mutate({ roomId, data: { amount } })}
                disabled={a.bid.isPending}
                className="h-10 sm:h-7 px-3 rounded bg-[#F5C518] text-[#0B1220] font-bold text-xs"
                data-testid="button-bid"
              >
                {t("bid")}
              </button>
            </>
          )}
          <button
            onClick={() => a.resolve.mutate({ roomId })}
            disabled={a.resolve.isPending}
            className="h-10 sm:h-7 px-3 rounded bg-[#3B8BD6] text-white font-bold text-xs"
            data-testid="button-resolve-auction"
          >
            {t("resolve")}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
