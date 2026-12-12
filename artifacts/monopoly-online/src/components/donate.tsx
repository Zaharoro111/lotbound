import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Gem, Coins, Crown, Heart, Loader2, ShieldCheck, Clock } from "lucide-react";
import {
  getGetCurrentPlayerQueryKey, getListMyOrdersQueryKey, getGetBattlePassQueryKey, getListStoreItemsQueryKey, type StoreItem,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------- api (routes/donate.ts)

export interface DonatePayment {
  code: string;
  amountUah: number;
  itemId: number;
  itemName: string;
  status: "pending" | "paid" | "cancelled";
  createdAt: string;
  paidAt: string | null;
  payUrl: string | null;
}
export interface DonateConfig {
  enabled: boolean;
  auto: boolean;
  jarUrl: string | null;
  uahPerUsd: number;
  pending: DonatePayment[];
}

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as T;
}

export const DONATE_CONFIG_KEY = ["donate-config"];
export function useDonateConfig() {
  return useQuery({ queryKey: DONATE_CONFIG_KEY, queryFn: () => api<DonateConfig>("/store/donate/config"), staleTime: 30_000 });
}

/** Same rounding as the server (lib/donation-codes.ts). */
export function uahPrice(usd: number, rate: number) {
  return usd > 0 ? Math.ceil((usd * rate) / 5) * 5 : 0;
}

// ---------------------------------------------------------------- texts

type Tx = Record<
  | "support" | "hero_title" | "hero_sub" | "free_amount" | "any_card" | "no_ads" | "where_money"
  | "pay_title" | "code" | "copy" | "copied" | "open_mono" | "step1" | "step2" | "step3_auto" | "step3_manual"
  | "waiting" | "i_paid" | "checking" | "paid" | "paid_sub" | "great" | "cancel" | "pending_banner" | "continue"
  | "soon" | "error" | "bonus" | "per_check",
  string
>;
const TX: Partial<Record<Lang, Tx>> & { en: Tx } = {
  uk: {
    support: "Підтримати гру",
    hero_title: "Lotbound тримається на гравцях 💛",
    hero_sub: "Гра безкоштовна і без реклами. Донат іде на сервер і нові режими, а вам — кристали, VIP чи пропуск.",
    free_amount: "Довільна сума",
    any_card: "Будь-яка картка, Apple Pay, Google Pay",
    no_ads: "Без реклами",
    where_money: "Оплата через банку monobank",
    pay_title: "Підтримка Lotbound",
    code: "Ваш код платежу",
    copy: "Копіювати",
    copied: "Скопійовано",
    open_mono: "Оплатити через monobank",
    step1: "Натисніть кнопку: відкриється банка monobank з сумою.",
    step2: "Перевірте, що в коментарі стоїть код {code}. Без коду ми не знайдемо платіж.",
    step3_auto: "Оплатіть. {item} зарахуємо автоматично за 1–2 хвилини.",
    step3_manual: "Оплатіть. {item} зарахуємо протягом доби.",
    waiting: "Чекаємо на оплату…",
    i_paid: "Я оплатив",
    checking: "Перевіряємо банку, до хвилини…",
    paid: "Дякуємо за підтримку!",
    paid_sub: "{item} вже на вашому акаунті.",
    great: "Супер",
    cancel: "Скасувати платіж",
    pending_banner: "Очікує оплати",
    continue: "Продовжити",
    soon: "Скоро",
    error: "Не вдалося",
    bonus: "бонус",
    per_check: "Сторінка оновиться сама",
  },
  ru: {
    support: "Поддержать игру",
    hero_title: "Lotbound держится на игроках 💛",
    hero_sub: "Игра бесплатная и без рекламы. Донат идёт на сервер и новые режимы, а вам — кристаллы, VIP или пропуск.",
    free_amount: "Любая сумма",
    any_card: "Любая карта, Apple Pay, Google Pay",
    no_ads: "Без рекламы",
    where_money: "Оплата через банку monobank",
    pay_title: "Поддержка Lotbound",
    code: "Ваш код платежа",
    copy: "Копировать",
    copied: "Скопировано",
    open_mono: "Оплатить через monobank",
    step1: "Нажмите кнопку: откроется банка monobank с суммой.",
    step2: "Проверьте, что в комментарии стоит код {code}. Без кода мы не найдём платёж.",
    step3_auto: "Оплатите. {item} зачислим автоматически за 1–2 минуты.",
    step3_manual: "Оплатите. {item} зачислим в течение суток.",
    waiting: "Ждём оплату…",
    i_paid: "Я оплатил",
    checking: "Проверяем банку, до минуты…",
    paid: "Спасибо за поддержку!",
    paid_sub: "{item} уже на вашем аккаунте.",
    great: "Супер",
    cancel: "Отменить платёж",
    pending_banner: "Ждёт оплаты",
    continue: "Продолжить",
    soon: "Скоро",
    error: "Не получилось",
    bonus: "бонус",
    per_check: "Страница обновится сама",
  },
  en: {
    support: "Support the game",
    hero_title: "Lotbound runs on its players 💛",
    hero_sub: "The game is free and has no ads. Donations pay for the server and new modes, and you get gems, VIP or the pass.",
    free_amount: "Any amount",
    any_card: "Any card, Apple Pay, Google Pay",
    no_ads: "No ads",
    where_money: "Paid through a monobank jar",
    pay_title: "Support Lotbound",
    code: "Your payment code",
    copy: "Copy",
    copied: "Copied",
    open_mono: "Pay with monobank",
    step1: "Press the button: the monobank jar opens with the amount filled in.",
    step2: "Make sure the comment has the code {code}. Without it we can't find your payment.",
    step3_auto: "Pay. {item} arrives automatically in 1–2 minutes.",
    step3_manual: "Pay. {item} is credited within a day.",
    waiting: "Waiting for payment…",
    i_paid: "I've paid",
    checking: "Checking the jar, up to a minute…",
    paid: "Thank you for the support!",
    paid_sub: "{item} is on your account.",
    great: "Great",
    cancel: "Cancel payment",
    pending_banner: "Waiting for payment",
    continue: "Continue",
    soon: "Soon",
    error: "Didn't work",
    bonus: "bonus",
    per_check: "This page updates by itself",
  },
};
export function useDonateT() {
  const { lang } = useI18n();
  return TX[lang] ?? TX.en;
}
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

