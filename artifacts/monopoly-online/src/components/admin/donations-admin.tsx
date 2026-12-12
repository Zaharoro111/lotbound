import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Heart, RefreshCw } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface AdminDonations {
  enabled: boolean;
  auto: boolean;
  uahPerUsd: number;
  jarTitle: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  payments: { code: string; username: string; itemName: string; amountUah: number; status: string; createdAt: string; paidAt: string | null; paidUah: number | null; confirmedBy: string | null }[];
  unmatched: { id: string; amountUah: number; comment: string; time: string }[];
}

const TX = {
  uk: {
    off: "Донати вимкнені: додайте MONO_JAR_URL у Render → Environment.",
    manual: "Ручний режим: перевіряйте банку в застосунку monobank і підтверджуйте коди тут. Для автозарахування додайте MONO_TOKEN.",
    auto: "Автозарахування увімкнене",
    jar: "Банка", last: "Остання перевірка", err: "Помилка",
    payments: "Платежі гравців", unmatched: "Поповнення банки без коду",
    player: "Гравець", item: "Товар", sum: "Сума", code: "Код", status: "Статус", when: "Коли",
    confirm: "Оплачено", confirm_q: "Видати «{item}» гравцю {user}? Переконайтеся, що {sum} ₴ з кодом {code} прийшли в банку.",
    done: "Видано", none: "Поки порожньо", pending: "очікує", paid: "оплачено", cancelled: "скасовано",
  },
  ru: {
    off: "Донаты выключены: добавьте MONO_JAR_URL в Render → Environment.",
    manual: "Ручной режим: проверяйте банку в приложении monobank и подтверждайте коды здесь. Для автозачисления добавьте MONO_TOKEN.",
    auto: "Автозачисление включено",
    jar: "Банка", last: "Последняя проверка", err: "Ошибка",
    payments: "Платежи игроков", unmatched: "Пополнения банки без кода",
    player: "Игрок", item: "Товар", sum: "Сумма", code: "Код", status: "Статус", when: "Когда",
    confirm: "Оплачено", confirm_q: "Выдать «{item}» игроку {user}? Убедитесь, что {sum} ₴ с кодом {code} пришли в банку.",
    done: "Выдано", none: "Пока пусто", pending: "ждёт", paid: "оплачено", cancelled: "отменён",
  },
  en: {
    off: "Donations are off: add MONO_JAR_URL in Render → Environment.",
    manual: "Manual mode: check the jar in the monobank app and confirm codes here. Add MONO_TOKEN for automatic crediting.",
    auto: "Automatic crediting is on",
    jar: "Jar", last: "Last check", err: "Error",
    payments: "Player payments", unmatched: "Jar top-ups without a code",
    player: "Player", item: "Item", sum: "Amount", code: "Code", status: "Status", when: "When",
    confirm: "Paid", confirm_q: "Give “{item}” to {user}? Make sure {sum} ₴ with code {code} reached the jar.",
    done: "Granted", none: "Nothing yet", pending: "waiting", paid: "paid", cancelled: "cancelled",
  },
};
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

export function DonationsAdmin({ isAdmin }: { isAdmin: boolean }) {
  const { lang } = useI18n();
  const tx = lang === "uk" || lang === "ru" ? TX[lang] : TX.en;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["admin-donations"], queryFn: () => adminFetch<AdminDonations>("/admin/donations"), refetchInterval: 20000 });

  if (q.isLoading || !q.data) return <Skeleton className="h-64" />;
  const d = q.data;
  const confirm = async (p: AdminDonations["payments"][number]) => {
    if (!window.confirm(fill(tx.confirm_q, { item: p.itemName, user: p.username, sum: p.amountUah, code: p.code }))) return;
    setBusy(p.code);
    try {
      await adminFetch(`/admin/donations/${p.code}/confirm`, { method: "POST", body: {} });
      toast({ title: tx.done });
      await qc.invalidateQueries({ queryKey: ["admin-donations"] });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-5" data-testid="admin-donations">
      <div className={cn("panel flex flex-wrap items-center gap-3 p-4 text-sm", !d.enabled ? "border-destructive/40" : d.auto ? "border-[#2FB57A]/40" : "border-primary/40")}>
        <Heart className="h-5 w-5 text-primary" />
        <span className="font-semibold">{!d.enabled ? tx.off : d.auto ? tx.auto : tx.manual}</span>
        {d.auto && <span className="text-muted-foreground">{tx.jar}: {d.jarTitle ?? "—"} · {tx.last}: {d.lastSyncAt ? new Date(d.lastSyncAt).toLocaleTimeString() : "—"}</span>}
        {d.lastError && <span className="text-destructive">{tx.err}: {d.lastError}</span>}
        <button type="button" onClick={() => q.refetch()} className="ms-auto rounded-md border border-border p-2 hover:bg-muted"><RefreshCw className="h-4 w-4" /></button>
      </div>

      <div className="panel overflow-x-auto">
        <div className="border-b border-border p-3 font-semibold">{tx.payments}</div>
        {!d.payments.length ? <div className="p-6 text-center text-sm text-muted-foreground">{tx.none}</div> : (
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground"><tr className="text-start">
              <th className="p-3 text-start">{tx.code}</th><th className="p-3 text-start">{tx.player}</th><th className="p-3 text-start">{tx.item}</th>
              <th className="p-3 text-end">{tx.sum}</th><th className="p-3 text-start">{tx.status}</th><th className="p-3 text-start">{tx.when}</th><th className="p-3" />
            </tr></thead>
            <tbody className="divide-y divide-border">
              {d.payments.map((p) => (
                <tr key={p.code} data-testid={`donation-row-${p.code}`}>
                  <td className="p-3 font-mono font-bold">{p.code}</td>
                  <td className="p-3">{p.username}</td>
                  <td className="p-3">{p.itemName}</td>
                  <td className="p-3 text-end font-mono">{p.paidUah ?? p.amountUah} ₴</td>
                  <td className="p-3"><span className={cn("rounded px-2 py-0.5 text-[10px] font-bold uppercase",
                    p.status === "paid" ? "bg-[#2FB57A]/15 text-[#2FB57A]" : p.status === "pending" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                    {tx[p.status as "paid" | "pending" | "cancelled"] ?? p.status}</span>{p.confirmedBy && <span className="ms-2 text-xs text-muted-foreground">({p.confirmedBy})</span>}</td>
                  <td className="p-3 text-xs text-muted-foreground">{new Date(p.paidAt ?? p.createdAt).toLocaleString()}</td>
                  <td className="p-3 text-end">
                    {isAdmin && p.status !== "paid" && (
                      <button type="button" disabled={busy === p.code} onClick={() => confirm(p)} data-testid={`donation-confirm-${p.code}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2FB57A]/50 px-3 py-1.5 text-xs font-bold text-[#2FB57A] hover:bg-[#2FB57A]/10 disabled:opacity-50">
                        <Check className="h-3.5 w-3.5" />{tx.confirm}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {d.auto && (
        <div className="panel">
          <div className="border-b border-border p-3 font-semibold">{tx.unmatched}</div>
          {!d.unmatched.length ? <div className="p-6 text-center text-sm text-muted-foreground">{tx.none}</div> : (
            <div className="divide-y divide-border text-sm">
              {d.unmatched.map((t) => (
                <div key={t.id} className="flex gap-4 p-3">
                  <span className="w-24 font-mono">{t.amountUah} ₴</span>
                  <span className="flex-1 text-muted-foreground">{t.comment || "—"}</span>
                  <span className="text-xs text-muted-foreground">{new Date(t.time).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
