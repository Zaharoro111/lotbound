import { useMutation, useQuery } from "@tanstack/react-query";
import { Bot, Check, Coins, Crown, Play, Trophy } from "lucide-react";
import { useLocation } from "wouter";
import { useGetCurrentPlayer } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";

/** Weekly tournament against strong bots (routes/tournament.ts). */
interface TournamentOverview {
  prize: number;
  weekStartDate: string;
  weekEndDate: string;
  wonThisWeek: boolean;
  activeRoomId: number | null;
  bots: string[];
  winners: { username: string; prize: number; createdAt: string }[];
}

const en = {
  kicker: "Weekly tournament",
  title: "Beat the three masters",
  sub: "Play right now, no waiting for people: you against three strong bots. They buy smart, bid at auctions, hunt for full colour sets and build fast. Win the match to take the prize.",
  prize: "Prize",
  coins: "coins",
  rule_once: "The prize is paid once a week; attempts are unlimited.",
  rule_week: "Week",
  play: "Play the tournament",
  resume: "Back to my tournament",
  won: "You already won this week. Play again for glory — the next prize opens on Monday.",
  winners: "Winners this week",
  no_winners: "No one has beaten the masters this week yet.",
  rivals: "Rivals",
};
type Dict = typeof en;

const DICTS: Record<Lang, Dict> = {
  en,
  uk: {
    kicker: "Тижневий турнір",
    title: "Перемож трьох майстрів",
    sub: "Грай одразу, не чекаючи людей: ти проти трьох сильних ботів. Вони розумно купують, торгуються на аукціонах, полюють на повні кольорові набори й швидко будуються. Виграй матч — забери приз.",
    prize: "Приз",
    coins: "монет",
    rule_once: "Приз виплачується раз на тиждень, спроб — скільки завгодно.",
    rule_week: "Тиждень",
    play: "Грати турнір",
    resume: "Повернутися до турніру",
    won: "Ти вже виграв цього тижня. Грай ще для слави — наступний приз відкриється в понеділок.",
    winners: "Переможці тижня",
    no_winners: "Цього тижня майстрів ще ніхто не переміг.",
    rivals: "Суперники",
  },
  ru: {
    kicker: "Недельный турнир",
    title: "Победи трёх мастеров",
    sub: "Играй сразу, не дожидаясь людей: ты против трёх сильных ботов. Они грамотно покупают, торгуются на аукционах, охотятся за полными цветовыми наборами и быстро строятся. Выиграй матч — забери приз.",
    prize: "Приз",
    coins: "монет",
    rule_once: "Приз выплачивается раз в неделю, попыток — сколько угодно.",
    rule_week: "Неделя",
    play: "Играть турнир",
    resume: "Вернуться к турниру",
    won: "Ты уже выиграл на этой неделе. Играй ещё ради славы — следующий приз откроется в понедельник.",
    winners: "Победители недели",
    no_winners: "На этой неделе мастеров ещё никто не победил.",
    rivals: "Соперники",
  },
  he: {
    kicker: "טורניר שבועי",
    title: "נצח את שלושת המאסטרים",
    sub: "שחק עכשיו בלי לחכות לאנשים: אתה מול שלושה בוטים חזקים. הם קונים בחוכמה, מתמקחים במכירות פומביות, צדים סטים מלאים ובונים מהר. נצח במשחק וקח את הפרס.",
    prize: "פרס",
    coins: "מטבעות",
    rule_once: "הפרס משולם פעם בשבוע; מספר הניסיונות אינו מוגבל.",
    rule_week: "שבוע",
    play: "שחק בטורניר",
    resume: "חזור לטורניר שלי",
    won: "כבר ניצחת השבוע. שחק שוב לתהילה — הפרס הבא ייפתח ביום שני.",
    winners: "מנצחי השבוע",
    no_winners: "השבוע עוד אף אחד לא ניצח את המאסטרים.",
    rivals: "יריבים",
  },
  ka: {
    kicker: "კვირის ტურნირი",
    title: "დაამარცხე სამი ოსტატი",
    sub: "ითამაშე ახლავე, ხალხის ლოდინის გარეშე: შენ სამი ძლიერი ბოტის წინააღმდეგ. ისინი ჭკვიანურად ყიდულობენ, აუქციონზე ვაჭრობენ, სრულ ფერად ნაკრებებს ეძებენ და სწრაფად აშენებენ. მოიგე მატჩი და აიღე პრიზი.",
    prize: "პრიზი",
    coins: "მონეტა",
    rule_once: "პრიზი კვირაში ერთხელ გაიცემა; ცდების რაოდენობა შეუზღუდავია.",
    rule_week: "კვირა",
    play: "ტურნირის თამაში",
    resume: "ტურნირში დაბრუნება",
    won: "ამ კვირას უკვე მოიგე. ითამაშე დიდებისთვის — შემდეგი პრიზი ორშაბათს გაიხსნება.",
    winners: "კვირის გამარჯვებულები",
    no_winners: "ამ კვირას ოსტატები ჯერ არავის დაუმარცხებია.",
    rivals: "მეტოქეები",
  },
  "es-MX": {
    kicker: "Torneo semanal",
    title: "Vence a los tres maestros",
    sub: "Juega ya, sin esperar a nadie: tú contra tres bots fuertes. Compran con cabeza, pujan en subastas, buscan sets de color completos y construyen rápido. Gana la partida y llévate el premio.",
    prize: "Premio",
    coins: "monedas",
    rule_once: "El premio se paga una vez por semana; los intentos son ilimitados.",
    rule_week: "Semana",
    play: "Jugar el torneo",
    resume: "Volver a mi torneo",
    won: "Ya ganaste esta semana. Juega otra vez por la gloria: el próximo premio abre el lunes.",
    winners: "Ganadores de la semana",
    no_winners: "Esta semana nadie ha vencido a los maestros todavía.",
    rivals: "Rivales",
  },
};

