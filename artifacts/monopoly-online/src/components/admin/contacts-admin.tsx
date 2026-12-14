import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Contact, Save } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { errMsg } from "@/components/shell";
import { CONTACT_META, ContactLinks, contactsKey, type ContactKind } from "@/components/contact-links";

const KINDS: ContactKind[] = ["telegram", "instagram", "tiktok", "youtube", "discord", "x", "facebook", "email", "website"];
type Form = Record<ContactKind | "note", string>;
const EMPTY = Object.fromEntries([...KINDS, "note"].map((k) => [k, ""])) as Form;

const PLACEHOLDER: Record<ContactKind, string> = {
  telegram: "@nickname або https://t.me/…", instagram: "@nickname", tiktok: "@lotbound", youtube: "@channel",
  discord: "https://discord.gg/…", x: "@nickname", facebook: "https://facebook.com/…", email: "name@example.com", website: "https://…",
};

const TX = {
  uk: { title: "Контакти для гравців", hint: "Заповніть потрібні поля: нікнейм (@name) або повне посилання. Порожні поля не показуються. Кнопки з'являться на екрані входу і внизу кожної сторінки.", note: "Підпис (необов'язково)", note_ph: "Пишіть з ідеями та помилками!", save: "Зберегти", saved: "Контакти збережено", preview: "Так це бачать гравці:", admin_only: "Змінювати контакти може лише адміністратор." },
  ru: { title: "Контакты для игроков", hint: "Заполните нужные поля: ник (@name) или полную ссылку. Пустые поля не показываются. Кнопки появятся на экране входа и внизу каждой страницы.", note: "Подпись (необязательно)", note_ph: "Пишите с идеями и ошибками!", save: "Сохранить", saved: "Контакты сохранены", preview: "Так это видят игроки:", admin_only: "Менять контакты может только администратор." },
  en: { title: "Contacts for players", hint: "Fill in the ones you want: a handle (@name) or a full link. Empty fields are hidden. The buttons appear on the sign-in screen and at the bottom of every page.", note: "Caption (optional)", note_ph: "Send ideas and bug reports!", save: "Save", saved: "Contacts saved", preview: "Players see this:", admin_only: "Only an admin can change the contacts." },
};

export function ContactsAdmin({ isAdmin }: { isAdmin: boolean }) {
  const { lang } = useI18n();
  const tx = lang === "uk" || lang === "ru" ? TX[lang] : TX.en;
  const { toast } = useToast();
  const qc = useQueryClient();
  const current = useQuery({ queryKey: ["admin-contacts"], queryFn: () => adminFetch<Partial<Form>>("/admin/contacts"), enabled: isAdmin });
  const [form, setForm] = useState<Form>(EMPTY);
  const [bad, setBad] = useState<string[]>([]);
  useEffect(() => { if (current.data) setForm({ ...EMPTY, ...current.data }); }, [current.data]);
  const save = useMutation({
    mutationFn: () => adminFetch<Partial<Form>>("/admin/contacts", { method: "PUT", body: form }),
    onSuccess: (saved) => { setForm({ ...EMPTY, ...saved }); setBad([]); toast({ title: tx.saved }); void qc.invalidateQueries({ queryKey: contactsKey }); void qc.invalidateQueries({ queryKey: ["admin-contacts"] }); },
    onError: (e) => { toast({ title: errMsg(e), variant: "destructive" }); setBad(KINDS.filter((k) => errMsg(e).includes(k))); },
  });

  if (!isAdmin) return <div className="panel p-10 text-center text-muted-foreground">{tx.admin_only}</div>;
  if (current.isLoading) return <Skeleton className="h-96" />;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]" data-testid="admin-contacts">
      <form className="panel p-5 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <h3 className="text-lg flex items-center gap-2"><Contact className="h-5 w-5 text-primary" />{tx.title}</h3>
          <p className="text-sm text-muted-foreground">{tx.hint}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {KINDS.map((k) => {
            const { icon: Icon, label } = CONTACT_META[k];
            return (
              <div key={k}>
                <Label className="text-xs flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" />{label}</Label>
                <Input className={bad.includes(k) ? "mt-1 border-destructive" : "mt-1"} value={form[k]} placeholder={PLACEHOLDER[k]} maxLength={200}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })} data-testid={`input-contact-${k}`} />
              </div>
            );
          })}
          <div className="sm:col-span-2">
            <Label className="text-xs">{tx.note}</Label>
            <Input className="mt-1" value={form.note} placeholder={tx.note_ph} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} data-testid="input-contact-note" />
          </div>
        </div>
        <button type="submit" disabled={save.isPending} className="gold-btn h-10 px-5 rounded-md font-bold text-sm flex items-center gap-2 disabled:opacity-50" data-testid="button-save-contacts">
          <Save className="h-4 w-4" />{tx.save}</button>
      </form>
      <div className="panel p-5 h-fit">
        <div className="text-xs text-muted-foreground mb-3">{tx.preview}</div>
        <ContactLinks />
      </div>
    </div>
  );
}
