import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Coins, Dices, Eraser, LayoutDashboard, Megaphone, MessageCircle, Swords } from "lucide-react";
import { getGetAdminSummaryQueryKey, getListAuditLogsQueryKey } from "@workspace/api-client-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAdminT } from "@/lib/admin-i18n";
import { adminFetch, adminKeys, type Announcement } from "@/lib/admin-api";
import { errMsg } from "@/components/shell";
import { AnnouncementBox } from "@/components/announcement-banner";

/** Admin › Game tools: lobby widgets, the lobby announcement and clean-up of inactive profiles. */
export function GameTools({ isAdmin }: { isAdmin: boolean }) {
  const { at } = useAdminT();
  if (!isAdmin) return <div className="panel p-10 text-center text-muted-foreground">{at("admin_only")}</div>;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <LobbyStatsEditor />
      <AnnouncementEditor />
      <ChatCleanup />
      <InactiveCleanup />
    </div>
  );
}

function AnnouncementEditor() {
  const { at } = useAdminT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const current = useQuery({
    queryKey: adminKeys.announcement,
    queryFn: () => adminFetch<{ announcement: Announcement | null }>("/announcement"),
  });
  const [text, setText] = useState("");
  const [tone, setTone] = useState<Announcement["tone"]>("info");
  useEffect(() => {
    const a = current.data?.announcement;
    if (a) { setText(a.text); setTone(a.tone); }
  }, [current.data]);

  const save = useMutation({
    mutationFn: (body: { text: string; tone: Announcement["tone"] }) => adminFetch<{ announcement: Announcement | null }>("/admin/announcement", { method: "PUT", body }),
    onSuccess: (data) => {
      qc.setQueryData(adminKeys.announcement, data);
      void qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
      toast({ title: data.announcement ? at("published") : at("removed") });
      if (!data.announcement) setText("");
    },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  const live = current.data?.announcement;
  return (
    <section className="panel p-5 space-y-3">
      <h3 className="font-display text-lg flex items-center gap-2"><Megaphone className="h-5 w-5 text-primary" />{at("announcement")}</h3>
      <p className="text-xs text-muted-foreground">{at("announcement_hint")}</p>
      <Textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} data-testid="input-announcement" />
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <Label className="text-xs">{at("tone")}</Label>
          <Select value={tone} onValueChange={(v) => setTone(v as Announcement["tone"])}>
            <SelectTrigger className="mt-1 w-44" data-testid="select-announcement-tone"><SelectValue /></SelectTrigger>
            <SelectContent>{(["info", "success", "warning"] as const).map((k) => <SelectItem key={k} value={k}>{at(`tone_${k}`)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <span className="text-xs text-muted-foreground tabular">{text.length}/500</span>
        <div className="ms-auto flex gap-2">
          {live && <button onClick={() => save.mutate({ text: "", tone })} disabled={save.isPending} className="h-10 px-4 rounded-md border border-border text-sm font-bold" data-testid="button-remove-announcement">{at("remove")}</button>}
          <button onClick={() => save.mutate({ text: text.trim(), tone })} disabled={save.isPending || !text.trim()} className="gold-btn h-10 px-5 rounded-md text-sm font-bold disabled:opacity-50" data-testid="button-publish-announcement">{at("publish")}</button>
        </div>
      </div>
      {live && (
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">{at("current")}</div>
          <AnnouncementBox announcement={live} />
        </div>
      )}
    </section>
  );
}

function InactiveCleanup() {
  const { at } = useAdminT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [days, setDays] = useState(60);
  const [preview, setPreview] = useState<{ count: number; sample: string[] } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const check = useMutation({
    mutationFn: () => adminFetch<{ count: number; sample: string[] }>("/admin/cleanup-inactive", { method: "POST", body: { days } }),
    onSuccess: setPreview,
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });
  const run = useMutation({
    mutationFn: () => adminFetch<{ deleted: number }>("/admin/cleanup-inactive", { method: "POST", body: { days, confirm: true } }),
    onSuccess: (data) => {
      toast({ title: `${at("cleanup_done")}: ${data.deleted}` });
      setPreview(null);
      void qc.invalidateQueries({ queryKey: ["admin-tools"] });
      void qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
      void qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
    },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  return (
    <section className="panel p-5 space-y-3">
      <h3 className="font-display text-lg flex items-center gap-2"><Eraser className="h-5 w-5 text-primary" />{at("cleanup")}</h3>
      <p className="text-xs text-muted-foreground">{at("cleanup_hint")}</p>
      <div className="flex items-end gap-2">
        <div>
          <Label className="text-xs">{at("inactive_days")}</Label>
          <Input type="number" min={7} max={3650} className="mt-1 w-32 font-mono" value={days}
            onChange={(e) => { setDays(Math.max(7, Math.min(3650, Number(e.target.value) || 7))); setPreview(null); }} data-testid="input-cleanup-days" />
        </div>
        <button onClick={() => check.mutate()} disabled={check.isPending} className="h-10 px-4 rounded-md border border-border text-sm font-bold" data-testid="button-cleanup-check">{at("cleanup_check")}</button>
      </div>
      {preview && (preview.count === 0 ? <p className="text-sm text-muted-foreground">{at("cleanup_none")}</p> : (
        <div className="space-y-2">
          <div className="text-sm">{at("cleanup_found")}: <b className="tabular">{preview.count}</b></div>
          <div className="text-xs text-muted-foreground break-words">{preview.sample.join(", ")}{preview.count > preview.sample.length ? ", …" : ""}</div>
          <button onClick={() => setConfirming(true)} disabled={run.isPending} className="h-10 px-4 rounded-md bg-destructive text-destructive-foreground text-sm font-bold" data-testid="button-cleanup-run">{at("cleanup_run")}</button>
        </div>
      ))}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{at("cleanup_run")}: {preview?.count ?? 0}</AlertDialogTitle>
            <AlertDialogDescription>{at("delete_hint")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{at("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => run.mutate()} data-testid="button-cleanup-confirm">{at("confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

type Widget = { mode: "auto" | "manual"; value: number };
interface LobbyStats { online: Widget; rooms: Widget; games: Widget; prize: number }
type LiveStats = { online: number; rooms: number; games: number };

/** The four lobby counters: live, or a number the admin sets; the prize is the real tournament prize. */
function LobbyStatsEditor() {
  const { at } = useAdminT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const current = useQuery({
    queryKey: ["admin-tools", "lobby-stats"],
    queryFn: () => adminFetch<{ settings: LobbyStats; live: LiveStats }>("/admin/lobby-stats"),
  });
  const [draft, setDraft] = useState<LobbyStats | null>(null);
  useEffect(() => { if (current.data) setDraft(current.data.settings); }, [current.data]);

  const save = useMutation({
    mutationFn: (body: LobbyStats) => adminFetch<{ settings: LobbyStats; live: LiveStats }>("/admin/lobby-stats", { method: "PUT", body }),
    onSuccess: (data) => {
      qc.setQueryData(["admin-tools", "lobby-stats"], data);
      void qc.invalidateQueries();
      toast({ title: at("saved") });
    },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  if (!draft || !current.data) return <section className="panel p-5 h-64 animate-pulse" />;
  const live = current.data.live;
  const rows: { key: "online" | "rooms" | "games"; label: string; icon: typeof Activity }[] = [
    { key: "online", label: at("w_online"), icon: Activity },
    { key: "rooms", label: at("w_rooms"), icon: Swords },
    { key: "games", label: at("w_games"), icon: Dices },
  ];
  const setWidget = (key: "online" | "rooms" | "games", w: Partial<Widget>) => setDraft({ ...draft, [key]: { ...draft[key], ...w } });
  const num = (v: string) => Math.max(0, Math.min(2_000_000_000, Number(v.replace(/[^0-9]/g, "")) || 0));

  return (
    <section className="panel p-5 space-y-4 lg:col-span-2" data-testid="lobby-stats-editor">
      <div>
        <h3 className="font-display text-lg flex items-center gap-2"><LayoutDashboard className="h-5 w-5 text-primary" />{at("lobby_title")}</h3>
        <p className="text-xs text-muted-foreground mt-1">{at("lobby_hint")}</p>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {rows.map(({ key, label, icon: Icon }) => {
          const w = draft[key];
          return (
            <div key={key} className="rounded-lg border border-border p-3 space-y-2" data-testid={`widget-${key}`}>
              <div className="text-sm font-semibold flex items-center gap-1.5"><Icon className="h-4 w-4 text-primary" />{label}</div>
              <div className="flex rounded-md border border-border p-0.5 text-xs">
                {(["auto", "manual"] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setWidget(key, { mode: m, value: m === "manual" && w.mode === "auto" ? live[key] : w.value })}
                    className={`flex-1 rounded px-2 py-1 font-semibold ${w.mode === m ? "bg-muted text-foreground" : "text-muted-foreground"}`}>
                    {m === "auto" ? at("w_auto") : at("w_manual")}
                  </button>
                ))}
              </div>
              <Input inputMode="numeric" disabled={w.mode === "auto"} value={w.mode === "auto" ? String(live[key]) : String(w.value)}
                onChange={(e) => setWidget(key, { value: num(e.target.value) })} className="tabular" data-testid={`input-widget-${key}`} />
              <div className="text-[11px] text-muted-foreground tabular">{at("w_live_now")}: {live[key].toLocaleString()}</div>
            </div>
          );
        })}
        <div className="rounded-lg border border-primary/40 p-3 space-y-2" data-testid="widget-prize">
          <div className="text-sm font-semibold flex items-center gap-1.5"><Coins className="h-4 w-4 text-primary" />{at("w_prize")}</div>
          <Input inputMode="numeric" value={String(draft.prize)} onChange={(e) => setDraft({ ...draft, prize: num(e.target.value) })} className="tabular" data-testid="input-widget-prize" />
          <div className="text-[11px] text-muted-foreground tabular">{draft.prize.toLocaleString()}</div>
        </div>
      </div>
      <button type="button" onClick={() => save.mutate(draft)} disabled={save.isPending}
        className="gold-btn h-10 px-6 rounded-md font-bold disabled:opacity-50" data-testid="button-save-widgets">{at("save")}</button>
    </section>
  );
}

/** Wipes the whole global chat, after a confirmation. */
function ChatCleanup() {
  const { at } = useAdminT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const count = useQuery({ queryKey: ["admin-tools", "chat-count"], queryFn: () => adminFetch<{ count: number }>("/admin/chat"), refetchInterval: 30_000 });
  const clear = useMutation({
    mutationFn: () => adminFetch<{ deleted: number }>("/admin/chat", { method: "DELETE" }),
    onSuccess: (r) => {
      toast({ title: `${at("chat_cleared")}: ${r.deleted}` });
      void qc.invalidateQueries({ queryKey: ["admin-tools", "chat-count"] });
      void qc.invalidateQueries({ queryKey: ["global-chat"] });
      void qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
    },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });
  const n = count.data?.count ?? 0;
  return (
    <section className="panel p-5 space-y-3" data-testid="chat-cleanup">
      <h3 className="font-display text-lg flex items-center gap-2"><MessageCircle className="h-5 w-5 text-primary" />{at("chat_title")}</h3>
      <p className="text-xs text-muted-foreground">{at("chat_hint")}</p>
      <p className="text-sm">{at("chat_count")}: <b className="tabular">{n}</b></p>
      <button type="button" disabled={n === 0 || clear.isPending} onClick={() => setConfirm(true)}
        className="h-10 px-5 rounded-md bg-destructive text-destructive-foreground font-bold disabled:opacity-40" data-testid="button-clear-chat">{at("chat_clear")}</button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{at("chat_clear")}?</AlertDialogTitle>
            <AlertDialogDescription>{at("chat_clear_confirm").replace("{n}", String(n))}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{at("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => clear.mutate()} data-testid="button-confirm-clear-chat">{at("chat_clear")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
