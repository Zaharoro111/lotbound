import { useQuery } from "@tanstack/react-query";
import { Facebook, Globe, Handshake, Instagram, Mail, MessageCircle, Music2, Send, Twitter, Youtube, type LucideIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type ContactKind = "telegram" | "instagram" | "tiktok" | "youtube" | "discord" | "x" | "facebook" | "email" | "website";
export interface PublicContacts { note: string; links: { kind: ContactKind; value: string; href: string }[] }

export const CONTACT_META: Record<ContactKind, { label: string; icon: LucideIcon }> = {
  telegram: { label: "Telegram", icon: Send },
  instagram: { label: "Instagram", icon: Instagram },
  tiktok: { label: "TikTok", icon: Music2 },
  youtube: { label: "YouTube", icon: Youtube },
  discord: { label: "Discord", icon: MessageCircle },
  x: { label: "X (Twitter)", icon: Twitter },
  facebook: { label: "Facebook", icon: Facebook },
  email: { label: "Email", icon: Mail },
  website: { label: "Website", icon: Globe },
};

const COPY: Record<string, { title: string; sub: string; button: string }> = {
  uk: { title: "Є пропозиція? Звертайтесь!", sub: "Ідеї, співпраця, реклама або помилка в грі — пишіть, я відповім.", button: "Зв'язатися" },
  ru: { title: "Есть предложение? Обращайтесь!", sub: "Идеи, сотрудничество, реклама или ошибка в игре — пишите, я отвечу.", button: "Связаться" },
  en: { title: "Have an offer or idea? Get in touch!", sub: "Ideas, partnerships, ads or a bug in the game — write and I'll answer.", button: "Contact" },
};
const copyFor = (lang: string) => COPY[lang] ?? COPY.en!;

export const contactsKey = ["contacts"] as const;

export function useContacts() {
  return useQuery({
    queryKey: contactsKey,
    queryFn: async (): Promise<PublicContacts> => {
      const r = await fetch("/api/contacts", { credentials: "include" });
      if (!r.ok) return { note: "", links: [] };
      return (await r.json()) as PublicContacts;
    },
    staleTime: 5 * 60_000,
  });
}

const BOT_LABEL: Record<string, string> = { uk: "Бот підтримки", ru: "Бот поддержки", en: "Support bot" };

function LinkButtons({ links }: { links: PublicContacts["links"] }) {
  const { lang } = useI18n();
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-2">
      <a href="https://t.me/lotbound_support_bot" target="_blank" rel="noopener noreferrer" title="@lotbound_support_bot"
        className="h-10 px-4 rounded-full bg-[#229ED9] flex items-center gap-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
        data-testid="contact-support-bot">
        <Send className="h-4 w-4" />{BOT_LABEL[lang] ?? BOT_LABEL.en}
      </a>
      {links.map((l) => {
        const { icon: Icon, label } = CONTACT_META[l.kind];
        return (
          <a key={l.kind} href={l.href} target="_blank" rel="noopener noreferrer" title={`${label}: ${l.value}`}
            className="h-10 px-4 rounded-full border border-primary/40 bg-primary/10 flex items-center gap-2 text-sm font-bold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
            data-testid={`contact-${l.kind}`}>
            <Icon className="h-4 w-4" />{label}
          </a>
        );
      })}
    </div>
  );
}

/** The owner's social links (and the support bot) as a bright card. */
export function ContactLinks({ className }: { className?: string }) {
  const { lang } = useI18n();
  const { data } = useContacts();
  const c = copyFor(lang);
  return (
    <section className={cn("rounded-xl border-2 border-primary/50 bg-gradient-to-br from-primary/15 via-card to-card p-5 text-center shadow-lg shadow-primary/10", className)}
      aria-label={c.title} data-testid="contact-links">
      <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground"><Handshake className="h-5 w-5" /></div>
      <h2 className="font-display text-xl leading-tight text-primary">{c.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{data?.note || c.sub}</p>
      <LinkButtons links={data?.links ?? []} />
    </section>
  );
}

/** Header button that opens the contacts. */
export function ContactButton() {
  const { lang } = useI18n();
  const c = copyFor(lang);
  return (
    <Popover>
      <PopoverTrigger className="h-9 px-2.5 rounded-md border border-primary/60 bg-primary/15 flex items-center gap-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground" data-testid="button-contacts">
        <Handshake className="h-4 w-4" /><span className="hidden sm:inline">{c.button}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 border-0 bg-transparent shadow-none">
        <ContactLinks />
      </PopoverContent>
    </Popover>
  );
}
