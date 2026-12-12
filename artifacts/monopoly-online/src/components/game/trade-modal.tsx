import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { ArrowLeftRight, Check, Handshake, Lock, Star } from "lucide-react";
import type { GameState, GamePlayer, TradeOffer } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { groupColor } from "@/components/board";
import { formatRentoriaMoney } from "@/components/shell";
import { cn } from "@/lib/utils";
import { useActions } from "@/components/game/use-game-actions";

type Tx = {
  title: string; hint: string; partner: string; give: string; get: string; cash: string; props: string;
  noProps: string; nothing: string; onAccount: string; clear: string; incoming: string; outgoing: string;
  between: string; gives: string; accept: string; decline: string; waiting: string; send: string; worth: string;
  fair: string; betterYou: string; betterThem: string; empty: string; tooMuch: string; theyLack: string;
  mortgaged: string; youLabel: string; newDeal: string;
};

const TX: Record<Lang, Tx> = {
  uk: { title: "Угода", hint: "Оберіть, що ви віддаєте і що хочете отримати натомість.", partner: "З ким торгуємо?",
    give: "Ви віддаєте", get: "Ви отримуєте", cash: "Гроші", props: "Бізнеси", noProps: "Бізнесів немає", nothing: "нічого",
    onAccount: "на рахунку", clear: "0", incoming: "Вам пропонують угоду", outgoing: "Ваша пропозиція — чекаємо відповіді",
    between: "Угода між гравцями", gives: "віддає", accept: "Прийняти угоду", decline: "Відхилити", waiting: "Очікує відповіді",
    send: "Надіслати пропозицію", worth: "≈ вартість", fair: "Приблизно рівноцінно", betterYou: "Вигідніше вам",
    betterThem: "Вигідніше партнеру", empty: "Додайте в угоду гроші або бізнес хоча б з одного боку",
    tooMuch: "У вас лише {v}", theyLack: "У {n} лише {v}", mortgaged: "застава", youLabel: "Ви", newDeal: "Нова угода" },
  ru: { title: "Сделка", hint: "Выберите, что вы отдаёте и что хотите получить взамен.", partner: "С кем торгуем?",
    give: "Вы отдаёте", get: "Вы получаете", cash: "Деньги", props: "Бизнесы", noProps: "Бизнесов нет", nothing: "ничего",
    onAccount: "на счету", clear: "0", incoming: "Вам предлагают сделку", outgoing: "Ваше предложение — ждём ответа",
    between: "Сделка между игроками", gives: "отдаёт", accept: "Принять сделку", decline: "Отклонить", waiting: "Ждёт ответа",
    send: "Отправить предложение", worth: "≈ стоимость", fair: "Примерно равноценно", betterYou: "Выгоднее вам",
    betterThem: "Выгоднее партнёру", empty: "Добавьте в сделку деньги или бизнес хотя бы с одной стороны",
    tooMuch: "У вас только {v}", theyLack: "У {n} только {v}", mortgaged: "залог", youLabel: "Вы", newDeal: "Новая сделка" },
  en: { title: "Deal", hint: "Pick what you give and what you want in return.", partner: "Trade with",
    give: "You give", get: "You get", cash: "Cash", props: "Businesses", noProps: "No businesses", nothing: "nothing",
    onAccount: "in cash", clear: "0", incoming: "You've got a deal offer", outgoing: "Your offer — waiting for an answer",
    between: "Deal between players", gives: "gives", accept: "Accept deal", decline: "Decline", waiting: "Waiting",
    send: "Send offer", worth: "≈ value", fair: "Roughly even", betterYou: "Better for you",
    betterThem: "Better for your partner", empty: "Add cash or a business on at least one side",
    tooMuch: "You only have {v}", theyLack: "{n} only has {v}", mortgaged: "mortgaged", youLabel: "You", newDeal: "New deal" },
  he: { title: "עסקה", hint: "בחר מה אתה נותן ומה אתה רוצה לקבל בתמורה.", partner: "עם מי סוחרים?",
    give: "אתה נותן", get: "אתה מקבל", cash: "כסף", props: "עסקים", noProps: "אין עסקים", nothing: "כלום",
    onAccount: "בחשבון", clear: "0", incoming: "קיבלת הצעת עסקה", outgoing: "ההצעה שלך — ממתינה לתשובה",
    between: "עסקה בין שחקנים", gives: "נותן", accept: "קבל עסקה", decline: "דחה", waiting: "ממתין",
    send: "שלח הצעה", worth: "≈ שווי", fair: "בערך שווה", betterYou: "משתלם לך יותר",
    betterThem: "משתלם לשותף יותר", empty: "הוסף כסף או עסק לפחות בצד אחד",
    tooMuch: "יש לך רק {v}", theyLack: "ל-{n} יש רק {v}", mortgaged: "משועבד", youLabel: "אתה", newDeal: "עסקה חדשה" },
  ka: { title: "გარიგება", hint: "აირჩიე, რას აძლევ და რა გინდა სანაცვლოდ.", partner: "ვისთან ვვაჭრობთ?",
    give: "შენ აძლევ", get: "შენ იღებ", cash: "ფული", props: "ბიზნესები", noProps: "ბიზნესები არ არის", nothing: "არაფერი",
    onAccount: "ანგარიშზე", clear: "0", incoming: "გარიგებას გთავაზობენ", outgoing: "შენი შეთავაზება — პასუხს ველოდებით",
    between: "გარიგება მოთამაშეებს შორის", gives: "აძლევს", accept: "მიღება", decline: "უარყოფა", waiting: "მოლოდინში",
    send: "შეთავაზების გაგზავნა", worth: "≈ ღირებულება", fair: "დაახლოებით თანაბარი", betterYou: "შენთვის უკეთესია",
    betterThem: "პარტნიორისთვის უკეთესია", empty: "დაამატე ფული ან ბიზნესი ერთ მხარეს მაინც",
    tooMuch: "შენ გაქვს მხოლოდ {v}", theyLack: "{n}-ს აქვს მხოლოდ {v}", mortgaged: "დაგირავებული", youLabel: "შენ", newDeal: "ახალი გარიგება" },
  "es-MX": { title: "Trato", hint: "Elige qué das y qué quieres a cambio.", partner: "¿Con quién negocias?",
    give: "Das", get: "Recibes", cash: "Dinero", props: "Negocios", noProps: "Sin negocios", nothing: "nada",
    onAccount: "en efectivo", clear: "0", incoming: "Te ofrecen un trato", outgoing: "Tu oferta — esperando respuesta",
    between: "Trato entre jugadores", gives: "da", accept: "Aceptar trato", decline: "Rechazar", waiting: "Esperando",
    send: "Enviar oferta", worth: "≈ valor", fair: "Más o menos parejo", betterYou: "Te conviene más a ti",
    betterThem: "Le conviene más al otro", empty: "Agrega dinero o un negocio al menos de un lado",
    tooMuch: "Solo tienes {v}", theyLack: "{n} solo tiene {v}", mortgaged: "hipotecado", youLabel: "Tú", newDeal: "Nuevo trato" },
};

