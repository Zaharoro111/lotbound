import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Church, Flame, Gem, Hourglass, Skull, Sparkles } from "lucide-react";
import { getGetCurrentPlayerQueryKey, useGetCurrentPlayer } from "@workspace/api-client-react";
import { ErrorState, PageHeader } from "@/components/shell";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  TEMPLE_KEY,
  activeEffect,
  offerToTemple,
  useTemple,
  type TempleEffect,
  type TempleOffering,
  type TempleOutcome,
} from "@/lib/temple-api";
import { useTempleT } from "@/lib/temple-i18n";
import { cn } from "@/lib/utils";

const QUICK = [1, 10, 24, 100, 300, 1000];
const REVEAL_DELAY_MS = 1400;

export default function Temple() {
  const { tt } = useTempleT();
  const temple = useTemple();

  if (temple.isLoading) {
    return <div className="mx-auto max-w-6xl px-3 sm:px-6 py-8 space-y-4">
      <Skeleton className="h-24" />
      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-6"><Skeleton className="h-[460px]" /><Skeleton className="h-[460px]" /></div>
    </div>;
  }
  if (temple.isError || !temple.data) {
    return <div className="mx-auto max-w-6xl px-3 sm:px-6 py-8"><ErrorState onRetry={() => temple.refetch()} /></div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-6 py-8 sm:py-10 space-y-6">
      <PageHeader kicker={tt("kicker")} title={tt("title")} sub={tt("sub")} />
      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-6 items-start">
        <div className="space-y-6">
          <Altar gems={temple.data.gems} effect={activeEffect(temple.data.effect)} />
          <Rules />
        </div>
        <OfferingsTable recent={temple.data.recent} mine={temple.data.mine} />
      </div>
    </div>
  );
}

function Altar({ gems, effect }: { gems: number; effect: TempleEffect | null }) {
  const { tt, span, lang } = useTempleT();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: me } = useGetCurrentPlayer();
  const [amount, setAmount] = useState("10");
  const [deciding, setDeciding] = useState(false);
  const [answer, setAnswer] = useState<TempleOffering | null>(null);

  const value = Number(amount);
  const valid = Number.isSafeInteger(value) && value >= 1 && value <= 1_000_000;
  const enough = valid && value <= gems;
  const until = valid ? new Date(Date.now() + value * 3_600_000) : null;

  const offer = useMutation({
    mutationFn: async () => {
      const started = Date.now();
      const result = await offerToTemple(value, crypto.randomUUID());
      // Let the altar spin for a moment so the answer feels like a ritual, not a form submit.
      const wait = REVEAL_DELAY_MS - (Date.now() - started);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      return result;
    },
    onMutate: () => { setDeciding(true); setAnswer(null); },
    onSuccess: (result) => {
      setAnswer(result.offering);
      if (me) queryClient.setQueryData(getGetCurrentPlayerQueryKey(), { ...me, gems: me.gems - result.offering.gems });
      queryClient.invalidateQueries({ queryKey: TEMPLE_KEY });
      queryClient.invalidateQueries({ queryKey: getGetCurrentPlayerQueryKey() });
    },
    onError: (error: Error) => toast({ title: error.message === "Not enough gems" ? tt("not_enough") : error.message, variant: "destructive" }),
    onSettled: () => setDeciding(false),
  });

  const dateFmt = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <section className="rounded-2xl border border-border bg-card/70 p-5 sm:p-6 rise" data-testid="temple-altar">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="text-lg font-bold flex items-center gap-2"><Church className="h-5 w-5 text-primary" />{tt("altar")}</h2>
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground tabular">
          {tt("balance")}: <Gem className="h-4 w-4 text-secondary" /><span className="font-bold text-foreground" data-testid="temple-gems">{gems.toLocaleString()}</span>
        </div>
      </div>

      <EffectStatus effect={effect} span={span} />

      <div className="flex flex-col items-center gap-5 mt-6">
        {answer && !deciding ? <AnswerCard offering={answer} onClose={() => setAnswer(null)} /> : (
          <button
            type="button"
            className="temple-altar relative grid place-items-center h-[188px] w-[188px] shrink-0 rounded-full disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40"
            data-deciding={deciding}
            disabled={!enough || deciding}
            onClick={() => offer.mutate()}
            data-testid="button-temple-offer"
          >
            <span className="temple-altar-ring absolute inset-0 rounded-full" aria-hidden="true" />
            <span className="temple-altar-face relative grid place-items-center h-44 w-44 rounded-full bg-[radial-gradient(circle_at_50%_35%,hsl(42_60%_22%),hsl(230_35%_9%)_70%)] border border-primary/40 text-center px-5">
              <span className="flex flex-col items-center gap-2">
                <Flame className={cn("h-10 w-10 text-primary drop-shadow-[0_0_10px_hsl(42_95%_55%/.8)]", deciding && "animate-pulse")} />
                <span className="text-sm font-extrabold uppercase tracking-wider leading-tight">{deciding ? tt("deciding") : tt("button")}</span>
                {!deciding && valid && <span className="text-xs text-muted-foreground flex items-center gap-1 tabular"><Gem className="h-3.5 w-3.5 text-secondary" />{value.toLocaleString()}</span>}
              </span>
            </span>
          </button>
        )}

        <div className="w-full space-y-3">
          <label className="text-sm font-semibold" htmlFor="temple-amount">{tt("offer_label")}</label>
          <div className="flex gap-2 items-center">
            <Gem className="h-5 w-5 text-secondary shrink-0" />
            <Input
              id="temple-amount"
              type="number"
              inputMode="numeric"
              min={1}
              max={1_000_000}
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              className="tabular text-lg font-bold"
              data-testid="input-temple-amount"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q} type="button" onClick={() => setAmount(String(q))}
                className={cn("px-3 py-1 rounded-full border text-xs font-bold tabular transition-colors",
                  value === q ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
                {q.toLocaleString()}
              </button>
            ))}
          </div>
          {valid && until && (
            <p className="text-sm text-muted-foreground flex items-center gap-1.5">
              <Hourglass className="h-4 w-4 text-primary" />
              {tt("duration", { h: span(value * 3_600_000) })} · {tt("until", { date: dateFmt.format(until) })}
            </p>
          )}
          {valid && !enough && <p className="text-sm text-destructive">{tt("not_enough")}</p>}
          {effect && <p className="text-xs text-muted-foreground">{tt("replace_warn")}</p>}
        </div>
      </div>
    </section>
  );
}

