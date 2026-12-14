import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  Ban, Clock, Crown, DoorClosed, ExternalLink, Globe, MicOff, Pencil, RotateCcw, Search, Shield, Trash2, UserX, Users,
} from "lucide-react";
import {
  useModeratePlayer, getGetAdminSummaryQueryKey, getListAdminPlayersQueryKey, getListAuditLogsQueryKey, getListRoomsQueryKey,
  type UserRole,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import type { TKey } from "@/lib/i18n";
import { useAdminT } from "@/lib/admin-i18n";
import {
  adminFetch, adminKeys, type DirectoryFilter, type DirectoryPlayer, type DirectorySort, type PlayerDetails,
} from "@/lib/admin-api";
import { Avatar, errMsg } from "@/components/shell";
import { PlayerInventory } from "@/components/admin/player-inventory";
import { cn } from "@/lib/utils";

const FILTERS: DirectoryFilter[] = ["all", "online", "inactive", "banned", "muted", "vip", "staff"];
const SORTS: DirectorySort[] = ["last_seen", "rating", "created", "games", "name"];

/** Admin › Players: searchable, filterable list with "last seen" and a manage window per player. */
export function PlayerDirectory({ isAdmin }: { isAdmin: boolean }) {
  const { t, fmt } = useI18n();
  const { at, ago } = useAdminT();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<DirectoryFilter>("all");
  const [sort, setSort] = useState<DirectorySort>("last_seen");
  const [days, setDays] = useState(30);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const params = { search: debounced, filter, sort, days };
  const list = useQuery({
    queryKey: adminKeys.directory(params),
    queryFn: () => {
      const q = new URLSearchParams({ filter, sort, days: String(days) });
      if (debounced) q.set("search", debounced);
      return adminFetch<{ total: number; players: DirectoryPlayer[] }>(`/admin/directory?${q}`);
    },
    refetchInterval: 30_000,
  });

  return (
    <>
      <div className="flex flex-wrap items-end gap-3 mb-3">
        <div className="relative w-full sm:w-64">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="ps-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("search_players")} data-testid="input-search-players" />
        </div>
        <div>
          <Label className="text-xs">{at("sort_by")}</Label>
          <Select value={sort} onValueChange={(v) => setSort(v as DirectorySort)}>
            <SelectTrigger className="mt-1 w-44" data-testid="select-player-sort"><SelectValue /></SelectTrigger>
            <SelectContent>{SORTS.map((s) => <SelectItem key={s} value={s}>{at(`sort_${s}`)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {filter === "inactive" && (
          <div>
            <Label className="text-xs">{at("inactive_days")}</Label>
            <Input type="number" min={1} max={365} className="mt-1 w-28 font-mono" value={days} onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))} data-testid="input-inactive-days" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn("h-8 px-3 rounded-full border text-xs font-semibold transition-colors", filter === f ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/60")}
            data-testid={`filter-players-${f}`}>{at(`filter_${f}`)}</button>
        ))}
        {list.data && <span className="ms-auto self-center text-xs text-muted-foreground">{at("found")}: <b className="tabular">{fmt(list.data.total)}</b></span>}
      </div>

      {list.isLoading ? <Skeleton className="h-64" /> : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                {[t("player"), t("role"), at("last_seen"), t("rating"), at("games"), t("coins"), "", ""].map((h, i) => <th key={i} className="p-3 text-start font-bold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {(list.data?.players ?? []).map((p) => {
                const online = !!p.lastSeenAt && Date.now() - Date.parse(p.lastSeenAt) < 10 * 60_000;
                return (
                  <tr key={p.id} className="border-b border-border/50 hover:bg-muted/30" data-testid={`row-admin-player-${p.id}`}>
                    <td className="p-3"><div className="flex items-center gap-2">
                      <Avatar name={p.username} vip={p.isVip} size={28} avatar={p.equippedAvatar} frame={p.equippedAvatarFrame} effect={p.equippedAvatarEffect} />
                      <span className="font-semibold">{p.username}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">#{p.id}</span>
                    </div></td>
                    <td className="p-3 text-xs">{t(`role_${p.role}` as TKey)}</td>
                    <td className="p-3 text-xs whitespace-nowrap"><span className={cn("inline-block h-2 w-2 rounded-full me-1.5", online ? "bg-[#2FB57A]" : "bg-muted-foreground/40")} />{ago(p.lastSeenAt)}</td>
                    <td className="p-3 font-mono">{p.rating}</td>
                    <td className="p-3 font-mono">{p.gamesPlayed}<span className="text-muted-foreground"> / {p.wins}</span></td>
                    <td className="p-3 font-mono">{fmt(p.coins)}</td>
                    <td className="p-3"><div className="flex flex-wrap gap-1">
                      {p.activeRooms > 0 && <Badge className="bg-secondary/15 text-secondary">{at("in_rooms")}: {p.activeRooms}</Badge>}
                      {p.isBanned && <Badge className="bg-destructive/15 text-destructive">{t("banned")}</Badge>}
                      {p.isMuted && <Badge className="bg-secondary/15 text-secondary">{t("muted")}</Badge>}
                      {p.isVip && <Badge className="bg-primary/15 text-primary">VIP</Badge>}
                    </div></td>
                    <td className="p-3 text-end"><button onClick={() => setOpenId(p.id)} className="h-8 px-3 rounded-md border border-border text-xs font-bold hover:border-primary hover:text-primary" data-testid={`button-moderate-${p.id}`}>{at("manage")}</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {openId !== null && <PlayerManager playerId={openId} isAdmin={isAdmin} onClose={() => setOpenId(null)} />}
    </>
  );
}

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-bold whitespace-nowrap", className)}>{children}</span>;
}

function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["admin-tools"] });
    void qc.invalidateQueries({ queryKey: getListAdminPlayersQueryKey() });
    void qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
    void qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
    void qc.invalidateQueries({ queryKey: getListRoomsQueryKey() });
  };
}