const GIVE = "#F97316";
const GET = "#22C55E";
const CASH_STEPS = [50_000, 100_000, 500_000];

type Tile = GameState["board"][number];

/** What a tile is roughly worth in a deal: price (half if mortgaged) plus its branches. */
function tileValue(b: Tile) {
  return (b.isMortgaged ? b.price / 2 : b.price) + (b.houses ?? 0) * (b.houseCost ?? 0);
}

function Avatar({ p, size = 40 }: { p: Pick<GamePlayer, "username" | "color">; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white/80 font-display font-bold text-white"
      style={{ background: p.color, width: size, height: size, fontSize: size * 0.42 }}
    >
      {p.username.slice(0, 1).toUpperCase()}
    </span>
  );
}

function TileCard({ b, selected, accent, onClick, compact }: { b: Tile; selected?: boolean; accent: string; onClick?: () => void; compact?: boolean }) {
  const { tile } = useI18n();
  const tx = useTx();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      data-testid={`trade-tile-${b.index}`}
      aria-pressed={onClick ? !!selected : undefined}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-lg border-2 bg-[#F4F7FC] text-start text-[#0B1220] transition",
        compact ? "min-h-[64px]" : "min-h-[84px]",
        onClick && "hover:-translate-y-0.5 hover:shadow-lg",
        !selected && "border-transparent opacity-90",
      )}
      style={selected ? { borderColor: accent, boxShadow: `0 0 0 3px ${accent}55` } : undefined}
    >
      <span className="h-3 w-full shrink-0" style={{ background: groupColor(b.colorGroup) }} />
      <span className={cn("px-2 pt-1 font-bold leading-tight", compact ? "text-[11px]" : "text-xs")}>{tile(b.index)}</span>
      <span className="mt-auto flex items-center justify-between gap-1 px-2 pb-1.5 text-[10px] font-semibold text-slate-500">
        <span className="tabular">{formatRentoriaMoney(b.price)}</span>
        {b.houses > 0 && (
          <span className="flex items-center text-amber-500">
            {Array.from({ length: b.houses }).map((_, i) => <Star key={i} className="h-2.5 w-2.5 fill-current" />)}
          </span>
        )}
        {b.isMortgaged && (
          <span className="flex items-center gap-0.5 text-rose-600"><Lock className="h-2.5 w-2.5" />{tx.mortgaged}</span>
        )}
      </span>
      {selected && (
        <span className="absolute end-1 top-4 flex h-5 w-5 items-center justify-center rounded-full text-white" style={{ background: accent }}>
          <Check className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  );
}

