import { useState } from "react";
import { WinterDecor } from "@/components/winter-decor";
import { ShareInvite } from "@/components/share-invite";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, Coins, Crown, Disc3, Lock, Plus, Swords, Timer, Users, Zap, Landmark, Activity, Dices, Trash2 } from "lucide-react";
import type { Lang } from "@/lib/i18n";
import {
  useGetLobbyOverview, getGetLobbyOverviewQueryKey, useListRooms, useCreateRoom, useJoinRoom, useStartRoom, useGetCurrentPlayer,
  useDeleteRoom, useCleanupFinishedRooms,
  getListRoomsQueryKey, type GameRoomSummary,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { ErrorState, errMsg } from "@/components/shell";
import { cn } from "@/lib/utils";
import { WeeklyCheckinCard } from "@/components/weekly-checkin-card";
import { TournamentCard } from "@/components/tournament-card";
import { ModePicker } from "@/components/mode-picker";
import { useModeText, useRoomModes } from "@/lib/modes";

export default function Lobby() {
  const { t, fmt, lang } = useI18n();
  const { modeName, modeDesc } = useModeText();
  const [, nav] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const overview = useGetLobbyOverview({ query: { refetchInterval: 10000, queryKey: getGetLobbyOverviewQueryKey() } });
  const rooms = useListRooms({ query: { refetchInterval: 5000, queryKey: getListRoomsQueryKey() } });
  const { data: me } = useGetCurrentPlayer();
  const createRoom = useCreateRoom();
  const startRoom = useStartRoom();
  const joinRoom = useJoinRoom();
  const deleteRoom = useDeleteRoom();
  const cleanupFinishedRooms = useCleanupFinishedRooms();
  const [open, setOpen] = useState(false);
  const [pwRoom, setPwRoom] = useState<GameRoomSummary | null>(null);
  const [pw, setPw] = useState("");
  const ownFinishedRoomCount = (rooms.data ?? []).filter((room) => room.isHost && room.status === "finished").length;

  const refreshRoomLists = () => {
    qc.invalidateQueries({ queryKey: getListRoomsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetLobbyOverviewQueryKey() });
  };

  const removeRoom = (room: GameRoomSummary) => {
    if (!window.confirm(t("room_delete_confirm"))) return;
    deleteRoom.mutate({ roomId: room.id }, {
      onSuccess: () => {
        refreshRoomLists();
        toast({ title: t("room_removed") });
      },
      onError: (error) => toast({ title: errMsg(error), variant: "destructive" }),
    });
  };

  const removeFinishedRooms = () => {
    if (ownFinishedRoomCount === 0) return;
    const confirmation = t("room_cleanup_confirm").replace("{count}", String(ownFinishedRoomCount));
    if (!window.confirm(confirmation)) return;
    cleanupFinishedRooms.mutate(undefined, {
      onSuccess: (result) => {
        refreshRoomLists();
        toast({ title: `${t("rooms_removed")}: ${result.deletedCount}` });
      },
      onError: (error) => toast({ title: errMsg(error), variant: "destructive" }),
    });
  };

  const quickPlay = () => {
    createRoom.mutate(
      { data: { name: `${me?.username ?? "Quick"} vs Bots`, maxPlayers: 3, botCount: 2, isRanked: false, roomMode: "quick" } },
      {
        onSuccess: (g) => startRoom.mutate({ roomId: g.room.id }, { onSettled: () => nav(`/game/${g.room.id}`) }),
        onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
      },
    );
  };

  const join = (r: GameRoomSummary, password?: string) => {
    joinRoom.mutate({ roomId: r.id, data: password ? { password } : {} }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListRoomsQueryKey() }); nav(`/game/${r.id}`); },
      onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
    });
  };

  const o = overview.data;
  const metrics = [
    { icon: Activity, label: t("m_online"), v: o?.onlinePlayers, accent: "text-secondary" },
    { icon: Swords, label: t("m_rooms"), v: o?.activeRoomsCount, accent: "text-foreground" },
    { icon: Dices, label: t("m_games"), v: o?.totalGamesPlayed, accent: "text-foreground" },
    { icon: Coins, label: t("m_prize"), v: o?.weeklyPrizePoolGems, accent: "text-primary" },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-3 sm:px-6 py-8 md:py-12">
      <WinterDecor />
      {/* hero */}
      <section className="relative overflow-hidden rounded-2xl border border-border felt p-6 md:p-12 rise">
        <div className="absolute -end-24 -top-24 h-[420px] w-[420px] rounded-full border border-primary/15" />
        <div className="absolute -end-10 -top-10 h-[300px] w-[300px] rounded-full border border-primary/10" />
        <div className="lb-tilt-in absolute end-10 top-10 hidden lg:grid grid-cols-2 gap-3">
          {[5, 3].map((n, i) => <Die key={i} value={n} size={72} />)}
        </div>
        <div className="relative max-w-2xl">
          <div className="text-[11px] uppercase tracking-[0.35em] text-primary font-bold mb-4 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-primary pulse-gold" />{t("lobby_kicker")}
          </div>
          <h1 className="text-4xl md:text-6xl leading-[1.02]">{t("lobby_title")}</h1>
          <p className="mt-5 text-muted-foreground text-base md:text-lg max-w-xl">{t("lobby_sub")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={quickPlay} disabled={createRoom.isPending} data-testid="button-quick-play"
              className="gold-btn h-12 px-6 rounded-lg font-display text-sm tracking-wide flex items-center gap-2 active:scale-[0.97] transition-transform disabled:opacity-60">
              <Zap className="h-4 w-4" />{t("quick_play")}
            </button>
            <button onClick={() => setOpen(true)} data-testid="button-create-room"
              className="h-12 px-6 rounded-lg border border-secondary/50 text-secondary font-bold flex items-center gap-2 hover:bg-secondary/10 transition-colors">
              <Plus className="h-4 w-4" />{t("create_room")}
            </button>
            <ShareInvite />
          </div>
          <a href={lang === "uk" ? "/how-to-play/" : lang === "ru" ? "/ru/how-to-play/" : "/en/how-to-play/"}
            className="mt-4 inline-block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" data-testid="link-how-to-play">
            {lang === "uk" ? "Як грати: правила за 2 хвилини →" : lang === "ru" ? "Как играть: правила за 2 минуты →" : "How to play: the rules in 2 minutes →"}
          </a>
        </div>
      </section>

      {/* metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        {metrics.map((m, i) => (
          <div key={i} className="panel p-4 md:p-5 rise" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider font-bold"><m.icon className="h-3.5 w-3.5" />{m.label}</div>
            {overview.isLoading ? <Skeleton className="h-8 w-24 mt-3" /> :
              <div className={cn("font-display text-2xl md:text-3xl mt-2 tabular", m.accent)} data-testid={`text-metric-${i}`}>{fmt(m.v ?? 0)}</div>}
          </div>
        ))}
      </section>

      <TournamentCard />

      <WeeklyCheckinCard />

      <section className="grid lg:grid-cols-[1fr_340px] gap-6 mt-10">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl">{t("rooms_title")}</h2>
            <div className="flex items-center gap-3">
              {ownFinishedRoomCount > 0 && (
                <button
                  onClick={removeFinishedRooms}
                  disabled={cleanupFinishedRooms.isPending}
                  data-testid="button-cleanup-finished-rooms"
                  className="text-xs font-semibold text-destructive hover:text-destructive/80 disabled:opacity-50"
                >
                  {t("room_cleanup").replace("{count}", String(ownFinishedRoomCount))}
                </button>
              )}
              <span className="text-xs text-muted-foreground">{rooms.data?.length ?? 0}</span>
            </div>
          </div>
          {rooms.isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : rooms.isError ? <ErrorState onRetry={() => rooms.refetch()} /> : !rooms.data?.length ? (
            <div className="panel p-10 text-center border-dashed">
              <Landmark className="h-10 w-10 mx-auto text-muted-foreground" />
              <div className="font-display text-lg mt-3">{t("no_rooms")}</div>
              <p className="text-muted-foreground text-sm mt-1">{t("no_rooms_sub")}</p>
              <button onClick={() => setOpen(true)} className="gold-btn mt-5 h-10 px-5 rounded-md font-bold text-sm">{t("create_room")}</button>
            </div>
          ) : (
            <div className="space-y-2">
              {rooms.data.filter((r) => r.status !== "finished").concat(rooms.data.filter((r) => r.status === "finished")).map((r, i) => (
                <div key={r.id} style={{ animationDelay: `${i * 30}ms` }}
                  className="lb-rise panel p-4 flex flex-wrap items-center gap-4 hover:border-primary/40 transition-colors" data-testid={`card-room-${r.id}`}>
                  <div className={cn("h-10 w-1 rounded-full", r.status === "waiting" ? "bg-secondary" : r.status === "playing" ? "bg-primary" : "bg-muted")} />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold flex items-center gap-2 truncate">
                      {r.isPrivate && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}{r.name}
                      {r.isRanked && <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/15 text-primary font-bold">{t("ranked")}</span>}
                      {r.roomMode !== "classic" && <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-secondary/15 text-secondary font-bold" title={modeDesc(r.roomMode)}>{modeName(r.roomMode)}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      <span>{t("host")}: {r.hostUsername}</span>
                      <span className="tabular">{r.startingCash.toLocaleString("uk-UA")}$</span>
                      <span className="flex items-center gap-1"><Landmark className="h-3 w-3" />{r.creditLimit.toLocaleString("uk-UA")}$</span>
                      <span className="flex items-center gap-1"><Timer className="h-3 w-3" />{r.turnTimerSec}{t("sec")}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: r.maxPlayers }).map((_, k) => (
                      <span key={k} className={cn("h-2.5 w-2.5 rounded-full", k < r.playerCount ? "bg-secondary" : "bg-muted")} />
                    ))}
                    <span className="text-xs ms-2 tabular text-muted-foreground">{r.playerCount}/{r.maxPlayers}</span>
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground w-20">{t(`status_${r.status}` as "status_waiting")}</span>
                  <div className="flex items-center gap-2">
                    {r.status === "waiting" && r.playerCount < r.maxPlayers ? (
                      <button onClick={() => (r.isPrivate ? (setPwRoom(r), setPw("")) : join(r))} data-testid={`button-join-${r.id}`}
                        className="gold-btn h-9 px-4 rounded-md text-sm font-bold active:scale-95 transition-transform">{t("join")}</button>
                    ) : (
                      <button onClick={() => nav(`/game/${r.id}`)} data-testid={`button-open-${r.id}`}
                        className="h-9 px-4 rounded-md text-sm font-bold border border-border hover:bg-muted">{t("open")}</button>
                    )}
                    {r.isHost && (
                      <button
                        onClick={() => removeRoom(r)}
                        disabled={deleteRoom.isPending}
                        title={t("room_delete")}
                        aria-label={`${t("room_delete")}: ${r.name}`}
                        data-testid={`button-delete-room-${r.id}`}
                        className="h-9 w-9 rounded-md border border-destructive/30 text-destructive hover:bg-destructive/10 disabled:opacity-50 flex items-center justify-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside>
          <h2 className="text-xl mb-4">{t("recent_winners")}</h2>
          <div className="panel divide-y divide-border">
            {overview.isLoading ? [0, 1, 2].map((i) => <div key={i} className="p-4"><Skeleton className="h-10" /></div>) :
              !o?.recentWinners.length ? <div className="p-6 text-sm text-muted-foreground text-center">—</div> :
              o.recentWinners.map((w, i) => (
                <div key={i} className="p-4 flex items-center gap-3">
                  <Crown className={cn("h-5 w-5", i === 0 ? "text-primary" : "text-muted-foreground")} />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate">{w.winnerUsername}</div>
                    <div className="text-xs text-muted-foreground truncate">{w.roomName}</div>
                  </div>
                  <div className="text-end">
                    <div className="font-mono text-sm text-primary tabular">₴{fmt(w.netWorth)}</div>
                    <div className="text-[10px] text-muted-foreground">{t("net_worth")}</div>
                  </div>
                </div>
              ))}
          </div>
        </aside>
      </section>

      <CreateRoomDialog open={open} isVip={!!me?.isVip} onOpenChange={setOpen} onCreated={(id) => nav(`/game/${id}`)} />

      <Dialog open={!!pwRoom} onOpenChange={(v) => !v && setPwRoom(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-display">{pwRoom?.name}</DialogTitle></DialogHeader>
          <Label>{t("password")}</Label>
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="input-room-password" />
          <DialogFooter>
            <button className="gold-btn h-10 px-5 rounded-md font-bold" onClick={() => { if (pwRoom) join(pwRoom, pw); setPwRoom(null); }} data-testid="button-confirm-join">{t("join")}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const ALBUM_TX: Record<Lang, { label: string; placeholder: string; hint: string; locked: string; whoHears: string; solo: string; soloSub: string; shared: string; sharedSub: string; sharedYoutube: string }> = {
  uk: { label: "Музичний альбом кімнати", placeholder: "Посилання на плейлист YouTube, альбом Spotify або сет SoundCloud", hint: "Можна залишити порожнім.", locked: "Свій альбом у кімнаті — можливість VIP.", whoHears: "Хто слухає", solo: "Кожен сам", soloSub: "Кожен гравець вмикає й перемикає треки у себе", shared: "Усім разом", sharedSub: "Ви перемикаєте — у всіх грає той самий трек", sharedYoutube: "Лише для плейлистів YouTube" },
  ru: { label: "Музыкальный альбом комнаты", placeholder: "Ссылка на плейлист YouTube, альбом Spotify или сет SoundCloud", hint: "Можно оставить пустым.", locked: "Свой альбом в комнате — возможность VIP.", whoHears: "Кто слушает", solo: "Каждый сам", soloSub: "Каждый игрок включает и переключает треки у себя", shared: "Всем вместе", sharedSub: "Вы переключаете — у всех играет тот же трек", sharedYoutube: "Только для плейлистов YouTube" },
  en: { label: "Room music album", placeholder: "Link to a YouTube playlist, Spotify album or SoundCloud set", hint: "Optional.", locked: "Your own album in the room is a VIP feature.", whoHears: "Who listens", solo: "Each on their own", soloSub: "Every player plays and switches tracks for themselves", shared: "Everyone together", sharedSub: "You switch tracks, everyone hears the same one", sharedYoutube: "YouTube playlists only" },
  he: { label: "אלבום מוזיקה לחדר", placeholder: "קישור לפלייליסט YouTube, אלבום Spotify או סט SoundCloud", hint: "לא חובה.", locked: "אלבום משלך בחדר — אפשרות VIP.", whoHears: "מי מאזין", solo: "כל אחד לעצמו", soloSub: "כל שחקן מפעיל ומחליף רצועות אצלו", shared: "כולם ביחד", sharedSub: "אתם מחליפים — אצל כולם מתנגנת אותה רצועה", sharedYoutube: "רק לפלייליסטים של YouTube" },
  ka: { label: "ოთახის მუსიკალური ალბომი", placeholder: "YouTube-ის პლეილისტის, Spotify-ის ალბომის ან SoundCloud-ის სეტის ბმული", hint: "არასავალდებულოა.", locked: "საკუთარი ალბომი ოთახში — VIP შესაძლებლობაა.", whoHears: "ვინ უსმენს", solo: "ყველა თავისთვის", soloSub: "თითოეული მოთამაშე თავად რთავს და ცვლის ტრეკებს", shared: "ყველა ერთად", sharedSub: "თქვენ ცვლით — ყველასთან ერთი და იგივე ტრეკი ჟღერს", sharedYoutube: "მხოლოდ YouTube-ის პლეილისტებისთვის" },
  "es-MX": { label: "Álbum musical de la sala", placeholder: "Enlace a una playlist de YouTube, álbum de Spotify o set de SoundCloud", hint: "Opcional.", locked: "Tu propio álbum en la sala es una función VIP.", whoHears: "Quién escucha", solo: "Cada quien por su lado", soloSub: "Cada jugador pone y cambia las pistas por su cuenta", shared: "Todos juntos", sharedSub: "Tú cambias la pista y todos oyen la misma", sharedYoutube: "Solo playlists de YouTube" },
};

function CreateRoomDialog({ open, isVip, onOpenChange, onCreated }: { open: boolean; isVip: boolean; onOpenChange: (v: boolean) => void; onCreated: (id: number) => void }) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const create = useCreateRoom();
  const [f, setF] = useState<{
    name: string;
    maxPlayers: number;
    isPrivate: boolean;
    password: string;
    isRanked: boolean;
    roomMode: GameRoomSummary["roomMode"];
    startingCash: number;
    creditLimit: number;
    turnTimerSec: number;
    botCount: number;
    musicAlbumUrl: string;
    musicShared: boolean;
  }>({ name: "", maxPlayers: 4, isPrivate: false, password: "", isRanked: true, roomMode: "classic", startingCash: 2000000, creditLimit: 1000000, turnTimerSec: 60, botCount: 0, musicAlbumUrl: "", musicShared: false });
  const atx = ALBUM_TX[lang] ?? ALBUM_TX.en;
  // Everyone-together playback needs YouTube (the only player the host can steer for all).
  const sharedPossible = /(^|\/\/|\.)(youtube\.com|youtu\.be)\//i.test(f.musicAlbumUrl);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const modes = useRoomModes(open);
  const modeInfo = modes.data?.modes.find((m) => m.id === f.roomMode);
  // Picking a mode loads its economy; a VIP's private casual table can still adjust it.
  const setRoomMode = (roomMode: GameRoomSummary["roomMode"]) => {
    const m = modes.data?.modes.find((x) => x.id === roomMode);
    setF((current) => ({
      ...current,
      roomMode,
      isRanked: m && !m.rankedAllowed ? false : current.isRanked,
      ...(m ? { startingCash: m.startingCash, creditLimit: m.creditLimit, turnTimerSec: m.turnTimerSec } : {}),
    }));
  };
  const submit = () => {
    if (f.name.trim().length < 2) return;
    const botCasualPreset = f.botCount > 0 && !f.isPrivate && !f.isRanked;
    const defaults = modeInfo ?? { startingCash: 2000000, creditLimit: 1000000, turnTimerSec: 60 };
    const customRules = !botCasualPreset && (f.startingCash !== defaults.startingCash || f.creditLimit !== defaults.creditLimit || f.turnTimerSec !== defaults.turnTimerSec);
    if (customRules && (!isVip || !f.isPrivate || f.isRanked)) {
      toast({ title: t("vip_custom_room_hint"), variant: "destructive" });
      return;
    }
    create.mutate({ data: { ...f, name: f.name.trim(), password: f.isPrivate ? f.password : undefined, botCount: Math.min(f.botCount, f.maxPlayers - 1), musicAlbumUrl: isVip && f.musicAlbumUrl.trim() ? f.musicAlbumUrl.trim() : undefined, musicShared: isVip && !!f.musicAlbumUrl.trim() && f.musicShared && sharedPossible } }, {
      onSuccess: (g) => { qc.invalidateQueries({ queryKey: getListRoomsQueryKey() }); onOpenChange(false); onCreated(g.room.id); },
      onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
    });
  };
  const sliders: { k: "startingCash" | "creditLimit" | "turnTimerSec"; label: string; min: number; max: number; step: number; unit: string }[] = [
    { k: "startingCash", label: t("starting_cash"), min: 500000, max: 5000000, step: 100000, unit: "$" },
    { k: "creditLimit", label: t("credit_limit"), min: 0, max: 3000000, step: 100000, unit: "$" },
    { k: "turnTimerSec", label: t("turn_timer"), min: 20, max: 180, step: 5, unit: t("sec") },
  ];
  const customRulesAllowed = isVip && f.isPrivate && !f.isRanked;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="font-display text-xl">{t("create_room")}</DialogTitle></DialogHeader>
        <div className="space-y-5">
          <div>
            <Label>{t("room_name")}</Label>
            <Input className="mt-1.5" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={40} placeholder="Подільська ніч" data-testid="input-room-name" />
          </div>
          <div>
            <Label className="flex items-center gap-2"><Users className="h-4 w-4" />{t("max_players")}</Label>
            <div className="grid grid-cols-4 gap-2 mt-1.5">
              {[2, 3, 4, 5, 6, 7].map((n) => (
                <button key={n} onClick={() => setF((current) => ({ ...current, maxPlayers: n, botCount: Math.min(current.botCount, n - 1) }))} data-testid={`button-seats-${n}`}
                  className={cn("h-10 rounded-md border font-display", f.maxPlayers === n ? "border-primary bg-primary/10 text-primary" : "border-border")}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <Label className="flex items-center gap-2"><Bot className="h-4 w-4" />{t("bots")}</Label>
            <div className="grid grid-cols-7 gap-2 mt-1.5">
              {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                <button key={n} disabled={n > f.maxPlayers - 1} onClick={() => set("botCount", n)} data-testid={`button-bots-${n}`}
                  className={cn("h-10 rounded-md border font-display disabled:opacity-30", f.botCount === n ? "border-secondary bg-secondary/10 text-secondary" : "border-border")}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <Label>{t("room_mode")}</Label>
            <ModePicker overview={modes.data} loading={modes.isLoading} value={f.roomMode} onChange={setRoomMode} />
          </div>
          {sliders.map((s) => (
            <div key={s.k} className={cn(!customRulesAllowed && "opacity-55")}>
              <div className="flex justify-between text-sm"><Label>{s.label}</Label><span className="font-mono text-primary tabular">{s.unit === "₴" ? `₴${f[s.k].toLocaleString()}` : `${f[s.k]}${s.unit}`}</span></div>
              <Slider disabled={!customRulesAllowed} className="mt-2.5" min={s.min} max={s.max} step={s.step} value={[f[s.k]]} onValueChange={([v]) => set(s.k, v)} data-testid={`slider-${s.k}`} />
            </div>
          ))}
          {!customRulesAllowed && <p className="text-xs text-muted-foreground">{t("vip_custom_room_hint")}</p>}
          <div className="grid grid-cols-2 gap-3">
            <label className={cn("panel p-3 flex items-center justify-between text-sm font-semibold", modeInfo && !modeInfo.rankedAllowed && "opacity-60")}>{t("ranked")}<Switch checked={f.isRanked} disabled={!!modeInfo && !modeInfo.rankedAllowed} onCheckedChange={(v) => set("isRanked", v)} data-testid="switch-ranked" /></label>
            <label className="panel p-3 flex items-center justify-between text-sm font-semibold">{t("private")}<Switch checked={f.isPrivate} onCheckedChange={(v) => set("isPrivate", v)} data-testid="switch-private" /></label>
          </div>
          {f.isPrivate && <Input type="password" placeholder={t("password")} value={f.password} onChange={(e) => set("password", e.target.value)} data-testid="input-create-password" />}
          <div className={cn("panel p-3", !isVip && "opacity-60")}>
            <Label className="flex items-center gap-2"><Disc3 className="h-4 w-4 text-primary" />{atx.label}<span className="ms-auto rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">VIP</span></Label>
            <Input className="mt-2" type="url" inputMode="url" maxLength={300} disabled={!isVip} placeholder={atx.placeholder} value={f.musicAlbumUrl} onChange={(e) => set("musicAlbumUrl", e.target.value)} data-testid="input-music-album" />
            <p className="mt-1.5 text-xs text-muted-foreground">{isVip ? atx.hint : atx.locked}</p>
            {isVip && f.musicAlbumUrl.trim() && (
              <div className="mt-2.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label={atx.whoHears}>
                {([false, true] as const).map((shared) => {
                  const disabled = shared && !sharedPossible;
                  const active = !disabled && (shared ? f.musicShared && sharedPossible : !(f.musicShared && sharedPossible));
                  return (
                    <button key={String(shared)} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => set("musicShared", shared)}
                      className={cn("rounded-md border p-2 text-start text-xs disabled:opacity-45", active ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}
                      data-testid={shared ? "button-music-shared" : "button-music-solo"}>
                      <span className="block font-semibold text-sm">{shared ? atx.shared : atx.solo}</span>
                      <span className="text-muted-foreground">{shared ? (sharedPossible ? atx.sharedSub : atx.sharedYoutube) : atx.soloSub}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="gap-2">
          <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-md border border-border">{t("cancel")}</button>
          <button onClick={submit} disabled={create.isPending || f.name.trim().length < 2} className="gold-btn h-10 px-6 rounded-md font-bold disabled:opacity-50" data-testid="button-submit-room">{t("create")}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function Die({ value, size = 56, rolling }: { value: number; size?: number; rolling?: boolean }) {
  return (
    <div
      key={rolling ? `r${value}` : undefined}
      className={cn(rolling && "lb-die-roll", "rounded-[22%] grid grid-cols-3 grid-rows-3 p-[14%] gap-[4%]")}
      style={{ width: size, height: size, background: "linear-gradient(145deg,#F4F7FC,#C9D4E4)", boxShadow: "0 10px 24px -8px rgba(0,0,0,.6), inset 0 -3px 0 rgba(0,0,0,.12)" }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className={cn("rounded-full m-auto", (PIPS[value] ?? []).includes(i) ? "bg-[#0B1220]" : "")} style={{ width: size * 0.15, height: size * 0.15 }} />
      ))}
    </div>
  );
}
