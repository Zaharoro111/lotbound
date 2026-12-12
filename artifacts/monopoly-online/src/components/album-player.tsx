import { useEffect, useRef, useState } from "react";
import { Disc3, ExternalLink, ListMusic, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSetRoomAlbum, useSetRoomMusic, getGetRoomStateQueryKey, type MusicAlbum, type MusicNow } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/components/shell";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { suppressWinterMusic } from "@/lib/winter";

const TX: Record<Lang, { album: string; open: string; hide: string; prev: string; next: string; play: string; pause: string; track: string; loading: string; spotify: string; together: string; followHost: string; waitHost: string; leadHint: string }> = {
  uk: { album: "Альбом кімнати", open: "Відкрити в сервісі", hide: "Згорнути (музика зупиниться)", prev: "Попередній трек", next: "Наступний трек", play: "Грати", pause: "Пауза", track: "Трек", loading: "Завантаження…", spotify: "Треки перемикаються в самому плеєрі Spotify. Без входу в Spotify грають 30-секундні уривки.", together: "разом", followHost: "Музику веде {host}: у вас грає той самий трек. Закрийте плеєр, щоб вимкнути її для себе.", waitHost: "Чекаємо, поки {host} увімкне музику.", leadHint: "Ви ведете музику: ваші треки чують усі за столом." },
  ru: { album: "Альбом комнаты", open: "Открыть в сервисе", hide: "Свернуть (музыка остановится)", prev: "Предыдущий трек", next: "Следующий трек", play: "Играть", pause: "Пауза", track: "Трек", loading: "Загрузка…", spotify: "Треки переключаются в самом плеере Spotify. Без входа в Spotify играют 30-секундные отрывки.", together: "вместе", followHost: "Музыку ведёт {host}: у вас играет тот же трек. Закройте плеер, чтобы выключить её для себя.", waitHost: "Ждём, пока {host} включит музыку.", leadHint: "Вы ведёте музыку: ваши треки слышат все за столом." },
  en: { album: "Room album", open: "Open in the service", hide: "Minimize (music stops)", prev: "Previous track", next: "Next track", play: "Play", pause: "Pause", track: "Track", loading: "Loading…", spotify: "Switch tracks inside the Spotify player. Without a Spotify login it plays 30-second previews.", together: "together", followHost: "{host} leads the music: you hear the same track. Close the player to turn it off for you.", waitHost: "Waiting for {host} to start the music.", leadHint: "You lead the music: everyone at the table hears your tracks." },
  he: { album: "האלבום של החדר", open: "פתח בשירות", hide: "מזער (המוזיקה תיעצר)", prev: "הרצועה הקודמת", next: "הרצועה הבאה", play: "נגן", pause: "השהה", track: "רצועה", loading: "טוען…", spotify: "מחליפים רצועות בתוך נגן Spotify. בלי התחברות ל-Spotify מתנגנים קטעים של 30 שניות.", together: "ביחד", followHost: "{host} מוביל/ה את המוזיקה: אצלכם מתנגנת אותה רצועה. סגרו את הנגן כדי לכבות אותה אצלכם.", waitHost: "ממתינים ש-{host} יפעיל/תפעיל את המוזיקה.", leadHint: "אתם מובילים את המוזיקה: כל השולחן שומע את הרצועות שלכם." },
  ka: { album: "ოთახის ალბომი", open: "სერვისში გახსნა", hide: "ჩაკეცვა (მუსიკა გაჩერდება)", prev: "წინა ტრეკი", next: "შემდეგი ტრეკი", play: "დაკვრა", pause: "პაუზა", track: "ტრეკი", loading: "იტვირთება…", spotify: "ტრეკები Spotify-ის პლეერში იცვლება. Spotify-ში შესვლის გარეშე 30-წამიანი ნაწყვეტები ჟღერს.", together: "ერთად", followHost: "მუსიკას {host} უძღვება: თქვენთან იგივე ტრეკი ჟღერს. დახურეთ პლეერი, რომ თქვენთვის გამორთოთ.", waitHost: "ველოდებით, სანამ {host} მუსიკას ჩართავს.", leadHint: "მუსიკას თქვენ უძღვებით: თქვენს ტრეკებს მაგიდასთან ყველა ისმენს." },
  "es-MX": { album: "Álbum de la sala", open: "Abrir en el servicio", hide: "Minimizar (la música se detiene)", prev: "Pista anterior", next: "Pista siguiente", play: "Reproducir", pause: "Pausa", track: "Pista", loading: "Cargando…", spotify: "Cambia de pista dentro del reproductor de Spotify. Sin iniciar sesión en Spotify suenan fragmentos de 30 segundos.", together: "juntos", followHost: "{host} dirige la música: oyes la misma pista. Cierra el reproductor para apagarla solo para ti.", waitHost: "Esperando a que {host} ponga la música.", leadHint: "Tú diriges la música: toda la mesa oye tus pistas." },
};

