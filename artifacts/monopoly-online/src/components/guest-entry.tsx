import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dices, LoaderCircle, Zap } from "lucide-react";
import { navigate } from "wouter/use-browser-location";
import {
  createGuestSession,
  createRoom,
  getGetCurrentPlayerQueryKey,
  type PlayerProfile,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n-context";
import { ContactLinks } from "@/components/contact-links";
import { errMsg } from "@/components/shell";

const PLAY_NOW = {
  uk: { play: "Грати зараз", sub: "Одразу за стіл із двома ботами · партія на 10–15 хв", only: "Лише увійти", optional: "можна не вводити", base: "Гравець" },
  ru: { play: "Играть сейчас", sub: "Сразу за стол с двумя ботами · партия на 10–15 мин", only: "Просто войти", optional: "можно не вводить", base: "Игрок" },
  en: { play: "Play now", sub: "Straight to a table with two bots · a 10–15 minute game", only: "Just sign in", optional: "optional", base: "Player" },
} as const;

export function GuestEntry() {
  const { t, lang } = useI18n();
  const tx = PLAY_NOW[lang === "uk" || lang === "ru" ? lang : "en"];
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"play" | "enter" | null>(null);
  // A visitor who came through an invite link goes to that table, not to a new one.
  const invited = window.location.pathname.includes("/game/");

  const cleanName = username.trim();

  const enter = async (playNow: boolean) => {
    if (busy) return;
    setError("");
    setBusy(playNow ? "play" : "enter");
    try {
      let player: PlayerProfile | null = null;
      if (cleanName) {
        player = await createGuestSession({ username: cleanName });
      } else {
        // No nickname typed: pick a free "Player 1234".
        for (let i = 0; i < 4 && !player; i++) {
          try {
            player = await createGuestSession({ username: `${tx.base} ${1000 + Math.floor(Math.random() * 9000)}` });
          } catch (err) {
            if ((err as { status?: number }).status !== 409 || i === 3) throw err;
          }
        }
      }
      if (playNow && player) {
        try {
          const game = await createRoom({ name: `${player.username} vs Bots`, maxPlayers: 3, botCount: 2, isRanked: false, roomMode: "quick" });
          navigate(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/game/${game.room.id}`);
        } catch {
          // The account exists; the lobby still has the Quick play button.
        }
      }
      queryClient.setQueryData(getGetCurrentPlayerQueryKey(), player);
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(status === 409 ? t("guest_name_taken") : errMsg(err));
      setBusy(null);
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-4 py-10">
      {/* What the game is: the first thing new visitors and search engines see. */}
      <header className="mb-6 w-full max-w-md text-center">
        <h1 className="font-display text-3xl text-primary">Lotbound: City of Deals</h1>
        <p className="mt-2 text-sm text-muted-foreground" data-testid="text-seo-tagline">{t("seo_tagline")}</p>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {(["seo_feature_1", "seo_feature_2", "seo_feature_3"] as const).map((key) => (
            <li key={key} className="before:me-1.5 before:text-primary before:content-['•']">{t(key)}</li>
          ))}
        </ul>
      </header>
      <section className="panel w-full max-w-md p-6 sm:p-8">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl gold-btn">
          <Dices className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-center font-display text-2xl">{t("guest_title")}</h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">{t("guest_description")}</p>

        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (cleanName.length === 1) return;
            void enter(!invited);
          }}
        >
          <label htmlFor="guest-username" className="text-sm font-semibold">
            {t("guest_name")}
            {!invited && <span className="ms-1.5 font-normal text-muted-foreground">({tx.optional})</span>}
          </label>
          <Input
            id="guest-username"
            value={username}
            onChange={(event) => setUsername(event.target.value.slice(0, 24))}
            minLength={2}
            maxLength={24}
            autoComplete="nickname"
            autoFocus={invited}
            data-testid="input-guest-username"
          />
          <p className="text-xs text-muted-foreground">{t("guest_name_hint")}</p>
          {error && <p role="alert" className="text-sm text-destructive" data-testid="text-guest-error">{error}</p>}
          {invited ? (
            <button
              type="submit"
              disabled={!!busy || cleanName.length < 2}
              className="gold-btn mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg font-bold disabled:opacity-50"
              data-testid="button-guest-continue"
            >
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Dices className="h-4 w-4" />}
              {t("guest_continue")}
            </button>
          ) : (
            <>
              <button
                type="submit"
                disabled={!!busy || cleanName.length === 1}
                className="gold-btn mt-3 flex h-14 w-full flex-col items-center justify-center rounded-lg font-bold disabled:opacity-50"
                data-testid="button-play-now"
              >
                <span className="flex items-center gap-2 font-display text-lg tracking-wide">
                  {busy === "play" ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                  {tx.play}
                </span>
                <span className="text-[11px] font-semibold opacity-80">{tx.sub}</span>
              </button>
              <button
                type="button"
                onClick={() => void enter(false)}
                disabled={!!busy || cleanName.length === 1}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
                data-testid="button-guest-continue"
              >
                {busy === "enter" && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {tx.only}
              </button>
            </>
          )}
        </form>
      </section>
      <ContactLinks className="mt-6 w-full max-w-md" />
    </main>
  );
}
