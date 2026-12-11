import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Crown, Gem, Lock, Ticket, Trophy } from "lucide-react";
import { Link } from "wouter";
import { getGetBattlePassQueryKey, getGetCurrentPlayerQueryKey, useGetBattlePass } from "@workspace/api-client-react";
import { ErrorState, PageHeader } from "@/components/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n-context";
import type { TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function BattlePass() {
  const { t, fmt } = useI18n();
  const queryClient = useQueryClient();
  const pass = useGetBattlePass({ query: { queryKey: getGetBattlePassQueryKey() } });
  useEffect(() => {
    if (pass.data) queryClient.setQueryData(getGetCurrentPlayerQueryKey(), pass.data.player);
  }, [pass.data, queryClient]);

  if (pass.isLoading) {
    return <div className="mx-auto max-w-6xl px-3 sm:px-6 py-8 space-y-4">
      <Skeleton className="h-24" />
      <Skeleton className="h-36" />
      <Skeleton className="h-96" />
    </div>;
  }
  if (pass.isError || !pass.data) {
    return <div className="mx-auto max-w-6xl px-3 sm:px-6 py-8"><ErrorState onRetry={() => pass.refetch()} /></div>;
  }

  const data = pass.data;
  const progressPercent = data.currentTier >= data.maxTier
    ? 100
    : Math.min(100, (data.currentXp / data.xpPerTier) * 100);

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-6 py-8 sm:py-10 space-y-6">
      <PageHeader
        kicker={t("bp_season")}
        title={t("bp_title")}
        sub={t("bp_subtitle")}
        right={data.premium
          ? <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-bold text-primary"><Crown className="h-4 w-4" />{t("bp_premium_active")}</span>
          : <Link href="/store" className="gold-btn inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold"><Ticket className="h-4 w-4" />{t("bp_get_premium")}</Link>}
      />

      <section className="panel overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{t("bp_progress")}</div>
            <div className="mt-1 font-display text-2xl">{t("bp_level")} {data.currentTier} <span className="text-muted-foreground">/ {data.maxTier}</span></div>
          </div>
          <div className="text-sm tabular text-muted-foreground">
            {data.currentTier >= data.maxTier ? t("bp_max_level") : `${fmt(data.currentXp)} / ${fmt(data.xpPerTier)} ${t("bp_xp_to_next")}`}
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-to-r from-secondary to-primary transition-[width] duration-500" style={{ width: `${progressPercent}%` }} />
        </div>
      </section>

      <section className="panel rounded-xl p-4 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl">{t("bp_tasks_title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("bp_tasks_subtitle")}</p>
          </div>
          <span className="text-xs text-muted-foreground">{t("bp_week_start")}: {data.weekStartDate}</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.tasks.map((task) => {
            const completed = task.progress >= task.target;
            const taskTitleKey = `bp_task_${task.key}` as TKey;
            return (
              <article key={task.key} className="rounded-lg border border-border bg-card/70 p-4" data-testid={`battle-pass-task-${task.key}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{t(taskTitleKey)}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{t("bp_task_reward")}: +{task.rewardXp} XP</p>
                  </div>
                  {completed ? <Check className="h-5 w-5 shrink-0 text-emerald-400" /> : <Trophy className="h-5 w-5 shrink-0 text-secondary" />}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full transition-[width] duration-300", completed ? "bg-emerald-400" : "bg-secondary")} style={{ width: `${Math.min(100, (task.progress / task.target) * 100)}%` }} />
                  </div>
                  <span className="min-w-12 text-right text-xs tabular text-muted-foreground">{task.progress}/{task.target}</span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel rounded-xl p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-xl">{t("bp_tracks_title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("bp_tracks_subtitle")}</p>
        </div>
        <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-1 pb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3">
          <span>{t("bp_level_short")}</span>
          <span className="flex items-center gap-1"><Gem className="h-3.5 w-3.5 text-secondary" />{t("bp_free_track")}</span>
          <span className="flex items-center gap-1"><Crown className="h-3.5 w-3.5 text-primary" />{t("bp_premium_track")}</span>
        </div>
        <div className="space-y-2">
          {data.tiers.map((tier) => {
            const unlocked = tier.tier <= data.currentTier;
            const current = tier.tier === data.currentTier;
            const freeHasReward = tier.freeRewardGems > 0 || !!tier.freeRewardItemName;
            const premiumHasReward = tier.premiumRewardGems > 0 || !!tier.premiumRewardItemName;
            return (
              <div key={tier.tier} className={cn(
                "grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 rounded-lg border p-2 sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3 sm:p-3",
                current ? "border-primary/50 bg-primary/5" : "border-border bg-card/50",
              )} data-testid={`battle-pass-tier-${tier.tier}`}>
                <div className={cn("grid place-items-center self-stretch rounded-md text-sm font-bold tabular", unlocked ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                  {tier.tier}
                </div>
                <RewardCell
                  unlocked={unlocked}
                  gems={tier.freeRewardGems}
                  itemName={tier.freeRewardItemName}
                  emptyLabel={t("bp_start_reward")}
                  fmt={fmt}
                  t={t}
                />
                <RewardCell
                  unlocked={unlocked && data.premium}
                  locked={!data.premium}
                  gems={tier.premiumRewardGems}
                  itemName={tier.premiumRewardItemName}
                  emptyLabel={t("bp_start_reward")}
                  fmt={fmt}
                  t={t}
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function RewardCell({
  unlocked,
  locked = false,
  gems,
  itemName,
  emptyLabel,
  fmt,
  t,
}: {
  unlocked: boolean;
  locked?: boolean;
  gems: number;
  itemName: string | null;
  emptyLabel: string;
  fmt: (value: number) => string;
  t: (key: TKey) => string;
}) {
  return (
    <div className={cn("flex min-h-12 items-center gap-2 rounded-md border px-2 py-2 text-[11px] sm:text-sm", unlocked ? "border-emerald-500/20 bg-emerald-500/5" : "border-border bg-background/40")}>
      {unlocked ? <Check className="h-4 w-4 shrink-0 text-emerald-400" /> : locked ? <Lock className="h-4 w-4 shrink-0 text-muted-foreground" /> : <Ticket className="h-4 w-4 shrink-0 text-muted-foreground" />}
      <span className="min-w-0 flex-1 leading-snug">
        {gems > 0 && <span className="block font-semibold">{fmt(gems)} {t("gems")}</span>}
        {itemName && <span className="block truncate text-muted-foreground">{itemName}</span>}
        {!gems && !itemName && <span className="text-muted-foreground">{emptyLabel}</span>}
      </span>
    </div>
  );
}