function EffectStatus({ effect, span }: { effect: TempleEffect | null; span: (ms: number) => string }) {
  const { tt } = useTempleT();
  if (!effect) {
    return <div className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">{tt("none_active")}</div>;
  }
  const blessed = effect.kind === "blessing";
  return (
    <div className={cn("rounded-xl border px-4 py-3 flex items-center gap-3",
      blessed ? "border-primary/50 bg-primary/10" : "border-fuchsia-500/50 bg-fuchsia-500/10")} data-testid="temple-effect">
      {blessed ? <Sparkles className="h-6 w-6 text-primary shrink-0" /> : <Skull className="h-6 w-6 text-fuchsia-400 shrink-0" />}
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-bold">{tt("active_now")}</div>
        <div className={cn("font-bold", blessed ? "text-primary" : "text-fuchsia-300")}>{blessed ? tt("blessing") : tt("curse")}</div>
        <div className="text-xs text-muted-foreground">{blessed ? tt("blessing_desc") : tt("curse_desc")} · {tt("left")} {span(Date.parse(effect.until) - Date.now())}</div>
      </div>
    </div>
  );
}

function AnswerCard({ offering, onClose }: { offering: TempleOffering; onClose: () => void }) {
  const { tt, span } = useTempleT();
  const blessed = offering.outcome === "blessing";
  return (
    <div className={cn("temple-reveal w-full rounded-2xl border-2 p-6 text-center",
      blessed ? "border-primary bg-[radial-gradient(circle_at_50%_0%,hsl(42_95%_55%/.25),transparent_70%)]"
        : "border-fuchsia-500 bg-[radial-gradient(circle_at_50%_0%,hsl(300_80%_50%/.22),transparent_70%)]")}
      data-testid="temple-answer" data-outcome={offering.outcome}>
      {blessed
        ? <Sparkles className="h-14 w-14 mx-auto text-primary drop-shadow-[0_0_14px_hsl(42_95%_55%/.9)]" />
        : <Skull className="h-14 w-14 mx-auto text-fuchsia-400 drop-shadow-[0_0_14px_hsl(300_80%_55%/.9)]" />}
      <div className={cn("mt-3 text-2xl font-extrabold", blessed ? "text-primary" : "text-fuchsia-300")}>
        {blessed ? tt("blessing") : tt("curse")}
      </div>
      <div className="mt-1 text-sm">{blessed ? tt("blessing_desc") : tt("curse_desc")}</div>
      <div className="mt-2 text-sm text-muted-foreground">{tt("duration", { h: span(offering.hours * 3_600_000) })}</div>
      <button type="button" onClick={onClose} className="mt-4 px-5 py-2 rounded-lg border border-border bg-card font-semibold text-sm hover:bg-muted" data-testid="button-temple-ok">
        {tt("ok")}
      </button>
    </div>
  );
}

