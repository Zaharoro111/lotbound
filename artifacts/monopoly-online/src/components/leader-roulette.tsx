import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Gem, Landmark } from "lucide-react";
import { getGetCurrentPlayerQueryKey, getListStoreItemsQueryKey, useGetCurrentPlayer, type PlayerProfile, type StoreItem } from "@workspace/api-client-react";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { LEGENDARY_LEADER_SLUGS, LegendaryDrop } from "@/components/legendary-drop";
import { errMsg } from "@/components/shell";
import { useToast } from "@/hooks/use-toast";
import { AdminApiError, adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { LEADER_PREFIX, useAvatarLabel, useLeaderNames } from "@/lib/leaders";
import { cn } from "@/lib/utils";

const COST = 700;
const BATCH = 10;

const BATCH_TEXT: Record<Lang, { ten: string; progress: string; results: string; stopped: string }> = {
  uk: { ten: "×10 за 7000", progress: "Скликаємо саміт", results: "Твій улов за 10 прокруток", stopped: "Зупинилися раніше" },
  ru: { ten: "×10 за 7000", progress: "Созываем саммит", results: "Твой улов за 10 прокруток", stopped: "Остановились раньше" },
  en: { ten: "×10 for 7000", progress: "Calling the summit", results: "Your haul from 10 spins", stopped: "Stopped early" },
  he: { ten: "×10 ב־7000", progress: "מכנסים פסגה", results: "השלל שלך מ־10 סיבובים", stopped: "נעצר מוקדם" },
  ka: { ten: "×10 — 7000", progress: "სამიტს ვიწვევთ", results: "შენი ნადავლი 10 ტრიალიდან", stopped: "ადრე შეჩერდა" },
  "es-MX": { ten: "×10 por 7000", progress: "Convocando la cumbre", results: "Tu botín de 10 giros", stopped: "Se detuvo antes" },
};

const TEXT: Record<Lang, { kicker: string; title: string; desc: string; odds: string; spin: string; credits: string; now: string; former: string }> = {
  uk: { kicker: "Саміт у кишені", title: "Збери свою «Велику вісімку»… тисяч", desc: "Глави держав і урядів усіх країн — з 1988 року й до сьогодні. Справжні фото, жодних дипломатичних нот.", odds: "Рівні шанси для кожного лідера, якого ще немає", spin: "Скликати саміт за 700 кристалів", credits: "Автори й ліцензії фото", now: "Чинний", former: "Колишній" },
  ru: { kicker: "Саммит в кармане", title: "Собери свою «Большую восьмёрку»… тысяч", desc: "Главы государств и правительств всех стран — с 1988 года и до сегодня. Настоящие фото, никаких дипломатических нот.", odds: "Равные шансы для каждого лидера, которого ещё нет", spin: "Созвать саммит за 700 кристаллов", credits: "Авторы и лицензии фото", now: "Действующий", former: "Бывший" },
  en: { kicker: "Pocket Summit", title: "Collect your own G8… thousand", desc: "Heads of state and government of every country, from 1988 to today. Real photos, no diplomatic notes.", odds: "Equal odds for every leader you don't have yet", spin: "Call a summit for 700 gems", credits: "Photo authors and licenses", now: "In office", former: "Former" },
  he: { kicker: "פסגה בכיס", title: "אספו את ה‑G8 שלכם… אלפים", desc: "ראשי מדינות וממשלות מכל המדינות, מ‑1988 ועד היום. תמונות אמיתיות, בלי איגרות דיפלומטיות.", odds: "סיכוי שווה לכל מנהיג שעוד אין לך", spin: "כנסו פסגה ב‑700 יהלומים", credits: "צלמים ורישיונות", now: "מכהן", former: "לשעבר" },
  ka: { kicker: "სამიტი ჯიბეში", title: "შეაგროვე შენი „დიდი რვიანი“… ათასი", desc: "ყველა ქვეყნის სახელმწიფოსა და მთავრობის მეთაურები — 1988 წლიდან დღემდე. ნამდვილი ფოტოები, დიპლომატიური ნოტების გარეშე.", odds: "თანაბარი შანსი ყველა ლიდერისთვის, რომელიც ჯერ არ გაქვს", spin: "სამიტის მოწვევა 700 კრისტალად", credits: "ფოტოების ავტორები და ლიცენზიები", now: "მოქმედი", former: "ყოფილი" },
  "es-MX": { kicker: "Cumbre de bolsillo", title: "Arma tu propio G8… mil", desc: "Jefes de Estado y de gobierno de todos los países, de 1988 a hoy. Fotos reales, sin notas diplomáticas.", odds: "Las mismas probabilidades para cada líder que aún no tienes", spin: "Convocar la cumbre por 700 gemas", credits: "Autores y licencias de las fotos", now: "En funciones", former: "Exmandatario" },
};

type Reel = { runId: string; slugs: string[]; prize: StoreItem; targetX: number };

/** Third wheel in the store: leader photos, kept apart so they do not crowd out the other avatars. */
export function LeaderRoulette() {
  const { t, lang, fmt } = useI18n();
  const tx = TEXT[lang] ?? TEXT.en;
  const reduceMotion = useReducedMotion();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: me } = useGetCurrentPlayer();
  const names = useLeaderNames();
  const label = useAvatarLabel();
  const [reel, setReel] = useState<Reel | null>(null);
  const [prize, setPrize] = useState<StoreItem | null>(null);
  const [legendary, setLegendary] = useState<string | null>(null);
  const [batchDone, setBatchDone] = useState<number | null>(null);
  const [batchResults, setBatchResults] = useState<StoreItem[] | null>(null);
  const btx = BATCH_TEXT[lang] ?? BATCH_TEXT.en;
  const closeLegendary = useCallback(() => setLegendary(null), []);
  const requestId = useRef<string | null>(null);

  const spin = useMutation({
    mutationFn: () => adminFetch<{ prize: StoreItem; player: PlayerProfile }>("/store/leader-roulette/spin", { method: "POST", body: { requestId: requestId.current } }),
    onSuccess: (result) => {
      requestId.current = null;
      qc.setQueryData(getGetCurrentPlayerQueryKey(), result.player);
      const pool = Object.keys(names.data ?? {});
      const slugs = Array.from({ length: 28 }, () => `${LEADER_PREFIX}${pool[Math.floor(Math.random() * pool.length)] ?? ""}`);
      slugs.push(result.prize.slug);
      setReel({ runId: crypto.randomUUID(), slugs, prize: result.prize, targetX: -((slugs.length - 1) * 112 + 52) });
    },
    onError: (e) => { requestId.current = null; toast({ title: errMsg(e), variant: "destructive" }); },
  });

  const busy = spin.isPending || reel !== null || batchDone !== null;
  const start = () => {
    if (busy) return;
    requestId.current ??= crypto.randomUUID();
    setPrize(null);
    setBatchResults(null);
    spin.mutate();
  };

  /** Ten ordinary spins one after another: each is its own idempotent request, so no duplicates and no double charge. */
  const startTen = async () => {
    if (busy) return;
    setPrize(null);
    setBatchResults(null);
    setBatchDone(0);
    const prizes: StoreItem[] = [];
    let failure: string | null = null;
    for (let i = 0; i < BATCH; i += 1) {
      const id = crypto.randomUUID();
      const once = () => adminFetch<{ prize: StoreItem; player: PlayerProfile }>("/store/leader-roulette/spin", { method: "POST", body: { requestId: id } });
      try {
        let result;
        try {
          result = await once();
        } catch (e) {
          // A dropped connection is retried once with the same request id, which never charges twice.
          if (e instanceof AdminApiError && e.status < 500) throw e;
          result = await once();
        }
        prizes.push(result.prize);
        qc.setQueryData(getGetCurrentPlayerQueryKey(), result.player);
        setBatchDone(i + 1);
      } catch (e) {
        failure = errMsg(e);
        break;
      }
    }
    setBatchDone(null);
    void qc.invalidateQueries({ queryKey: getListStoreItemsQueryKey() });
    if (prizes.length) setBatchResults(prizes);
    if (failure) toast({ title: prizes.length ? `${btx.stopped}: ${failure}` : failure, variant: "destructive" });
    const legend = prizes.find((p) => LEGENDARY_LEADER_SLUGS.has(p.slug));
    if (legend) setLegendary(legend.slug);
  };
  const nameOf = (slug: string) => label({ slug, name: "" });
  const isCurrent = (slug: string) => names.data?.[slug.slice(LEADER_PREFIX.length)]?.[2] === 1;

  return (
    <section className="panel mb-8 overflow-hidden rounded-xl border border-secondary/30 bg-gradient-to-br from-secondary/10 via-card to-card p-5 md:p-6" data-testid="leader-roulette">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-secondary"><Landmark className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-[0.2em]">{tx.kicker}</span></div>
          <h2 className="mt-2 font-display text-2xl">{tx.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{tx.desc} {names.data ? `(${fmt(Object.keys(names.data).length)})` : ""}</p>
          <a href={`${import.meta.env.BASE_URL}leaders/credits.html`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-primary/80 underline-offset-2 hover:underline">{tx.credits}</a>
          <div className="mt-3 inline-flex rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs font-semibold">{tx.odds}</div>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <div className="flex items-center gap-2 text-lg font-bold text-secondary"><Gem className="h-5 w-5" />{COST}</div>
          <button type="button" onClick={start} disabled={busy || !me || me.gems < COST || !names.data}
            className="gold-btn h-11 rounded-md px-6 font-bold disabled:opacity-50" data-testid="button-leader-roulette-spin"
            title={me && me.gems < COST ? t("not_enough_gems") : undefined}>
            {busy ? t("loading") : tx.spin}
          </button>
          <button type="button" onClick={() => void startTen()} disabled={busy || !me || me.gems < COST * BATCH || !names.data}
            className="h-10 rounded-md border border-primary/60 bg-primary/10 px-5 text-sm font-bold text-primary transition-colors hover:bg-primary/20 disabled:opacity-50" data-testid="button-leader-roulette-spin-10"
            title={me && me.gems < COST * BATCH ? t("not_enough_gems") : undefined}>
            {batchDone !== null ? `${btx.progress} ${batchDone}/${BATCH}` : btx.ten}
          </button>
        </div>
      </div>

      {reel && (
        <div className="relative mt-5 h-36 overflow-hidden rounded-xl border border-secondary/35 bg-[#0A111B] shadow-inner" data-testid="leader-roulette-reel">
          <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[3px] -translate-x-1/2 rounded-full bg-primary shadow-[0_0_14px_rgba(245,197,24,0.85)]" />
          <motion.div key={reel.runId} initial={{ x: 0 }} animate={{ x: reel.targetX }}
            transition={{ duration: reduceMotion ? 0.35 : 5, ease: [0.12, 0.82, 0.16, 1] }}
            onAnimationComplete={() => {
              setPrize(reel.prize);
              if (LEGENDARY_LEADER_SLUGS.has(reel.prize.slug)) setLegendary(reel.prize.slug);
              setReel(null);
              void qc.invalidateQueries({ queryKey: getListStoreItemsQueryKey() });
            }}
            className="absolute left-1/2 top-1/2 flex -translate-y-1/2 gap-2">
            {reel.slugs.map((slug, i) => (
              <div key={`${reel.runId}-${i}`} className={cn("grid h-32 w-[104px] shrink-0 place-items-center rounded-lg border bg-card/95 p-2 text-center shadow-md", i === reel.slugs.length - 1 ? "border-primary/80" : "border-border")}>
                <div className="h-14 w-14"><AvatarArtwork slug={slug} /></div>
                <span className="line-clamp-2 text-[10px] font-semibold leading-tight">{nameOf(slug)}</span>
              </div>
            ))}
          </motion.div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {prize && (
          <motion.div key={prize.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
            className="mt-5 flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3" data-testid="leader-roulette-last-prize">
            <div className="h-14 w-14 shrink-0"><AvatarArtwork slug={prize.slug} /></div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">{isCurrent(prize.slug) ? tx.now : tx.former}</div>
              <div className="truncate font-semibold">{nameOf(prize.slug)}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {batchResults && (
        <div className="mt-5" data-testid="leader-roulette-batch-results">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-secondary">{btx.results}</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {batchResults.map((item, i) => {
              const legend = LEGENDARY_LEADER_SLUGS.has(item.slug);
              return (
                <motion.div key={`${item.id}-${i}`}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ delay: reduceMotion ? 0 : i * 0.12, type: "spring", stiffness: 260, damping: 18 }}
                  className={cn("flex flex-col items-center gap-1.5 rounded-lg border bg-card/90 p-2.5 text-center", legend ? "border-primary shadow-[0_0_18px_rgba(245,197,24,0.55)]" : "border-border")}>
                  <div className="h-14 w-14"><AvatarArtwork slug={item.slug} /></div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">{isCurrent(item.slug) ? tx.now : tx.former}</div>
                  <div className="line-clamp-2 text-xs font-semibold leading-tight">{nameOf(item.slug)}</div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      <AnimatePresence>
        {legendary && <LegendaryDrop key={legendary} slug={legendary} name={nameOf(legendary)} onClose={closeLegendary} />}
      </AnimatePresence>
    </section>
  );
}
