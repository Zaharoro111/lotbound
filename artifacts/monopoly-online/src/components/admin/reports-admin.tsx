import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Bug, Check, ExternalLink, MessageCircle, RotateCcw, Send } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { errMsg } from "@/components/shell";
import { cn } from "@/lib/utils";

interface Report { id: number; username: string; source: "game" | "telegram"; text: string; roomId: number | null; page: string | null; userAgent: string | null; ip: string | null; status: "new" | "done"; canReply: boolean; createdAt: string }
interface TgStatus { configured: boolean; botUsername: string | null; linked: boolean; linkUrl: string | null }

const TX = {
  uk: {
    bot: "Telegram-бот підтримки", notSet: "Бот ще не увімкнений на сервері: додайте його токен у Render → Environment як TELEGRAM_BOT_TOKEN.",
    link: "Підключити мій Telegram", linkHint: "Натисніть, відкрийте бота і натисніть «Start» — після цього скарги приходитимуть вам у Telegram.",
    linked: "Підключено: скарги приходять вам у Telegram. Щоб відповісти гравцю, зробіть Reply на його повідомлення в Telegram.", relink: "Підключити інший акаунт", test: "Надіслати тест", testOk: "Тест надіслано — перевірте Telegram",
    reports: "Скарги та повідомлення", none: "Скарг поки немає 🎉", game: "з гри", telegram: "Telegram", room: "Стіл", done: "Вирішено", reopen: "Повернути",
    reply: "Відповісти", replyPh: "Ваша відповідь гравцю…", send: "Надіслати", sent: "Відповідь надіслано", newOnly: "Лише нові",
  },
  ru: {
    bot: "Telegram-бот поддержки", notSet: "Бот ещё не включён на сервере: добавьте его токен в Render → Environment как TELEGRAM_BOT_TOKEN.",
    link: "Подключить мой Telegram", linkHint: "Нажмите, откройте бота и нажмите «Start» — после этого жалобы будут приходить вам в Telegram.",
    linked: "Подключено: жалобы приходят вам в Telegram. Чтобы ответить игроку, сделайте Reply на его сообщение в Telegram.", relink: "Подключить другой аккаунт", test: "Отправить тест", testOk: "Тест отправлен — проверьте Telegram",
    reports: "Жалобы и сообщения", none: "Жалоб пока нет 🎉", game: "из игры", telegram: "Telegram", room: "Стол", done: "Решено", reopen: "Вернуть",
    reply: "Ответить", replyPh: "Ваш ответ игроку…", send: "Отправить", sent: "Ответ отправлен", newOnly: "Только новые",
  },
  en: {
    bot: "Telegram support bot", notSet: "The bot is not enabled on the server yet: add its token in Render → Environment as TELEGRAM_BOT_TOKEN.",
    link: "Connect my Telegram", linkHint: "Click, open the bot and press Start — then reports will arrive in your Telegram.",
    linked: "Connected: reports arrive in your Telegram. To answer a player, Reply to their message in Telegram.", relink: "Connect another account", test: "Send a test", testOk: "Test sent — check Telegram",
    reports: "Reports and messages", none: "No reports yet 🎉", game: "in game", telegram: "Telegram", room: "Table", done: "Resolved", reopen: "Reopen",
    reply: "Reply", replyPh: "Your answer to the player…", send: "Send", sent: "Reply sent", newOnly: "New only",
  },
};

