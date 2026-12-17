import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Crown, Gavel, Timer } from "lucide-react";
import type { GameState, GamePlayer } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { formatRentoriaMoney } from "@/components/shell";
import { groupColor } from "@/components/board";
import { useActions } from "@/components/game/use-game-actions";
import { serverNow, syncServerClock } from "@/lib/server-clock";
import { cn } from "@/lib/utils";

/** Mirrors the server: an auction runs 30 seconds from its start. */
const AUCTION_SECONDS = 30;

const TX: Record<Lang, { lot: string; price: string; leader: string; you: string; secs: string; quick: string; own: string; cash: string; lowCash: string }> = {
  uk: { lot: "Лот", price: "Ціна в банку", leader: "Лідирує", you: "Ви лідируєте!", secs: "сек", quick: "Швидка ставка", own: "Своя сума", cash: "Ваші гроші", lowCash: "Не вистачає грошей на цю ставку" },
  ru: { lot: "Лот", price: "Цена в банке", leader: "Лидирует", you: "Вы лидируете!", secs: "сек", quick: "Быстрая ставка", own: "Своя сумма", cash: "Ваши деньги", lowCash: "Не хватает денег на эту ставку" },
  en: { lot: "Lot", price: "Bank price", leader: "Leading", you: "You're leading!", secs: "sec", quick: "Quick bid", own: "Your amount", cash: "Your cash", lowCash: "Not enough cash for this bid" },
  he: { lot: "פריט", price: "מחיר בבנק", leader: "מוביל", you: "אתם מובילים!", secs: "שנ׳", quick: "הצעה מהירה", own: "סכום משלכם", cash: "הכסף שלכם", lowCash: "אין מספיק כסף להצעה הזו" },
  ka: { lot: "ლოტი", price: "ფასი ბანკში", leader: "ლიდერობს", you: "თქვენ ლიდერობთ!", secs: "წმ", quick: "სწრაფი ფსონი", own: "თქვენი თანხა", cash: "თქვენი ფული", lowCash: "ამ ფსონისთვის ფული არ გყოფნით" },
  "es-MX": { lot: "Lote", price: "Precio del banco", leader: "Va ganando", you: "¡Vas ganando!", secs: "seg", quick: "Puja rápida", own: "Tu monto", cash: "Tu dinero", lowCash: "No te alcanza para esta puja" },
};

function useSecondsLeft(endsAt: string): number {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    syncServerClock();
    const id = window.setInterval(() => setNow(serverNow()), 200);
    return () => window.clearInterval(id);
  }, []);
  const end = Date.parse(endsAt);
  return Number.isFinite(end) ? Math.max(0, (end - now) / 1000) : 0;
}

