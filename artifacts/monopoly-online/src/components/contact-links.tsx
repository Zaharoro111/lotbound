import { useQuery } from "@tanstack/react-query";
import { Facebook, Globe, Instagram, Mail, MessageCircle, Music2, Send, Twitter, Youtube, type LucideIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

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

const TITLE: Record<string, string> = { uk: "Зв'язатися з автором", ru: "Связаться с автором", en: "Contact the developer" };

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

/** The owner's social links; renders nothing until at least one is set in the admin panel. */
export function ContactLinks({ className }: { className?: string }) {
  const { lang } = useI18n();
  const { data } = useContacts();
  if (!data || data.links.length === 0) return null;
  return (
    <section className={cn("text-center", className)} aria-label={TITLE[lang] ?? TITLE.en} data-testid="contact-links">
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{TITLE[lang] ?? TITLE.en}</div>
      {data.note && <p className="mt-1 text-xs text-muted-foreground">{data.note}</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {data.links.map((l) => {
          const { icon: Icon, label } = CONTACT_META[l.kind];
          return (
            <a key={l.kind} href={l.href} target="_blank" rel="noopener noreferrer" title={`${label}: ${l.value}`}
              className="h-9 px-3 rounded-full border border-border bg-card/70 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary hover:border-primary/40"
              data-testid={`contact-${l.kind}`}>
              <Icon className="h-4 w-4" />{label}
            </a>
          );
        })}
      </div>
    </section>
  );
}
