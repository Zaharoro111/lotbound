import { useState } from "react";
import { useLocation } from "wouter";
import { Bug, LoaderCircle, Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n-context";
import { useToast } from "@/hooks/use-toast";

const TX = {
  uk: { button: "Помилка?", title: "Повідомити про помилку", sub: "Опишіть, що сталося: що ви робили, що пішло не так. Розробник отримає повідомлення одразу.", ph: "Наприклад: на столі не з'являється кнопка «Купити» після кидка кубиків…", send: "Надіслати", thanks: "Дякуємо! Повідомлення надіслано розробнику 🙌", short: "Опишіть трохи детальніше", tg: "Або напишіть у Telegram-бот:" },
  ru: { button: "Ошибка?", title: "Сообщить об ошибке", sub: "Опишите, что случилось: что вы делали и что пошло не так. Разработчик получит сообщение сразу.", ph: "Например: на столе не появляется кнопка «Купить» после броска кубиков…", send: "Отправить", thanks: "Спасибо! Сообщение отправлено разработчику 🙌", short: "Опишите чуть подробнее", tg: "Или напишите в Telegram-бот:" },
  en: { button: "Bug?", title: "Report a bug", sub: "Tell us what happened: what you did and what went wrong. The developer gets it right away.", ph: "For example: the Buy button doesn't appear after rolling the dice…", send: "Send", thanks: "Thanks! Your message went to the developer 🙌", short: "Please add a bit more detail", tg: "Or write to the Telegram bot:" },
};

export const SUPPORT_BOT = "lotbound_support_bot";

export function ReportBugButton() {
  const { lang } = useI18n();
  const tx = lang === "uk" || lang === "ru" ? TX[lang] : TX.en;
  const { toast } = useToast();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const roomId = /\/game\/(\d+)/.exec(location)?.[1];

  const send = async () => {
    if (text.trim().length < 5) { toast({ title: tx.short, variant: "destructive" }); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/reports", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, roomId: roomId ? Number(roomId) : undefined, page: window.location.pathname }),
      });
      const data = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
      toast({ title: tx.thanks });
      setText("");
      setOpen(false);
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="h-9 px-2.5 rounded-md border border-destructive/50 bg-destructive/10 flex items-center gap-1.5 text-xs font-bold text-destructive hover:bg-destructive hover:text-destructive-foreground" data-testid="button-report-bug">
        <Bug className="h-4 w-4" /><span className="hidden sm:inline">{tx.button}</span>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2"><Bug className="h-5 w-5 text-destructive" />{tx.title}</DialogTitle>
          <DialogDescription>{tx.sub}</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={tx.ph} maxLength={2000} rows={6} data-testid="input-report-text" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a href={`https://t.me/${SUPPORT_BOT}`} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-primary">
            {tx.tg} <span className="font-semibold underline">@{SUPPORT_BOT}</span></a>
          <button type="button" onClick={() => void send()} disabled={busy} className="gold-btn h-10 px-5 rounded-md font-bold text-sm flex items-center gap-2 disabled:opacity-50" data-testid="button-send-report">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{tx.send}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
