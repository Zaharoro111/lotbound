import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Bot, Crown, EyeOff, Flame, Handshake, Lock, MessageCircle, Send, Skull } from "lucide-react";
import { useGetCurrentPlayer, type GameState, type GamePlayer } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n-context";
import { Avatar, formatRentoriaMoney, nicknameEffectClass } from "@/components/shell";
import { cn } from "@/lib/utils";
import { DiceFace, TurnCountdown } from "@/components/game/game-controls";
import { useActions } from "@/components/game/use-game-actions";

const ROUND_WORD = { uk: "Коло", ru: "Круг", en: "Round" } as const;

/**
 * Exact Rentoria interior layout:
 * Left 63%: Dark slate live game feed + chat box with bottom message input
 * Right 37%: Stacked Player Cards (colored avatar/timer/handshake box, title, green cash, gold flame asset value)
 */
export function RentoriaCenter({
  g,
  mine,
  roomId,
  onOpenTradeWith,
}: {
  g: GameState;
  mine: GamePlayer | null;
  roomId: number;
  onOpenTradeWith: (targetGamePlayerId: number) => void;
}) {
  const { t, title, lang } = useI18n();
  const { data: me } = useGetCurrentPlayer();
  const a = useActions(roomId);
  const [chatText, setChatText] = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const mobileFeedRef = useRef<HTMLDivElement>(null);
  // Follow the newest line unless the player has scrolled up to read history.
  const stickToBottom = useRef(true);
  const mobileStick = useRef(true);

  const canMod = !!me && me.role !== "player";
  const winner = g.players.find((p) => p.id === g.winnerGamePlayerId);

  // Merge game events + chat messages chronologically
  const feedItems = [
    ...g.recentEvents
      .filter((event) => !(
        event.type === "system" &&
        (event.text.startsWith("Admin1488 змінив ") ||
          event.text.startsWith("Admin1488 встановив ") ||
          event.text.startsWith("Admin1488 скасував заданий наступний кидок."))
      ) && !event.text.includes("Суму встановив Admin1488."))
      .map((e) => ({
        id: `ev-${e.id}`,
        seq: e.id,
        kind: "event" as const,
        evType: e.type,
        text: e.text,
        createdAt: e.createdAt,
      })),
    ...g.chatMessages.map((m) => ({
      id: `chat-${m.id}`,
      seq: m.id,
      kind: "chat" as const,
      msg: m,
      createdAt: m.createdAt,
    })),
  // Events written in the same millisecond (the roll and what the landing caused) keep the
  // order the server gave them ids in, so "rolled 4 and 3" comes before "must pay rent".
  ].sort((x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime() || (x.kind === y.kind ? x.seq - y.seq : 0));

  // The server keeps only the last 50 events, so the list length stops changing in a long
  // game; follow the id of the newest line instead.
  const lastFeedId = feedItems[feedItems.length - 1]?.id;
  useEffect(() => {
    for (const [el, stick] of [[feedRef.current, stickToBottom], [mobileFeedRef.current, mobileStick]] as const) {
      // Instant jump: a smooth scroll fires scroll events mid-way, which read as the player
      // scrolling up and switched following off.
      if (el && stick.current) el.scrollTop = el.scrollHeight;
    }
  }, [lastFeedId]);
  useEffect(() => {
    if (!mobileChatOpen) return;
    mobileStick.current = true;
    const id = window.setTimeout(() => mobileFeedRef.current?.scrollTo({ top: mobileFeedRef.current.scrollHeight }), 50);
    return () => window.clearTimeout(id);
  }, [mobileChatOpen]);
  const trackScroll = (stick: { current: boolean }) => (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  // Each player's nickname in the feed takes their board colour (longest names first,
  // so "Віра" never cuts into "Майстриня Віра").
  const colorOf = new Map(g.players.map((p) => [p.username, p.color] as const));
  const namePattern = g.players.length
    ? new RegExp(`(${[...colorOf.keys()].sort((x, y) => y.length - x.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g")
    : null;
  const nameTag = (name: string, key?: number) => (
    <span key={key} className="font-display tracking-wide" style={{ color: colorOf.get(name) ?? "#4D9FEC", textShadow: "0 1px 2px rgba(0,0,0,.7)" }}>{name}</span>
  );
  const withNames = (text: string) =>
    namePattern ? text.split(namePattern).map((part, i) => (colorOf.has(part) ? nameTag(part, i) : part)) : text;

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    stickToBottom.current = true;
    mobileStick.current = true;
    a.chat.mutate({ roomId, data: { text: chatText.trim() } }, { onSuccess: () => setChatText("") });
  };

  const renderFeed = () => (
    <>
      <div className="px-2.5 py-1.5 rounded bg-[#4C1D24]/80 border border-[#7F1D1D]/60 text-[#FCA5A5] text-[12px]">
        <span className="font-bold text-[#F87171]">[Система]:</span> Економіка Lotbound активна — старт 2 000 000$, дубль дає додатковий хід, кредити в банку.
      </div>
      {feedItems.map((item) => {
        if (item.kind === "event") {
          return (
            <div key={item.id} className="leading-snug text-[#D0DFEE]">
              <span
                className={cn(
                  "inline-block h-2 w-2 rounded-full me-1.5 align-middle",
                  item.evType === "buy"
                    ? "bg-[#22C55E]"
                    : item.evType === "rent"
                      ? "bg-[#EF4444]"
                      : item.evType === "auction"
                        ? "bg-[#F5C518]"
                        : item.evType === "loan"
                          ? "bg-[#4D9FEC]"
                          : "bg-[#64748B]",
                )}
              />
              {withNames(item.text)}
            </div>
          );
        }
        const m = item.msg;
        return (
          <div key={item.id} className="group flex items-start gap-1.5 leading-snug">
            <span className="shrink-0">
              {nameTag(m.username)}
              {m.isVip && <Crown className="inline h-3.5 w-3.5 text-[#F5C518] ms-0.5" />}
              <span className="text-[#8DA2B8]">:</span>
            </span>
            <span className={cn("flex-1 break-words", m.isDeleted ? "italic text-muted-foreground" : "text-[#E6EDF8]")}>
              {m.isDeleted ? t("hidden_msg") : m.text}
            </span>
            {canMod && !m.isDeleted && (
              <button
                onClick={() => a.del.mutate({ messageId: m.id })}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                title={t("hide")}
                data-testid={`button-hide-message-${m.id}`}
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </>
  );

  const chatComposer = (mobile: boolean) => (
    <form
      onSubmit={sendChat}
      className="p-2 border-t border-[#28384B] bg-[#15202C] flex gap-1.5"
    >
      <Input
        value={chatText}
        onChange={(e) => setChatText(e.target.value)}
        placeholder={me?.isMuted ? t("muted_notice") : t("chat_placeholder")}
        disabled={me?.isMuted}
        maxLength={300}
        className={cn("bg-[#1E2B3A] border-[#2E4157] text-sm", mobile ? "h-11" : "h-9")}
        data-testid={mobile ? "input-chat-mobile" : "input-chat"}
      />
      <button
        type="submit"
        disabled={a.chat.isPending || !chatText.trim() || me?.isMuted}
        aria-label={t("send")}
        className={cn(
          "rounded bg-[#25364A] hover:bg-[#3B8BD6] text-[#D0E4F7] hover:text-white grid place-items-center transition-colors disabled:opacity-40",
          mobile ? "h-11 w-11 shrink-0" : "h-8 w-8",
        )}
        data-testid={mobile ? "button-send-chat-mobile" : "button-send-chat"}
      >
        <Send className="h-4 w-4" />
      </button>
    </form>
  );

  // Liquidation / mortgage value of a player's owned assets (gold flame icon in Rentoria)
  const assetMortgageValue = (gpId: number) =>
    g.board
      .filter((b) => b.ownerPlayerId === gpId && !b.isMortgaged)
      .reduce((sum, b) => sum + Math.floor(b.price * 0.5) + b.houses * Math.floor(b.houseCost * 0.5), 0);

  return (
    <div className="h-full w-full grid grid-cols-1 grid-rows-[minmax(0,1fr)] gap-1 p-1 sm:grid-cols-[1.65fr_1fr] sm:gap-3 sm:p-3 md:p-4">
      {/* LEFT: Dark Slate Live Log + Chat (exact Rentoria center box!) */}
      <div className="hidden sm:flex flex-col rounded-md bg-[#1A2634] border border-[#28384B] overflow-hidden min-h-0">
        {/* Top banner inside feed: Winner or Active Auction or Last Roll */}
        {g.turnPhase === "finished" && winner && (
          <div className="px-3 py-2 bg-[#F5C518]/15 border-b border-[#F5C518]/40 flex items-center justify-center gap-2 text-sm font-display text-[#F5C518]">
            <Crown className="h-4 w-4" />
            {t("winner")}: {winner.username}
          </div>
        )}

        {/* Scrollable feed */}
        <div ref={feedRef} onScroll={trackScroll(stickToBottom)} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2 text-[13px] sm:text-sm" data-testid="game-feed">
          {renderFeed()}
        </div>

        {/* Bottom Chat Input (Rentoria style!) */}
        {chatComposer(false)}
      </div>

      {/* Dice and player strip remain readable without shrinking the board. */}
      <div className="flex min-w-0 min-h-0 flex-col justify-center gap-1.5 overflow-hidden py-1 sm:gap-2.5 sm:overflow-y-auto">
        {g.turnPhase === "finished" && winner && (
          <div className="sm:hidden px-2 py-1 rounded bg-[#F5C518]/15 border border-[#F5C518]/40 text-center text-xs font-display text-[#F5C518]">
            <Crown className="inline h-3.5 w-3.5 me-1" />
            {t("winner")}: {winner.username}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 pb-0.5 sm:justify-center sm:gap-3 sm:pb-1.5" data-testid="dice-result">
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-widest text-[#788FA6] font-bold">
              {g.roundLimit && g.roundNumber ? (
                <span className={g.roundLimit - g.roundNumber < 3 ? "text-[#F5C518]" : undefined} data-testid="round-counter">
                  {ROUND_WORD[lang === "uk" || lang === "ru" ? lang : "en"]} {g.roundNumber}/{g.roundLimit}
                </span>
              ) : (
                <>{t("turn")} {g.turnNumber}</>
              )}
            </div>
            <div className="hidden sm:block text-[10px] text-[#94A9C0] mt-0.5">{t("dice")}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <DiceFace value={g.lastDice[0] ?? 0} dieNumber={1} rollKey={`${g.turnNumber}-a`} />
            <DiceFace value={g.lastDice[1] ?? 0} dieNumber={2} rollKey={`${g.turnNumber}-b`} />
          </div>
          {g.lastDice.length === 2 && (
            <span className="font-mono text-sm font-extrabold text-[#F5C518]" data-testid="dice-total">
              {g.lastDice[0] + g.lastDice[1]}
            </span>
          )}
          <button
            type="button"
            onClick={() => setMobileChatOpen(true)}
            className="sm:hidden h-9 px-2.5 rounded-md border border-[#324A68] bg-[#1E2E42] text-[#D0E4F7] flex items-center gap-1.5 text-xs font-semibold shrink-0"
            data-testid="button-open-mobile-chat"
          >
            <MessageCircle className="h-4 w-4" />
            {t("tab_chat")}
          </button>
        </div>

        <div className="flex min-w-0 flex-row gap-1.5 overflow-x-auto snap-x snap-mandatory pb-1 sm:flex-col sm:overflow-x-hidden sm:overflow-y-auto sm:snap-none sm:pb-0">
        {g.players.map((p) => {
          const isTurn = p.id === g.currentTurnGamePlayerId && g.turnPhase !== "finished";
          const isMe = mine?.id === p.id;
          const assetsVal = assetMortgageValue(p.id);

          return (
            <motion.div
              layout
              key={p.id}
              data-testid={`card-player-${p.id}`}
              className={cn(
                "relative w-[150px] min-h-[76px] shrink-0 snap-start rounded-md border overflow-hidden flex items-stretch bg-gradient-to-r from-[#1A2635] to-[#1E2E3E] shadow-md transition-all sm:w-auto sm:min-h-0 sm:shrink",
                isTurn ? "border-[#F5C518] shadow-[0_0_16px_rgba(245,197,24,0.2)]" : "border-[#2B3D52]",
                p.isBankrupt && "opacity-40 grayscale",
              )}
            >
              {/* Left colored square (Rentoria style: timer/turn indicator or handshake trade button!) */}
              <button
                type="button"
                disabled={!mine || isMe || p.isBankrupt}
                onClick={() => !isMe && mine && onOpenTradeWith(p.id)}
                title={!isMe && mine ? t("new_trade") : p.username}
                style={{ backgroundColor: `${p.color}30`, borderColor: `${p.color}80` }}
                className="w-11 shrink-0 border-e flex flex-col items-center justify-center gap-0.5 py-1 transition-colors hover:brightness-125 disabled:cursor-default sm:w-14"
              >
                {/* Avatar is always visible; trade and turn timer sit around it instead of replacing it. */}
                <span className="relative">
                  <Avatar name={p.username} size={32} color={p.color} avatar={p.avatar} frame={p.avatarFrame} effect={p.avatarEffect} />
                  {!isTurn && !isMe && mine && !p.isBankrupt && (
                    <span className="absolute -bottom-1 -end-1 z-20 grid h-4 w-4 place-items-center rounded-full border border-[#2B3D52] bg-[#1A2635]">
                      <Handshake className="h-2.5 w-2.5" style={{ color: p.color }} />
                    </span>
                  )}
                </span>
                {isTurn && (
                  <span className="font-mono font-extrabold text-xs leading-none tabular" style={{ color: p.color }} data-testid="timer-active-player">
                    <TurnCountdown
                      startedAt={g.turnStartedAt}
                      limitSec={g.room.turnTimerSec}
                      active={!p.isBot && ["roll", "action", "event_card_choice"].includes(g.turnPhase)}
                    />
                    <span className="ms-0.5 text-[8px] font-normal text-[#94A9C0]">{t("sec")}</span>
                  </span>
                )}
              </button>

              {/* Player info */}
              <div className="flex-1 min-w-0 px-1.5 py-1.5 leading-tight sm:px-2.5 sm:py-2">
                <div className="flex items-center gap-1.5">
                  <span className={cn("font-bold text-xs truncate", nicknameEffectClass(p.nicknameEffect))} style={!p.nicknameEffect || p.nicknameEffect === "none" ? { color: p.color } : undefined}>
                    {p.username}
                  </span>
                  {p.isVip && <Crown className="h-3 w-3 text-[#F5C518] shrink-0" />}
                  {p.isBot && <Bot className="h-3 w-3 text-[#788FA6] shrink-0" />}
                </div>
                <div className="hidden sm:flex text-[10px] text-[#B8A252] truncate mt-0.5 items-center gap-1.5">
                  <span>{title(p.activeTitle)}</span>
                  {p.inJail && (
                    <span className="text-[#F87171] inline-flex items-center gap-0.5">
                      <Lock className="h-2.5 w-2.5" />
                      {t("in_jail")}
                    </span>
                  )}
                  {p.isBankrupt && (
                    <span className="text-[#F87171] inline-flex items-center gap-0.5">
                      <Skull className="h-2.5 w-2.5" />
                      {t("bankrupt")}
                    </span>
                  )}
                </div>
                <div className="font-mono text-xs font-bold text-[#4ADE80] mt-1 tabular">
                  {formatRentoriaMoney(p.cash)}
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono tabular">
                  <span className="text-[#F5C518] inline-flex items-center gap-0.5">
                    <Flame className="h-3 w-3 fill-[#F5C518]" />
                    {formatRentoriaMoney(assetsVal)}
                  </span>
                  {p.debt > 0 && <span className="text-[#F87171]">-{formatRentoriaMoney(p.debt)}</span>}
                </div>
              </div>
            </motion.div>
          );
        })}
        </div>
      </div>

      <Dialog open={mobileChatOpen} onOpenChange={setMobileChatOpen}>
        <DialogContent className="sm:hidden fixed left-0 top-auto bottom-0 translate-x-0 translate-y-0 w-full max-w-none max-h-[82dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 rounded-t-2xl border-[#2A3B50] bg-[#162231] p-4">
          <DialogHeader className="pe-8 text-start">
            <DialogTitle className="font-display text-[#F5C518]">{t("tab_chat")} · {g.room.name}</DialogTitle>
          </DialogHeader>
          <div ref={mobileFeedRef} onScroll={trackScroll(mobileStick)} className="min-h-0 overflow-y-auto overscroll-contain rounded-md border border-[#28384B] bg-[#1A2634] p-3 space-y-2 text-sm">
            {renderFeed()}
          </div>
          {chatComposer(true)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
