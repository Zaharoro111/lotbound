import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Crown, Grid3x3, LogOut, Play, Plus, Swords, Timer, UserMinus, Users } from "lucide-react";
import { useGetCurrentPlayer } from "@workspace/api-client-react";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { errMsg } from "@/components/shell";
import { useToast } from "@/hooks/use-toast";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { sfx, winnerTheme } from "@/lib/sfx";
import { cn } from "@/lib/utils";

type Cell = "X" | "O" | "";
type Player = { id: string; playerId: number | null; name: string; avatar: string; isBot: boolean };
type Match = { id: number; round: number; a: string; b: string; x: string; board: Cell[]; turn: "X" | "O"; draws: number; winner: string | null; winLine: number[] | null; turnStartedAt: string };
type State = { status: "waiting" | "playing" | "finished"; players: Player[]; round: number; matches: Match[]; byes: { round: number; player: string }[]; champion: string | null };
type Lobby = { id: number; name: string; hostPlayerId: number; status: State["status"]; state: State; serverTime: string };
type LobbyList = { lobbies: { id: number; name: string; status: State["status"]; players: { name: string; avatar: string; isBot: boolean }[]; mine: boolean }[]; maxPlayers: number };

const TURN_SECONDS = 20;
const MAX = 6;

const TX: Record<Lang, Record<string, string>> = {
  uk: { title: "Хрестики-нулики", sub: "Турнір до 6 гравців: пари грають одна проти одної, переможці виходять далі, аж до фіналу.", rules: "Як це працює", r1: "Гравці розбиваються на пари й грають одночасно, кожна пара — свою партію.", r2: "При непарній кількості хтось проходить у наступне коло без гри.", r3: "Нічия — переграють, хрестики переходять до суперника.", r4: "На хід 20 секунд, інакше хід зробиться випадково.", create: "Створити лобі", open: "Відкриті лобі", none: "Лобі ще немає — створи перше!", join: "Увійти", back: "Повернутися", players: "Гравці", addBot: "Додати бота", start: "Почати турнір", leave: "Вийти", waiting: "Чекаємо гравців", host: "Господар", round: "Коло", final: "Фінал", bye: "проходить без гри", yourTurn: "Твій хід!", theirTurn: "Хід суперника", spectate: "Ти вибув — дивись інші партії", champion: "Чемпіон турніру", draws: "нічиїх", playing: "Іде гра", needTwo: "Потрібно щонайменше 2 гравці", you: "ти", vs: "проти" },
  ru: { title: "Крестики-нолики", sub: "Турнир до 6 игроков: пары играют друг против друга, победители проходят дальше, вплоть до финала.", rules: "Как это работает", r1: "Игроки разбиваются на пары и играют одновременно, каждая пара — свою партию.", r2: "При нечётном числе кто-то проходит в следующий круг без игры.", r3: "Ничья — переигрывают, крестики переходят к сопернику.", r4: "На ход 20 секунд, иначе ход сделается случайно.", create: "Создать лобби", open: "Открытые лобби", none: "Лобби пока нет — создай первое!", join: "Войти", back: "Вернуться", players: "Игроки", addBot: "Добавить бота", start: "Начать турнир", leave: "Выйти", waiting: "Ждём игроков", host: "Хозяин", round: "Круг", final: "Финал", bye: "проходит без игры", yourTurn: "Твой ход!", theirTurn: "Ход соперника", spectate: "Ты выбыл — смотри другие партии", champion: "Чемпион турнира", draws: "ничьих", playing: "Идёт игра", needTwo: "Нужно минимум 2 игрока", you: "ты", vs: "против" },
  en: { title: "Tic-tac-toe", sub: "A tournament for up to 6 players: pairs play each other and winners go through, all the way to the final.", rules: "How it works", r1: "Players are split into pairs that play at the same time, each pair its own game.", r2: "With an odd number, someone goes to the next round without playing.", r3: "A draw is replayed, and crosses pass to the opponent.", r4: "20 seconds per move, or a random move is made for you.", create: "Create lobby", open: "Open lobbies", none: "No lobbies yet — create the first!", join: "Join", back: "Rejoin", players: "Players", addBot: "Add bot", start: "Start tournament", leave: "Leave", waiting: "Waiting for players", host: "Host", round: "Round", final: "Final", bye: "goes through without playing", yourTurn: "Your move!", theirTurn: "Opponent's move", spectate: "You're out — watch the other games", champion: "Tournament champion", draws: "draws", playing: "In play", needTwo: "At least 2 players needed", you: "you", vs: "vs" },
  he: { title: "איקס עיגול", sub: "טורניר עד 6 שחקנים: זוגות משחקים זה מול זה והמנצחים עולים, עד הגמר.", rules: "איך זה עובד", r1: "השחקנים מתחלקים לזוגות שמשחקים במקביל.", r2: "במספר אי־זוגי מישהו עולה לסיבוב הבא בלי משחק.", r3: "תיקו משוחק מחדש, והאיקס עובר ליריב.", r4: "‏20 שניות לכל מהלך, אחרת ייעשה מהלך אקראי.", create: "צור לובי", open: "לובים פתוחים", none: "אין עדיין לובים — צרו את הראשון!", join: "הצטרף", back: "חזור", players: "שחקנים", addBot: "הוסף בוט", start: "התחל טורניר", leave: "צא", waiting: "מחכים לשחקנים", host: "מארח", round: "סיבוב", final: "גמר", bye: "עולה בלי משחק", yourTurn: "התור שלך!", theirTurn: "תור היריב", spectate: "הודחת — צפה במשחקים האחרים", champion: "אלוף הטורניר", draws: "תיקו", playing: "במשחק", needTwo: "צריך לפחות 2 שחקנים", you: "אתה", vs: "נגד" },
  ka: { title: "ჯვარ-ნული", sub: "ტურნირი 6 მოთამაშემდე: წყვილები ერთმანეთს ეთამაშებიან, გამარჯვებულები ფინალამდე მიდიან.", rules: "როგორ მუშაობს", r1: "მოთამაშეები წყვილებად იყოფიან და ერთდროულად თამაშობენ.", r2: "კენტი რაოდენობისას ვინმე შემდეგ წრეში თამაშის გარეშე გადის.", r3: "ფრე — თავიდან თამაშობენ, ჯვრები მეტოქეზე გადადის.", r4: "სვლაზე 20 წამი, თორემ სვლა შემთხვევით გაკეთდება.", create: "ლობის შექმნა", open: "ღია ლობები", none: "ლობი ჯერ არ არის — შექმენი პირველი!", join: "შესვლა", back: "დაბრუნება", players: "მოთამაშეები", addBot: "ბოტის დამატება", start: "ტურნირის დაწყება", leave: "გასვლა", waiting: "მოთამაშეებს ველოდებით", host: "მასპინძელი", round: "წრე", final: "ფინალი", bye: "გადის თამაშის გარეშე", yourTurn: "შენი სვლა!", theirTurn: "მეტოქის სვლა", spectate: "გამოეთიშე — უყურე სხვა პარტიებს", champion: "ტურნირის ჩემპიონი", draws: "ფრე", playing: "მიმდინარეობს", needTwo: "საჭიროა მინიმუმ 2 მოთამაშე", you: "შენ", vs: "წინააღმდეგ" },
  "es-MX": { title: "Gato", sub: "Torneo de hasta 6 jugadores: las parejas se enfrentan y los ganadores avanzan hasta la final.", rules: "Cómo funciona", r1: "Los jugadores se dividen en parejas que juegan al mismo tiempo.", r2: "Con número impar, alguien pasa a la siguiente ronda sin jugar.", r3: "El empate se repite y las cruces pasan al rival.", r4: "20 segundos por jugada, o se hace una al azar.", create: "Crear sala", open: "Salas abiertas", none: "Aún no hay salas — ¡crea la primera!", join: "Entrar", back: "Volver", players: "Jugadores", addBot: "Agregar bot", start: "Iniciar torneo", leave: "Salir", waiting: "Esperando jugadores", host: "Anfitrión", round: "Ronda", final: "Final", bye: "pasa sin jugar", yourTurn: "¡Tu turno!", theirTurn: "Turno del rival", spectate: "Quedaste fuera — mira las otras partidas", champion: "Campeón del torneo", draws: "empates", playing: "En juego", needTwo: "Se necesitan al menos 2 jugadores", you: "tú", vs: "vs" },
};

