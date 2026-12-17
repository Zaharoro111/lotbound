import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/lib/i18n-context";
import { gachiIndex, gachiName } from "@/lib/gachi";
import { footballId, footballerName } from "@/lib/footballers";

/** Leader avatars (photos of heads of state and government). Names live in static files, one per language. */
export const LEADER_PREFIX = "avatar_leader_";
export const leaderQid = (slug: string) => (slug.startsWith(LEADER_PREFIX) ? slug.slice(LEADER_PREFIX.length) : null);
export const leaderPhoto = (qid: string) => `${import.meta.env.BASE_URL}leaders/${qid}.jpg`;

/** qid → [name, ISO country code, is in office now (1/0)] */
export type LeaderNames = Record<string, [string, string, number]>;

const FILE_LANG: Record<string, string> = { uk: "uk", ru: "ru", en: "en", he: "he", ka: "ka", "es-MX": "es" };

export function useLeaderNames(enabled = true) {
  const { lang } = useI18n();
  const file = FILE_LANG[lang] ?? "en";
  return useQuery({
    queryKey: ["leader-names", file],
    queryFn: async () => {
      const r = await fetch(`${import.meta.env.BASE_URL}leaders/names-${file}.json`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as LeaderNames;
    },
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Item label: localized flag names and leader names; other items keep their own name. */
export function useAvatarLabel() {
  const { t, lang } = useI18n();
  const names = useLeaderNames();
  const regions = new Intl.DisplayNames([lang], { type: "region" });
  return (item: { slug: string; name: string }) => {
    const footballer = footballId(item.slug);
    if (footballer) return footballerName(footballer, lang) ?? item.name;
    const gachi = gachiIndex(item.slug);
    if (gachi !== null) return gachiName(gachi, lang);
    const flag = item.slug.match(/^avatar_flag_([a-z]{2})$/i)?.[1]?.toUpperCase();
    if (flag) return `${t("flag_prefix")} ${regions.of(flag) ?? flag}`;
    const q = leaderQid(item.slug);
    if (q) {
      const n = names.data?.[q];
      if (!n) return item.name;
      let country = n[1];
      try { country = regions.of(n[1]) ?? n[1]; } catch { /* unknown code */ }
      return `${n[0]} · ${country}`;
    }
    return item.name;
  };
}