export function ReportsAdmin({ isAdmin }: { isAdmin: boolean }) {
  const { lang } = useI18n();
  const tx = lang === "uk" || lang === "ru" ? TX[lang] : TX.en;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [newOnly, setNewOnly] = useState(false);
  const [replying, setReplying] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const tg = useQuery({ queryKey: ["admin-telegram"], queryFn: () => adminFetch<TgStatus>("/admin/telegram"), enabled: isAdmin, refetchInterval: (q) => (q.state.data?.configured && !q.state.data.linked ? 5000 : false) });
  const reports = useQuery({ queryKey: ["admin-reports"], queryFn: () => adminFetch<Report[]>("/admin/reports"), refetchInterval: 20_000 });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: "new" | "done" }) => adminFetch(`/admin/reports/${id}/status`, { method: "POST", body: { status } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-reports"] }),
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });
  const reply = useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) => adminFetch(`/admin/reports/${id}/reply`, { method: "POST", body: { text } }),
    onSuccess: () => { toast({ title: tx.sent }); setReplying(null); setAnswer(""); void qc.invalidateQueries({ queryKey: ["admin-reports"] }); },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });
  const test = useMutation({
    mutationFn: () => adminFetch("/admin/telegram/test", { method: "POST", body: {} }),
    onSuccess: () => toast({ title: tx.testOk }),
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  const list = (reports.data ?? []).filter((r) => !newOnly || r.status === "new");
  return (
    <div className="space-y-5" data-testid="admin-reports">
      {isAdmin && (
        <div className="panel p-5 border-primary/40">
          <h3 className="text-lg flex items-center gap-2"><Send className="h-5 w-5 text-primary" />{tx.bot}{tg.data?.botUsername && <a href={`https://t.me/${tg.data.botUsername}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-primary underline">@{tg.data.botUsername}</a>}</h3>
          {tg.isLoading ? <Skeleton className="h-10 mt-3" /> : !tg.data?.configured ? (
            <p className="mt-2 text-sm text-muted-foreground">{tx.notSet}</p>
          ) : tg.data.linked ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className="text-sm text-[#2FB57A] flex-1 min-w-[240px]">✅ {tx.linked}</p>
              <button onClick={() => test.mutate()} disabled={test.isPending} className="h-9 px-3 rounded-md border border-border text-xs font-bold hover:text-primary">{tx.test}</button>
              {tg.data.linkUrl && <a href={tg.data.linkUrl} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-md border border-border text-xs font-bold flex items-center gap-1 hover:text-primary"><ExternalLink className="h-3.5 w-3.5" />{tx.relink}</a>}
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {tg.data.linkUrl && <a href={tg.data.linkUrl} target="_blank" rel="noopener noreferrer" className="gold-btn h-10 px-5 rounded-md font-bold text-sm flex items-center gap-2" data-testid="link-telegram-connect"><Send className="h-4 w-4" />{tx.link}</a>}
              <p className="text-sm text-muted-foreground flex-1 min-w-[240px]">{tx.linkHint}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <h3 className="text-lg flex items-center gap-2"><Bug className="h-5 w-5 text-destructive" />{tx.reports}</h3>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />{tx.newOnly}</label>
      </div>
      {reports.isLoading ? <Skeleton className="h-64" /> : list.length === 0 ? (
        <div className="panel p-10 text-center text-muted-foreground">{tx.none}</div>
      ) : (
        <div className="space-y-2">
          {list.map((r) => (
            <div key={r.id} className={cn("panel p-4", r.status === "done" && "opacity-60")} data-testid={`report-${r.id}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono">#{r.id}</span>
                <span className="font-semibold text-foreground text-sm">{r.username}</span>
                <span className={cn("px-1.5 py-0.5 rounded font-bold uppercase text-[10px]", r.source === "telegram" ? "bg-[#229ED9]/20 text-[#229ED9]" : "bg-destructive/15 text-destructive")}>{r.source === "telegram" ? tx.telegram : tx.game}</span>
                {r.roomId && <span>{tx.room} #{r.roomId}</span>}
                {r.ip && <span className="font-mono">{r.ip}</span>}
                <span className="ms-auto">{new Date(r.createdAt).toLocaleString()}</span>
              </div>
              <p className="mt-2 text-sm whitespace-pre-wrap break-words">{r.text}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setStatus.mutate({ id: r.id, status: r.status === "new" ? "done" : "new" })} className="h-8 px-3 rounded-md border border-border text-xs font-bold flex items-center gap-1 hover:text-primary">
                  {r.status === "new" ? <><Check className="h-3.5 w-3.5" />{tx.done}</> : <><RotateCcw className="h-3.5 w-3.5" />{tx.reopen}</>}</button>
                {r.canReply && <button onClick={() => { setReplying(replying === r.id ? null : r.id); setAnswer(""); }} className="h-8 px-3 rounded-md border border-[#229ED9]/50 text-[#229ED9] text-xs font-bold flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />{tx.reply}</button>}
              </div>
              {replying === r.id && (
                <div className="mt-3 space-y-2">
                  <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={tx.replyPh} rows={3} maxLength={3000} />
                  <button onClick={() => reply.mutate({ id: r.id, text: answer })} disabled={!answer.trim() || reply.isPending} className="gold-btn h-9 px-4 rounded-md font-bold text-sm flex items-center gap-2 disabled:opacity-50"><Send className="h-4 w-4" />{tx.send}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
