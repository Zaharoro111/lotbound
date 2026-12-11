import { motion } from "framer-motion";
import { Crown, Lock, Medal, Trophy, Check, Award } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetLeaderboard, useGetCurrentPlayer, useUpdateCurrentPlayer, getGetCurrentPlayerQueryKey, getGetLeaderboardQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { Avatar, ErrorState, PageHeader, errMsg } from "@/components/shell";
import { cn } from "@/lib/utils";

const RARITY: Record<string, { c: string; bg: string }> = {
  common: { c: "#788FA6", bg: "rgba(120,143,166,.12)" },
  rare: { c: "#4D9FEC", bg: "rgba(77,159,236,.12)" },
  epic: { c: "#B57FE0", bg: "rgba(181,127,224,.12)" },
  legendary: { c: "#F5C518", bg: "rgba(245,197,24,.12)" },
};

export default function Leaderboard() {
  const { t, title, fmt } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const lb = useGetLeaderboard({ query: { queryKey: getGetLeaderboardQueryKey(), refetchInterval: 30000 } });
  const { data: me } = useGetCurrentPlayer();
  const update = useUpdateCurrentPlayer({
    mutation: {
      onSuccess: (p) => { qc.setQueryData(getGetCurrentPlayerQueryKey(), p); toast({ title: t("equipped") }); },
      onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
    },
  });

  const top = lb.data?.weeklyTop ?? [];
  const podium = [top[1], top[0], top[2]];

  return (
    <div className="mx-auto max-w-[1300px] px-3 sm:px-6 py-10">
      <PageHeader kicker={t("nav_leaderboard")} title={t("lb_title")} sub={t("lb_sub")} />
      {lb.isLoading ? <Skeleton className="h-[400px]" /> : lb.isError ? <ErrorState onRetry={() => lb.refetch()} /> : (
        <>
          <div className="grid grid-cols-3 gap-3 items-end max-w-3xl mx-auto mb-10">
            {podium.map((p, i) => p ? (
              <motion.div key={p.playerId} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.12 }} className="flex flex-col items-center">
                <Avatar name={p.username} vip={p.isVip} size={i === 1 ? 64 : 48} avatar={p.equippedAvatar} frame={p.equippedAvatarFrame} effect={p.equippedAvatarEffect} color={i === 1 ? "linear-gradient(135deg,#FFD84A,#D9A90C)" : undefined} />
                <div className="font-bold mt-2 text-sm truncate max-w-full">{p.username}</div>
                <div className="text-[11px] text-secondary">{title(p.activeTitle)}</div>
                <div className={cn("w-full mt-3 rounded-t-lg border border-b-0 border-border grid place-items-center font-display",
                  i === 1 ? "h-32 bg-gradient-to-b from-primary/25 to-transparent text-primary text-4xl" : i === 0 ? "h-24 bg-muted/40 text-3xl" : "h-16 bg-muted/30 text-2xl")}>
                  {p.rank}
                </div>
                <div className="text-xs font-mono text-muted-foreground mt-1">{fmt(p.rating)}</div>
              </motion.div>
            ) : <div key={i} />)}
          </div>

          <div className="panel overflow-x-auto">
            <table className="w-full text-sm min-w-[620px]">
              <thead><tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <th className="p-3 text-start w-12">{t("rank")}</th><th className="p-3 text-start">{t("player")}</th><th className="p-3 text-end">{t("rating")}</th>
                <th className="p-3 text-end">{t("wins")}</th><th className="p-3 text-end">{t("games")}</th><th className="p-3 text-end">{t("trophies")}</th>
              </tr></thead>
              <tbody>
                {top.map((p) => (
                  <tr key={p.playerId} data-testid={`row-leader-${p.playerId}`} className={cn("border-b border-border/50 hover:bg-muted/40 transition-colors", me?.id === p.playerId && "bg-primary/5")}>
                    <td className="p-3 font-display">{p.rank <= 3 ? <Medal className={cn("h-5 w-5", p.rank === 1 ? "text-primary" : p.rank === 2 ? "text-[#C9D4E4]" : "text-[#C98A4B]")} /> : p.rank}</td>
                    <td className="p-3"><div className="flex items-center gap-3"><Avatar name={p.username} vip={p.isVip} size={30} avatar={p.equippedAvatar} frame={p.equippedAvatarFrame} effect={p.equippedAvatarEffect} />
                      <div><div className="font-bold flex items-center gap-1">{p.username}{p.isVip && <Crown className="h-3.5 w-3.5 text-primary" />}</div><div className="text-[11px] text-secondary">{title(p.activeTitle)}</div></div></div></td>
                    <td className="p-3 text-end font-mono text-primary tabular">{fmt(p.rating)}</td>
                    <td className="p-3 text-end tabular">{p.wins}</td>
                    <td className="p-3 text-end tabular text-muted-foreground">{p.gamesPlayed}</td>
                    <td className="p-3 text-end"><span className="inline-flex items-center gap-1 tabular"><Trophy className="h-3.5 w-3.5 text-primary" />{p.trophies}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-14">
            <h2 className="text-2xl flex items-center gap-2"><Award className="h-6 w-6 text-primary" />{t("titles_title")}</h2>
            <p className="text-muted-foreground mt-1 mb-6">{t("titles_sub")}</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {lb.data?.titles.map((ti, i) => {
                const r = RARITY[ti.rarity] ?? RARITY.common;
                const eq = me?.activeTitle === ti.key;
                return (
                  <motion.div key={ti.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                    className={cn("rounded-lg border p-4 relative overflow-hidden", ti.unlocked ? "bg-card" : "bg-card/40")}
                    style={{ borderColor: ti.unlocked ? r.c + "66" : undefined }} data-testid={`card-title-${ti.key}`}>
                    <div className="absolute -end-6 -top-6 h-20 w-20 rounded-full" style={{ background: r.bg }} />
                    <div className="text-[10px] uppercase tracking-[0.2em] font-bold" style={{ color: r.c }}>{t(`rarity_${ti.rarity}` as "rarity_common")}</div>
                    <div className={cn("font-display text-lg mt-1", !ti.unlocked && "text-muted-foreground")}>{title(ti.key)}</div>
                    <div className="text-xs text-muted-foreground mt-2 flex gap-3">
                      <span>{t("req_rating")} {fmt(ti.minRating)}+</span><span>{t("req_wins")} {ti.minWins}+</span>
                    </div>
                    <div className="mt-4">
                      {!ti.unlocked ? <span className="text-xs flex items-center gap-1 text-muted-foreground"><Lock className="h-3.5 w-3.5" />{t("locked")}</span> :
                        eq ? <span className="text-xs flex items-center gap-1 text-primary font-bold"><Check className="h-3.5 w-3.5" />{t("equipped")}</span> :
                          <button onClick={() => update.mutate({ data: { activeTitle: ti.key } })} disabled={update.isPending}
                            className="h-8 px-3 rounded-md border text-xs font-bold hover:bg-muted" style={{ borderColor: r.c, color: r.c }} data-testid={`button-equip-title-${ti.key}`}>{t("equip")}</button>}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
