import { useEffect, useRef, useState } from "react";
import { Disc3, ExternalLink, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import type { MusicAlbum } from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { suppressWinterMusic } from "@/lib/winter";

const TX: Record<Lang, { album: string; open: string; hide: string; prev: string; next: string; play: string; pause: string; track: string; loading: string; spotify: string }> = {
  uk: { album: "Альбом кімнати", open: "Відкрити в сервісі", hide: "Згорнути (музика зупиниться)", prev: "Попередній трек", next: "Наступний трек", play: "Грати", pause: "Пауза", track: "Трек", loading: "Завантаження…", spotify: "Треки перемикаються в самому плеєрі Spotify. Без входу в Spotify грають 30-секундні уривки." },
  ru: { album: "Альбом комнаты", open: "Открыть в сервисе", hide: "Свернуть (музыка остановится)", prev: "Предыдущий трек", next: "Следующий трек", play: "Играть", pause: "Пауза", track: "Трек", loading: "Загрузка…", spotify: "Треки переключаются в самом плеере Spotify. Без входа в Spotify играют 30-секундные отрывки." },
  en: { album: "Room album", open: "Open in the service", hide: "Minimize (music stops)", prev: "Previous track", next: "Next track", play: "Play", pause: "Pause", track: "Track", loading: "Loading…", spotify: "Switch tracks inside the Spotify player. Without a Spotify login it plays 30-second previews." },
  he: { album: "האלבום של החדר", open: "פתח בשירות", hide: "מזער (המוזיקה תיעצר)", prev: "הרצועה הקודמת", next: "הרצועה הבאה", play: "נגן", pause: "השהה", track: "רצועה", loading: "טוען…", spotify: "מחליפים רצועות בתוך נגן Spotify. בלי התחברות ל-Spotify מתנגנים קטעים של 30 שניות." },
  ka: { album: "ოთახის ალბომი", open: "სერვისში გახსნა", hide: "ჩაკეცვა (მუსიკა გაჩერდება)", prev: "წინა ტრეკი", next: "შემდეგი ტრეკი", play: "დაკვრა", pause: "პაუზა", track: "ტრეკი", loading: "იტვირთება…", spotify: "ტრეკები Spotify-ის პლეერში იცვლება. Spotify-ში შესვლის გარეშე 30-წამიანი ნაწყვეტები ჟღერს." },
  "es-MX": { album: "Álbum de la sala", open: "Abrir en el servicio", hide: "Minimizar (la música se detiene)", prev: "Pista anterior", next: "Pista siguiente", play: "Reproducir", pause: "Pausa", track: "Pista", loading: "Cargando…", spotify: "Cambia de pista dentro del reproductor de Spotify. Sin iniciar sesión en Spotify suenan fragmentos de 30 segundos." },
};

// ---- YouTube IFrame API (loaded once, only when a room album is opened)
type YTPlayer = {
  nextVideo(): void; previousVideo(): void; playVideo(): void; pauseVideo(): void; playVideoAt(i: number): void;
  getPlaylist(): string[] | null; getPlaylistIndex(): number; getVideoData(): { title?: string }; destroy(): void;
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

function YouTubeAlbum({ listId, tx }: { listId: string; tx: (typeof TX)["en"] }) {
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [title, setTitle] = useState("");
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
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
        playerVars: { listType: "playlist", list: listId, autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, loop: 1 },
        events: {
          onReady: sync,
          onStateChange: (e: { data: number }) => { setPlaying(e.data === YT.PlayerState.PLAYING); sync(); },
        },
      });
    });
    return () => { cancelled = true; player.current?.destroy(); player.current = null; el.remove(); };
  }, [listId]);

  const p = () => player.current;
  return (
    <>
      <div ref={mount} className="aspect-video w-full overflow-hidden rounded-md bg-black [&>iframe]:h-full [&>iframe]:w-full" />
      <div className="mt-2 min-h-[2.5rem] text-xs leading-snug">
        <div className="text-muted-foreground">{count ? `${tx.track} ${index + 1} / ${count}` : tx.loading}</div>
        <div className="font-semibold line-clamp-2" data-testid="text-album-track">{title}</div>
      </div>
      <div className="mt-2 flex items-center justify-center gap-2">
        <button type="button" onClick={() => p()?.previousVideo()} aria-label={tx.prev} title={tx.prev} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:bg-muted" data-testid="button-album-prev"><SkipBack className="h-4 w-4" /></button>
        <button type="button" onClick={() => (playing ? p()?.pauseVideo() : p()?.playVideo())} aria-label={playing ? tx.pause : tx.play} title={playing ? tx.pause : tx.play} className="h-11 w-11 grid place-items-center rounded-full gold-btn" data-testid="button-album-play">{playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>
        <button type="button" onClick={() => p()?.nextVideo()} aria-label={tx.next} title={tx.next} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:bg-muted" data-testid="button-album-next"><SkipForward className="h-4 w-4" /></button>
      </div>
      {count > 1 && (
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
export function AlbumPlayer({ album }: { album: MusicAlbum }) {
  const { lang } = useI18n();
  const tx = TX[lang] ?? TX.en;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    suppressWinterMusic(open);
    return () => suppressWinterMusic(false);
  }, [open]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="fixed bottom-24 start-3 lg:bottom-5 lg:start-5 z-40 h-11 pl-3 pr-4 rounded-full flex items-center gap-2 border border-primary/50 bg-card/90 text-sm font-semibold shadow-lg backdrop-blur hover:bg-card"
        data-testid="button-album-open">
        <Disc3 className="h-5 w-5 text-primary animate-[spin_4s_linear_infinite] motion-reduce:animate-none" />
        {tx.album}
      </button>
    );
  }
  return (
    <div className="fixed bottom-24 start-3 lg:bottom-5 lg:start-5 z-40 w-[min(320px,calc(100vw-1.5rem))] rounded-xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur" data-testid="panel-album">
      <div className="mb-2 flex items-center gap-2">
        <Disc3 className="h-4 w-4 text-primary" />
        <span className="flex-1 font-display text-sm">{tx.album}</span>
        <a href={album.url} target="_blank" rel="noopener noreferrer" aria-label={tx.open} title={tx.open} className="h-7 w-7 grid place-items-center rounded hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" /></a>
        <button type="button" onClick={() => setOpen(false)} aria-label={tx.hide} title={tx.hide} className="h-7 w-7 grid place-items-center rounded hover:bg-muted" data-testid="button-album-close"><X className="h-4 w-4" /></button>
      </div>
      {album.provider === "youtube" && <YouTubeAlbum listId={album.id} tx={tx} />}
      {album.provider === "soundcloud" && <SoundCloudAlbum url={album.url} tx={tx} />}
      {album.provider === "spotify" && <SpotifyAlbum id={album.id} tx={tx} />}
    </div>
  );
}
