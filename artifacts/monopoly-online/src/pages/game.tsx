import { useEffect, useRef, useState } from "react";
import { AlbumPlayer } from "@/components/album-player";
import { RoomSettingsMenu } from "@/components/game/room-settings-menu";
import { ShareInvite } from "@/components/share-invite";
import { Link, useParams } from "wouter";
import { AnimatePresence } from "framer-motion";
import { Coach, COACH_GAMES } from "@/components/game/coach";
import { ArrowLeft, Building2, Dices, EyeOff, Gavel, Handshake, Landmark, Play, ShoppingCart, Skull, SkipForward, SlidersHorizontal, Timer, Volume2, VolumeX } from "lucide-react";
import { useGetRoomState, getGetRoomStateQueryKey, useGetCurrentPlayer, type GameState } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n-context";
import { Board } from "@/components/board";
import { ErrorState, formatRentoriaMoney } from "@/components/shell";
import { cn } from "@/lib/utils";
import { sfx } from "@/lib/sfx";
import { useRoomStream } from "@/hooks/use-room-stream";
import { AssetsPanel } from "@/components/game/assets-panel";
import { AuctionStrip } from "@/components/game/auction-strip";
import { BankPanel } from "@/components/game/bank-panel";
import { EconomyAdminPanel } from "@/components/game/economy-admin-panel";
import { RentoriaActionBtn, TurnCountdown } from "@/components/game/game-controls";
import { PropertyCardModal } from "@/components/game/property-card-modal";
import { RentoriaCenter } from "@/components/game/rentoria-center";
import { TradeModal } from "@/components/game/trade-modal";
import { MatchSummaryModal } from "@/components/game/match-summary-modal";
import { useModeText } from "@/lib/modes";
import { useActions } from "@/components/game/use-game-actions";
import { JailRelease, JAIL_FREE_TRIES } from "@/components/game/jail-release";

