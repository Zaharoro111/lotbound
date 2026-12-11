import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dices, LoaderCircle } from "lucide-react";
import {
  getGetCurrentPlayerQueryKey,
  useCreateGuestSession,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n-context";
import { errMsg } from "@/components/shell";

export function GuestEntry() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const createGuest = useCreateGuestSession({
    mutation: {
      onSuccess: (player) => {
        queryClient.setQueryData(getGetCurrentPlayerQueryKey(), player);
      },
      onError: (err) => {
        const status = (err as { status?: number }).status;
        setError(status === 409 ? t("guest_name_taken") : errMsg(err));
      },
    },
  });

  const cleanName = username.trim();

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
            setError("");
            if (cleanName.length >= 2 && cleanName.length <= 24) {
              createGuest.mutate({ data: { username: cleanName } });
            }
          }}
        >
          <label htmlFor="guest-username" className="text-sm font-semibold">
            {t("guest_name")}
          </label>
          <Input
            id="guest-username"
            value={username}
            onChange={(event) => setUsername(event.target.value.slice(0, 24))}
            minLength={2}
            maxLength={24}
            autoComplete="nickname"
            autoFocus
            data-testid="input-guest-username"
          />
          <p className="text-xs text-muted-foreground">{t("guest_name_hint")}</p>
          {error && <p role="alert" className="text-sm text-destructive" data-testid="text-guest-error">{error}</p>}
          <button
            type="submit"
            disabled={createGuest.isPending || cleanName.length < 2}
            className="gold-btn mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg font-bold disabled:opacity-50"
            data-testid="button-guest-continue"
          >
            {createGuest.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Dices className="h-4 w-4" />}
            {t("guest_continue")}
          </button>
        </form>
      </section>
    </main>
  );
}
