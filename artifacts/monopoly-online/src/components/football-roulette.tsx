import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Gem, Trophy } from "lucide-react";
import { getGetCurrentPlayerQueryKey, getListStoreItemsQueryKey, useGetCurrentPlayer, type PlayerProfile, type StoreItem } from "@workspace/api-client-react";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { SpinReel, buildReel } from "@/components/spin-reel";
import { errMsg } from "@/components/shell";
import { useToast } from "@/hooks/use-toast";
import { AdminApiError, adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { FOOTBALL_IDS, FOOTBALL_PREFIX, FOOTBALLERS, footballId } from "@/lib/footballers";
import { useAvatarLabel } from "@/lib/leaders";
import { cn } from "@/lib/utils";

const COST = 400;
const BATCH = 10;
const ENDPOINT = "/store/football-roulette/spin";

const TEXT: Record<Lang, { kicker: string; title: string; desc: string; odds: string; spin: string; ten: string; progress: string; results: string; stopped: string; legend: string; star: string }> = {
  uk: { kicker: "Футбольний барабан", title: "Збери свою збірну мрії", desc: "Легенди й зірки футболу — футболка збірної з номером і прізвищем.", odds: "Рівні шанси для кожного футболіста, якого ще немає", spin: "Крутити за 400 кристалів", ten: "×10 за 4000", progress: "Збираємо склад", results: "Твій склад за 10 прокруток", stopped: "Зупинилися раніше", legend: "Легенда", star: "Зірка" },
  ru: { kicker: "Футбольный барабан", title: "Собери свою сборную мечты", desc: "Легенды и звёзды футбола — футболка сборной с номером и фамилией.", odds: "Равные шансы для каждого футболиста, которого ещё нет", spin: "Крутить за 400 кристаллов", ten: "×10 за 4000", progress: "Собираем состав", results: "Твой состав за 10 прокруток", stopped: "Остановились раньше", legend: "Легенда", star: "Звезда" },
  en: { kicker: "Football reel", title: "Build your dream team", desc: "Football legends and stars — the national shirt with number and name.", odds: "Equal odds for every player you don't have yet", spin: "Spin for 400 gems", ten: "×10 for 4000", progress: "Picking the squad", results: "Your squad from 10 spins", stopped: "Stopped early", legend: "Legend", star: "Star" },
  he: { kicker: "תוף כדורגל", title: "הרכיבו את נבחרת החלומות", desc: "אגדות וכוכבי כדורגל — חולצת הנבחרת עם מספר ושם.", odds: "סיכוי שווה לכל שחקן שעוד אין לך", spin: "סובבו ב־400 יהלומים", ten: "×10 ב־4000", progress: "בוחרים סגל", results: "הסגל שלך מ־10 סיבובים", stopped: "נעצר מוקדם", legend: "אגדה", star: "כוכב" },
  ka: { kicker: "ფეხბურთის ბარაბანი", title: "შეკრიბე ოცნების ნაკრები", desc: "ფეხბურთის ლეგენდები და ვარსკვლავები — ნაკრების მაისური ნომრითა და გვარით.", odds: "თანაბარი შანსი ყველა ფეხბურთელისთვის, რომელიც ჯერ არ გყავს", spin: "დატრიალება 400 კრისტალად", ten: "×10 — 4000", progress: "შემადგენლობას ვკრებთ", results: "შენი შემადგენლობა 10 ტრიალიდან", stopped: "ადრე შეჩერდა", legend: "ლეგენდა", star: "ვარსკვლავი" },
  "es-MX": { kicker: "Tambor futbolero", title: "Arma tu selección soñada", desc: "Leyendas y estrellas del futbol — la playera de la selección con número y nombre.", odds: "Las mismas probabilidades para cada jugador que aún no tienes", spin: "Girar por 400 gemas", ten: "×10 por 4000", progress: "Armando el plantel", results: "Tu plantel de 10 giros", stopped: "Se detuvo antes", legend: "Leyenda", star: "Estrella" },
};

type Reel = { runId: string; slugs: string[]; prize: StoreItem; winnerIndex: number };
type SpinResult = { prize: StoreItem; player: PlayerProfile };

/** Fourth wheel in the store: footballer shirts for 400 gems, one spin or ten in a row. */
export function FootballRoulette() {
  const { t, lang } = useI18n();
  const tx = TEXT[lang] ?? TEXT.en;
  const reduceMotion = useReducedMotion();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: me } = useGetCurrentPlayer();
  const label = useAvatarLabel();
  const [reel, setReel] = useState<Reel | null>(null);
  const [prize, setPrize] = useState<StoreItem | null>(null);
  const [batchDone, setBatchDone] = useState<number | null>(null);
  const [batchResults, setBatchResults] = useState<StoreItem[] | null>(null);
  const requestId = useRef<string | null>(null);

  const randomSlug = () => `${FOOTBALL_PREFIX}${FOOTBALL_IDS[Math.floor(Math.random() * FOOTBALL_IDS.length)]}`;
  const spin = useMutation({
    mutationFn: () => adminFetch<SpinResult>(ENDPOINT, { method: "POST", body: { requestId: requestId.current } }),
    onSuccess: (result) => {
      requestId.current = null;
      qc.setQueryData(getGetCurrentPlayerQueryKey(), result.player);
      const built = buildReel(result.prize.slug, randomSlug);
      setReel({ runId: crypto.randomUUID(), slugs: built.items, prize: result.prize, winnerIndex: built.winnerIndex });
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

  /** Ten ordinary spins in a row: each is its own idempotent request, so no duplicates and no double charge. */
  const startTen = async () => {
    if (busy) return;
    setPrize(null);
    setBatchResults(null);
    setBatchDone(0);
    const prizes: StoreItem[] = [];
    let failure: string | null = null;
    for (let i = 0; i < BATCH; i += 1) {
      const id = crypto.randomUUID();
      const once = () => adminFetch<SpinResult>(ENDPOINT, { method: "POST", body: { requestId: id } });
      try {
        let result;
        try {
          result = await once();
        } catch (e) {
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
    if (failure) toast({ title: prizes.length ? `${tx.stopped}: ${failure}` : failure, variant: "destructive" });
  };

  const nameOf = (slug: string) => label({ slug, name: "" });
  const isLegend = (slug: string) => FOOTBALLERS[footballId(slug) ?? ""]?.legend === true;

  return (
    <section className="panel mb-8 overflow-hidden rounded-xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/10 via-card to-card p-5 md:p-6" data-testid="football-roulette">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-emerald-300"><Trophy className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-[0.2em]">{tx.kicker}</span></div>
          <h2 className="mt-2 font-display text-2xl">{tx.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{tx.desc} ({FOOTBALL_IDS.length})</p>
          <div className="mt-3 inline-flex rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs font-semibold">{tx.odds}</div>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <div className="flex items-center gap-2 text-lg font-bold text-emerald-300"><Gem className="h-5 w-5" />{COST}</div>
          <button type="button" onClick={start} disabled={busy || !me || me.gems < COST}
            className="gold-btn h-11 rounded-md px-6 font-bold disabled:opacity-50" data-testid="button-football-roulette-spin"
            title={me && me.gems < COST ? t("not_enough_gems") : undefined}>
            {busy && batchDone === null ? t("loading") : tx.spin}
          </button>
          <button type="button" onClick={() => void startTen()} disabled={busy || !me || me.gems < COST * BATCH}
            className="h-10 rounded-md border border-emerald-400/60 bg-emerald-400/10 px-5 text-sm font-bold text-emerald-300 transition-colors hover:bg-emerald-400/20 disabled:opacity-50" data-testid="button-football-roulette-spin-10"
            title={me && me.gems < COST * BATCH ? t("not_enough_gems") : undefined}>
            {batchDone !== null ? `${tx.progress} ${batchDone}/${BATCH}` : tx.ten}
          </button>
        </div>
      </div>

      {reel && (
        <SpinReel
          runId={reel.runId}
          items={reel.slugs}
          winnerIndex={reel.winnerIndex}
          tone="green"
          testid="football-roulette-reel"
          onDone={() => {
            setPrize(reel.prize);
            setReel(null);
            void qc.invalidateQueries({ queryKey: getListStoreItemsQueryKey() });
          }}
          renderItem={(slug) => (
            <>
              <div className="h-16 w-16"><AvatarArtwork slug={slug} /></div>
              <span className="line-clamp-2 text-[10px] font-semibold leading-tight">{nameOf(slug)}</span>
            </>
          )}
        />
      )}

      <AnimatePresence mode="wait">
        {prize && (
          <motion.div key={prize.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
            className="mt-5 flex items-center gap-3 rounded-lg border border-emerald-400/30 bg-emerald-400/5 p-3" data-testid="football-roulette-last-prize">
            <div className="h-14 w-14 shrink-0"><AvatarArtwork slug={prize.slug} /></div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">{isLegend(prize.slug) ? tx.legend : tx.star}</div>
              <div className="truncate font-semibold">{nameOf(prize.slug)}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {batchResults && (
        <div className="mt-5" data-testid="football-roulette-batch-results">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-300">{tx.results}</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {batchResults.map((item, i) => (
              <motion.div key={`${item.id}-${i}`}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: reduceMotion ? 0 : i * 0.12, type: "spring", stiffness: 260, damping: 18 }}
                className={cn("flex flex-col items-center gap-1.5 rounded-lg border bg-card/90 p-2.5 text-center", isLegend(item.slug) ? "border-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.5)]" : "border-border")}>
                <div className="h-14 w-14"><AvatarArtwork slug={item.slug} /></div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">{isLegend(item.slug) ? tx.legend : tx.star}</div>
                <div className="line-clamp-2 text-xs font-semibold leading-tight">{nameOf(item.slug)}</div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