// ---- YouTube IFrame API (loaded once, only when a room album is opened)
type YTPlayer = {
  nextVideo(): void; previousVideo(): void; playVideo(): void; pauseVideo(): void; playVideoAt(i: number): void;
  getPlaylist(): string[] | null; getPlaylistIndex(): number; getVideoData(): { title?: string }; destroy(): void;
  getCurrentTime(): number; getPlayerState(): number; seekTo(seconds: number, allowSeekAhead: boolean): void;
};
type YTNamespace = { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer; PlayerState: { PLAYING: number } };
declare global { interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void } }
let ytLoading: Promise<YTNamespace> | null = null;
function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytLoading ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  });
  return ytLoading;
}

type Mode = "solo" | "lead" | "follow";
const YT_PLAYING = 1, YT_PAUSED = 2, YT_BUFFERING = 3;

function YouTubeAlbum({ listId, tx, mode, musicNow, onLead, hostName }: {
  listId: string; tx: (typeof TX)["en"]; mode: Mode; musicNow: MusicNow | null | undefined;
  /** Host only: report what everyone should hear. */
  onLead?: (m: { index: number; position: number; paused: boolean }) => void;
  hostName: string;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [title, setTitle] = useState("");
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);
  const lead = useRef(onLead);
  lead.current = onLead;
  const lastReported = useRef("");

  useEffect(() => {
    let cancelled = false;
    let reportTimer: number | undefined;
    const el = document.createElement("div");
    mount.current?.appendChild(el);
    const sync = () => {
      const p = player.current;
      if (!p) return;
      setTitle(p.getVideoData()?.title ?? "");
      setIndex(p.getPlaylistIndex() ?? 0);
      setCount(p.getPlaylist()?.length ?? 0);
    };
    void loadYouTube().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(el, {
        host: "https://www.youtube-nocookie.com",
        width: "100%", height: "100%",
        // A follower waits for the host's position instead of starting track 1 on its own.
        playerVars: { listType: "playlist", list: listId, autoplay: mode === "follow" ? 0 : 1, playsinline: 1, rel: 0, modestbranding: 1, loop: 1 },
        events: {
          onReady: () => { ready.current = true; sync(); },
          onStateChange: (e: { data: number }) => {
            setPlaying(e.data === YT.PlayerState.PLAYING);
            sync();
            if (mode !== "lead" || (e.data !== YT_PLAYING && e.data !== YT_PAUSED)) return;
            // The host's play / pause / track change (or the next track starting by itself) goes to everyone.
            window.clearTimeout(reportTimer);
            reportTimer = window.setTimeout(() => {
              const p = player.current;
              if (!p) return;
              const m = { index: Math.max(0, p.getPlaylistIndex() ?? 0), position: Math.max(0, p.getCurrentTime()), paused: e.data === YT_PAUSED };
              const key = `${m.index}:${m.paused}:${Math.round(m.position)}`;
              if (key !== lastReported.current) { lastReported.current = key; lead.current?.(m); }
            }, 350);
          },
        },
      });
    });
    return () => {
      cancelled = true;
      window.clearTimeout(reportTimer);
      ready.current = false;
      player.current?.destroy();
      player.current = null;
      el.remove();
    };
  }, [listId, mode]);

  // Followers: keep to the host's track and position (checked every second).
  const target = useRef<{ m: MusicNow; at: number } | null>(null);
  useEffect(() => {
    if (musicNow) target.current = { m: musicNow, at: Date.now() };
  }, [musicNow]);
  useEffect(() => {
    if (mode !== "follow") return;
    const id = window.setInterval(() => {
      const p = player.current, t = target.current;
      if (!p || !ready.current || !t) return;
      const { m, at } = t;
      const expected = m.position + (m.paused ? 0 : (m.ageMs + Date.now() - at) / 1000);
      if ((p.getPlaylistIndex() ?? -1) !== m.index) {
        p.playVideoAt(m.index);
        return;
      }
      const state = p.getPlayerState();
      if (m.paused) {
        if (state === YT_PLAYING || state === YT_BUFFERING) p.pauseVideo();
      } else if (state !== YT_PLAYING && state !== YT_BUFFERING) {
        p.playVideo();
      }
      if (state !== YT_BUFFERING && Math.abs(p.getCurrentTime() - expected) > 2.5) p.seekTo(expected, true);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode]);

  const p = () => player.current;
  const controls = mode !== "follow";
  return (
    <>
      <div ref={mount} className="aspect-video w-full overflow-hidden rounded-md bg-black [&>iframe]:h-full [&>iframe]:w-full" />
      <div className="mt-2 min-h-[2.5rem] text-xs leading-snug">
        <div className="text-muted-foreground">{count ? `${tx.track} ${index + 1} / ${count}` : tx.loading}</div>
        <div className="font-semibold line-clamp-2" data-testid="text-album-track">{title}</div>
      </div>
      {mode === "follow" ? (
        <p className="mt-2 rounded-md bg-primary/10 px-2.5 py-2 text-xs text-primary" data-testid="text-album-follow">
          {musicNow ? tx.followHost.replace("{host}", hostName) : tx.waitHost.replace("{host}", hostName)}
        </p>
      ) : mode === "lead" ? (
        <p className="mt-2 text-[11px] text-muted-foreground">{tx.leadHint}</p>
      ) : null}
      {controls && (
        <div className="mt-2 flex items-center justify-center gap-2">
          <button type="button" onClick={() => p()?.previousVideo()} aria-label={tx.prev} title={tx.prev} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:bg-muted" data-testid="button-album-prev"><SkipBack className="h-4 w-4" /></button>
          <button type="button" onClick={() => (playing ? p()?.pauseVideo() : p()?.playVideo())} aria-label={playing ? tx.pause : tx.play} title={playing ? tx.pause : tx.play} className="h-11 w-11 grid place-items-center rounded-full gold-btn" data-testid="button-album-play">{playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>
          <button type="button" onClick={() => p()?.nextVideo()} aria-label={tx.next} title={tx.next} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:bg-muted" data-testid="button-album-next"><SkipForward className="h-4 w-4" /></button>
        </div>
      )}
      {controls && count > 1 && (
        <div className="mt-2 flex max-h-20 flex-wrap gap-1 overflow-y-auto">
          {Array.from({ length: count }, (_, i) => (
            <button key={i} type="button" onClick={() => p()?.playVideoAt(i)} aria-label={`${tx.track} ${i + 1}`}
              className={cn("h-7 min-w-7 px-1.5 rounded text-[11px] font-mono border", i === index ? "border-primary bg-primary/15 text-primary" : "border-border hover:bg-muted")}>{i + 1}</button>
          ))}
        </div>
      )}
    </>
  );
}

function SoundCloudAlbum({ url, tx }: { url: string; tx: (typeof TX)["en"] }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const send = (method: string) => frame.current?.contentWindow?.postMessage(JSON.stringify({ method }), "https://w.soundcloud.com");
  const src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=true&visual=false&show_comments=false&show_reposts=false&color=%23f5c518`;
  return (
    <>
      <iframe ref={frame} title="SoundCloud" src={src} allow="autoplay" className="h-[300px] w-full rounded-md border-0" />
      <div className="mt-2 flex items-center justify-center gap-2">
        <button type="button" onClick={() => send("prev")} aria-label={tx.prev} title={tx.prev} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:bg-muted" data-testid="button-album-prev"><SkipBack className="h-4 w-4" /></button>
        <button type="button" onClick={() => send("toggle")} aria-label={tx.play} title={`${tx.play} / ${tx.pause}`} className="h-11 w-11 grid place-items-center rounded-full gold-btn" data-testid="button-album-play"><Play className="h-5 w-5" /></button>
        <button type="button" onClick={() => send("next")} aria-label={tx.next} title={tx.next} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:bg-muted" data-testid="button-album-next"><SkipForward className="h-4 w-4" /></button>
      </div>
    </>
  );
}

function SpotifyAlbum({ id, tx }: { id: string; tx: (typeof TX)["en"] }) {
  return (
    <>
      <iframe title="Spotify" src={`https://open.spotify.com/embed/${id}?theme=0`} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" className="h-[352px] w-full rounded-md border-0" />
      <p className="mt-2 text-[11px] text-muted-foreground">{tx.spotify}</p>
    </>
  );
}

/**
 * The album the VIP host attached to the room. Each player opens it and switches tracks
 * on their own device; minimizing removes the player, which stops the music.
 */
const EDIT_TX: Record<Lang, { change: string; add: string; placeholder: string; save: string; cancel: string; solo: string; together: string; youtubeOnly: string; saved: string }> = {
  uk: { change: "Змінити плейлист", add: "Додати плейлист", placeholder: "Посилання на плейлист YouTube, альбом Spotify або сет SoundCloud", save: "Увімкнути", cancel: "Скасувати", solo: "Кожен сам", together: "Усім разом", youtubeOnly: "«Усім разом» — лише для плейлистів YouTube", saved: "Плейлист змінено" },
  ru: { change: "Сменить плейлист", add: "Добавить плейлист", placeholder: "Ссылка на плейлист YouTube, альбом Spotify или сет SoundCloud", save: "Включить", cancel: "Отмена", solo: "Каждый сам", together: "Всем вместе", youtubeOnly: "«Всем вместе» — только для плейлистов YouTube", saved: "Плейлист сменён" },
  en: { change: "Change playlist", add: "Add a playlist", placeholder: "Link to a YouTube playlist, Spotify album or SoundCloud set", save: "Play it", cancel: "Cancel", solo: "Each on their own", together: "Everyone together", youtubeOnly: "\u201cEveryone together\u201d works with YouTube playlists only", saved: "Playlist changed" },
  he: { change: "החלפת פלייליסט", add: "הוספת פלייליסט", placeholder: "קישור לפלייליסט YouTube, אלבום Spotify או סט SoundCloud", save: "הפעל", cancel: "ביטול", solo: "כל אחד לעצמו", together: "כולם ביחד", youtubeOnly: "\u201cכולם ביחד\u201d רק לפלייליסטים של YouTube", saved: "הפלייליסט הוחלף" },
  ka: { change: "პლეილისტის შეცვლა", add: "პლეილისტის დამატება", placeholder: "YouTube-ის პლეილისტის, Spotify-ის ალბომის ან SoundCloud-ის სეტის ბმული", save: "ჩართვა", cancel: "გაუქმება", solo: "ყველა თავისთვის", together: "ყველა ერთად", youtubeOnly: "„ყველა ერთად“ მხოლოდ YouTube-ის პლეილისტებისთვისაა", saved: "პლეილისტი შეიცვალა" },
  "es-MX": { change: "Cambiar playlist", add: "Agregar playlist", placeholder: "Enlace a una playlist de YouTube, álbum de Spotify o set de SoundCloud", save: "Poner", cancel: "Cancelar", solo: "Cada quien por su lado", together: "Todos juntos", youtubeOnly: "\u201cTodos juntos\u201d solo funciona con playlists de YouTube", saved: "Playlist cambiada" },
};

/** The VIP host's form for putting a different album on, mid-match. */
function AlbumEditor({ roomId, current, onDone }: { roomId: number; current: MusicAlbum | null; onDone: () => void }) {
  const { lang } = useI18n();
  const ex = EDIT_TX[lang] ?? EDIT_TX.en;
  const { toast } = useToast();
  const qc = useQueryClient();
  const setAlbum = useSetRoomAlbum();
  const [url, setUrl] = useState("");
  const [together, setTogether] = useState(!!current?.shared);
  const youtube = /(^|\/\/|\.)(youtube\.com|youtu\.be)\//i.test(url);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setAlbum.mutate({ roomId, data: { musicAlbumUrl: url.trim(), musicShared: together && youtube } }, {
      onSuccess: (state) => { qc.setQueryData(getGetRoomStateQueryKey(roomId), state); toast({ title: ex.saved }); onDone(); },
      onError: (err) => toast({ title: errMsg(err), variant: "destructive" }),
    });
  };
  return (
    <form onSubmit={submit} className="mb-3 space-y-2 rounded-lg border border-border bg-background/60 p-2.5" data-testid="form-album-change">
      <Input type="url" inputMode="url" maxLength={300} autoFocus placeholder={ex.placeholder} value={url} onChange={(e) => setUrl(e.target.value)} className="h-9 text-xs" data-testid="input-album-change" />
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
        {([false, true] as const).map((t) => {
          const disabled = t && !youtube && !!url;
          const active = t ? together && !disabled : !(together && !disabled);
          return (
            <button key={String(t)} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => setTogether(t)}
              className={cn("h-8 rounded-md border text-xs font-semibold disabled:opacity-40", active ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted")}>
              {t ? ex.together : ex.solo}
            </button>
          );
        })}
      </div>
      {url && !youtube && <p className="text-[11px] text-muted-foreground">{ex.youtubeOnly}</p>}
      <div className="flex justify-end gap-1.5">
        <button type="button" onClick={onDone} className="h-8 px-3 rounded-md border border-border text-xs hover:bg-muted">{ex.cancel}</button>
        <button type="submit" disabled={!url.trim() || setAlbum.isPending} className="h-8 px-3 rounded-md gold-btn text-xs font-bold disabled:opacity-50" data-testid="button-album-change-save">{ex.save}</button>
      </div>
    </form>
  );
}