function useTx() {
  const { lang } = useI18n();
  return TX[lang] ?? TX.en;
}

const playerOn = (m: Match, mark: "X" | "O") => (mark === "X" ? m.x : m.x === m.a ? m.b : m.a);

/** Seconds left for the current move, ticking on its own. */
function MoveTimer({ startedAt, offsetMs }: { startedAt: string; offsetMs: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((Date.parse(startedAt) + TURN_SECONDS * 1000 - (now + offsetMs)) / 1000));
  return <span className={cn("inline-flex items-center gap-1 font-mono font-bold", left <= 5 ? "animate-pulse text-red-400" : "text-white")}><Timer className="h-3.5 w-3.5" />{left}</span>;
}

function Mark({ mark, big }: { mark: Cell; big?: boolean }) {
  if (!mark) return null;
  return (
    <motion.span initial={{ scale: 0.2, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }}
      className={cn("font-black leading-none", big ? "text-5xl sm:text-6xl" : "text-lg", mark === "X" ? "text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.7)]" : "text-rose-400 drop-shadow-[0_0_10px_rgba(251,113,133,0.7)]")}>
      {mark === "X" ? "✕" : "◯"}
    </motion.span>
  );
}

function BoardView({ match, big, canPlay, onPlay }: { match: Match; big?: boolean; canPlay?: boolean; onPlay?: (cell: number) => void }) {
  return (
    <div className={cn("grid grid-cols-3 gap-1.5 rounded-xl bg-[#0B1220] p-1.5", big ? "w-full max-w-[340px]" : "w-[120px]")}>
      {match.board.map((cell, i) => {
        const lit = match.winLine?.includes(i);
        const clickable = canPlay && !cell && !match.winner;
        return (
          <button key={`${match.id}-${match.draws}-${i}`} type="button" disabled={!clickable} onClick={() => onPlay?.(i)}
            className={cn("grid aspect-square place-items-center rounded-lg border transition-colors",
              lit ? "border-amber-300 bg-amber-400/20" : "border-white/10 bg-[#15202C]",
              clickable && "hover:border-sky-300 hover:bg-sky-400/10 cursor-pointer")}
            data-testid={big ? `ttt-cell-${i}` : undefined}>
            <Mark mark={cell} big={big} />
          </button>
        );
      })}
    </div>
  );
}

