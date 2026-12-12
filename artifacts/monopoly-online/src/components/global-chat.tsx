import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, MessageCircle, Send, Shield, Smile, Trash2, X } from "lucide-react";
import { Link } from "wouter";
import { Sticker, usePackName } from "@/components/stickers";
import { useGetCurrentPlayer } from "@workspace/api-client-react";
import { Avatar } from "@/components/shell";
import { useToast } from "@/hooks/use-toast";
import { AdminApiError, adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ChatMessage = { id: number; playerId: number | null; username: string; role: string; isVip: boolean; avatar: string; text: string; sticker: string | null; isDeleted: boolean; createdAt: string };
type StickerPackInfo = { id: string; stickers: string[]; storeItemId: number | null; owned: boolean };
type ChatPage = { messages: ChatMessage[]; cooldownSec: number; waitSec: number; canPost: boolean; isStaff: boolean; stickerPacks: StickerPackInfo[] };

const T: Record<Lang, Record<string, string>> = {
  uk: { stickers: "Стикери", locked: "Набір продається в крамниці", buy: "До крамниці", today: "Сьогодні", yesterday: "Вчора", staff_rules: "Ви в команді: без паузи, посилання дозволено.", title: "Загальний чат", placeholder: "Напишіть повідомлення…", empty: "Тут ще тихо. Напишіть першим!", deleted: "повідомлення видалено", wait: "Зачекайте {n} с", muted: "Модератор вимкнув вам чат.", banned: "Ваш акаунт заблоковано.", link: "Посилання в загальному чаті заборонені.", duplicate: "Ви вже надіслали це повідомлення.", too_long: "Не більше 300 символів.", masked: "Нецензурні слова приховано.", rules: "Без матів, спаму й посилань. Між повідомленнями — 10 секунд.", admin: "Адмін", moderator: "Мод", del: "Видалити", open: "Відкрити чат", close: "Закрити" },
  ru: { stickers: "Стикеры", locked: "Набор продаётся в магазине", buy: "В магазин", today: "Сегодня", yesterday: "Вчера", staff_rules: "Вы в команде: без паузы, ссылки разрешены.", title: "Общий чат", placeholder: "Напишите сообщение…", empty: "Тут пока тихо. Напишите первым!", deleted: "сообщение удалено", wait: "Подождите {n} с", muted: "Модератор отключил вам чат.", banned: "Ваш аккаунт заблокирован.", link: "Ссылки в общем чате запрещены.", duplicate: "Вы уже отправили это сообщение.", too_long: "Не больше 300 символов.", masked: "Нецензурные слова скрыты.", rules: "Без мата, спама и ссылок. Между сообщениями — 10 секунд.", admin: "Админ", moderator: "Мод", del: "Удалить", open: "Открыть чат", close: "Закрыть" },
  en: { stickers: "Stickers", locked: "This pack is sold in the store", buy: "Go to store", today: "Today", yesterday: "Yesterday", staff_rules: "Staff: no pause, links allowed.", title: "Global chat", placeholder: "Write a message…", empty: "It's quiet here. Say hello first!", deleted: "message deleted", wait: "Wait {n} s", muted: "A moderator has muted you.", banned: "Your account is banned.", link: "Links are not allowed in the global chat.", duplicate: "You already sent this message.", too_long: "300 characters at most.", masked: "Swear words were hidden.", rules: "No swearing, spam or links. 10 seconds between messages.", admin: "Admin", moderator: "Mod", del: "Delete", open: "Open chat", close: "Close" },
  he: { stickers: "מדבקות", locked: "החבילה נמכרת בחנות", buy: "לחנות", today: "היום", yesterday: "אתמול", staff_rules: "צוות: בלי השהיה, קישורים מותרים.", title: "צ׳אט כללי", placeholder: "כתבו הודעה…", empty: "שקט כאן. כתבו ראשונים!", deleted: "ההודעה נמחקה", wait: "המתינו {n} שנ׳", muted: "מנהל השתיק אתכם.", banned: "החשבון שלכם חסום.", link: "אסור לשלוח קישורים בצ׳אט הכללי.", duplicate: "כבר שלחתם את ההודעה הזאת.", too_long: "עד 300 תווים.", masked: "מילים גסות הוסתרו.", rules: "בלי קללות, ספאם וקישורים. 10 שניות בין הודעות.", admin: "מנהל", moderator: "מנחה", del: "מחיקה", open: "פתיחת הצ׳אט", close: "סגירה" },
  ka: { stickers: "სტიკერები", locked: "ნაკრები იყიდება მაღაზიაში", buy: "მაღაზიაში", today: "დღეს", yesterday: "გუშინ", staff_rules: "გუნდი: პაუზის გარეშე, ბმულები ნებადართულია.", title: "საერთო ჩატი", placeholder: "დაწერეთ შეტყობინება…", empty: "აქ ჯერ მშვიდობაა. დაწერეთ პირველმა!", deleted: "შეტყობინება წაშლილია", wait: "მოიცადეთ {n} წმ", muted: "მოდერატორმა ჩატი გაგითიშათ.", banned: "თქვენი ანგარიში დაბლოკილია.", link: "საერთო ჩატში ბმულები აკრძალულია.", duplicate: "ეს შეტყობინება უკვე გაგზავნეთ.", too_long: "მაქსიმუმ 300 სიმბოლო.", masked: "უხამსი სიტყვები დაიმალა.", rules: "გინების, სპამისა და ბმულების გარეშე. შეტყობინებებს შორის — 10 წამი.", admin: "ადმინი", moderator: "მოდ.", del: "წაშლა", open: "ჩატის გახსნა", close: "დახურვა" },
  "es-MX": { stickers: "Stickers", locked: "Este paquete se vende en la tienda", buy: "Ir a la tienda", today: "Hoy", yesterday: "Ayer", staff_rules: "Equipo: sin pausa, enlaces permitidos.", title: "Chat general", placeholder: "Escribe un mensaje…", empty: "Aquí está tranquilo. ¡Saluda primero!", deleted: "mensaje eliminado", wait: "Espera {n} s", muted: "Un moderador te silenció.", banned: "Tu cuenta está bloqueada.", link: "No se permiten enlaces en el chat general.", duplicate: "Ya enviaste este mensaje.", too_long: "Máximo 300 caracteres.", masked: "Se ocultaron palabras ofensivas.", rules: "Sin groserías, spam ni enlaces. 10 segundos entre mensajes.", admin: "Admin", moderator: "Mod", del: "Eliminar", open: "Abrir chat", close: "Cerrar" },
};

const SEEN_KEY = "lotbound.globalChat.seen";

/** Floating site-wide chat (every page except a match, which has its own table chat). */
export function GlobalChat() {
  const { data: me } = useGetCurrentPlayer();
  const { lang } = useI18n();
  const tx = T[lang] ?? T.en;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [packTab, setPackTab] = useState("coin");
  const packName = usePackName();
  const [text, setText] = useState("");
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(SEEN_KEY)) || 0);
  const listRef = useRef<HTMLDivElement>(null);

  const chat = useQuery({
    queryKey: ["global-chat"],
    queryFn: () => adminFetch<ChatPage>("/chat"),
    enabled: !!me,
    refetchInterval: open ? 3000 : 20000,
  });
  const messages = chat.data?.messages ?? [];
  const lastId = messages.at(-1)?.id ?? 0;
  const unread = useMemo(() => messages.filter((m) => m.id > seen && m.playerId !== me?.id && !m.isDeleted).length, [messages, seen, me?.id]);

  // Server-side pause after a reload.
  useEffect(() => {
    if (chat.data?.waitSec) setWaitUntil((w) => Math.max(w, Date.now() + chat.data!.waitSec * 1000));
  }, [chat.data?.waitSec]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (waitUntil <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [waitUntil]);

  useEffect(() => {
    if (!open || !lastId) return;
    setSeen(lastId);
    localStorage.setItem(SEEN_KEY, String(lastId));
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, lastId]);

  const send = useMutation({
    mutationFn: (body: { text: string } | { sticker: string }) => adminFetch<{ message: ChatMessage; masked: boolean; waitSec: number }>("/chat", { method: "POST", body }),
    onSuccess: (r, body) => {
      if ("text" in body) setText(""); else setPicker(false);
      if (r.waitSec) setWaitUntil(Date.now() + r.waitSec * 1000);
      if (r.masked) toast({ title: tx.masked });
      void qc.invalidateQueries({ queryKey: ["global-chat"] });
    },
    onError: (e) => {
      const err = e as AdminApiError & { code?: string };
      const msg = String(err.message ?? "");
      const wait = msg.match(/Wait (\d+)/)?.[1];
      if (wait) { setWaitUntil(Date.now() + Number(wait) * 1000); return; }
      const known = msg.includes("Links") ? tx.link : msg.includes("already sent") ? tx.duplicate : msg.includes("300") ? tx.too_long : msg.includes("muted") ? tx.muted : msg.includes("banned") ? tx.banned : msg.includes("sticker pack") ? tx.locked : msg;
      toast({ title: known, variant: "destructive" });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => adminFetch(`/chat/${id}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["global-chat"] }),
    onError: (e) => toast({ title: String((e as Error).message), variant: "destructive" }),
  });

  if (!me) return null;
  const waitSec = Math.max(0, Math.ceil((waitUntil - now) / 1000));
  const canPost = chat.data?.canPost ?? true;
  const submit = () => {
    const value = text.trim();
    if (!value || waitSec > 0 || send.isPending || !canPost) return;
    send.mutate({ text: value });
  };
  const sendSticker = (sticker: string) => {
    if (waitSec > 0 || send.isPending || !canPost) return;
    send.mutate({ sticker });
  };
  const packs = chat.data?.stickerPacks ?? [];
  const activePack = packs.find((p) => p.id === packTab) ?? packs[0];
  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(Date.now() - 86_400_000);
    if (d.toDateString() === today.toDateString()) return tx.today;
    if (d.toDateString() === yesterday.toDateString()) return tx.yesterday;
    return d.toLocaleDateString(lang, { day: "numeric", month: "long", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
  };

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={tx.open}
          className="fixed z-40 end-4 bottom-20 lg:bottom-5 h-12 w-12 rounded-full gold-btn grid place-items-center shadow-lg" data-testid="button-open-global-chat">
          <MessageCircle className="h-5 w-5" />
          {unread > 0 && <span className="absolute -top-1 -end-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-[11px] font-bold text-white grid place-items-center" data-testid="global-chat-unread">{unread > 99 ? "99+" : unread}</span>}
        </button>
      )}
      {open && (
        <section className="fixed z-50 inset-x-2 bottom-[4.5rem] lg:inset-x-auto lg:end-5 lg:bottom-5 lg:w-[380px] h-[min(70dvh,560px)] panel flex flex-col shadow-2xl border border-border bg-background/95 backdrop-blur" data-testid="global-chat">
          <header className="flex items-center gap-2 px-3 py-2.5 border-b border-border">
            <MessageCircle className="h-4 w-4 text-primary" />
            <h2 className="font-display text-base flex-1">{tx.title}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={tx.close} className="h-8 w-8 grid place-items-center rounded-md hover:bg-muted"><X className="h-4 w-4" /></button>
          </header>
          <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-2.5" data-testid="global-chat-messages">
            {messages.length === 0 && <p className="text-sm text-muted-foreground text-center mt-8">{tx.empty}</p>}
            {messages.map((m, i) => {
              const mine = m.playerId === me.id;
              const newDay = i === 0 || new Date(messages[i - 1]!.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
              const staffRole = m.role === "admin" || m.role === "moderator";
              return (
                <div key={m.id}>
                {newDay && <div className="my-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground" data-testid="global-chat-day"><span className="h-px flex-1 bg-border" />{dayLabel(m.createdAt)}<span className="h-px flex-1 bg-border" /></div>}
                <div className="group flex gap-2" data-testid={`global-chat-message-${m.id}`}>
                  <Avatar name={m.username} vip={m.isVip} size={28} avatar={m.avatar} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className={cn("font-semibold truncate", mine && "text-primary")}>{m.username}</span>
                      {staffRole && <span className="inline-flex items-center gap-0.5 rounded bg-primary/15 px-1 text-[10px] font-bold text-primary"><Shield className="h-2.5 w-2.5" />{m.role === "admin" ? tx.admin : tx.moderator}</span>}
                      <time dateTime={m.createdAt} title={new Date(m.createdAt).toLocaleString(lang)} className="text-[10px] text-muted-foreground">{new Date(m.createdAt).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })}</time>
                      {chat.data?.isStaff && !m.isDeleted && (
                        <button type="button" onClick={() => remove.mutate(m.id)} title={tx.del} className="ms-auto opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground hover:text-destructive" data-testid={`button-delete-chat-${m.id}`}><Trash2 className="h-3.5 w-3.5" /></button>
                      )}
                    </div>
                    {m.sticker && !m.isDeleted
                      ? <Sticker id={m.sticker} size={104} className="mt-0.5" />
                      : <p className={cn("text-sm break-words whitespace-pre-wrap", m.isDeleted && "italic text-muted-foreground")}>{m.isDeleted ? tx.deleted : m.text}</p>}
                  </div>
                </div>
                </div>
              );
            })}
          </div>
          <footer className="border-t border-border p-2.5 space-y-1.5">
            {!canPost ? (
              <p className="text-xs text-destructive text-center py-2">{me.isBanned ? tx.banned : tx.muted}</p>
            ) : (
              <>
              {picker && activePack && (
                <div className="rounded-md border border-border bg-card/80" data-testid="sticker-picker">
                  <div className="flex gap-1 overflow-x-auto border-b border-border p-1">
                    {packs.map((p) => (
                      <button key={p.id} type="button" onClick={() => setPackTab(p.id)} title={packName(p.id)}
                        className={cn("relative shrink-0 rounded-md p-0.5", p.id === activePack.id ? "bg-primary/20" : "hover:bg-muted")} data-testid={`sticker-pack-${p.id}`}>
                        <Sticker id={p.stickers[0]!} size={34} animate={false} />
                        {!p.owned && <Lock className="absolute bottom-0 end-0 h-3 w-3 text-primary" />}
                      </button>
                    ))}
                  </div>
                  <div className="px-2 pt-1.5 text-[11px] font-semibold text-muted-foreground">{packName(activePack.id)}</div>
                  <div className="relative grid grid-cols-5 gap-1 p-1.5 max-h-44 overflow-y-auto">
                    {activePack.stickers.map((st) => (
                      <button key={st} type="button" disabled={!activePack.owned || waitSec > 0 || send.isPending} onClick={() => sendSticker(st)}
                        className="rounded-md p-0.5 hover:bg-muted disabled:hover:bg-transparent disabled:opacity-60" data-testid={`sticker-${st}`}>
                        <Sticker id={st} size={56} animate={false} />
                      </button>
                    ))}
                    {!activePack.owned && (
                      <div className="absolute inset-0 grid place-items-center bg-background/70 backdrop-blur-[1px]">
                        <div className="text-center">
                          <p className="flex items-center justify-center gap-1 text-xs font-semibold"><Lock className="h-3.5 w-3.5 text-primary" />{tx.locked}</p>
                          <Link href="/store" onClick={() => setOpen(false)} className="mt-1.5 inline-flex h-8 items-center rounded-md gold-btn px-3 text-xs font-bold">{tx.buy}</Link>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
                <button type="button" onClick={() => setPicker((v) => !v)} title={tx.stickers} aria-label={tx.stickers}
                  className={cn("h-10 w-10 shrink-0 grid place-items-center rounded-md border border-border", picker ? "text-primary border-primary" : "hover:bg-muted")} data-testid="button-sticker-picker">
                  <Smile className="h-5 w-5" />
                </button>
                <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder={tx.placeholder}
                  className="flex-1 min-w-0 h-10 rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary" data-testid="input-global-chat" />
                <button type="submit" disabled={!text.trim() || waitSec > 0 || send.isPending}
                  className="h-10 min-w-[64px] px-3 rounded-md gold-btn font-bold text-sm disabled:opacity-50 grid place-items-center" data-testid="button-send-global-chat">
                  {waitSec > 0 ? `${waitSec}s` : <Send className="h-4 w-4" />}
                </button>
              </form>
              </>
            )}
            <p className="text-[10px] text-muted-foreground text-center">{waitSec > 0 ? tx.wait.replace("{n}", String(waitSec)) : chat.data?.isStaff ? tx.staff_rules : tx.rules}</p>
          </footer>
        </section>
      )}
    </>
  );
}
