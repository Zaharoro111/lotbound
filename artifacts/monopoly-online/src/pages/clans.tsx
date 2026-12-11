import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Medal, Search, Shield, ShieldPlus, Swords, UserPlus, Users, X } from "lucide-react";
import {
  getGetClanTournamentQueryKey,
  getGetMyClanQueryKey,
  getListClanInvitesQueryKey,
  getListClansQueryKey,
  useCreateClan,
  useDisbandClan,
  useGetClanTournament,
  useGetMyClan,
  useInviteToClan,
  useJoinClan,
  useLeaveClan,
  useListClans,
  useRemoveClanMember,
  useRespondToClanInvite,
  useUpdateClanMemberRole,
} from "@workspace/api-client-react";
import { ErrorState, PageHeader, errMsg } from "@/components/shell";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import type { TKey } from "@/lib/i18n";

export default function Clans() {
  const { t, fmt } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [description, setDescription] = useState("");
  const [inviteName, setInviteName] = useState("");

  const home = useGetMyClan();
  const directory = useListClans(search.trim() ? { query: search.trim() } : undefined);
  const tournament = useGetClanTournament();
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: getGetMyClanQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListClanInvitesQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListClansQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getGetClanTournamentQueryKey() }),
  ]);
  const onError = (error: unknown) => toast({ title: errMsg(error), variant: "destructive" });
  const onUpdate = () => { void refresh(); };

  const createClan = useCreateClan({ mutation: {
    onSuccess: () => { setName(""); setTag(""); setDescription(""); onUpdate(); toast({ title: t("clans_created") }); },
    onError,
  } });
  const joinClan = useJoinClan({ mutation: { onSuccess: () => { onUpdate(); toast({ title: t("clans_joined") }); }, onError } });
  const leaveClan = useLeaveClan({ mutation: { onSuccess: onUpdate, onError } });
  const disbandClan = useDisbandClan({ mutation: { onSuccess: onUpdate, onError } });
  const inviteToClan = useInviteToClan({ mutation: {
    onSuccess: () => { setInviteName(""); onUpdate(); toast({ title: t("clans_invite_sent") }); },
    onError,
  } });
  const respond = useRespondToClanInvite({ mutation: { onSuccess: onUpdate, onError } });
  const updateRole = useUpdateClanMemberRole({ mutation: { onSuccess: onUpdate, onError } });
  const removeMember = useRemoveClanMember({ mutation: { onSuccess: onUpdate, onError } });

  const clan = home.data?.clan ?? null;
  const canInvite = clan?.myRole === "leader" || clan?.myRole === "officer";
  const roleLabel = (role: string) => t(`clans_role_${role}` as TKey);

  if (home.isLoading) {
    return <div className="mx-auto max-w-6xl space-y-4 px-3 py-8 sm:px-6"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;
  }
  if (home.isError || !home.data) {
    return <div className="mx-auto max-w-6xl px-3 py-8 sm:px-6"><ErrorState onRetry={() => home.refetch()} /></div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-6">
      <PageHeader kicker={t("nav_clans")} title={t("clans_title")} sub={t("clans_subtitle")} />

      {home.data.invites.length > 0 && (
        <section className="panel mb-6 rounded-xl p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg"><UserPlus className="h-5 w-5 text-secondary" />{t("clans_pending")}</h2>
          <div className="space-y-2">
            {home.data.invites.map((invite) => (
              <div key={invite.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3" data-testid={`clan-invite-${invite.id}`}>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">[{invite.clanTag}] {invite.clanName}</div>
                  <div className="text-xs text-muted-foreground">{invite.inviterUsername}</div>
                </div>
                <button onClick={() => respond.mutate({ inviteId: invite.id, data: { accept: true } })} disabled={respond.isPending || !!clan}
                  className="gold-btn h-9 rounded-md px-3 text-sm font-bold disabled:opacity-50">{t("clans_accept")}</button>
                <button onClick={() => respond.mutate({ inviteId: invite.id, data: { accept: false } })} disabled={respond.isPending}
                  className="h-9 rounded-md border border-border px-3 text-sm">{t("clans_decline")}</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {clan ? (
        <section className="panel mb-6 rounded-xl p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Shield className="h-6 w-6" /></div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl">{clan.name}</h2>
                  <span className="rounded bg-secondary/15 px-2 py-1 text-xs font-bold text-secondary">[{clan.tag}]</span>
                  <span className="rounded bg-muted px-2 py-1 text-xs">{roleLabel(clan.myRole)}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{clan.description || t("clans_no_clan")}</p>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" />{clan.memberCount}/25 {t("clans_members")}</div>
              </div>
            </div>
            {clan.myRole === "leader" ? (
              <button onClick={() => window.confirm(t("clans_confirm_disband")) && disbandClan.mutate({ clanId: clan.id })}
                disabled={disbandClan.isPending} className="h-9 rounded-md border border-destructive/40 px-3 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50">
                {t("clans_disband")}
              </button>
            ) : (
              <button onClick={() => leaveClan.mutate()} disabled={leaveClan.isPending} className="h-9 rounded-md border border-border px-3 text-sm disabled:opacity-50">
                {t("clans_leave")}
              </button>
            )}
          </div>

          {canInvite && (
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Input value={inviteName} onChange={(event) => setInviteName(event.target.value)} placeholder={t("clans_invite_hint")} maxLength={24} data-testid="input-clan-invite" />
              <button onClick={() => inviteToClan.mutate({ clanId: clan.id, data: { username: inviteName.trim() } })}
                disabled={inviteToClan.isPending || inviteName.trim().length < 2}
                className="gold-btn h-10 shrink-0 rounded-md px-4 text-sm font-bold disabled:opacity-50">
                <UserPlus className="me-1.5 inline h-4 w-4" />{t("clans_invite_send")}
              </button>
            </div>
          )}

          <div className="mt-5">
            <h3 className="mb-2 flex items-center gap-2 font-semibold"><Users className="h-4 w-4 text-secondary" />{t("clans_members")}</h3>
            <div className="divide-y divide-border rounded-lg border border-border">
              {home.data.members.map((member) => (
                <div key={member.playerId} className="flex flex-wrap items-center gap-2 p-3" data-testid={`clan-member-${member.playerId}`}>
                  <div className="min-w-0 flex-1 truncate font-semibold">{member.username}</div>
                  <span className="rounded bg-muted px-2 py-1 text-xs">{roleLabel(member.role)}</span>
                  {clan.myRole === "leader" && member.role !== "leader" && (
                    <>
                      <button onClick={() => updateRole.mutate({ clanId: clan.id, playerId: member.playerId, data: { role: member.role === "officer" ? "member" : "officer" } })}
                        disabled={updateRole.isPending} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-50">
                        {member.role === "officer" ? t("clans_demote") : t("clans_promote")}
                      </button>
                      <button aria-label={t("clans_remove")} onClick={() => removeMember.mutate({ clanId: clan.id, playerId: member.playerId })}
                        disabled={removeMember.isPending} className="rounded p-1.5 text-destructive hover:bg-destructive/10 disabled:opacity-50">
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="panel rounded-xl p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg"><ShieldPlus className="h-5 w-5 text-primary" />{t("clans_create")}</h2>
            <div className="space-y-3">
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("clans_name")} maxLength={24} data-testid="input-clan-name" />
              <Input value={tag} onChange={(event) => setTag(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))} placeholder={t("clans_tag")} maxLength={5} data-testid="input-clan-tag" />
              <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t("clans_description")} maxLength={140} data-testid="input-clan-description" />
              <button onClick={() => createClan.mutate({ data: { name: name.trim(), tag: tag.trim(), description: description.trim() } })}
                disabled={createClan.isPending || name.trim().length < 3 || tag.trim().length < 2}
                className="gold-btn h-10 w-full rounded-md font-bold disabled:opacity-50" data-testid="button-create-clan">
                {t("clans_create")}
              </button>
            </div>
          </section>

          <section className="panel rounded-xl p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2 font-display text-lg"><Search className="h-5 w-5 text-secondary" />{t("clans_directory")}</div>
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("clans_search")} maxLength={40} className="mb-3" />
            {directory.isLoading ? <Skeleton className="h-32 w-full" /> : directory.isError ? <ErrorState onRetry={() => directory.refetch()} /> : (
              <div className="space-y-2">
                {!directory.data?.clans.length && <p className="py-4 text-center text-sm text-muted-foreground">{t("clans_empty")}</p>}
                {directory.data?.clans.map((entry) => (
                  <div key={entry.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-semibold">{entry.name}<span className="text-xs text-secondary">[{entry.tag}]</span></div>
                      <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{entry.description}</div>
                      <div className="mt-1 text-[11px] text-muted-foreground">{entry.memberCount}/25 {t("clans_members")}</div>
                    </div>
                    <button onClick={() => joinClan.mutate({ clanId: entry.id })} disabled={entry.isMember || !!clan || entry.memberCount >= 25 || joinClan.isPending}
                      className={cn("h-9 rounded-md border px-3 text-sm font-semibold disabled:opacity-40", entry.isMember ? "border-secondary/40 text-secondary" : "border-border hover:bg-muted")}>
                      {entry.isMember ? <><BadgeCheck className="me-1 inline h-4 w-4" />{t("clans_members")}</> : t("clans_join")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="panel mt-6 rounded-xl p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-xl"><Swords className="h-5 w-5 text-primary" />{t("clans_tournament")}</h2>
          {tournament.data && <span className="text-xs text-muted-foreground">{t("clans_week_label")}: {tournament.data.weekStartDate} – {tournament.data.weekEndDate}</span>}
        </div>
        <p className="mb-4 text-sm text-muted-foreground">{t("clans_tournament_rules")}</p>
        {tournament.isLoading ? <Skeleton className="h-36 w-full" /> : tournament.isError ? <ErrorState onRetry={() => tournament.refetch()} /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead><tr className="border-b border-border text-start text-xs uppercase text-muted-foreground">
                  <th className="p-2 text-start">{t("clans_place")}</th><th className="p-2 text-start">{t("clans_name")}</th><th className="p-2 text-end">{t("clans_members")}</th><th className="p-2 text-end">{t("clans_points")}</th>
                </tr></thead>
                <tbody>
                  {tournament.data?.standings.map((entry) => (
                    <tr key={entry.clanId} className="border-b border-border/60 last:border-0">
                      <td className="p-2 font-mono text-primary">#{entry.place}</td>
                      <td className="p-2 font-semibold">[{entry.tag}] {entry.name}</td>
                      <td className="p-2 text-end tabular">{entry.memberCount}</td>
                      <td className="p-2 text-end font-mono font-bold text-secondary">{fmt(entry.points)}</td>
                    </tr>
                  ))}
                  {!tournament.data?.standings.length && <tr><td colSpan={4} className="p-6 text-center text-sm text-muted-foreground">{t("clans_empty")}</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="mt-4 border-t border-border pt-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Medal className="h-4 w-4 text-secondary" />{t("clans_awards")}</h3>
              {!tournament.data?.previousWeekAwards.length ? <p className="text-xs text-muted-foreground">{t("clans_empty")}</p> : (
                <div className="flex flex-wrap gap-2">
                  {tournament.data.previousWeekAwards.map((award) => (
                    <span key={`${award.weekStartDate}-${award.clanId}`} className="rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1 text-xs">
                      #{award.place} [{award.clanName}] · {award.itemName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