/** The live auction: the lot, the leading bid, a big countdown and one-tap bids. */
export function AuctionStrip({ g, mine, roomId }: { g: GameState; mine: GamePlayer | null; roomId: number }) {
  const { t, tile, lang } = useI18n();
  const tx = TX[lang] ?? TX.en;
  const a = useActions(roomId);
  const au = g.activeAuction!;
  const lot = g.board[au.tileIndex];
  const minBid = au.highestBidderId ? au.currentBid + au.minIncrement : au.currentBid;
  const [amount, setAmount] = useState(minBid);
  const left = useSecondsLeft(String(au.endsAt));
  const secs = Math.ceil(left);
  const urgent = secs <= 10;
  const leadingMe = !!mine && au.highestBidderId === mine.id;
  const canBid = !!mine && !mine.isBankrupt;
  const color = lot ? groupColor(lot.colorGroup) : "#F5C518";

  useEffect(() => {
    setAmount(minBid);
  }, [minBid]);

  const bid = (value: number) => a.bid.mutate({ roomId, data: { amount: value } });
  const quick = [minBid, minBid + au.minIncrement * 2, minBid + au.minIncrement * 5];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        "relative overflow-hidden rounded-xl border-2 bg-gradient-to-br from-[#1B2A3E] via-[#15202C] to-[#0E1722] p-3 shadow-[0_10px_40px_rgba(0,0,0,0.45)] sm:p-4",
        urgent ? "border-red-500/80" : "border-[#F5C518]/70",
      )}
      data-testid="auction-panel"
    >
      {/* Time bar along the top edge. */}
      <div className="absolute inset-x-0 top-0 h-1.5 bg-black/40">
        <div
          className={cn("h-full transition-[width] duration-200 ease-linear", urgent ? "bg-red-500" : "bg-[#F5C518]")}
          style={{ width: `${Math.min(100, (left / AUCTION_SECONDS) * 100)}%` }}
        />
      </div>

      <div className="mt-1 flex flex-col gap-3 md:flex-row md:items-stretch">
        {/* Lot */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border border-white/10 bg-[#0B1220]" style={{ boxShadow: `inset 0 -6px 0 ${color}` }}>
            <Gavel className="h-7 w-7 text-[#F5C518]" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F5C518]">{t("auction")} · {tx.lot}</div>
            <div className="truncate font-display text-lg leading-tight text-white" data-testid="text-auction-lot">{tile(au.tileIndex)}</div>
            {lot && lot.price > 0 && <div className="text-[11px] text-[#94A9C0]">{tx.price}: <span className="font-mono">{formatRentoriaMoney(lot.price)}</span></div>}
          </div>
        </div>

        {/* Current bid */}
        <div className={cn("flex min-w-[170px] flex-col justify-center rounded-lg border px-3 py-2", leadingMe ? "border-emerald-400/60 bg-emerald-500/10" : "border-white/10 bg-black/20")}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A9C0]">{t("current_bid")}</div>
          <motion.div key={au.currentBid} initial={{ scale: 1.25, color: "#FFFFFF" }} animate={{ scale: 1, color: "#F5C518" }} transition={{ duration: 0.35 }}
            className="origin-left font-mono text-2xl font-black" data-testid="text-current-bid">
            {formatRentoriaMoney(au.currentBid)}
          </motion.div>
          <div className="flex items-center gap-1 text-xs">
            {au.highestBidderName ? (
              <>
                <Crown className="h-3.5 w-3.5 text-[#F5C518]" />
                <span className={cn("font-semibold", leadingMe ? "text-emerald-300" : "text-white")}>{leadingMe ? tx.you : `${tx.leader}: ${au.highestBidderName}`}</span>
              </>
            ) : (
              <span className="text-[#94A9C0]">{t("no_bids")}</span>
            )}
          </div>
        </div>

        {/* Countdown */}
        <div className={cn("flex min-w-[96px] flex-col items-center justify-center rounded-lg border px-3 py-2", urgent ? "border-red-500/70 bg-red-500/15" : "border-white/10 bg-black/20")} data-testid="auction-timer">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#94A9C0]"><Timer className="h-3.5 w-3.5" />{t("ends_in")}</div>
          <div className={cn("font-mono text-4xl font-black leading-none", urgent ? "animate-pulse text-red-400" : "text-white")}>{secs}</div>
          <div className="text-[10px] text-[#94A9C0]">{tx.secs}</div>
        </div>
      </div>

      {canBid && (
        <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A9C0]">{tx.quick}</span>
          <div className="flex flex-wrap gap-1.5">
            {quick.map((value) => (
              <button key={value} onClick={() => bid(value)} disabled={a.bid.isPending || mine!.cash < value}
                className="h-10 rounded-md bg-[#F5C518] px-3 font-mono text-xs font-black text-[#0B1220] shadow-[0_2px_10px_rgba(245,197,24,0.35)] transition-transform active:scale-95 disabled:opacity-40 sm:h-9"
                data-testid={`button-quick-bid-${value}`}>
                {formatRentoriaMoney(value)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 sm:ms-auto">
            <Input type="number" value={amount} step={au.minIncrement} min={minBid} aria-label={tx.own}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="h-10 w-28 bg-[#0B1220] font-mono text-xs sm:h-9" data-testid="input-bid" />
            <button onClick={() => bid(amount)} disabled={a.bid.isPending || amount < minBid || mine!.cash < amount}
              className="h-10 rounded-md border border-[#F5C518] px-3 text-xs font-bold text-[#F5C518] disabled:opacity-40 sm:h-9" data-testid="button-bid">
              {t("bid")}
            </button>
            <button onClick={() => a.resolve.mutate({ roomId })} disabled={a.resolve.isPending}
              className="h-10 rounded-md bg-[#3B8BD6] px-3 text-xs font-bold text-white sm:h-9" data-testid="button-resolve-auction">
              {t("resolve")}
            </button>
          </div>
        </div>
      )}
      {canBid && (
        <div className="mt-1.5 text-[11px] text-[#94A9C0]">
          {tx.cash}: <span className="font-mono text-white">{formatRentoriaMoney(mine!.cash)}</span>
          {mine!.cash < minBid && <span className="ms-2 text-amber-300">{tx.lowCash}</span>}
        </div>
      )}
    </motion.div>
  );
}