function Person({ p, me, small }: { p?: Player; me?: boolean; small?: boolean }) {
  if (!p) return null;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span className={cn("shrink-0 overflow-hidden rounded-full bg-[#233246]", small ? "h-5 w-5" : "h-8 w-8")}>
        {p.isBot ? <Bot className="m-auto h-full w-3/5 text-sky-300" /> : <AvatarArtwork slug={p.avatar} />}
      </span>
      <span className={cn("truncate font-semibold", me && "text-emerald-300", small ? "text-[11px]" : "text-sm")}>{p.name}</span>
    </span>
  );
}

function LobbyView({ id, onExit }: { id: number; onExit: () => void }) {
  const tx = useTx();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: me } = useGetCurrentPlayer();
  const lobby = useQuery({ queryKey: ["ttt", id], queryFn: () => adminFetch<Lobby>(`/ttt/lobbies/${id}`), refetchInterval: 1000 });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => adminFetch<Lobby | { closed: true }>(`/ttt/lobbies/${id}${path}`, { method: "POST", body: body ?? {} }),
    onSuccess: (data) => {
      if ("closed" in data) onExit();
      else qc.setQueryData(["ttt", id], data);
    },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  const data = lobby.data;
  const s = data?.state;
  const myId = me ? `p${me.id}` : "";
  const byId = useMemo(() => new Map((s?.players ?? []).map((p) => [p.id, p])), [s?.players]);
  const offsetMs = data ? Date.parse(data.serverTime) - Date.now() : 0;
  const isHost = !!me && data?.hostPlayerId === me.id;
  const inLobby = !!s?.players.some((p) => p.id === myId);

  // Sounds: my move comes up, a game is won, the champion is crowned.
  const prevMarks = useRef(-1);
  const crowned = useRef(false);
  useEffect(() => {
    if (!s) return;
    const marks = s.matches.reduce((n, m) => n + m.board.filter(Boolean).length + m.draws * 9, 0);
    if (prevMarks.current !== -1 && marks !== prevMarks.current) sfx.step?.();
    prevMarks.current = marks;
    if (s.status === "finished" && !crowned.current) {
      crowned.current = true;
      const champ = byId.get(s.champion ?? "");
      const theme = winnerTheme(champ?.name);
      if (theme) sfx[theme]();
      else if (s.champion === myId) sfx.victory();
      else sfx.matchOver();
    }
  }, [s, byId, myId]);

  if (lobby.isError) return <div className="panel p-6 text-center text-sm"><p>{errMsg(lobby.error)}</p><button className="mt-3 underline" onClick={onExit}>←</button></div>;
  if (!data || !s) return <div className="panel h-64 animate-pulse" />;

  const myMatch = s.matches.find((m) => m.round === s.round && !m.winner && (m.a === myId || m.b === myId));
  const rounds = Array.from({ length: s.round }, (_, i) => i + 1);
  const champion = byId.get(s.champion ?? "");
  const roundName = (r: number) => {
    const last = s.status === "finished" && r === s.round;
    const games = s.matches.filter((m) => m.round === r).length;
    const byes = s.byes.filter((b) => b.round === r).length;
    return last || (games === 1 && byes === 0 && r === s.round) ? tx.final : `${tx.round} ${r}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">{tx.title}</div>
          <h1 className="font-display text-2xl">{data.name}</h1>
        </div>
        <button onClick={() => (s.status === "waiting" && inLobby ? act.mutate({ path: "/leave" }, { onSuccess: onExit }) : onExit())}
          className="flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-semibold hover:bg-muted" data-testid="button-ttt-leave">
          <LogOut className="h-4 w-4" />{tx.leave}
        </button>
      </div>

      {s.status === "waiting" && (
        <div className="panel rounded-xl border border-sky-400/30 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold"><Users className="h-4 w-4 text-sky-300" />{tx.players} {s.players.length}/{MAX} · <span className="text-muted-foreground">{tx.waiting}</span></div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {s.players.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card/70 px-3 py-2">
                <Person p={p} me={p.id === myId} />
                {p.playerId === data.hostPlayerId ? <span className="text-[10px] font-bold uppercase text-amber-300">{tx.host}</span>
                  : isHost && <button onClick={() => act.mutate({ path: "/kick", body: { playerId: p.id } })} className="text-muted-foreground hover:text-red-400" aria-label="kick"><UserMinus className="h-4 w-4" /></button>}
              </div>
            ))}
            {Array.from({ length: MAX - s.players.length }, (_, i) => (
              <div key={`empty-${i}`} className="rounded-lg border border-dashed border-border/60 px-3 py-2 text-sm text-muted-foreground/60">—</div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {!inLobby && <button onClick={() => act.mutate({ path: "/join" })} disabled={s.players.length >= MAX} className="gold-btn h-10 rounded-md px-5 font-bold disabled:opacity-50" data-testid="button-ttt-join">{tx.join}</button>}
            {isHost && <button onClick={() => act.mutate({ path: "/bot" })} disabled={s.players.length >= MAX || act.isPending} className="flex h-10 items-center gap-1.5 rounded-md border border-sky-400/60 bg-sky-400/10 px-4 text-sm font-bold text-sky-300 disabled:opacity-50" data-testid="button-ttt-add-bot"><Bot className="h-4 w-4" />{tx.addBot}</button>}
            {isHost && <button onClick={() => act.mutate({ path: "/start" })} disabled={s.players.length < 2 || act.isPending} title={s.players.length < 2 ? tx.needTwo : undefined} className="gold-btn flex h-10 items-center gap-1.5 rounded-md px-5 font-bold disabled:opacity-50" data-testid="button-ttt-start"><Play className="h-4 w-4" />{tx.start}</button>}
          </div>
        </div>
      )}

      <AnimatePresence>
        {s.status === "finished" && champion && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="panel flex items-center gap-4 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-amber-400/20 via-card to-card p-5 shadow-[0_0_30px_rgba(252,211,77,0.35)]" data-testid="ttt-champion">
            <Crown className="h-10 w-10 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">{tx.champion}</div>
              <div className="mt-1"><Person p={champion} me={champion.id === myId} /></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {s.status === "playing" && myMatch && (() => {
        const myMark: "X" | "O" = myMatch.x === myId ? "X" : "O";
        const myTurn = playerOn(myMatch, myMatch.turn) === myId;
        const rival = byId.get(myMatch.a === myId ? myMatch.b : myMatch.a);
        return (
          <div className="panel flex flex-col items-center gap-4 rounded-xl border border-sky-400/40 p-5 md:flex-row md:items-start" data-testid="ttt-my-match">
            <BoardView match={myMatch} big canPlay={myTurn && !act.isPending} onPlay={(cell) => act.mutate({ path: "/move", body: { matchId: myMatch.id, cell } })} />
            <div className="w-full space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{roundName(myMatch.round)}</div>
              <div className="flex items-center gap-2 text-sm"><Mark mark={myMark} /><span className="font-semibold text-emerald-300">{tx.you}</span><span className="text-muted-foreground">{tx.vs}</span><Mark mark={myMark === "X" ? "O" : "X"} /><Person p={rival} small /></div>
              <div className={cn("inline-flex items-center gap-3 rounded-lg px-3 py-2 text-lg font-black", myTurn ? "bg-emerald-500/15 text-emerald-300" : "bg-muted text-muted-foreground")}>
                {myTurn ? tx.yourTurn : tx.theirTurn}
                <MoveTimer startedAt={myMatch.turnStartedAt} offsetMs={offsetMs} />
              </div>
              {myMatch.draws > 0 && <div className="text-xs text-muted-foreground">{myMatch.draws} {tx.draws}</div>}
            </div>
          </div>
        );
      })()}
      {s.status === "playing" && inLobby && !myMatch && !s.byes.some((b) => b.round === s.round && b.player === myId) && (
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">{tx.spectate}</div>
      )}

      {s.round > 0 && (
        <div className="space-y-4" data-testid="ttt-bracket">
          {rounds.map((r) => (
            <div key={r}>
              <div className="mb-2 flex items-center gap-2 text-sm font-bold"><Swords className="h-4 w-4 text-sky-300" />{roundName(r)}</div>
              <div className="flex flex-wrap gap-3">
                {s.matches.filter((m) => m.round === r).map((m) => {
                  const live = !m.winner && s.status === "playing";
                  return (
                    <div key={m.id} className={cn("flex items-center gap-3 rounded-xl border bg-card/80 p-3", m.winner ? "border-border" : "border-sky-400/40")}>
                      <BoardView match={m} />
                      <div className="w-36 space-y-1.5">
                        {[m.a, m.b].map((pid) => (
                          <div key={pid} className={cn("flex items-center justify-between gap-1 rounded px-1.5 py-1", m.winner === pid && "bg-amber-400/15", m.winner && m.winner !== pid && "opacity-50")}>
                            <Person p={byId.get(pid)} me={pid === myId} small />
                            {m.winner === pid ? <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" /> : <span className="text-xs">{m.x === pid ? "✕" : "◯"}</span>}
                          </div>
                        ))}
                        {live && <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>{tx.playing}</span><MoveTimer startedAt={m.turnStartedAt} offsetMs={offsetMs} /></div>}
                        {m.draws > 0 && <div className="text-[10px] text-muted-foreground">{m.draws} {tx.draws}</div>}
                      </div>
                    </div>
                  );
                })}
                {s.byes.filter((b) => b.round === r).map((b) => (
                  <div key={`bye-${b.player}`} className="flex items-center gap-2 self-center rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                    <Person p={byId.get(b.player)} me={b.player === myId} small /> {tx.bye}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TicTacToe() {
  const tx = useTx();
  const { toast } = useToast();
  const [openId, setOpenId] = useState<number | null>(() => {
    const id = Number(new URLSearchParams(window.location.search).get("lobby"));
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  const list = useQuery({ queryKey: ["ttt-list"], queryFn: () => adminFetch<LobbyList>("/ttt/lobbies"), refetchInterval: 3000, enabled: openId === null });
  const create = useMutation({
    mutationFn: () => adminFetch<Lobby>("/ttt/lobbies", { method: "POST", body: {} }),
    onSuccess: (lobby) => setOpenId(lobby.id),
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });
  const join = useMutation({
    mutationFn: (id: number) => adminFetch<Lobby>(`/ttt/lobbies/${id}/join`, { method: "POST", body: {} }),
    onSuccess: (lobby) => setOpenId(lobby.id),
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  useEffect(() => {
    const url = new URL(window.location.href);
    if (openId) url.searchParams.set("lobby", String(openId));
    else url.searchParams.delete("lobby");
    window.history.replaceState(null, "", url);
  }, [openId]);

  if (openId !== null) return <div className="mx-auto max-w-5xl px-3 py-6"><LobbyView id={openId} onExit={() => setOpenId(null)} /></div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-3 py-6">
      <section className="panel overflow-hidden rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/10 via-card to-card p-5 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-sky-300"><Grid3x3 className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-[0.2em]">{tx.title}</span></div>
            <h1 className="mt-2 font-display text-2xl">{tx.sub}</h1>
            <div className="mt-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx.rules}</div>
            <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-muted-foreground">
              <li>{tx.r1}</li><li>{tx.r2}</li><li>{tx.r3}</li><li>{tx.r4}</li>
            </ul>
          </div>
          <button onClick={() => create.mutate()} disabled={create.isPending} className="gold-btn flex h-11 items-center gap-2 rounded-md px-6 font-bold disabled:opacity-50" data-testid="button-ttt-create">
            <Plus className="h-4 w-4" />{tx.create}
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">{tx.open}</h2>
        {list.data && list.data.lobbies.length === 0 && <div className="panel p-6 text-center text-sm text-muted-foreground">{tx.none}</div>}
        <div className="grid gap-3 sm:grid-cols-2">
          {list.data?.lobbies.map((l) => (
            <div key={l.id} className="panel flex items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div className="min-w-0">
                <div className="truncate font-semibold">{l.name}</div>
                <div className="mt-1 flex items-center gap-1">
                  {l.players.map((p, i) => (
                    <span key={i} className="h-6 w-6 overflow-hidden rounded-full bg-[#233246]" title={p.name}>{p.isBot ? <Bot className="m-auto h-full w-3/5 text-sky-300" /> : <AvatarArtwork slug={p.avatar} />}</span>
                  ))}
                  <span className="ms-1 text-xs text-muted-foreground">{l.players.length}/{list.data!.maxPlayers}{l.status === "playing" ? ` · ${tx.playing}` : ""}</span>
                </div>
              </div>
              <button onClick={() => (l.mine || l.status !== "waiting" ? setOpenId(l.id) : join.mutate(l.id))} disabled={join.isPending}
                className="h-9 shrink-0 rounded-md border border-sky-400/60 bg-sky-400/10 px-4 text-sm font-bold text-sky-300">
                {l.mine ? tx.back : l.status === "waiting" ? tx.join : "👁"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