function useTx() {
  const { lang } = useI18n();
  return TX[lang] ?? TX.en;
}

/** One side of a new deal: the player's cash field and their businesses to pick from. */
function Side({
  title, accent, player, isMe, cash, setCash, tiles, picked, toggle,
}: {
  title: string; accent: string; player: GamePlayer; isMe: boolean; cash: number; setCash: Dispatch<SetStateAction<number>>;
  tiles: Tile[]; picked: number[]; toggle: (i: number) => void;
}) {
  const tx = useTx();
  const over = cash > player.cash;
  return (
    <section className="flex min-w-0 flex-col rounded-xl border-2 bg-[#111A26]" style={{ borderColor: `${accent}66` }} data-testid={isMe ? "trade-side-give" : "trade-side-get"}>
      <header className="flex items-center gap-3 rounded-t-[10px] px-4 py-3" style={{ background: `${accent}1f` }}>
        <Avatar p={player} />
        <div className="min-w-0">
          <div className="font-display text-lg font-bold uppercase tracking-wide" style={{ color: accent }}>{title}</div>
          <div className="truncate text-xs text-muted-foreground">
            {isMe ? tx.youLabel : player.username} · {tx.onAccount} <span className="tabular font-semibold text-foreground">{formatRentoriaMoney(player.cash)}</span>
          </div>
        </div>
      </header>

      <div className="space-y-2 px-4 pt-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tx.cash}</div>
        <div className={cn("flex items-center rounded-lg border bg-[#0B1220] px-3", over ? "border-rose-500" : "border-[#2A3B50]")}>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={50000}
            value={cash === 0 ? "" : cash}
            placeholder="0"
            onChange={(e) => setCash(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
            className="h-11 w-full bg-transparent font-mono text-xl font-bold tabular outline-none"
            data-testid={isMe ? "input-offer-cash" : "input-request-cash"}
          />
          <span className="font-mono text-lg text-muted-foreground">$</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CASH_STEPS.map((s) => (
            <button key={s} type="button" onClick={() => setCash((c) => c + s)}
              className="h-7 rounded-md border border-[#2A3B50] px-2.5 text-xs font-bold hover:bg-white/5">
              +{s >= 1_000_000 ? `${s / 1_000_000}M` : `${s / 1000}K`}
            </button>
          ))}
          <button type="button" onClick={() => setCash(0)} className="h-7 rounded-md border border-[#2A3B50] px-2.5 text-xs text-muted-foreground hover:bg-white/5">
            {tx.clear}
          </button>
        </div>
        {over && <div className="text-xs font-semibold text-rose-400">{(isMe ? tx.tooMuch : tx.theyLack).replace("{v}", formatRentoriaMoney(player.cash)).replace("{n}", player.username)}</div>}
      </div>

      <div className="flex-1 space-y-2 px-4 pb-4 pt-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tx.props}</div>
        {tiles.length ? (
          <div className="grid max-h-[300px] grid-cols-2 gap-2 overflow-y-auto pe-1 sm:grid-cols-3">
            {tiles.map((b) => (
              <TileCard key={b.index} b={b} accent={accent} selected={picked.includes(b.index)} onClick={() => toggle(b.index)} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-[#2A3B50] py-6 text-center text-sm text-muted-foreground">{tx.noProps}</div>
        )}
      </div>
    </section>
  );
}

/** A compact list of what goes one way in a deal: a cash chip and the businesses. */
function Bundle({ cash, tiles, accent, board }: { cash: number; tiles: number[]; accent: string; board: Tile[] }) {
  const tx = useTx();
  if (!cash && !tiles.length) return <div className="py-3 text-center text-sm italic text-muted-foreground">{tx.nothing}</div>;
  return (
    <div className="space-y-2">
      {cash > 0 && (
        <div className="rounded-lg px-3 py-2 text-center font-mono text-xl font-bold tabular" style={{ background: `${accent}22`, color: accent }}>
          {formatRentoriaMoney(cash)}
        </div>
      )}
      {tiles.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((i) => board[i] && <TileCard key={i} b={board[i]} accent={accent} compact selected />)}
        </div>
      )}
    </div>
  );
}

/** An offer that already exists, always told from the viewer's side when they are in it. */
function OfferCard({ x, g, mineId, roomId }: { x: TradeOffer; g: GameState; mineId: number; roomId: number }) {
  const tx = useTx();
  const a = useActions(roomId);
  const forMe = x.toGamePlayerId === mineId;
  const fromMe = x.fromGamePlayerId === mineId;
  const from = g.players.find((p) => p.id === x.fromGamePlayerId);
  const to = g.players.find((p) => p.id === x.toGamePlayerId);
  // From the viewer's side: what leaves them on the left, what comes to them on the right.
  const left = forMe ? { cash: x.requestCash, tiles: x.requestTileIndices } : { cash: x.offerCash, tiles: x.offerTileIndices };
  const right = forMe ? { cash: x.offerCash, tiles: x.offerTileIndices } : { cash: x.requestCash, tiles: x.requestTileIndices };
  const leftTitle = forMe || fromMe ? tx.give : `${x.fromUsername} ${tx.gives}`;
  const rightTitle = forMe || fromMe ? tx.get : `${x.toUsername} ${tx.gives}`;
  const heading = forMe ? tx.incoming : fromMe ? tx.outgoing : tx.between;
  return (
    <div className={cn("rounded-xl border-2 p-4", forMe ? "border-[#F5C518] bg-[#F5C518]/5" : "border-[#2A3B50] bg-[#111A26]")} data-testid={`trade-offer-${x.id}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {from && <Avatar p={from} size={30} />}
        <span className="font-bold">{x.fromUsername}</span>
        <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
        {to && <Avatar p={to} size={30} />}
        <span className="font-bold">{x.toUsername}</span>
        <span className={cn("ms-auto rounded-full px-2.5 py-0.5 text-xs font-bold", forMe ? "bg-[#F5C518] text-[#0B1220]" : "bg-white/10 text-muted-foreground")}>{heading}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
        <div>
          <div className="mb-2 font-display text-sm font-bold uppercase tracking-wide" style={{ color: GIVE }}>{leftTitle}</div>
          <Bundle {...left} accent={GIVE} board={g.board} />
        </div>
        <div className="hidden h-full items-center justify-center sm:flex"><ArrowLeftRight className="h-6 w-6 text-muted-foreground" /></div>
        <div>
          <div className="mb-2 font-display text-sm font-bold uppercase tracking-wide" style={{ color: GET }}>{rightTitle}</div>
          <Bundle {...right} accent={GET} board={g.board} />
        </div>
      </div>
      {forMe ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={() => a.respond.mutate({ roomId, tradeId: x.id, data: { accept: true } })}
            disabled={a.respond.isPending}
            className="h-11 rounded-lg bg-[#22C55E] font-bold text-white hover:bg-[#16A34A] disabled:opacity-60"
            data-testid={`button-accept-trade-${x.id}`}
          >
            {tx.accept}
          </button>
          <button
            onClick={() => a.respond.mutate({ roomId, tradeId: x.id, data: { accept: false } })}
            disabled={a.respond.isPending}
            className="h-11 rounded-lg border border-[#2A3B50] font-bold hover:bg-white/5 disabled:opacity-60"
            data-testid={`button-decline-trade-${x.id}`}
          >
            {tx.decline}
          </button>
        </div>
      ) : (
        <div className="mt-3 text-center text-xs text-muted-foreground">{tx.waiting}…</div>
      )}
    </div>
  );
}

export function TradeModal({
  open,
  onOpenChange,
  g,
  mine,
  roomId,
  initialTargetId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  g: GameState;
  mine: GamePlayer;
  roomId: number;
  initialTargetId: number | null;
}) {
  const tx = useTx();
  const a = useActions(roomId);
  const others = g.players.filter((p) => p.id !== mine.id && !p.isBankrupt);
  const [to, setTo] = useState<number | null>(initialTargetId);
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [give, setGive] = useState<number[]>([]);
  const [get, setGet] = useState<number[]>([]);

  useEffect(() => {
    if (initialTargetId != null) setTo(initialTargetId);
  }, [initialTargetId]);

  const target = others.find((p) => p.id === to) ?? others[0] ?? null;
  const toggle = (arr: number[], set: (v: number[]) => void, i: number) =>
    set(arr.includes(i) ? arr.filter((x) => x !== i) : [...arr, i]);
  const mineTiles = g.board.filter((b) => b.ownerPlayerId === mine.id);
  const theirTiles = target ? g.board.filter((b) => b.ownerPlayerId === target.id) : [];

  // Drop picks that are no longer valid (a tile changed owner while the window was open).
  const giveNow = give.filter((i) => g.board[i]?.ownerPlayerId === mine.id);
  const getNow = get.filter((i) => target && g.board[i]?.ownerPlayerId === target.id);

  const giveValue = offerCash + giveNow.reduce((s, i) => s + tileValue(g.board[i]), 0);
  const getValue = requestCash + getNow.reduce((s, i) => s + tileValue(g.board[i]), 0);
  const empty = giveValue === 0 && getValue === 0;
  const overMine = offerCash > mine.cash || (!!target && requestCash > target.cash);
  const diff = getValue - giveValue;
  const scale = Math.max(giveValue, getValue, 1);
  const verdict = Math.abs(diff) / scale < 0.1 ? tx.fair : diff > 0 ? tx.betterYou : tx.betterThem;
  const verdictColor = Math.abs(diff) / scale < 0.1 ? "#94A3B8" : diff > 0 ? GET : GIVE;

  const reset = () => { setGive([]); setGet([]); setOfferCash(0); setRequestCash(0); };

  const send = () => {
    if (!target || empty || overMine) return;
    a.trade.mutate(
      { roomId, data: { toGamePlayerId: target.id, offerCash, offerTileIndices: giveNow, requestCash, requestTileIndices: getNow } },
      { onSuccess: () => { onOpenChange(false); reset(); } },
    );
  };

  const pendingList = g.pendingTrades.filter((x) => x.status === "pending");
  const mineFirst = [...pendingList].sort((p, q) => Number(q.toGamePlayerId === mine.id) - Number(p.toGamePlayerId === mine.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] w-[96vw] max-w-5xl overflow-y-auto border-[#2A3B50] bg-[#162231] p-4 sm:p-6" data-testid="trade-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <Handshake className="h-6 w-6 text-[#22C55E]" />
            {tx.title}
          </DialogTitle>
          <DialogDescription>{tx.hint}</DialogDescription>
        </DialogHeader>

        {mineFirst.length > 0 && (
          <div className="space-y-3">
            {mineFirst.map((x) => <OfferCard key={x.id} x={x} g={g} mineId={mine.id} roomId={roomId} />)}
            <div className="flex items-center gap-3 pt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <span className="h-px flex-1 bg-[#2A3B50]" />{tx.newDeal}<span className="h-px flex-1 bg-[#2A3B50]" />
            </div>
          </div>
        )}

        {others.length > 0 && target ? (
          <div className="space-y-4">
            <div>
              <div className="mb-2 text-sm font-semibold">{tx.partner}</div>
              <div className="flex flex-wrap gap-2">
                {others.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => { setTo(p.id); setGet([]); setRequestCash(0); }}
                    data-testid={`trade-partner-${p.id}`}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border-2 py-1.5 pe-3 ps-1.5 text-start transition",
                      target.id === p.id ? "border-[#3B8BD6] bg-[#3B8BD6]/15" : "border-[#2A3B50] hover:bg-white/5",
                    )}
                  >
                    <Avatar p={p} size={34} />
                    <span>
                      <span className="block text-sm font-bold leading-tight">{p.username}</span>
                      <span className="block font-mono text-[11px] tabular text-muted-foreground">{formatRentoriaMoney(p.cash)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr]">
              <Side title={tx.give} accent={GIVE} player={mine} isMe cash={offerCash} setCash={setOfferCash}
                tiles={mineTiles} picked={giveNow} toggle={(i) => toggle(give, setGive, i)} />
              <div className="flex items-center justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#2A3B50] bg-[#0B1220]">
                  <ArrowLeftRight className="h-6 w-6 rotate-90 text-[#F5C518] lg:rotate-0" />
                </span>
              </div>
              <Side title={tx.get} accent={GET} player={target} isMe={false} cash={requestCash} setCash={setRequestCash}
                tiles={theirTiles} picked={getNow} toggle={(i) => toggle(get, setGet, i)} />
            </div>

            <div className="rounded-xl border border-[#2A3B50] bg-[#0B1220] p-4" data-testid="trade-summary">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="font-bold" style={{ color: GIVE }}>{tx.give}</div>
                  <div className="text-muted-foreground">{tx.worth} <span className="font-mono font-bold tabular text-foreground">{formatRentoriaMoney(giveValue)}</span></div>
                </div>
                <div className="text-end">
                  <div className="font-bold" style={{ color: GET }}>{tx.get}</div>
                  <div className="text-muted-foreground">{tx.worth} <span className="font-mono font-bold tabular text-foreground">{formatRentoriaMoney(getValue)}</span></div>
                </div>
              </div>
              {!empty && (
                <div className="mt-3">
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-[#1E293B]">
                    <div style={{ width: `${(giveValue / (giveValue + getValue || 1)) * 100}%`, background: GIVE }} />
                    <div style={{ width: `${(getValue / (giveValue + getValue || 1)) * 100}%`, background: GET }} />
                  </div>
                  <div className="mt-1.5 text-center text-xs font-bold" style={{ color: verdictColor }} data-testid="trade-verdict">{verdict}</div>
                </div>
              )}
              {empty && <div className="mt-3 text-center text-xs text-muted-foreground">{tx.empty}</div>}
              <button
                onClick={send}
                disabled={a.trade.isPending || empty || overMine}
                className="mt-4 h-12 w-full rounded-lg bg-[#3B8BD6] text-base font-bold text-white hover:bg-[#4B9CE8] disabled:cursor-not-allowed disabled:opacity-50"
                data-testid="button-send-trade"
              >
                {tx.send}
              </button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