// ---------------------------------------------------------------- hero

/** Top of the store: why to donate, the gem packs, and an "any amount" link. */
export function DonateHero({ cfg, packs, onDonate, label }: {
  cfg: DonateConfig;
  packs: StoreItem[];
  onDonate: (item: StoreItem) => void;
  label: (item: StoreItem) => string;
}) {
  const tx = useDonateT();
  const { fmt } = useI18n();
  return (
    <section className="relative mb-6 overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/15 via-card to-secondary/10 p-5 md:p-7" data-testid="donate-hero">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
        <div className="max-w-md">
          <div className="flex items-center gap-2 text-primary"><Heart className="h-5 w-5 fill-current" /><span className="text-xs font-bold uppercase tracking-[0.2em]">{tx.support}</span></div>
          <h2 className="mt-2 font-display text-2xl md:text-3xl">{tx.hero_title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{tx.hero_sub}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background/50 px-2.5 py-1"><ShieldCheck className="h-3.5 w-3.5 text-[#2FB57A]" />{tx.where_money}</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background/50 px-2.5 py-1">{tx.any_card}</span>
          </div>
          {cfg.jarUrl && (
            <a href={cfg.jarUrl} target="_blank" rel="noopener noreferrer" data-testid="donate-any"
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-primary/50 px-4 text-sm font-bold text-primary transition-colors hover:bg-primary/10">
              <Heart className="h-4 w-4" />{tx.free_amount}<ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </a>
          )}
        </div>
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          {packs.map((p) => (
            <button key={p.id} type="button" onClick={() => onDonate(p)} data-testid={`donate-pack-${p.id}`}
              className={cn("group relative flex flex-col rounded-xl border p-4 text-start transition-transform hover:-translate-y-0.5 active:scale-[0.98]",
                p.isPopular ? "border-primary/60 bg-primary/10" : "border-border bg-background/40")}>
              {p.badgeText && <span className="absolute end-3 top-3 rounded bg-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{p.badgeText}</span>}
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-secondary/15 text-secondary">
                {p.category === "vip" ? <Crown className="h-5 w-5 text-primary" /> : <Gem className="h-5 w-5" />}
              </span>
              <span className="mt-3 font-semibold leading-tight">{label(p)}</span>
              <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                {p.gemsReward > 0 && <span className="flex items-center gap-1 text-secondary"><Gem className="h-3 w-3" />+{fmt(p.gemsReward)}</span>}
                {p.coinsReward > 0 && <span className="flex items-center gap-1 text-primary"><Coins className="h-3 w-3" />+{fmt(p.coinsReward)}</span>}
              </span>
              <span className="gold-btn mt-4 flex h-10 items-center justify-center rounded-lg text-base font-black">{uahPrice(p.priceUsd, cfg.uahPerUsd)} ₴</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PendingDonations({ cfg, onOpen }: { cfg: DonateConfig; onOpen: (p: DonatePayment) => void }) {
  const tx = useDonateT();
  if (!cfg.pending.length) return null;
  return (
    <div className="mb-6 flex flex-col gap-2" data-testid="donate-pending">
      {cfg.pending.map((p) => (
        <div key={p.code} className="panel flex flex-wrap items-center gap-3 rounded-xl border-primary/40 px-4 py-3 text-sm">
          <Clock className="h-4 w-4 text-primary" />
          <span className="font-semibold">{tx.pending_banner}:</span>
          <span>{p.itemName}</span>
          <span className="font-mono text-muted-foreground">{p.amountUah} ₴ · {p.code}</span>
          <button type="button" onClick={() => onOpen(p)} className="ms-auto rounded-md border border-primary/50 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/10">{tx.continue}</button>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- dialog

/**
 * The payment window: amount, the code, the monobank button, three steps, and a live
 * status that turns into a thank-you when the server credits the payment.
 */
export function DonateDialog({ item, payment: given, auto, label, onClose }: {
  item: StoreItem | null;
  payment: DonatePayment | null;
  auto: boolean;
  label: (item: StoreItem) => string;
  onClose: () => void;
}) {
  const tx = useDonateT();
  const qc = useQueryClient();
  const [payment, setPayment] = useState<DonatePayment | null>(given);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const open = !!item || !!given;
  const itemName = item ? label(item) : payment?.itemName ?? "";

  // Start (or reuse) the payment when the window opens for an item.
  useEffect(() => {
    setPayment(given);
    setError(null);
    setChecking(false);
    if (!item || given) return;
    let live = true;
    api<DonatePayment>("/store/donate", "POST", { itemId: item.id })
      .then((p) => { if (live) { setPayment(p); void qc.invalidateQueries({ queryKey: DONATE_CONFIG_KEY }); } })
      .catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [item, given, qc]);

  // Watch the status while it's waiting.
  const code = payment?.code;
  const pending = payment?.status !== "paid";
  useEffect(() => {
    if (!open || !code || !pending) return;
    const id = setInterval(async () => {
      try {
        const p = await api<DonatePayment>(`/store/donate/${code}`);
        setPayment(p);
        if (p.status === "paid") {
          setChecking(false);
          // The pack lands in the inventory; the app-wide watcher shows the arrival scene.
          void qc.invalidateQueries({ queryKey: ["inventory-packs"] });
          onClose();
          for (const key of [getGetCurrentPlayerQueryKey(), getListMyOrdersQueryKey(), getGetBattlePassQueryKey(), getListStoreItemsQueryKey(), DONATE_CONFIG_KEY]) {
            void qc.invalidateQueries({ queryKey: key });
          }
        }
      } catch { /* try again next tick */ }
    }, auto ? 5000 : 20000);
    return () => clearInterval(id);
  }, [open, code, pending, auto, qc]);

  const copy = async () => {
    if (!payment) return;
    try { await navigator.clipboard.writeText(payment.code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* no clipboard */ }
  };
  const iPaid = async () => {
    if (!payment) return;
    setChecking(true);
    try { setPayment(await api<DonatePayment>(`/store/donate/${payment.code}/check`, "POST")); } catch { /* status poll continues */ }
  };
  const cancel = async () => {
    if (payment) await api(`/store/donate/${payment.code}/cancel`, "POST").catch(() => undefined);
    void qc.invalidateQueries({ queryKey: DONATE_CONFIG_KEY });
    onClose();
  };

  const paid = payment?.status === "paid";
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[94vh] w-[96vw] max-w-md overflow-y-auto p-0" data-testid="donate-dialog">
        <div className="bg-gradient-to-br from-primary/25 via-card to-card px-6 pb-5 pt-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary"><Heart className="h-4 w-4 fill-current" />{tx.pay_title}</div>
          <DialogTitle className="mt-2 font-display text-xl leading-tight">{itemName}</DialogTitle>
          <DialogDescription className="sr-only">{tx.where_money}</DialogDescription>
          {payment && !paid && <div className="mt-3 font-display text-5xl font-black tabular text-primary" data-testid="donate-amount">{payment.amountUah} ₴</div>}
        </div>

        <div className="px-6 pb-6">
          {error ? (
            <div className="mt-5 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">{tx.error}: {error}</div>
          ) : !payment ? (
            <div className="grid h-48 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : paid ? (
            <AnimatePresence>
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 15 }}
                className="relative flex flex-col items-center gap-3 py-8 text-center" data-testid="donate-paid">
                {Array.from({ length: 14 }, (_, i) => (
                  <motion.span key={i} className="absolute top-14 text-xl" initial={{ x: 0, y: 0, opacity: 1 }}
                    animate={{ x: Math.cos((i / 14) * Math.PI * 2) * 130, y: Math.sin((i / 14) * Math.PI * 2) * 90, opacity: 0, rotate: 180 }}
                    transition={{ duration: 1.2, ease: "easeOut" }}>{["💛", "💎", "✨", "🎲"][i % 4]}</motion.span>
                ))}
                <div className="pulse-gold gold-btn grid h-20 w-20 place-items-center rounded-full"><Check className="h-10 w-10" /></div>
                <div className="font-display text-2xl">{tx.paid}</div>
                <p className="text-sm text-muted-foreground">{fill(tx.paid_sub, { item: itemName })}</p>
                <button type="button" onClick={onClose} className="gold-btn mt-2 h-11 rounded-lg px-8 font-bold" data-testid="donate-done">{tx.great}</button>
              </motion.div>
            </AnimatePresence>
          ) : (
            <>
              <div className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tx.code}</div>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 rounded-xl border-2 border-dashed border-primary/60 bg-primary/5 py-3 text-center font-mono text-4xl font-black tracking-[0.25em] text-primary" data-testid="donate-code">{payment.code}</div>
                <button type="button" onClick={copy} className="grid h-14 w-14 place-items-center rounded-xl border border-border hover:bg-muted" title={tx.copy} data-testid="donate-copy">
                  {copied ? <Check className="h-5 w-5 text-[#2FB57A]" /> : <Copy className="h-5 w-5" />}
                </button>
              </div>

              {payment.payUrl && (
                <a href={payment.payUrl} target="_blank" rel="noopener noreferrer" data-testid="donate-open"
                  className="mt-4 flex h-14 items-center justify-center gap-2 rounded-xl bg-black text-lg font-bold text-white shadow-lg ring-1 ring-white/15 transition-transform hover:scale-[1.01] active:scale-[0.98]">
                  <span className="grid h-7 w-7 place-items-center rounded-md bg-white text-sm font-black text-black">m</span>{tx.open_mono}<ExternalLink className="h-4 w-4 opacity-70" />
                </a>
              )}
              <div className="mt-2 text-center text-[11px] text-muted-foreground">{tx.any_card}</div>

              <ol className="mt-5 space-y-3 text-sm">
                {[tx.step1, fill(tx.step2, { code: payment.code }), fill(auto ? tx.step3_auto : tx.step3_manual, { item: itemName })].map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-black text-primary">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-5 flex items-center gap-3 rounded-xl border border-border bg-background/50 p-3" data-testid="donate-status">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
                <div className="flex-1 text-sm">
                  <div className="font-semibold">{checking ? tx.checking : tx.waiting}</div>
                  <div className="text-xs text-muted-foreground">{tx.per_check}</div>
                </div>
                {auto && !checking && (
                  <button type="button" onClick={iPaid} className="rounded-lg border border-primary/50 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/10" data-testid="donate-i-paid">{tx.i_paid}</button>
                )}
              </div>
              <button type="button" onClick={cancel} className="mt-4 w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline" data-testid="donate-cancel">{tx.cancel}</button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

