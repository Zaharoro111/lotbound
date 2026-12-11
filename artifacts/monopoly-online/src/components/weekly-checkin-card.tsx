import { useQueryClient } from "@tanstack/react-query";
import { Check, Gem } from "lucide-react";
import {
  getGetCurrentPlayerQueryKey,
  getGetWeeklyCheckinQueryKey,
  useClaimWeeklyCheckin,
  useGetWeeklyCheckin,
  type PlayerProfile,
} from "@workspace/api-client-react";
import { ErrorState } from "@/components/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { errMsg } from "@/components/shell";
import { cn } from "@/lib/utils";

const DAY_LABELS = [
  "weekday_mon",
  "weekday_tue",
  "weekday_wed",
  "weekday_thu",
  "weekday_fri",
  "weekday_sat",
  "weekday_sun",
] as const;

export function WeeklyCheckinCard() {
  const { t, fmt } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const status = useGetWeeklyCheckin({ query: { refetchInterval: 60_000 } });
  const claim = useClaimWeeklyCheckin({
    mutation: {
      onSuccess: (result) => {
        queryClient.setQueryData(getGetWeeklyCheckinQueryKey(), result.state);
        queryClient.setQueryData<PlayerProfile | undefined>(
          getGetCurrentPlayerQueryKey(),
          (current) => current ? { ...current, gems: result.state.gemsBalance } : current,
        );
        toast({
          title: t(result.awardedGems > 0 ? "weekly_checkin_received" : "weekly_checkin_already_claimed"),
          description: result.awardedGems > 0 ? `+${fmt(result.awardedGems)} ${t("gems")}` : undefined,
        });
      },
      onError: (error) => toast({ title: errMsg(error), variant: "destructive" }),
    },
  });

  if (status.isLoading) {
    return <Skeleton className="mt-5 h-36 w-full rounded-xl" />;
  }
  if (status.isError || !status.data) {
    return <div className="mt-5"><ErrorState onRetry={() => status.refetch()} /></div>;
  }

  const data = status.data;
  const today = data.days.find((day) => day.dayIndex === data.currentDayIndex);
  const canClaim = !!today && !today.claimed && today.date === data.todayDate;

  return (
    <section className="panel mt-5 rounded-xl p-4 md:p-5" data-testid="card-weekly-checkin">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg">{t("weekly_checkin_title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("weekly_checkin_subtitle")}</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1.5 text-xs font-semibold text-secondary">
          <Gem className="h-3.5 w-3.5" />
          {t("weekly_checkin_total")}: {fmt(data.claimedGems)} / {fmt(data.totalWeekGems)}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {data.days.map((day) => {
          const isToday = day.dayIndex === data.currentDayIndex;
          const isFuture = day.date > data.todayDate;
          return (
            <div
              key={day.date}
              className={cn(
                "min-w-0 rounded-lg border px-2 py-2.5 text-center",
                day.claimed
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : isToday
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-background/30",
              )}
              data-testid={`weekly-checkin-day-${day.dayIndex}`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                {t(DAY_LABELS[day.dayIndex] ?? "weekday_mon")}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{Number(day.date.slice(-2))}</div>
              <div className={cn("mt-1 flex items-center justify-center gap-1 text-xs font-bold", day.claimed ? "text-emerald-400" : "text-secondary")}>
                {day.claimed ? <Check className="h-3.5 w-3.5" /> : <Gem className="h-3.5 w-3.5" />}
                {fmt(day.rewardGems)}
              </div>
              {isFuture && <div className="mt-1 text-[10px] text-muted-foreground">{t("weekly_checkin_waiting")}</div>}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {fmt(data.claimedGems)} / {fmt(data.totalWeekGems)} {t("gems")}
        </div>
        {canClaim ? (
          <button
            type="button"
            onClick={() => claim.mutate()}
            disabled={claim.isPending}
            className="gold-btn h-10 rounded-md px-4 text-sm font-bold disabled:opacity-50"
            data-testid="button-claim-weekly-reward"
          >
            {t("weekly_checkin_claim")} · +{fmt(today.rewardGems)} <Gem className="ms-1 inline h-4 w-4" />
          </button>
        ) : today?.claimed ? (
          <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-400">
            <Check className="h-4 w-4" />{t("weekly_checkin_claimed")}
          </span>
        ) : null}
      </div>
    </section>
  );
}