/**
 * The album the VIP host attached to the room. Each player opens it and switches tracks
 * on their own device (or follows the host in "everyone together" mode); the VIP host
 * can put another album on during the match. Minimizing removes the player, which stops the music.
 */
export function AlbumPlayer({ album, musicNow, roomId, isHost, canEdit, hostName }: {
  album: MusicAlbum | null; musicNow?: MusicNow | null; roomId: number; isHost: boolean;
  /** The host has active VIP: may replace (or add) the album. */
  canEdit: boolean;
  hostName: string;
}) {
  const { lang } = useI18n();
  const tx = TX[lang] ?? TX.en;
  const ex = EDIT_TX[lang] ?? EDIT_TX.en;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const setMusic = useSetRoomMusic();
  const shared = !!album?.shared && album.provider === "youtube";
  const mode: Mode = !shared ? "solo" : isHost ? "lead" : "follow";
  const lead = (m: { index: number; position: number; paused: boolean }) => setMusic.mutate({ roomId, data: m });

  useEffect(() => {
    suppressWinterMusic(open && !!album);
    return () => suppressWinterMusic(false);
  }, [open, album]);

  const close = () => {
    // The host closing the player pauses the music for everyone.
    if (mode === "lead" && musicNow && !musicNow.paused) {
      lead({ index: musicNow.index, position: musicNow.position + musicNow.ageMs / 1000, paused: true });
    }
    setEditing(false);
    setOpen(false);
  };

  if (!open) {
    return (
      <button type="button" onClick={() => { setOpen(true); if (!album) setEditing(true); }}
        className="fixed bottom-24 start-3 lg:bottom-5 lg:start-5 z-40 h-11 pl-3 pr-4 rounded-full flex items-center gap-2 border border-primary/50 bg-card/90 text-sm font-semibold shadow-lg backdrop-blur hover:bg-card"
        data-testid="button-album-open">
        {album ? <Disc3 className="h-5 w-5 text-primary animate-[spin_4s_linear_infinite] motion-reduce:animate-none" /> : <ListMusic className="h-5 w-5 text-primary" />}
        {album ? tx.album : ex.add}{shared && <span className="text-xs font-normal text-primary">· {tx.together}</span>}
      </button>
    );
  }
  return (
    <div className="fixed bottom-24 start-3 lg:bottom-5 lg:start-5 z-40 w-[min(320px,calc(100vw-1.5rem))] rounded-xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur" data-testid="panel-album">
      <div className="mb-2 flex items-center gap-1">
        <Disc3 className="h-4 w-4 text-primary me-1" />
        <span className="flex-1 font-display text-sm">{tx.album}{shared && <span className="ms-1 text-xs font-sans text-primary">· {tx.together}</span>}</span>
        {canEdit && album && (
          <button type="button" onClick={() => setEditing((v) => !v)} aria-label={ex.change} title={ex.change} aria-pressed={editing}
            className={cn("h-7 w-7 grid place-items-center rounded hover:bg-muted", editing && "bg-primary/15 text-primary")} data-testid="button-album-change">
            <ListMusic className="h-4 w-4" />
          </button>
        )}
        {album && <a href={album.url} target="_blank" rel="noopener noreferrer" aria-label={tx.open} title={tx.open} className="h-7 w-7 grid place-items-center rounded hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" /></a>}
        <button type="button" onClick={close} aria-label={tx.hide} title={tx.hide} className="h-7 w-7 grid place-items-center rounded hover:bg-muted" data-testid="button-album-close"><X className="h-4 w-4" /></button>
      </div>
      {editing && canEdit && <AlbumEditor roomId={roomId} current={album} onDone={() => { setEditing(false); if (!album) setOpen(false); }} />}
      {album?.provider === "youtube" && <YouTubeAlbum key={`${album.id}:${shared}`} listId={album.id} tx={tx} mode={mode} musicNow={musicNow} onLead={mode === "lead" ? lead : undefined} hostName={hostName} />}
      {album?.provider === "soundcloud" && <SoundCloudAlbum key={album.id} url={album.url} tx={tx} />}
      {album?.provider === "spotify" && <SpotifyAlbum key={album.id} id={album.id} tx={tx} />}
    </div>
  );
}