export function TournamentCard() {
  const { lang } = useI18n();
  const d = DICTS[lang] ?? en;
  const [, nav] = useLocation();
  const { toast } = useToast();
  const { data: me } = useGetCurrentPlayer();
  const overview = useQuery({
    queryKey: ["tournament"],
    queryFn: () => adminFetch<TournamentOverview>("/tournament"),
    enabled: !!me,
    refetchInterval: 60_000,
  });
  const start = useMutation({
    mutationFn: () => adminFetch<{ roomId: number }>("/tournament/start", { method: "POST" }),
    onSuccess: (r) => nav(`/game/${r.roomId}`),
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  if (overview.isLoading) return <Skeleton className="h-56 mt-4 rounded-2xl" />;
  if (!overview.data) return null;
  const o = overview.data;
  const dateFmt = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" });
  const week = `${dateFmt.format(new Date(o.weekStartDate))} – ${dateFmt.format(new Date(o.weekEndDate))}`;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/40 mt-4 p-5 md:p-7 rise bg-[radial-gradient(ellipse_at_top_left,hsl(42_95%_55%/.16),transparent_60%)]" data-testid="tournament-card">
      <Trophy className="absolute -end-6 -bottom-8 h-48 w-48 text-primary/10 pointer-events-none" aria-hidden />
      <div className="relative grid lg:grid-cols-[1fr_320px] gap-6">
        <div>
          <div className="text-[11px] uppercase tracking-[0.3em] text-primary font-bold flex items-center gap-2"><Crown className="h-3.5 w-3.5" />{d.kicker} · {d.rule_week} {week}</div>
          <h2 className="text-2xl md:text-3xl mt-2">{d.title}</h2>
          <p className="text-muted-foreground mt-2 max-w-2xl">{d.sub}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold">{d.prize}</div>
              <div className="font-display text-3xl text-primary tabular flex items-center gap-2" data-testid="text-tournament-prize">
                <Coins className="h-7 w-7" />{o.prize.toLocaleString(lang)} <span className="text-base text-muted-foreground font-sans">{d.coins}</span>
              </div>
            </div>
            <div className="text-sm">
              <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold mb-1">{d.rivals}</div>
              <div className="flex flex-wrap gap-1.5">
                {o.bots.map((b) => <span key={b} className="inline-flex items-center gap-1 rounded-full border border-border bg-card/70 px-2 py-0.5 text-xs font-semibold"><Bot className="h-3 w-3 text-secondary" />{b}</span>)}
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button onClick={() => start.mutate()} disabled={start.isPending} data-testid="button-tournament-play"
              className="gold-btn h-12 px-6 rounded-lg font-display text-sm tracking-wide flex items-center gap-2 active:scale-[0.97] transition-transform disabled:opacity-60">
              <Play className="h-4 w-4" />{o.activeRoomId ? d.resume : d.play}
            </button>
            <span className="text-xs text-muted-foreground max-w-sm">{o.wonThisWeek ? <span className="text-primary flex items-center gap-1"><Check className="h-3.5 w-3.5 shrink-0" />{d.won}</span> : d.rule_once}</span>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-4">
          <div className="text-sm font-bold flex items-center gap-2 mb-2"><Trophy className="h-4 w-4 text-primary" />{d.winners}</div>
          {o.winners.length === 0 ? <p className="text-sm text-muted-foreground">{d.no_winners}</p> : (
            <ul className="space-y-1.5 max-h-40 overflow-y-auto text-sm">
              {o.winners.map((w, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{w.username}</span>
                  <span className="text-xs text-primary tabular whitespace-nowrap">+{w.prize.toLocaleString(lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
