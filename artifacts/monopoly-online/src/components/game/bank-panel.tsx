import { useState } from "react";
import { motion } from "framer-motion";
import type { GameState, GamePlayer } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n-context";
import { formatRentoriaMoney } from "@/components/shell";
import { cn } from "@/lib/utils";
import { useActions } from "@/components/game/use-game-actions";

export function BankPanel({ g, mine, roomId }: { g: GameState; mine: GamePlayer; roomId: number }) {
  const { t } = useI18n();
  const a = useActions(roomId);
  const [amt, setAmt] = useState(200000);
  const left = Math.max(0, g.room.creditLimit - mine.debt);
  const pct = g.room.creditLimit ? Math.min(100, (mine.debt / g.room.creditLimit) * 100) : 0;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">{t("bank_sub")}</p>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { l: t("cash"), v: mine.cash, c: "text-[#4ADE80]" },
          { l: t("debt"), v: mine.debt, c: "text-destructive" },
          { l: t("interest"), v: mine.loanInterestDue, c: "text-secondary" },
        ].map((x) => (
          <div key={x.l} className="rounded-md bg-[#111A26] p-2.5">
            <div className="text-[10px] text-muted-foreground">{x.l}</div>
            <div className={cn("font-mono text-xs font-bold tabular mt-0.5", x.c)}>{formatRentoriaMoney(x.v)}</div>
          </div>
        ))}
      </div>
      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="text-muted-foreground">{t("credit_left")}</span>
          <span className="font-mono">
            {formatRentoriaMoney(left)} / {formatRentoriaMoney(g.room.creditLimit)}
          </span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <motion.div className="h-full bg-gradient-to-r from-[#3B8BD6] to-destructive" animate={{ width: `${pct}%` }} />
        </div>
      </div>
      <div>
        <Label className="text-xs">{t("loan_amount")}</Label>
        <Input
          type="number"
          min={50000}
          step={50000}
          value={amt}
          onChange={(e) => setAmt(Number(e.target.value))}
          className="mt-1 font-mono"
          data-testid="input-loan-amount"
        />
        <div className="flex gap-1.5 mt-2">
          {[100000, 250000, 500000, 1000000].map((v) => (
            <button
              key={v}
              onClick={() => setAmt(v)}
              className="flex-1 h-7 rounded border border-border text-[11px] font-mono hover:border-primary"
            >
              {Math.round(v / 1000)}T
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => a.loan.mutate({ roomId, data: { amount: amt } })}
          disabled={a.loan.isPending || amt < 50 || amt > left}
          className="h-9 rounded bg-[#3B8BD6] hover:bg-[#4B9CE8] text-white font-bold text-xs disabled:opacity-40"
          data-testid="button-take-loan"
        >
          {t("take_loan")}
        </button>
        <button
          onClick={() => a.repay.mutate({ roomId, data: { amount: Math.min(amt, mine.debt) } })}
          disabled={a.repay.isPending || mine.debt <= 0 || amt < 50}
          className="h-9 rounded border border-secondary/50 text-secondary font-bold text-xs disabled:opacity-40"
          data-testid="button-repay-loan"
        >
          {t("repay")}
        </button>
      </div>
    </div>
  );
}
