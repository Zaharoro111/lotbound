import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Crown, DollarSign, Lock, MicOff, Pencil, Plus, Search, ShieldCheck, Users, Swords, XCircle, ScrollText } from "lucide-react";
import {
  useGetCurrentPlayer, useGetAdminSummary, useListAdminPlayers, useModeratePlayer, useListRooms, useForceCloseRoom, useListStoreItems,
  useCreateStoreItem, useUpdateStoreItem, useListAuditLogs, getGetAdminSummaryQueryKey, getListAdminPlayersQueryKey, getListRoomsQueryKey,
  getListStoreItemsQueryKey, getListAuditLogsQueryKey, type PlayerProfile, type StoreItem, type StoreItemCategory, type UserRole,
} from "@workspace/api-client-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import type { TKey } from "@/lib/i18n";
import { PageHeader, Avatar, errMsg } from "@/components/shell";
import { CATS } from "@/pages/store";
import { cn } from "@/lib/utils";

export default function Admin() {
  const { t } = useI18n();
  const { data: me, isLoading } = useGetCurrentPlayer();
  if (isLoading) return <div className="mx-auto max-w-6xl px-4 py-10"><Skeleton className="h-96" /></div>;
  const staff = me && me.role !== "player";
  return (
    <div className="mx-auto max-w-[1400px] px-3 sm:px-6 py-10">
      <PageHeader kicker={t("nav_admin")} title={t("admin_title")} sub={t("admin_sub")}
        right={me && <div className={cn("panel px-4 py-3 flex items-center gap-2 text-sm", staff ? "border-primary/40" : "")} data-testid="status-role">
          <ShieldCheck className={cn("h-4 w-4", staff ? "text-primary" : "text-muted-foreground")} />{t("role_status")}: <b className={staff ? "text-primary" : ""}>{t(`role_${me.role}` as TKey)}</b></div>} />
      {!staff ? (
        <div className="panel p-14 text-center flex flex-col items-center gap-3">
          <Lock className="h-10 w-10 text-muted-foreground" />
          <div className="font-display text-xl">{t("access_denied")}</div>
          <p className="text-muted-foreground">{t("access_denied_sub")}</p>
        </div>
      ) : (
        <Tabs defaultValue="overview">
          <TabsList className="bg-card border border-border h-auto p-1 flex-wrap">
            {(["overview", "players", "rooms", "store", "audit"] as const).map((v) => (
              <TabsTrigger key={v} value={v} className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground" data-testid={`tab-admin-${v}`}>{t(`a_${v}` as TKey)}</TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="overview" className="mt-5"><Overview /></TabsContent>
          <TabsContent value="players" className="mt-5"><PlayersAdmin isAdmin={me.role === "admin"} /></TabsContent>
          <TabsContent value="rooms" className="mt-5"><RoomsAdmin /></TabsContent>
          <TabsContent value="store" className="mt-5"><StoreAdmin /></TabsContent>
          <TabsContent value="audit" className="mt-5"><Audit /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function Overview() {
  const { t, fmt } = useI18n();
  const s = useGetAdminSummary({ query: { queryKey: getGetAdminSummaryQueryKey(), refetchInterval: 15000 } });
  if (s.isLoading || !s.data) return <Skeleton className="h-64" />;
  const d = s.data;
  const m = [
    { l: t("total_players"), v: fmt(d.totalPlayers), i: Users, c: "" },
    { l: t("m_rooms"), v: fmt(d.activeRooms), i: Swords, c: "" },
    { l: t("revenue"), v: `$${d.totalDonationRevenueUsd.toFixed(2)}`, i: DollarSign, c: "text-primary" },
    { l: t("vip_players"), v: fmt(d.vipPlayersCount), i: Crown, c: "text-primary" },
    { l: t("banned"), v: fmt(d.bannedPlayersCount), i: Ban, c: "text-destructive" },
    { l: t("muted"), v: fmt(d.mutedPlayersCount), i: MicOff, c: "text-secondary" },
  ];
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {m.map((x) => <div key={x.l} className="panel p-4"><div className="text-[11px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"><x.i className="h-3.5 w-3.5" />{x.l}</div><div className={cn("font-display text-2xl mt-2 tabular", x.c)}>{x.v}</div></div>)}
      </div>
      <h3 className="text-lg mt-8 mb-3">{t("recent_orders")}</h3>
      <Table head={["#", t("player"), t("name"), t("price"), "", t("when")]}>
        {d.recentOrders.map((o) => (
          <tr key={o.id} className="border-b border-border/50">
            <td className="p-3 font-mono text-muted-foreground">{o.id}</td><td className="p-3 font-semibold">{o.username}</td><td className="p-3">{o.itemName}</td>
            <td className="p-3 font-mono">{o.paymentMethod === "gems" ? `${o.amountGems} gems` : `$${o.amountUsd.toFixed(2)}`}</td>
            <td className="p-3"><span className={cn("text-[10px] uppercase font-bold", o.status === "completed" ? "text-[#2FB57A]" : "text-destructive")}>{o.status}</span></td>
            <td className="p-3 text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleString()}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function PlayersAdmin({ isAdmin }: { isAdmin: boolean }) {
  const { t, fmt } = useI18n();
  const [q, setQ] = useState("");
  const params = q.trim() ? { search: q.trim() } : undefined;
  const players = useListAdminPlayers(params, { query: { queryKey: getListAdminPlayersQueryKey(params) } });
  const [target, setTarget] = useState<PlayerProfile | null>(null);
  return (
    <>
      <div className="relative max-w-sm mb-4">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search_players")} data-testid="input-search-players" />
      </div>
      {players.isLoading ? <Skeleton className="h-64" /> : (
        <Table head={[t("player"), t("role"), t("rating"), t("coins"), t("gems"), "", ""]}>
          {(players.data ?? []).map((p) => (
            <tr key={p.id} className="border-b border-border/50 hover:bg-muted/30" data-testid={`row-admin-player-${p.id}`}>
              <td className="p-3"><div className="flex items-center gap-2"><Avatar name={p.username} vip={p.isVip} size={28} avatar={p.equippedAvatar} frame={p.equippedAvatarFrame} effect={p.equippedAvatarEffect} /><span className="font-semibold">{p.username}</span></div></td>
              <td className="p-3 text-xs">{t(`role_${p.role}` as TKey)}</td>
              <td className="p-3 font-mono">{p.rating}</td><td className="p-3 font-mono">{fmt(p.coins)}</td><td className="p-3 font-mono">{fmt(p.gems)}</td>
              <td className="p-3"><div className="flex gap-1">
                {p.isBanned && <span className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/15 text-destructive font-bold">{t("banned")}</span>}
                {p.isMuted && <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary/15 text-secondary font-bold">{t("muted")}</span>}
                {p.isVip && <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-bold">VIP</span>}
              </div></td>
              <td className="p-3 text-end"><button onClick={() => setTarget(p)} className="h-8 px-3 rounded-md border border-border text-xs font-bold hover:border-primary hover:text-primary" data-testid={`button-moderate-${p.id}`}>{t("moderate")}</button></td>
            </tr>
          ))}
        </Table>
      )}
      {target && <ModerateDialog player={target} isAdmin={isAdmin} onClose={() => setTarget(null)} />}
    </>
  );
}

function ModerateDialog({ player, isAdmin, onClose }: { player: PlayerProfile; isAdmin: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({ role: player.role as UserRole, isBanned: player.isBanned, banReason: player.banReason ?? "", isMuted: player.isMuted, adjustCoins: 0, adjustGems: 0, grantVipDays: 0, reason: "" });
  const mod = useModeratePlayer({ mutation: {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: getListAdminPlayersQueryKey() });
      qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
      qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
      toast({ title: t("saved") }); onClose();
    },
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
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="font-display flex items-center gap-2"><Avatar name={player.username} size={30} avatar={player.equippedAvatar} frame={player.equippedAvatarFrame} effect={player.equippedAvatarEffect} />{player.username}</DialogTitle></DialogHeader>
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
        <DialogFooter className="gap-2">
          <button onClick={onClose} className="h-10 px-4 rounded-md border border-border">{t("cancel")}</button>
          <button onClick={submit} disabled={mod.isPending} className="gold-btn h-10 px-6 rounded-md font-bold disabled:opacity-50" data-testid="button-apply-moderation">{t("apply")}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RoomsAdmin() {
  const { t } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const rooms = useListRooms({ query: { queryKey: getListRoomsQueryKey(), refetchInterval: 5000 } });
  const [closing, setClosing] = useState<number | null>(null);
  const close = useForceCloseRoom({ mutation: {
    onSuccess: () => { qc.invalidateQueries({ queryKey: getListRoomsQueryKey() }); qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() }); setClosing(null); },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  } });
  const active = (rooms.data ?? []).filter((r) => r.status !== "finished");
  return (
    <>
      {rooms.isLoading ? <Skeleton className="h-64" /> : (
        <Table head={["#", t("name"), t("host"), t("players"), "", ""]}>
          {active.map((r) => (
            <tr key={r.id} className="border-b border-border/50" data-testid={`row-admin-room-${r.id}`}>
              <td className="p-3 font-mono text-muted-foreground">{r.id}</td><td className="p-3 font-semibold">{r.name}</td><td className="p-3">{r.hostUsername}</td>
              <td className="p-3 font-mono">{r.playerCount}/{r.maxPlayers}</td>
              <td className="p-3 text-xs">{t(`status_${r.status}` as TKey)}</td>
              <td className="p-3 text-end"><button onClick={() => setClosing(r.id)} className="h-8 px-3 rounded-md border border-destructive/50 text-destructive text-xs font-bold flex items-center gap-1 ms-auto" data-testid={`button-force-close-${r.id}`}><XCircle className="h-3.5 w-3.5" />{t("force_close")}</button></td>
            </tr>
          ))}
        </Table>
      )}
      <AlertDialog open={closing != null} onOpenChange={(v) => !v && setClosing(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{t("confirm_close")}</AlertDialogTitle></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => closing != null && close.mutate({ roomId: closing })} data-testid="button-confirm-force-close">{t("force_close")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

const emptyItem = { slug: "", category: "token_skin" as StoreItemCategory, name: "", description: "", priceUsd: 0, priceGems: 0, gemsReward: 0, coinsReward: 0, vipDays: 0, isPopular: false, isActive: true, badgeText: "", balanceNote: "" };

function StoreAdmin() {
  const { t } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const items = useListStoreItems({ query: { queryKey: getListStoreItemsQueryKey() } });
  const [edit, setEdit] = useState<StoreItem | "new" | null>(null);
  const [f, setF] = useState(emptyItem);
  const done = { onSuccess: () => { qc.invalidateQueries({ queryKey: getListStoreItemsQueryKey() }); qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() }); setEdit(null); toast({ title: t("saved") }); }, onError: (e: unknown) => toast({ title: errMsg(e), variant: "destructive" }) };
  const create = useCreateStoreItem({ mutation: done });
  const upd = useUpdateStoreItem({ mutation: done });
  const open = (it: StoreItem | "new") => {
    setEdit(it);
    setF(it === "new" ? emptyItem : { ...emptyItem, ...it, badgeText: it.badgeText ?? "" });
  };
  const save = () => {
    if (edit === "new") create.mutate({ data: { slug: f.slug, category: f.category, name: f.name, description: f.description, priceUsd: f.priceUsd, priceGems: f.priceGems, gemsReward: f.gemsReward, coinsReward: f.coinsReward, vipDays: f.vipDays, isPopular: f.isPopular, badgeText: f.badgeText || undefined, balanceNote: f.balanceNote } });
    else if (edit) upd.mutate({ itemId: edit.id, data: { name: f.name, description: f.description, priceUsd: f.priceUsd, priceGems: f.priceGems, isActive: f.isActive, isPopular: f.isPopular, badgeText: f.badgeText || null } });
  };
  const num = (k: "priceUsd" | "priceGems" | "gemsReward" | "coinsReward" | "vipDays") => (
    <div><Label className="text-xs">{t(({ priceUsd: "price_usd", priceGems: "price_gems", gemsReward: "gems_reward", coinsReward: "coins_reward", vipDays: "vip_days" } as const)[k])}</Label>
      <Input type="number" min={0} step={k === "priceUsd" ? 0.01 : 1} className="mt-1 font-mono" value={f[k]} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} data-testid={`input-item-${k}`} /></div>
  );
  return (
    <>
      <button onClick={() => open("new")} className="gold-btn h-10 px-4 rounded-md font-bold text-sm flex items-center gap-2 mb-4" data-testid="button-new-item"><Plus className="h-4 w-4" />{t("new_item")}</button>
      {items.isLoading ? <Skeleton className="h-64" /> : (
        <Table head={[t("name"), t("category"), "USD", t("gems"), t("active"), ""]}>
          {(items.data ?? []).map((it) => (
            <tr key={it.id} className={cn("border-b border-border/50", !it.isActive && "opacity-50")} data-testid={`row-admin-item-${it.id}`}>
              <td className="p-3 font-semibold">{it.name}<div className="text-[10px] font-mono text-muted-foreground">{it.slug}</div></td>
              <td className="p-3 text-xs">{t(`cat_${it.category}` as TKey)}</td>
              <td className="p-3 font-mono">${it.priceUsd.toFixed(2)}</td><td className="p-3 font-mono">{it.priceGems}</td>
              <td className="p-3"><Switch checked={it.isActive} onCheckedChange={(v) => upd.mutate({ itemId: it.id, data: { isActive: v } })} data-testid={`switch-item-active-${it.id}`} /></td>
              <td className="p-3 text-end"><button onClick={() => open(it)} className="h-8 w-8 rounded-md border border-border grid place-items-center ms-auto hover:text-primary" data-testid={`button-edit-item-${it.id}`}><Pencil className="h-3.5 w-3.5" /></button></td>
            </tr>
          ))}
        </Table>
      )}
      <Dialog open={edit != null} onOpenChange={(v) => !v && setEdit(null)}>
        <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-display">{edit === "new" ? t("new_item") : t("edit_item")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {edit === "new" && <>
              <div><Label className="text-xs">{t("slug")}</Label><Input className="mt-1 font-mono" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} data-testid="input-item-slug" /></div>
              <div><Label className="text-xs">{t("category")}</Label>
                <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v as StoreItemCategory })}>
                  <SelectTrigger className="mt-1" data-testid="select-item-category"><SelectValue /></SelectTrigger>
                  <SelectContent>{CATS.map((c) => <SelectItem key={c} value={c}>{t(`cat_${c}` as TKey)}</SelectItem>)}</SelectContent>
                </Select></div>
            </>}
            <div className="col-span-2"><Label className="text-xs">{t("name")}</Label><Input className="mt-1" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="input-item-name" /></div>
            <div className="col-span-2"><Label className="text-xs">{t("description")}</Label><Textarea className="mt-1" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} data-testid="input-item-description" /></div>
            {num("priceUsd")}{num("priceGems")}
            {edit === "new" && <>{num("gemsReward")}{num("coinsReward")}{num("vipDays")}</>}
            <div><Label className="text-xs">{t("badge")}</Label><Input className="mt-1" value={f.badgeText} onChange={(e) => setF({ ...f, badgeText: e.target.value })} data-testid="input-item-badge" /></div>
            {edit === "new" && <div className="col-span-2"><Label className="text-xs">{t("balance_note")}</Label><Input className="mt-1" value={f.balanceNote} onChange={(e) => setF({ ...f, balanceNote: e.target.value })} data-testid="input-item-balance" /></div>}
            <label className="panel p-3 flex items-center justify-between text-sm">{t("popular")}<Switch checked={f.isPopular} onCheckedChange={(v) => setF({ ...f, isPopular: v })} /></label>
            {edit !== "new" && <label className="panel p-3 flex items-center justify-between text-sm">{t("active")}<Switch checked={f.isActive} onCheckedChange={(v) => setF({ ...f, isActive: v })} /></label>}
          </div>
          <DialogFooter>
            <button onClick={save} disabled={create.isPending || upd.isPending || !f.name || (edit === "new" && (!f.slug || !f.balanceNote))} className="gold-btn h-10 px-6 rounded-md font-bold disabled:opacity-50" data-testid="button-save-item">{t("save")}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Audit() {
  const { t } = useI18n();
  const logs = useListAuditLogs({ query: { queryKey: getListAuditLogsQueryKey(), refetchInterval: 15000 } });
  if (logs.isLoading) return <Skeleton className="h-64" />;
  if (!logs.data?.length) return <div className="panel p-10 text-center text-muted-foreground"><ScrollText className="h-8 w-8 mx-auto mb-2 opacity-50" />—</div>;
  return (
    <Table head={[t("when"), t("actor"), t("action"), t("target"), t("details")]}>
      {logs.data.map((l) => (
        <tr key={l.id} className="border-b border-border/50 align-top" data-testid={`row-audit-${l.id}`}>
          <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
          <td className="p-3"><span className="font-semibold">{l.actorUsername}</span><div className="text-[10px] text-secondary">{t(`role_${l.actorRole}` as TKey)}</div></td>
          <td className="p-3"><span className="font-mono text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary">{l.action}</span></td>
          <td className="p-3 font-mono text-xs">{l.targetType}#{l.targetId}</td>
          <td className="p-3 text-xs text-muted-foreground max-w-md">{l.details}</td>
        </tr>
      ))}
    </Table>
  );
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-sm min-w-[640px]">
        <thead><tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">{head.map((h, i) => <th key={i} className="p-3 text-start font-bold">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