export default function Game() {
  const params = useParams<{ roomId: string }>();
  const roomId = Number(params.roomId);
  const { t, tile } = useI18n();
  const { modeName, modeDesc } = useModeText();
  // Live updates arrive over the room stream; polling is only a slow safety net while it is up.
  const streamConnected = useRoomStream(roomId);
  const state = useGetRoomState(roomId, {
    query: {
      enabled: !!roomId,
      queryKey: getGetRoomStateQueryKey(roomId),
      refetchInterval: (query) => {
        if (streamConnected) return 10_000;
        const latest = query.state.data as GameState | undefined;
        return latest?.turnPhase === "waiting" || latest?.turnPhase === "finished" ? 1500 : 500;
      },
    },
  });
  const { data: me } = useGetCurrentPlayer();
  const a = useActions(roomId);

  const [selectedTileIdx, setSelectedTileIdx] = useState<number | null>(null);
  const [bankOpen, setBankOpen] = useState(false);
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [eventCardOpen, setEventCardOpen] = useState(false);
  const [economyOpen, setEconomyOpen] = useState(false);
  const [tradeTargetId, setTradeTargetId] = useState<number | null>(null);
  const [casinoBetAmount, setCasinoBetAmount] = useState(100000);
  /** Players whose token is still walking; their landing prompts wait for it. */
  const [movingIds, setMovingIds] = useState<number[]>([]);
  const [soundMuted, setSoundMuted] = useState(() => sfx.isMuted());
  const drawnCardLog = state.data?.recentEvents.find((entry) => entry.eventCard);
  const stateMine = state.data?.players.find((player) => me && player.playerId === me.id);
  const shownEventCardId = useRef<number | null>(null);
  const initialGameStateLoaded = useRef(false);

  useEffect(() => sfx.subscribe(setSoundMuted), []);

  useEffect(() => {
    if (!state.data) return;
    if (!initialGameStateLoaded.current) {
      initialGameStateLoaded.current = true;
      shownEventCardId.current = drawnCardLog?.id ?? null;
      return;
    }
    if (
      !drawnCardLog?.eventCard ||
      drawnCardLog.eventCard.playerId !== stateMine?.id ||
      shownEventCardId.current === drawnCardLog.id
    ) {
      return;
    }
    shownEventCardId.current = drawnCardLog.id;
    setEventCardOpen(true);
  }, [state.data !== undefined, drawnCardLog?.id, stateMine?.id]);

  if (state.isLoading) {
    return (
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-4">
        <Skeleton className="w-full aspect-[14/9] rounded-lg" />
      </div>
    );
  }
  if (state.isError || !state.data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorState onRetry={() => state.refetch()} />
      </div>
    );
  }

  const g = state.data;
  const mine = g.players.find((p) => me && p.playerId === me.id) ?? null;
  const amHost = !!me && g.room.hostUsername === me.username;
  const current = g.players.find((p) => p.id === g.currentTurnGamePlayerId) ?? null;
  // The server only times human turns that are still being played (not bots, auctions or a finished turn).
  const turnTimerActive = !!current && !current.isBot && ["roll", "action", "event_card_choice"].includes(g.turnPhase);
  const myTurn = !!mine && mine.id === g.currentTurnGamePlayerId;
  // While the current token is still on its way, hold back what happens on landing.
  const tokenMoving = !!current && movingIds.includes(current.id);
  const landed = current ? g.board[current.position] : undefined;
  const lastRollId = g.recentEvents.find((entry) => entry.type === "roll")?.id ?? "";
  const rollKey = `${lastRollId}|${g.turnNumber}|${g.lastDice.join("-")}`;
  const canBuy =
    myTurn &&
    !tokenMoving &&
    g.turnPhase === "action" &&
    !!landed &&
    ["property", "railroad", "utility"].includes(landed.type) &&
    landed.ownerPlayerId == null;
  const canCasinoBet = myTurn && !tokenMoving && g.turnPhase === "action" && landed?.type === "casino";
  const pendingCharge = myTurn && !tokenMoving ? g.pendingCharge : null;
  const ownsColorGroup = !!mine && g.board.some((tile) => {
    if (tile.type !== "property" || tile.ownerPlayerId !== mine.id) return false;
    const group = g.board.filter((x) => x.type === "property" && x.colorGroup === tile.colorGroup);
    return group.every((x) => x.ownerPlayerId === mine.id && !x.isMortgaged);
  });
  const coachOn = !!mine && !mine.isBankrupt && g.room.status === "playing" && (me?.gamesPlayed ?? 0) < COACH_GAMES;

  const selectedTile = selectedTileIdx != null ? g.board[selectedTileIdx] : null;
  const pendingTradesForMe = g.pendingTrades.filter(
    (x) => x.status === "pending" && mine && x.toGamePlayerId === mine.id,
  );

  return (
    <div className="mx-auto max-w-[1460px] px-2 sm:px-4 py-3">
      {(g.musicAlbum || (amHost && me?.isVip && g.room.status !== "finished")) && (
        <AlbumPlayer album={g.musicAlbum ?? null} musicNow={g.musicNow} roomId={roomId} isHost={amHost}
          canEdit={amHost && !!me?.isVip && g.room.status !== "finished"} hostName={g.room.hostUsername} />
      )}
      {/* Rentoria-style Top Action Strip right above the board */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 mb-2.5">
        <div className="flex w-full sm:w-auto sm:flex-1 items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="h-8 px-2.5 rounded-md border border-border bg-card/80 flex items-center gap-1.5 text-xs font-semibold hover:bg-muted"
            data-testid="link-back-lobby"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            {t("back_lobby")}
          </Link>
          <h1 className="min-w-0 flex-1 text-base md:text-lg font-display truncate" data-testid="text-room-name">
            {g.room.name}
          </h1>
          {g.room.isRanked && (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-primary/15 text-primary font-bold">
              {t("ranked")}
            </span>
          )}
          {g.room.roomMode !== "classic" && (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-secondary/15 text-secondary font-bold" title={modeDesc(g.room.roomMode)} data-testid="badge-room-mode">
              {modeName(g.room.roomMode)}
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted-foreground" data-testid="timer-turn-countdown">
            <Timer className="h-3.5 w-3.5" />
            {t("time_left")}: <strong className="text-foreground"><TurnCountdown startedAt={g.turnStartedAt} limitSec={g.room.turnTimerSec} active={turnTimerActive} /></strong>
            {turnTimerActive && <> {t("sec")}</>}
          </span>
        </div>

        {/* Top-Right Blue Action Pills (exact Rentoria pattern!) */}
        <div className="w-full sm:w-auto flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => {
              sfx.setMuted(!soundMuted);
              if (soundMuted) sfx.coin();
            }}
            title={soundMuted ? t("sound_off") : t("sound_on")}
            aria-label={soundMuted ? t("sound_off") : t("sound_on")}
            aria-pressed={!soundMuted}
            className="h-10 w-10 sm:h-8 sm:w-8 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#324A68] text-[#D0E4F7] grid place-items-center transition-colors"
            data-testid="button-toggle-sound"
          >
            {soundMuted ? <VolumeX className="h-3.5 w-3.5 text-[#94A9C0]" /> : <Volume2 className="h-3.5 w-3.5 text-[#F5C518]" />}
          </button>
          {g.room.status !== "finished" && <ShareInvite roomId={roomId} compact />}
          <RoomSettingsMenu
            roomId={roomId}
            waiting={g.room.status === "waiting"}
            inMatch={!!mine && !mine.isBankrupt && g.room.status !== "finished" && g.turnPhase !== "finished"}
            isHost={amHost}
          />
          {mine && (
            <>
              <button
                onClick={() => setBankOpen(true)}
                className="h-10 sm:h-8 px-2.5 sm:px-3 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#324A68] text-xs font-semibold text-[#D0E4F7] flex items-center gap-1.5 transition-colors"
                data-testid="button-open-bank"
              >
                <Landmark className="h-3.5 w-3.5 text-[#F5C518]" />
                {t("tab_bank")}
              </button>
              <button
                onClick={() => setAssetsOpen(true)}
                className="h-10 sm:h-8 px-2.5 sm:px-3 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#324A68] text-xs font-semibold text-[#D0E4F7] flex items-center gap-1.5 transition-colors"
                data-testid="button-open-assets"
              >
                <Building2 className="h-3.5 w-3.5 text-[#4D9FEC]" />
                {t("tab_assets")}
              </button>
              <button
                onClick={() => {
                  setTradeTargetId(null);
                  setTradeOpen(true);
                }}
                className="relative h-10 sm:h-8 px-2.5 sm:px-3 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#324A68] text-xs font-semibold text-[#D0E4F7] flex items-center gap-1.5 transition-colors"
                data-testid="button-open-trades"
              >
                <Handshake className="h-3.5 w-3.5 text-[#22C55E]" />
                {t("tab_trades")}
                {pendingTradesForMe.length > 0 && (
                  <span className="ms-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-background text-[10px] font-bold grid place-items-center">
                    {pendingTradesForMe.length}
                  </span>
                )}
              </button>
            </>
          )}
          {me?.role === "admin" && (
            <button
              onClick={() => setEconomyOpen(true)}
              className="h-10 sm:h-8 px-2.5 sm:px-3 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#D7AE39]/50 text-xs font-semibold text-[#F5D276] flex items-center gap-1.5 transition-colors"
              data-testid="button-open-economy-admin"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {t("admin_economy")}
            </button>
          )}

          {/* Turn Controls: exact Rentoria blue pills! */}
          {g.turnPhase === "waiting" && !mine && (
            <RentoriaActionBtn
              onClick={() => a.join.mutate({ roomId, data: {} })}
              pending={a.join.isPending}
              icon={Play}
              testid="button-join-game"
            >
              {t("join_game")}
            </RentoriaActionBtn>
          )}
          {g.turnPhase === "waiting" && mine && (
            <RentoriaActionBtn
              onClick={() => a.start.mutate({ roomId })}
              pending={a.start.isPending}
              disabled={g.players.length < 2}
              icon={Play}
              testid="button-start-match"
            >
              {t("start_match")}
            </RentoriaActionBtn>
          )}
          {myTurn && !tokenMoving && g.turnPhase === "roll" && mine?.inJail && (
            <JailRelease mine={mine!} onPay={() => a.payJail.mutate({ roomId })} pending={a.payJail.isPending} />
          )}
          {myTurn && !tokenMoving && g.turnPhase === "roll" && !(mine?.inJail && mine.jailTurns >= JAIL_FREE_TRIES) && (
            <RentoriaActionBtn
              onClick={() => a.roll.mutate({ roomId })}
              pending={a.roll.isPending}
              icon={Dices}
              testid="button-roll"
            >
              {t("roll")}
            </RentoriaActionBtn>
          )}
          {g.turnPhase === "event_card_choice" && !myTurn && (
            <span className="rounded-md border border-[#D7AE39]/40 bg-[#D7AE39]/10 px-3 py-2 text-xs font-semibold text-[#F5D276]">
              {t("event_card_waiting")}
            </span>
          )}
          {pendingCharge && mine && (
            <div className="flex w-full flex-wrap items-center gap-2 rounded-md border border-[#E6A23A]/50 bg-[#241D10] p-2" data-testid="pending-charge">
              <span className="text-xs font-bold text-[#F5D276]">
                {pendingCharge.type === "tax" ? t("pay_tax") : t("pay_rent")}
                {pendingCharge.recipientUsername ? ` · ${pendingCharge.recipientUsername}` : ""}
                {" · "}
                <span className="font-mono">{formatRentoriaMoney(pendingCharge.amount)}</span>
              </span>
              <RentoriaActionBtn
                onClick={() => a.pay.mutate({ roomId })}
                pending={a.pay.isPending}
                disabled={mine.cash < pendingCharge.amount}
                icon={Landmark}
                testid="button-pay-charge"
              >
                {t("pay_charge")}
              </RentoriaActionBtn>
              {mine.cash < pendingCharge.amount && (
                <span className="text-[10px] text-amber-100/80">
                  {pendingCharge.canDeclareBankruptcy ? t("bankruptcy_available") : t("use_bank_assets")}
                </span>
              )}
              {pendingCharge.canDeclareBankruptcy && (
                <RentoriaActionBtn
                  onClick={() => {
                    if (window.confirm(t("bankruptcy_confirm"))) a.bankruptcy.mutate({ roomId });
                  }}
                  pending={a.bankruptcy.isPending}
                  icon={Skull}
                  testid="button-declare-bankruptcy"
                >
                  {t("declare_bankruptcy")}
                </RentoriaActionBtn>
              )}
            </div>
          )}
          {canBuy && (
            <>
              <RentoriaActionBtn
                onClick={() => a.buy.mutate({ roomId })}
                pending={a.buy.isPending}
                icon={ShoppingCart}
                testid="button-buy"
              >
                {t("buy")} ({formatRentoriaMoney(landed!.price)})
              </RentoriaActionBtn>
              <RentoriaActionBtn
                onClick={() => a.end.mutate({ roomId })}
                pending={a.end.isPending}
                icon={SkipForward}
                testid="button-refuse-purchase"
              >
                {t("refuse_purchase")}
              </RentoriaActionBtn>
              <RentoriaActionBtn
                onClick={() => a.decline.mutate({ roomId })}
                pending={a.decline.isPending}
                icon={Gavel}
                testid="button-decline"
              >
                {t("phase_auction")}
              </RentoriaActionBtn>
            </>
          )}
          {canCasinoBet && mine && (
            <div className="flex w-full flex-wrap items-center gap-2 rounded-md border border-[#D9A82E]/50 bg-[#241D10] p-2" data-testid="casino-bet-controls">
              <div className="flex items-center gap-2">
                <Label htmlFor="casino-bet-amount" className="text-xs font-bold text-[#F5D276]">
                  {t("casino_bet")}
                </Label>
                <Input
                  id="casino-bet-amount"
                  type="number"
                  min={1}
                  max={500000}
                  step={50000}
                  value={casinoBetAmount}
                  onChange={(event) => setCasinoBetAmount(Number(event.target.value))}
                  className="h-10 sm:h-8 w-24 sm:w-28 bg-[#1B1A17] text-xs font-mono"
                  data-testid="input-casino-bet"
                />
                <span className="text-[10px] text-[#BBA66B]">{t("casino_payout_note")}</span>
              </div>
              {([
                { color: "red" as const, label: t("casino_red"), multiplier: 2, style: "border-red-400/50 bg-red-950/70 text-red-100 hover:bg-red-900" },
                { color: "black" as const, label: t("casino_black"), multiplier: 2, style: "border-slate-400/50 bg-slate-950 text-slate-100 hover:bg-slate-800" },
                { color: "green" as const, label: t("casino_green"), multiplier: 3, style: "border-emerald-400/50 bg-emerald-950/70 text-emerald-100 hover:bg-emerald-900" },
              ]).map((option) => (
                <button
                  key={option.color}
                  onClick={() => a.casinoBet.mutate({ roomId, data: { amount: casinoBetAmount, color: option.color } })}
                  disabled={a.casinoBet.isPending || !Number.isInteger(casinoBetAmount) || casinoBetAmount < 1 || casinoBetAmount > 500000 || casinoBetAmount > mine.cash}
                  className={cn("h-10 sm:h-8 rounded border px-3 text-xs font-bold transition-colors disabled:opacity-40", option.style)}
                  data-testid={`button-casino-${option.color}`}
                >
                  {option.label} ×{option.multiplier}
                </button>
              ))}
              <RentoriaActionBtn
                onClick={() => a.end.mutate({ roomId })}
                pending={a.end.isPending}
                icon={SkipForward}
                testid="button-casino-skip"
              >
                {t("casino_no_bet")}
              </RentoriaActionBtn>
            </div>
          )}
        </div>
      </div>

      <Coach
        enabled={coachOn}
        roundLimit={g.roundLimit ?? null}
        conditions={{
          quick: !!g.roundLimit && g.turnPhase !== "finished",
          roll: myTurn && !tokenMoving && g.turnPhase === "roll",
          buy: canBuy,
          rent: !!pendingCharge && pendingCharge.type !== "tax",
          group: ownsColorGroup && myTurn && !tokenMoving,
        }}
      />

      {g.activeAuction && <div className="mb-2">
        <AnimatePresence>
          <AuctionStrip g={g} mine={mine} roomId={roomId} />
        </AnimatePresence>
      </div>}

      {/* Main board stays inside the phone viewport; tile details open on tap. */}
      <div className="w-full">
        <div className="w-full max-w-[1380px] mx-auto">
          <Board
            board={g.board}
            players={g.players}
            selected={selectedTileIdx}
            onSelect={(i) => setSelectedTileIdx(i)}
            highlight={tokenMoving ? null : current?.position ?? null}
            rollKey={rollKey}
            onMovingChange={setMovingIds}
            jackpotPool={g.jackpotPool}
            center={
              <RentoriaCenter
                g={g}
                mine={mine}
                roomId={roomId}
                onOpenTradeWith={(targetId) => {
                  setTradeTargetId(targetId);
                  setTradeOpen(true);
                }}
              />
            }
          />
        </div>
      </div>

      {/* Exact Rentoria Property Detail Modal (Млинцева / Фастфуд style!) */}
      <PropertyCardModal
        tile={selectedTile}
        g={g}
        mine={mine}
        roomId={roomId}
        onClose={() => setSelectedTileIdx(null)}
          tileLabel={selectedTile
            ? selectedTile.type === "property_gamble"
              ? t("tile_property_gamble")
              : selectedTile.key === "tile_fortune"
                ? modeName("fortune")
              : selectedTile.type === "jackpot"
                ? t("tile_jackpot")
                : tile(selectedTile.index)
            : ""}
      />

      {/* Bank Credit Modal */}
      {mine && (
        <Dialog open={bankOpen} onOpenChange={setBankOpen}>
          <DialogContent className="max-w-md bg-[#162231] border-[#2A3B50]">
            <DialogHeader>
              <DialogTitle className="font-display flex items-center gap-2">
                <Landmark className="h-5 w-5 text-[#F5C518]" />
                {t("bank_title")}
              </DialogTitle>
            </DialogHeader>
            <BankPanel g={g} mine={mine} roomId={roomId} />
          </DialogContent>
        </Dialog>
      )}

      {/* Assets Modal */}
      {mine && (
        <Dialog open={assetsOpen} onOpenChange={setAssetsOpen}>
          <DialogContent className="max-w-lg bg-[#162231] border-[#2A3B50]">
            <DialogHeader>
              <DialogTitle className="font-display flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#4D9FEC]" />
                {t("tab_assets")}
              </DialogTitle>
            </DialogHeader>
            <AssetsPanel
              g={g}
              mine={mine}
              roomId={roomId}
              onInspect={(idx) => {
                setAssetsOpen(false);
                setSelectedTileIdx(idx);
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* End-of-match summary: opens once when the last player is left standing */}
      <MatchSummaryModal g={g} meGamePlayerId={mine?.id ?? null} />

      {/* Trade / Deals Modal */}
      {mine && (
        <TradeModal
          open={tradeOpen}
          onOpenChange={setTradeOpen}
          g={g}
          mine={mine}
          roomId={roomId}
          initialTargetId={tradeTargetId}
        />
      )}

      {me?.role === "admin" && (
        <EconomyAdminPanel
          g={g}
          roomId={roomId}
          open={economyOpen}
          onOpenChange={setEconomyOpen}
        />
      )}

      {mine && !tokenMoving && g.pendingEventCardChoice?.playerId === mine.id && (
        <Dialog open onOpenChange={() => undefined}>
          <DialogContent
            className="max-w-lg border-[#2A3B50] bg-[#162231]"
            data-testid="dialog-event-card-choice"
          >
            <DialogHeader className="text-start">
              <DialogTitle className="flex items-center gap-2 font-display text-[#F5C518]">
                <EyeOff className="h-5 w-5" />
                {t("event_card_choose")}
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm leading-relaxed text-[#C7D5E5]">
              {t("event_card_choose_hint")}
            </p>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {Array.from({ length: g.pendingEventCardChoice.cardCount }, (_, slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => a.chooseCard.mutate({ roomId, data: { slot } })}
                  disabled={a.chooseCard.isPending}
                  aria-label={`${t("event_card_choose")} ${slot + 1}`}
                  className="group relative flex aspect-[3/4] min-h-28 flex-col items-center justify-center overflow-hidden rounded-xl border border-[#D7AE39]/60 bg-gradient-to-br from-[#354B64] via-[#22354A] to-[#172536] text-[#F5D276] shadow-md transition duration-200 hover:-translate-y-1 hover:border-[#F5C518] hover:shadow-[0_8px_28px_rgba(245,197,24,0.18)] disabled:cursor-wait disabled:opacity-60"
                  data-testid={`button-event-card-choice-${slot + 1}`}
                >
                  <span className="pointer-events-none absolute inset-2 rounded-lg border border-[#D7AE39]/20" />
                  <span className="pointer-events-none absolute inset-0 opacity-20 [background-image:repeating-linear-gradient(45deg,transparent,transparent_7px,rgba(245,210,118,0.2)_8px,transparent_9px)]" />
                  <EyeOff className="relative h-6 w-6" />
                  <span className="relative mt-2 text-xs font-bold uppercase tracking-[0.18em]">
                    {slot + 1}
                  </span>
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {drawnCardLog?.eventCard && drawnCardLog.eventCard.playerId === mine?.id && (
        <Dialog open={eventCardOpen} onOpenChange={setEventCardOpen}>
          <DialogContent className="max-w-sm bg-[#162231] border-[#2A3B50]" data-testid="dialog-event-card">
            <DialogHeader className="text-start">
              <DialogTitle className="font-display flex items-center gap-2 text-[#F5C518]">
                <Dices className="h-5 w-5" />
                {t("event_card_drawn")}
              </DialogTitle>
            </DialogHeader>
            <div className="rounded-xl border border-[#D7AE39]/60 bg-gradient-to-br from-[#26364A] via-[#1D2B3A] to-[#14202D] p-5 shadow-inner">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#D7AE39]/40 bg-[#F5C518]/10 text-[#F5C518]">
                <Dices className="h-5 w-5" />
              </div>
              <h2 className="font-display text-xl text-white" data-testid="text-event-card-title">
                {drawnCardLog.eventCard.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C7D5E5]" data-testid="text-event-card-description">
                {drawnCardLog.eventCard.description}
              </p>
            </div>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setEventCardOpen(false)}
                className="h-10 w-full rounded-md bg-[#F5C518] px-4 text-sm font-bold text-[#121A24] sm:w-auto"
                data-testid="button-event-card-continue"
              >
                {t("event_card_continue")}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
