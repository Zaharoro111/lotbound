import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetCurrentPlayer, useUpdateCurrentPlayer, getGetCurrentPlayerQueryKey } from "@workspace/api-client-react";
import { DICTS, LS_KEY, applyDocumentLang, isLang, tileName, titleName, type Lang, type TKey } from "./i18n";

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: TKey) => string;
  tile: (i: number) => string;
  title: (k: string) => string;
  fmt: (n: number) => string;
};
const I18nCtx = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const stored = typeof window !== "undefined" ? localStorage.getItem(LS_KEY) : null;
  const [lang, setLangState] = useState<Lang>(isLang(stored) ? stored : "uk");
  const { data: me } = useGetCurrentPlayer({ query: { retry: false } });
  const update = useUpdateCurrentPlayer();
  const mutateRef = useRef(update.mutate);
  mutateRef.current = update.mutate;
  const syncedFor = useRef<number | null>(null);

  useEffect(() => applyDocumentLang(lang), [lang]);

  // first load per player: adopt server language if no local choice, else push local choice
  useEffect(() => {
    if (!me || syncedFor.current === me.id) return;
    syncedFor.current = me.id;
    const local = localStorage.getItem(LS_KEY);
    if (!isLang(local) && isLang(me.language)) setLangState(me.language);
    else if (isLang(local) && local !== me.language) mutateRef.current({ data: { language: local } });
  }, [me]);

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      localStorage.setItem(LS_KEY, l);
      mutateRef.current(
        { data: { language: l } },
        { onSuccess: (p) => qc.setQueryData(getGetCurrentPlayerQueryKey(), p) },
      );
    },
    [qc],
  );

  const value = useMemo<Ctx>(() => {
    const d = DICTS[lang];
    const nf = new Intl.NumberFormat(lang === "es-MX" ? "es-MX" : lang);
    return {
      lang,
      setLang,
      t: (k) => d[k] ?? DICTS.en[k] ?? k,
      tile: (i) => tileName(lang, i),
      title: (k) => titleName(lang, k),
      fmt: (n) => nf.format(n),
    };
  }, [lang, setLang]);

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const c = useContext(I18nCtx);
  if (!c) throw new Error("useI18n outside provider");
  return c;
}
