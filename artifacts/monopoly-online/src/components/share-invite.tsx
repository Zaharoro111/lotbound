import { useState } from "react";
import { Check, Copy, Share2, UserPlus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TX: Record<Lang, { site: string; table: string; siteText: string; tableText: string; copy: string; copied: string; more: string; title: string }> = {
  uk: { site: "Покликати друзів", table: "Покликати", siteText: "Го зі мною в Lotbound: онлайн-гра в стилі «Монополії». Безкоштовно, прямо в браузері 🎲", tableText: "Сідай за мій стіл у Lotbound — зіграємо партію онлайн 🎲", copy: "Скопіювати посилання", copied: "Скопійовано", more: "Інші застосунки…", title: "Надіслати запрошення" },
  ru: { site: "Позвать друзей", table: "Позвать", siteText: "Го со мной в Lotbound: онлайн-игра в стиле «Монополии». Бесплатно, прямо в браузере 🎲", tableText: "Садись за мой стол в Lotbound — сыграем партию онлайн 🎲", copy: "Скопировать ссылку", copied: "Скопировано", more: "Другие приложения…", title: "Отправить приглашение" },
  en: { site: "Invite friends", table: "Invite", siteText: "Play Lotbound with me: a free online property-trading board game, right in the browser 🎲", tableText: "Join my table in Lotbound, let's play a property-trading board game online 🎲", copy: "Copy link", copied: "Copied", more: "Other apps…", title: "Send an invite" },
  he: { site: "הזמנת חברים", table: "הזמנה", siteText: "בואו לשחק איתי ב-Lotbound: משחק לוח אונליין על נדל\"ן, בחינם בדפדפן 🎲", tableText: "בואו לשולחן שלי ב-Lotbound 🎲", copy: "העתקת קישור", copied: "הועתק", more: "אפליקציות אחרות…", title: "שליחת הזמנה" },
  ka: { site: "მეგობრების მოწვევა", table: "მოწვევა", siteText: "ითამაშე ჩემთან ერთად Lotbound-ში: ონლაინ თამაში „მონოპოლიის“ სტილში, უფასოდ ბრაუზერში 🎲", tableText: "შემოუერთდი ჩემს მაგიდას Lotbound-ში 🎲", copy: "ბმულის კოპირება", copied: "დაკოპირდა", more: "სხვა აპები…", title: "მოწვევის გაგზავნა" },
  "es-MX": { site: "Invitar amigos", table: "Invitar", siteText: "Juega Lotbound conmigo: un juego de mesa online de comprar y negociar propiedades, gratis en el navegador 🎲", tableText: "Únete a mi mesa en Lotbound 🎲", copy: "Copiar enlace", copied: "Copiado", more: "Otras apps…", title: "Enviar invitación" },
};

/** Share targets: each opens the app's own share screen with the text and link filled in. */
function targets(url: string, text: string) {
  const u = encodeURIComponent(url), t = encodeURIComponent(text), both = encodeURIComponent(`${text} ${url}`);
  return [
    { name: "Telegram", color: "#2AABEE", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { name: "Viber", color: "#7360F2", href: `viber://forward?text=${both}` },
    { name: "WhatsApp", color: "#25D366", href: `https://wa.me/?text=${both}` },
    { name: "X", color: "#E7E9EA", href: `https://x.com/intent/post?text=${t}&url=${u}` },
    { name: "Facebook", color: "#1877F2", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
  ];
}

/**
 * "Invite friends": sends the site (or, with roomId, the table) link through a messenger.
 * Nothing is posted by itself: the chosen app opens with a ready message the player sends.
 */
export function ShareInvite({ roomId, compact, className }: { roomId?: number; compact?: boolean; className?: string }) {
  const { lang } = useI18n();
  const tx = TX[lang] ?? TX.en;
  const [copied, setCopied] = useState(false);
  const url = roomId ? `${window.location.origin}/game/${roomId}` : `${window.location.origin}/`;
  const text = roomId ? tx.tableText : tx.siteText;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" title={tx.title} data-testid={roomId ? "button-invite-table" : "button-invite-friends"}
          className={cn(compact
            ? "h-10 sm:h-8 px-2.5 sm:px-3 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#324A68] text-xs font-semibold text-[#D0E4F7] flex items-center gap-1.5 transition-colors"
            : "h-12 px-6 rounded-lg border border-border font-bold flex items-center gap-2 hover:bg-muted transition-colors", className)}>
          <UserPlus className={compact ? "h-3.5 w-3.5 text-[#4ADE80]" : "h-4 w-4 text-[#4ADE80]"} />
          {roomId ? tx.table : tx.site}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-2">
        <div className="px-2 pb-2 pt-1 text-xs font-semibold text-muted-foreground">{tx.title}</div>
        <div className="grid grid-cols-1 gap-1">
          {targets(url, text).map((x) => (
            <a key={x.name} href={x.href} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-muted" data-testid={`share-${x.name.toLowerCase()}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />{x.name}
            </a>
          ))}
          {canNativeShare && (
            <button type="button" onClick={() => void navigator.share({ title: "Lotbound", text, url }).catch(() => {})}
              className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-muted text-start">
              <Share2 className="h-3.5 w-3.5" />{tx.more}
            </button>
          )}
          <button type="button" onClick={() => void copy()} className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-muted text-start" data-testid="share-copy">
            {copied ? <Check className="h-3.5 w-3.5 text-[#4ADE80]" /> : <Copy className="h-3.5 w-3.5" />}{copied ? tx.copied : tx.copy}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