/** One player: profile, moderation switches and the heavier actions. */
function PlayerManager({ playerId, isAdmin, onClose }: { playerId: number; isAdmin: boolean; onClose: () => void }) {
  const { at } = useAdminT();
  const details = useQuery({
    queryKey: adminKeys.details(playerId),
    queryFn: () => adminFetch<PlayerDetails>(`/admin/players/${playerId}/details`),
  });
  const p = details.data;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            {p ? <><Avatar name={p.username} size={30} vip={p.isVip} />{p.username}<span className="text-xs font-mono text-muted-foreground">#{p.id}</span></> : "…"}
          </DialogTitle>
        </DialogHeader>
        {!p ? <Skeleton className="h-72" /> : (
          <Tabs defaultValue="profile">
            <TabsList className="bg-card border border-border">
              <TabsTrigger value="profile" data-testid="tab-player-profile">{at("tab_profile")}</TabsTrigger>
              <TabsTrigger value="moderation" data-testid="tab-player-moderation">{at("tab_moderation")}</TabsTrigger>
              <TabsTrigger value="inventory" data-testid="tab-player-inventory">{at("tab_inventory")}</TabsTrigger>
              <TabsTrigger value="actions" data-testid="tab-player-actions">{at("tab_actions")}</TabsTrigger>
            </TabsList>
            <TabsContent value="profile" className="mt-4"><ProfileTab p={p} /></TabsContent>
            <TabsContent value="moderation" className="mt-4"><ModerationForm player={p} isAdmin={isAdmin} onDone={() => void details.refetch()} /></TabsContent>
            <TabsContent value="inventory" className="mt-4"><PlayerInventory playerId={p.id} isAdmin={isAdmin} /></TabsContent>
            <TabsContent value="actions" className="mt-4"><ActionsTab p={p} isAdmin={isAdmin} onDeleted={onClose} onChanged={() => void details.refetch()} /></TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return <div className="panel p-3"><div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div><div className="mt-1 font-semibold tabular">{value}</div></div>;
}

function ProfileTab({ p }: { p: PlayerDetails }) {
  const { t, fmt } = useI18n();
  const { at, ago } = useAdminT();
  const { toast } = useToast();
  const invalidate = useInvalidateAdmin();
  const [kickRoom, setKickRoom] = useState<{ id: number; name: string } | null>(null);
  const [reason, setReason] = useState("");
  const kick = useMutation({
    mutationFn: (roomId: number) => adminFetch(`/admin/players/${p.id}/kick`, { method: "POST", body: { roomId, reason } }),
    onSuccess: () => { toast({ title: at("kick_done") }); setKickRoom(null); setReason(""); invalidate(); },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label={at("last_seen")} value={<span title={p.lastSeenAt ? new Date(p.lastSeenAt).toLocaleString() : ""}>{ago(p.lastSeenAt)}</span>} />
        <Stat label={at("joined")} value={new Date(p.createdAt).toLocaleDateString()} />
        <Stat label={t("role")} value={t(`role_${p.role}` as TKey)} />
        <Stat label={at("level")} value={p.level} />
        <Stat label={t("rating")} value={p.rating} />
        <Stat label={at("games")} value={`${p.gamesPlayed} / ${p.wins}`} />
        <Stat label={t("coins")} value={fmt(p.coins)} />
        <Stat label={t("gems")} value={fmt(p.gems)} />
        <Stat label={at("clan")} value={p.clan ? `[${p.clan.tag}] ${p.clan.name}` : at("none")} />
        <Stat label={at("purchases")} value={p.purchases.count ? `${p.purchases.count} · $${p.purchases.totalUsd.toFixed(2)}` : at("none")} />
        <Stat label="VIP" value={p.isVip ? (p.vipExpiresAt ? new Date(p.vipExpiresAt).toLocaleDateString() : "∞") : at("none")} />
        <Stat label={t("banned")} value={p.isBanned ? <span className="text-destructive">{p.banReason || "✓"}</span> : at("none")} />
      </div>

      <div>
        <h4 className="text-sm font-bold mb-2 flex items-center gap-1.5"><Users className="h-4 w-4" />{at("active_rooms")}</h4>
        {p.rooms.length === 0 ? <p className="text-sm text-muted-foreground">{at("no_active_rooms")}</p> : (
          <div className="space-y-1.5">
            {p.rooms.map((r) => (
              <div key={r.id} className="panel p-2.5 flex flex-wrap items-center gap-2 text-sm" data-testid={`player-room-${r.id}`}>
                <span className="font-mono text-muted-foreground">#{r.id}</span>
                <span className="font-semibold">{r.name}</span>
                <span className="text-xs text-muted-foreground">{at(r.status === "waiting" ? "status_waiting" : "status_playing")}{r.isHost ? ` · ${at("host")}` : ""}{r.eliminated ? ` · ${at("eliminated")}` : ""}</span>
                <span className="ms-auto flex gap-1.5">
                  <Link href={`/game/${r.id}`} className="h-8 px-2.5 rounded-md border border-border text-xs font-bold flex items-center gap-1 hover:text-primary"><ExternalLink className="h-3.5 w-3.5" />{at("open_room")}</Link>
                  {!r.eliminated && <button onClick={() => setKickRoom({ id: r.id, name: r.name })} className="h-8 px-2.5 rounded-md border border-destructive/50 text-destructive text-xs font-bold flex items-center gap-1" data-testid={`button-kick-${r.id}`}><UserX className="h-3.5 w-3.5" />{at("kick")}</button>}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h4 className="text-sm font-bold mb-2 flex items-center gap-1.5"><Globe className="h-4 w-4" />{at("ip_history")}</h4>
        {(p.visits ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{at("no_visits")}</p> : (
          <ul className="space-y-1 text-xs" data-testid="player-visits">
            {p.visits.map((v, i) => (
              <li key={i} className="flex flex-wrap gap-2"><span className="text-muted-foreground whitespace-nowrap">{new Date(v.createdAt).toLocaleString()}</span><span className="font-mono text-primary select-all">{v.ip}</span>{v.country && <span>{v.country}</span>}<span className="text-muted-foreground truncate">{v.embed ?? v.referrer ?? ""}</span></li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-sm font-bold mb-2 flex items-center gap-1.5"><Clock className="h-4 w-4" />{at("history")}</h4>
        {p.history.length === 0 ? <p className="text-sm text-muted-foreground">{at("no_history")}</p> : (
          <ul className="space-y-1 text-xs">
            {p.history.map((h) => (
              <li key={h.id} className="flex gap-2"><span className="text-muted-foreground whitespace-nowrap">{new Date(h.createdAt).toLocaleString()}</span><span className="font-mono text-primary">{h.action}</span><span className="text-muted-foreground">{h.actorUsername}: {h.details}</span></li>
            ))}
          </ul>
        )}
      </div>

      <AlertDialog open={kickRoom !== null} onOpenChange={(v) => !v && setKickRoom(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{at("kick")}: {kickRoom?.name}</AlertDialogTitle>
            <AlertDialogDescription>{p.username}</AlertDialogDescription>
          </AlertDialogHeader>
          <ReasonField value={reason} onChange={setReason} />
          <AlertDialogFooter>
            <AlertDialogCancel>{at("cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={reason.trim().length < 2 || kick.isPending} className="bg-destructive text-destructive-foreground"
              onClick={(e) => { e.preventDefault(); if (kickRoom) kick.mutate(kickRoom.id); }} data-testid="button-confirm-kick">{at("confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ReasonField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { at } = useAdminT();
  return (
    <div>
      <Label className="text-xs">{at("reason")} *</Label>
      <Textarea className="mt-1" rows={2} maxLength={300} value={value} onChange={(e) => onChange(e.target.value)} placeholder={at("reason_hint")} data-testid="input-action-reason" />
    </div>
  );
}

type ModeratablePlayer = Pick<PlayerDetails, "id" | "username" | "role" | "isBanned" | "banReason" | "isMuted">;

/** Ban, chat mute, role, coins, gems and VIP (the original moderation form). */
function ModerationForm({ player, isAdmin, onDone }: { player: ModeratablePlayer; isAdmin: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const invalidate = useInvalidateAdmin();
  const [f, setF] = useState({ role: player.role as UserRole, isBanned: player.isBanned, banReason: player.banReason ?? "", isMuted: player.isMuted, adjustCoins: 0, adjustGems: 0, grantVipDays: 0, reason: "" });
  const mod = useModeratePlayer({ mutation: {
    onSuccess: () => { invalidate(); toast({ title: t("saved") }); setF((x) => ({ ...x, adjustCoins: 0, adjustGems: 0, grantVipDays: 0, reason: "" })); onDone(); },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  } });
  const submit = () => {
    if (!f.reason.trim()) { toast({ title: t("reason_required"), variant: "destructive" }); return; }
    mod.mutate({ playerId: player.id, data: {
      ...(isAdmin && f.role !== player.role ? { role: f.role } : {}),
      isBanned: f.isBanned, banReason: f.isBanned ? f.banReason || f.reason : null, isMuted: f.isMuted,
      ...(isAdmin && f.adjustCoins ? { adjustCoins: f.adjustCoins } : {}),
      ...(isAdmin && f.adjustGems ? { adjustGems: f.adjustGems } : {}),
      ...(isAdmin && f.grantVipDays ? { grantVipDays: f.grantVipDays } : {}),
      reason: f.reason.trim(),
    } });
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="panel p-3 flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-1.5"><Ban className="h-4 w-4 text-destructive" />{t("ban")}</span><Switch checked={f.isBanned} onCheckedChange={(v) => setF({ ...f, isBanned: v })} data-testid="switch-ban" /></label>
        <label className="panel p-3 flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-1.5"><MicOff className="h-4 w-4 text-secondary" />{t("mute")}</span><Switch checked={f.isMuted} onCheckedChange={(v) => setF({ ...f, isMuted: v })} data-testid="switch-mute" /></label>
      </div>
      {isAdmin && (
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Label className="text-xs">{t("role")}</Label>
            <Select value={f.role} onValueChange={(v) => setF({ ...f, role: v as UserRole })}>
              <SelectTrigger className="mt-1" data-testid="select-role"><SelectValue /></SelectTrigger>
              <SelectContent>{(["player", "moderator", "admin"] as const).map((r) => <SelectItem key={r} value={r}>{t(`role_${r}` as TKey)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">{t("adjust_coins")}</Label><Input type="number" className="mt-1 font-mono" value={f.adjustCoins} onChange={(e) => setF({ ...f, adjustCoins: Number(e.target.value) })} data-testid="input-adjust-coins" /></div>
          <div><Label className="text-xs">{t("adjust_gems")}</Label><Input type="number" className="mt-1 font-mono" value={f.adjustGems} onChange={(e) => setF({ ...f, adjustGems: Number(e.target.value) })} data-testid="input-adjust-gems" /></div>
          <div className="col-span-2"><Label className="text-xs">{t("grant_vip")}</Label><Input type="number" min={0} className="mt-1 font-mono" value={f.grantVipDays} onChange={(e) => setF({ ...f, grantVipDays: Number(e.target.value) })} data-testid="input-grant-vip" /></div>
        </div>
      )}
      <div><Label className="text-xs">{t("reason")} *</Label><Textarea className="mt-1" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} data-testid="input-mod-reason" /></div>
      <DialogFooter>
        <button onClick={submit} disabled={mod.isPending} className="gold-btn h-10 px-6 rounded-md font-bold disabled:opacity-50" data-testid="button-apply-moderation">{t("apply")}</button>
      </DialogFooter>
    </div>
  );
}

function ActionsTab({ p, isAdmin, onDeleted, onChanged }: { p: PlayerDetails; isAdmin: boolean; onDeleted: () => void; onChanged: () => void }) {
  const { at } = useAdminT();
  const { toast } = useToast();
  const invalidate = useInvalidateAdmin();
  const [reason, setReason] = useState("");
  const [nickname, setNickname] = useState(p.username);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const ok = reason.trim().length >= 2;

  const run = (path: string, method: string, body: object, done: string, after?: () => void) => ({
    mutationFn: () => adminFetch(path, { method, body: { ...body, reason } }),
    onSuccess: () => { toast({ title: done }); invalidate(); after ? after() : onChanged(); },
    onError: (e: unknown) => toast({ title: errMsg(e), variant: "destructive" as const }),
  });
  const rename = useMutation(run(`/admin/players/${p.id}/rename`, "POST", { username: nickname.trim() }, at("rename_done")));
  const reset = useMutation(run(`/admin/players/${p.id}/reset-stats`, "POST", {}, at("reset_done")));
  const closeRooms = useMutation(run(`/admin/players/${p.id}/close-rooms`, "POST", {}, at("close_rooms_done")));
  const del = useMutation(run(`/admin/players/${p.id}`, "DELETE", {}, at("deleted"), onDeleted));
  const busy = rename.isPending || reset.isPending || closeRooms.isPending || del.isPending;
  const hostsRooms = p.rooms.some((r) => r.isHost);

  return (
    <div className="space-y-4">
      <ReasonField value={reason} onChange={setReason} />

      <Action icon={Pencil} title={at("rename")}>
        <div className="flex gap-2">
          <Input value={nickname} maxLength={24} onChange={(e) => setNickname(e.target.value)} placeholder={at("new_nickname")} data-testid="input-new-nickname" />
          <button disabled={!ok || busy || nickname.trim().length < 2 || nickname.trim() === p.username} onClick={() => rename.mutate()}
            className="h-9 px-4 rounded-md border border-primary/60 text-primary text-sm font-bold disabled:opacity-40 whitespace-nowrap" data-testid="button-rename">{at("rename")}</button>
        </div>
      </Action>

      {hostsRooms && (
        <Action icon={DoorClosed} title={at("close_rooms")}>
          <button disabled={!ok || busy} onClick={() => closeRooms.mutate()} className="h-9 px-4 rounded-md border border-border text-sm font-bold disabled:opacity-40" data-testid="button-close-rooms">{at("close_rooms")}</button>
        </Action>
      )}

      <Action icon={RotateCcw} title={at("reset_stats")} hint={at("reset_stats_hint")} adminOnly={!isAdmin}>
        <button disabled={!isAdmin || !ok || busy} onClick={() => reset.mutate()} className="h-9 px-4 rounded-md border border-border text-sm font-bold disabled:opacity-40" data-testid="button-reset-stats">{at("reset_stats")}</button>
      </Action>

      <Action icon={Trash2} title={at("delete_profile")} hint={at("delete_hint")} danger adminOnly={!isAdmin}>
        <button disabled={!isAdmin || !ok || busy || p.role === "admin"} onClick={() => { setTyped(""); setConfirmDelete(true); }}
          className="h-9 px-4 rounded-md bg-destructive text-destructive-foreground text-sm font-bold disabled:opacity-40 flex items-center gap-1.5" data-testid="button-delete-player"><Trash2 className="h-4 w-4" />{at("delete_profile")}</button>
      </Action>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{at("delete_confirm_title")}</AlertDialogTitle>
            <AlertDialogDescription>{at("delete_hint")}</AlertDialogDescription>
          </AlertDialogHeader>
          <div><Label className="text-xs">{at("delete_confirm_type")}: <b>{p.username}</b></Label>
            <Input className="mt-1" value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="input-confirm-delete" /></div>
          <AlertDialogFooter>
            <AlertDialogCancel>{at("cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={typed.trim() !== p.username || del.isPending} className="bg-destructive text-destructive-foreground"
              onClick={(e) => { e.preventDefault(); del.mutate(); setConfirmDelete(false); }} data-testid="button-confirm-delete">{at("delete_profile")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Action({ icon: Icon, title, hint, danger, adminOnly, children }: { icon: typeof Shield; title: string; hint?: string; danger?: boolean; adminOnly?: boolean; children: ReactNode }) {
  const { at } = useAdminT();
  return (
    <div className={cn("panel p-3", danger && "border-destructive/40")}>
      <div className="flex items-center gap-1.5 text-sm font-bold mb-1"><Icon className={cn("h-4 w-4", danger ? "text-destructive" : "text-primary")} />{title}
        {adminOnly && <span className="ms-auto text-[10px] font-semibold text-muted-foreground flex items-center gap-1"><Crown className="h-3 w-3" />{at("admin_only")}</span>}</div>
      {hint && <p className="text-xs text-muted-foreground mb-2">{hint}</p>}
      {children}
    </div>
  );
}
