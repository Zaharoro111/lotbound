import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eraser, Megaphone } from "lucide-react";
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

/** Admin › Game tools: the lobby announcement and clean-up of inactive profiles. */
export function GameTools({ isAdmin }: { isAdmin: boolean }) {
  const { at } = useAdminT();
  if (!isAdmin) return <div className="panel p-10 text-center text-muted-foreground">{at("admin_only")}</div>;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <AnnouncementEditor />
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
