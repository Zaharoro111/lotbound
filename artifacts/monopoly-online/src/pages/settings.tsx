import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Crown, KeyRound, Languages, Music, Repeat, Snowflake, Sparkles, User, Wand2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { WINTER_TRACK_CREDIT, setWinterPref, useWinterPrefs } from "@/lib/winter";
import {
  useGetCurrentPlayer, useUpdateCurrentPlayer, useCreateGuestSession, useListStoreItems, useGetLeaderboard,
  getGetCurrentPlayerQueryKey, getListStoreItemsQueryKey, getGetLeaderboardQueryKey, type PlayerProfileUpdate,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { LANGS, type Lang, type TKey } from "@/lib/i18n";
import { Avatar, PageHeader, errMsg, nicknameEffectClass } from "@/components/shell";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { useAvatarLabel } from "@/lib/leaders";
import { CAT_ICON, EQUIP_FIELD } from "@/pages/store";
import { cn } from "@/lib/utils";

export default function Settings() {
  const { t, lang, setLang, title } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: me, isLoading } = useGetCurrentPlayer();
  const avatarLabel = useAvatarLabel();
  const items = useListStoreItems({ query: { queryKey: getListStoreItemsQueryKey() } });
  const lb = useGetLeaderboard({ query: { queryKey: getGetLeaderboardQueryKey() } });
  const [name, setName] = useState("");
  const [sw, setSw] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminPending, setAdminPending] = useState(false);
  useEffect(() => { if (me) setName(me.username); }, [me?.username]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useUpdateCurrentPlayer({ mutation: {
    onSuccess: (p) => { qc.setQueryData(getGetCurrentPlayerQueryKey(), p); toast({ title: t("saved") }); },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  } });
  const createGuest = useCreateGuestSession({ mutation: {
    onSuccess: (p) => { qc.clear(); qc.setQueryData(getGetCurrentPlayerQueryKey(), p); setSw(""); toast({ title: p.username }); },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  } });

  const adminLogin = async () => {
    setAdminPending(true);
    try {
      const response = await fetch("/api/auth/admin", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.error ?? `HTTP ${response.status}`);
      qc.setQueryData(getGetCurrentPlayerQueryKey(), body);
      setAdminPassword("");
      toast({ title: t("admin_login_ok") });
    } catch (e) {
      toast({ title: errMsg(e), variant: "destructive" });
    } finally {
      setAdminPending(false);
    }
  };

  if (isLoading || !me) return <div className="mx-auto max-w-4xl px-4 py-10 space-y-4"><Skeleton className="h-40" /><Skeleton className="h-60" /></div>;

  const slots = (["token_skin", "dice_skin", "board_theme", "avatar", "avatar_frame", "nickname_effect", "avatar_effect"] as const).map((c) => ({
    cat: c, field: EQUIP_FIELD[c]!, label: t(`cat_${c}` as TKey),
    owned: (items.data ?? []).filter((i) => i.category === c && me.ownedItemIds.includes(i.id)),
    current: me[EQUIP_FIELD[c] as keyof typeof me] as string,
  }));
  const unlockedTitles = (lb.data?.titles ?? []).filter((x) => x.unlocked);

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 py-10">
      <PageHeader kicker={t("nav_settings")} title={t("settings_title")} />
      <div className="grid lg:grid-cols-[300px_1fr] gap-5">
        <div className="panel p-6 flex flex-col items-center text-center h-fit">
          <Avatar name={me.username} vip={me.isVip} size={84} avatar={me.equippedAvatar} frame={me.equippedAvatarFrame} effect={me.equippedAvatarEffect} />
          <div className="font-display text-xl mt-4 flex items-center gap-1.5"><span className={cn("break-all", nicknameEffectClass(me.equippedNicknameEffect))}>{me.username}</span>{me.isVip && <Crown className="h-4 w-4 text-primary" />}</div>
          <div className="text-secondary text-sm">{title(me.activeTitle)}</div>
          <div className="grid grid-cols-3 gap-2 w-full mt-5 text-center">
            {[{ l: t("level"), v: me.level }, { l: t("rating"), v: me.rating }, { l: t("wins"), v: me.wins }].map((x) => (
              <div key={x.l} className="rounded-md bg-muted/60 py-2"><div className="font-display text-lg">{x.v}</div><div className="text-[10px] text-muted-foreground">{x.l}</div></div>
            ))}
          </div>
          <div className="w-full mt-4 text-start">
            <div className="flex justify-between text-[11px] text-muted-foreground mb-1"><span>XP</span><span className="font-mono">{me.xp}</span></div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: `${me.xp % 1000 / 10}%` }} /></div>
          </div>
          <div className="mt-4 text-xs text-muted-foreground">{t("role_status")}: <b className="text-foreground">{t(`role_${me.role}` as TKey)}</b></div>
        </div>

        <div className="space-y-5">
          <Section icon={User} title={t("profile")}>
            <div className="flex gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} data-testid="input-username" />
              <button onClick={() => update.mutate({ data: { username: name.trim() } })} disabled={update.isPending || name.trim().length < 2 || name === me.username}
                className="gold-btn h-9 px-5 rounded-md font-bold text-sm disabled:opacity-50" data-testid="button-save-username">{t("save")}</button>
            </div>
          </Section>

          <Section icon={Languages} title={t("language")}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LANGS.map((l) => (
                <button key={l.code} onClick={() => setLang(l.code)} data-testid={`button-lang-${l.code}`}
                  className={cn("h-14 rounded-lg border px-3 flex items-center gap-3 text-start transition-colors", lang === l.code ? "border-primary bg-primary/10" : "border-border hover:border-secondary")}>
                  <span className={cn("h-8 w-8 rounded-md grid place-items-center text-[11px] font-bold", lang === l.code ? "gold-btn" : "bg-muted")}>{l.short}</span>
                  <span className="text-sm font-semibold flex-1" dir={l.code === "he" ? "rtl" : "ltr"}>{l.label}</span>
                  {lang === l.code && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          </Section>

          <Section icon={Wand2} title={t("loadout")}>
            <div className="grid sm:grid-cols-2 gap-3">
              {slots.map((s) => {
                const Icon = CAT_ICON[s.cat];
                const defaultValue = s.cat === "avatar" ? "none" : "default";
                return (
                  <div key={s.cat} className="rounded-lg border border-border p-3">
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5 mb-2"><Icon className="h-3.5 w-3.5" />{s.label}</div>
                    <Select value={s.current || defaultValue} onValueChange={(v) => update.mutate({ data: { [s.field]: v } as PlayerProfileUpdate })}>
                      <SelectTrigger data-testid={`select-${s.cat}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                      <SelectItem value={defaultValue}>{t("default")}</SelectItem>
                      {(s.cat === "nickname_effect" || s.cat === "avatar_effect") && <SelectItem value="none">{t("default")}</SelectItem>}
                        {s.owned.map((i) => <SelectItem key={i.id} value={i.slug}>
                          <span className="flex items-center gap-2">
                            {s.cat === "avatar" && <span className="h-6 w-6 shrink-0"><AvatarArtwork slug={i.slug} /></span>}
                            {avatarLabel(i)}
                          </span>
                        </SelectItem>)}
                        {s.current && s.current !== "default" && !s.owned.some((i) => i.slug === s.current) && <SelectItem value={s.current}>{s.current}</SelectItem>}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
              <div className="rounded-lg border border-border p-3 sm:col-span-2">
                <div className="text-xs text-muted-foreground flex items-center gap-1.5 mb-2"><Crown className="h-3.5 w-3.5" />{t("active_title")}</div>
                <Select value={me.activeTitle || "none"} onValueChange={(v) => update.mutate({ data: { activeTitle: v === "none" ? "" : v } })}>
                  <SelectTrigger data-testid="select-title"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {unlockedTitles.map((x) => <SelectItem key={x.key} value={x.key}>{title(x.key)}</SelectItem>)}
                    {me.activeTitle && !unlockedTitles.some((x) => x.key === me.activeTitle) && <SelectItem value={me.activeTitle}>{title(me.activeTitle)}</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Section>

          <WinterSettings />

          <Section icon={Repeat} title={t("session")}>
            <p className="text-sm text-muted-foreground mb-3">{t("session_sub")}</p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (sw.trim().length >= 2) createGuest.mutate({ data: { username: sw.trim() } }); }}>
              <Input value={sw} onChange={(e) => setSw(e.target.value)} maxLength={24} placeholder={t("username")} data-testid="input-switch-session" />
              <button type="submit" disabled={createGuest.isPending || sw.trim().length < 2} className="h-9 px-5 rounded-md border border-secondary/60 text-secondary font-bold text-sm disabled:opacity-40" data-testid="button-switch-session">{t("switch")}</button>
            </form>
          </Section>

          {me.role !== "admin" && (
            <Section icon={KeyRound} title={t("admin_login_title")}>
              <p className="text-sm text-muted-foreground mb-3">{t("admin_login_sub")}</p>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (adminPassword) void adminLogin(); }}>
                <Input type="password" autoComplete="current-password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} maxLength={200} placeholder={t("admin_login_password")} data-testid="input-admin-password" />
                <button type="submit" disabled={adminPending || !adminPassword} className="h-9 px-5 rounded-md border border-secondary/60 text-secondary font-bold text-sm disabled:opacity-40" data-testid="button-admin-login">{t("admin_login_button")}</button>
              </form>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof User; title: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5">
      <h2 className="text-base flex items-center gap-2 mb-4"><Icon className="h-4 w-4 text-primary" />{title}</h2>
      {children}
    </section>
  );
}

const WINTER_TX: Record<Lang, { title: string; sub: string; snow: string; garland: string; music: string; musicSub: string }> = {
  uk: { title: "Новорічний настрій", sub: "Прикраси в лобі й музика на сайті. Вибір зберігається в цьому браузері.", snow: "Снігопад", garland: "Гірлянда по краях", music: "Музика на повторі", musicSub: "«Jingle Bells» у бадьорому аранжуванні; грає на всіх сторінках і за столом після першого кліку" },
  ru: { title: "Новогоднее настроение", sub: "Украшения в лобби и музыка на сайте. Выбор сохраняется в этом браузере.", snow: "Снегопад", garland: "Гирлянда по краям", music: "Музыка на повторе", musicSub: "«Jingle Bells» в бодрой аранжировке; играет на всех страницах и за столом после первого клика" },
  en: { title: "New Year mood", sub: "Lobby decorations and site music. Your choice is saved in this browser.", snow: "Snowfall", garland: "Garland along the edges", music: "Music on repeat", musicSub: "An upbeat “Jingle Bells”; plays on every page and at the table after your first click" },
  he: { title: "אווירת שנה חדשה", sub: "קישוטים בלובי. הבחירה נשמרת בדפדפן הזה.", snow: "שלג יורד", garland: "שרשרת אורות בשוליים", music: "מוזיקה בלופ", musicSub: "“Jingle Bells” בעיבוד קצבי; מתנגן בכל הדפים ובשולחן אחרי הלחיצה הראשונה" },
  ka: { title: "საახალწლო განწყობა", sub: "ლობის მორთულობა. არჩევანი ინახება ამ ბრაუზერში.", snow: "თოვლი", garland: "გირლანდა კიდეებზე", music: "მუსიკა განმეორებით", musicSub: "„Jingle Bells“ ენერგიულ არანჟირებაში; ჟღერს ყველა გვერდზე და მაგიდასთან პირველი დაწკაპუნების შემდეგ" },
  "es-MX": { title: "Ambiente de Año Nuevo", sub: "Adornos del lobby. Tu elección se guarda en este navegador.", snow: "Nevada", garland: "Guirnalda en los bordes", music: "Música en repetición", musicSub: "Un “Jingle Bells” animado; suena en todas las páginas y en la mesa tras tu primer clic" },
};

/** Snow, garland and music switches for the lobby's New Year decorations. */
function WinterSettings() {
  const { lang } = useI18n();
  const tx = WINTER_TX[lang] ?? WINTER_TX.en;
  const prefs = useWinterPrefs();
  const rows: { key: keyof typeof prefs; label: string; sub?: string; icon: typeof Snowflake }[] = [
    { key: "snow", label: tx.snow, icon: Snowflake },
    { key: "garland", label: tx.garland, icon: Sparkles },
    { key: "music", label: tx.music, sub: tx.musicSub, icon: Music },
  ];
  return (
    <Section icon={Snowflake} title={tx.title}>
      <p className="text-sm text-muted-foreground mb-3">{tx.sub}</p>
      <div className="divide-y divide-border rounded-lg border border-border">
        {rows.map((r) => (
          <label key={r.key} className="flex items-center gap-3 px-3 py-3 cursor-pointer">
            <r.icon className="h-4 w-4 text-primary shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold">{r.label}</span>
              {r.sub && <span className="block text-xs text-muted-foreground">{r.sub}</span>}
            </span>
            <Switch checked={prefs[r.key]} onCheckedChange={(v) => setWinterPref(r.key, v)} data-testid={`switch-winter-${r.key}`} />
          </label>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground" data-testid="text-music-credit">
        &ldquo;{WINTER_TRACK_CREDIT.title}&rdquo; — <a className="underline hover:text-foreground" href={WINTER_TRACK_CREDIT.authorUrl} target="_blank" rel="noopener noreferrer">{WINTER_TRACK_CREDIT.author}</a>,{" "}
        <a className="underline hover:text-foreground" href={WINTER_TRACK_CREDIT.licenseUrl} target="_blank" rel="noopener noreferrer">{WINTER_TRACK_CREDIT.license}</a>
      </p>
    </Section>
  );
}