function Rules() {
  const { tt } = useTempleT();
  return (
    <section className="rounded-2xl border border-border bg-card/50 p-5 text-sm space-y-2 rise">
      <h3 className="font-bold mb-1">{tt("rules_title")}</h3>
      <p className="flex gap-2"><Hourglass className="h-4 w-4 mt-0.5 text-primary shrink-0" />{tt("rule_1")}</p>
      <p className="flex gap-2"><Flame className="h-4 w-4 mt-0.5 text-primary shrink-0" />{tt("rule_2")}</p>
      <p className="flex gap-2"><Sparkles className="h-4 w-4 mt-0.5 text-primary shrink-0" />{tt("rule_3")}</p>
      <p className="flex gap-2"><Church className="h-4 w-4 mt-0.5 text-primary shrink-0" />{tt("rule_4")}</p>
    </section>
  );
}

function OfferingsTable({ recent, mine }: { recent: TempleOffering[]; mine: TempleOffering[] }) {
  const { tt, span, ago } = useTempleT();
  const [tab, setTab] = useState<"all" | "mine">("all");
  const rows = tab === "all" ? recent : mine;
  return (
    <section className="rounded-2xl border border-border bg-card/70 p-5 sm:p-6 rise" data-testid="temple-table">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold">{tt("table_title")}</h2>
        <div className="flex rounded-lg border border-border p-0.5 text-sm">
          {(["all", "mine"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={cn("px-3 py-1 rounded-md font-semibold", tab === k ? "bg-muted text-foreground" : "text-muted-foreground")}>
              {k === "all" ? tt("tab_all") : tt("tab_mine")}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground py-8 text-center">{tt("empty")}</p> : (
        <div className="overflow-x-auto -mx-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-muted-foreground text-start">
                <th className="px-2 py-2 text-start font-bold">{tt("col_player")}</th>
                <th className="px-2 py-2 text-end font-bold">{tt("col_gift")}</th>
                <th className="px-2 py-2 text-start font-bold">{tt("col_result")}</th>
                <th className="px-2 py-2 text-end font-bold">{tt("col_time")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-t border-border/60">
                  <td className="px-2 py-2.5">
                    <div className="font-semibold truncate max-w-[10rem]">{o.username}</div>
                    <div className="text-[11px] text-muted-foreground">{ago(o.createdAt)}</div>
                  </td>
                  <td className="px-2 py-2.5 text-end tabular font-bold whitespace-nowrap"><Gem className="inline h-3.5 w-3.5 text-secondary me-1" />{o.gems.toLocaleString()}</td>
                  <td className="px-2 py-2.5"><OutcomeBadge outcome={o.outcome} /></td>
                  <td className="px-2 py-2.5 text-end tabular text-muted-foreground whitespace-nowrap">{span(o.hours * 3_600_000)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function OutcomeBadge({ outcome }: { outcome: TempleOutcome }) {
  const { tt } = useTempleT();
  const blessed = outcome === "blessing";
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap",
      blessed ? "bg-primary/15 text-primary" : "bg-fuchsia-500/15 text-fuchsia-300")}>
      {blessed ? <Sparkles className="h-3 w-3" /> : <Skull className="h-3 w-3" />}
      {blessed ? "+15%" : "−15%"}
      <span className="hidden sm:inline font-semibold opacity-80">{blessed ? tt("blessing") : tt("curse")}</span>
    </span>
  );
}
