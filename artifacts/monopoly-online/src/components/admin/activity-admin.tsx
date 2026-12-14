import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Activity, Copy, RefreshCw, Search } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface Visit {
  id: number;
  playerId: number | null;
  username: string | null;
  kind: "visit" | "guest" | "login";
  ip: string;
  forwarded: string | null;
  country: string | null;
  userAgent: string | null;
  referrer: string | null;
  embed: string | null;
  path: string | null;
  createdAt: string;
}
interface ActivityData { today: { visits: number; ips: number; guests: number }; visits: Visit[] }

const TX = {
  uk: {
    title: "Остання активність", hint: "Хто відкривав гру: IP-адреса, країна, звідки прийшов і з якого пристрою. Записи зберігаються 90 днів.",
    visits: "Візитів за 24 год", ips: "Унікальних IP", guests: "Нових гравців", search: "Нікнейм, IP або сайт", refresh: "Оновити",
    when: "Коли", who: "Гравець", ip: "IP-адреса", from: "Звідки", device: "Пристрій", anon: "ще без профілю",
    visit: "зайшов", guest: "новий профіль", login: "вхід адміна", direct: "напряму / закладка", embed: "у вікні порталу", none: "Поки порожньо", copied: "IP скопійовано",
    lookup: "Де це?",
  },
  ru: {
    title: "Последняя активность", hint: "Кто открывал игру: IP-адрес, страна, откуда пришёл и с какого устройства. Записи хранятся 90 дней.",
    visits: "Визитов за 24 ч", ips: "Уникальных IP", guests: "Новых игроков", search: "Ник, IP или сайт", refresh: "Обновить",
    when: "Когда", who: "Игрок", ip: "IP-адрес", from: "Откуда", device: "Устройство", anon: "ещё без профиля",
    visit: "зашёл", guest: "новый профиль", login: "вход админа", direct: "напрямую / закладка", embed: "в окне портала", none: "Пока пусто", copied: "IP скопирован",
    lookup: "Где это?",
  },
  en: {
    title: "Recent activity", hint: "Who opened the game: IP address, country, where they came from and on what device. Kept for 90 days.",
    visits: "Visits, 24 h", ips: "Unique IPs", guests: "New players", search: "Nickname, IP or site", refresh: "Refresh",
    when: "When", who: "Player", ip: "IP address", from: "Came from", device: "Device", anon: "no profile yet",
    visit: "visit", guest: "new profile", login: "admin sign-in", direct: "direct / bookmark", embed: "inside a portal", none: "Nothing yet", copied: "IP copied",
    lookup: "Where is it?",
  },
};

/** "Android · Chrome" from a user-agent string. */
function device(ua: string | null): string {
  if (!ua) return "—";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /bot|crawl|spider|preview/i.test(ua) ? "bot" : /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /YaBrowser/.test(ua) ? "Yandex" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, browser].filter(Boolean).join(" · ") || ua.slice(0, 40);
}

const host = (url: string | null) => {
  if (!url) return "";
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return url; }
};

const flag = (cc: string | null) => cc && /^[A-Z]{2}$/.test(cc) && cc !== "XX" && cc !== "T1"
  ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) + " " + cc : (cc ?? "");

export function ActivityAdmin() {
  const { lang } = useI18n();
  const tx = lang === "uk" || lang === "ru" ? TX[lang] : TX.en;
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const data = useQuery({
    queryKey: ["admin-activity", search],
    queryFn: () => adminFetch<ActivityData>(`/admin/activity${search ? `?q=${encodeURIComponent(search)}` : ""}`),
    refetchInterval: 20_000,
  });
  const copy = (ip: string) => { void navigator.clipboard?.writeText(ip).then(() => toast({ title: tx.copied })); };

  return (
    <div className="space-y-4" data-testid="admin-activity">
      <div>
        <h3 className="text-lg flex items-center gap-2"><Activity className="h-5 w-5 text-primary" />{tx.title}</h3>
        <p className="text-sm text-muted-foreground">{tx.hint}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[[tx.visits, data.data?.today.visits], [tx.ips, data.data?.today.ips], [tx.guests, data.data?.today.guests]].map(([l, v]) => (
          <div key={String(l)} className="panel p-4"><div className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</div><div className="font-display text-2xl mt-1 tabular">{v ?? "—"}</div></div>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(q.trim()); }}>
        <div className="relative flex-1"><Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx.search} className="ps-9" data-testid="input-activity-search" /></div>
        <button type="button" onClick={() => void data.refetch()} className="h-10 px-3 rounded-md border border-border text-sm font-semibold flex items-center gap-1.5 hover:text-primary">
          <RefreshCw className={cn("h-4 w-4", data.isFetching && "animate-spin")} />{tx.refresh}</button>
      </form>
      {data.isLoading ? <Skeleton className="h-64" /> : !data.data?.visits.length ? (
        <div className="panel p-10 text-center text-muted-foreground">{tx.none}</div>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead><tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
              {[tx.when, tx.who, tx.ip, tx.from, tx.device].map((h) => <th key={h} className="p-3 text-start font-bold">{h}</th>)}
            </tr></thead>
            <tbody>
              {data.data.visits.map((v) => (
                <tr key={v.id} className="border-b border-border/50 align-top" data-testid={`row-visit-${v.id}`}>
                  <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(v.createdAt).toLocaleString()}</td>
                  <td className="p-3">
                    <span className={cn("font-semibold", !v.username && "text-muted-foreground italic font-normal")}>{v.username ?? tx.anon}</span>
                    <div className={cn("text-[10px] font-bold uppercase", v.kind === "guest" ? "text-[#2FB57A]" : v.kind === "login" ? "text-primary" : "text-muted-foreground")}>{tx[v.kind]}</div>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <button type="button" onClick={() => copy(v.ip)} title={v.forwarded ?? ""} className="font-mono text-primary hover:underline inline-flex items-center gap-1">{v.ip}<Copy className="h-3 w-3 opacity-60" /></button>
                    <div className="text-xs flex gap-2">{flag(v.country)}
                      <a href={`https://ipinfo.io/${encodeURIComponent(v.ip)}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary underline">{tx.lookup}</a></div>
                  </td>
                  <td className="p-3 text-xs max-w-[260px]">
                    {v.embed ? <><span className="font-semibold">{host(v.embed)}</span> <span className="text-muted-foreground">({tx.embed})</span></>
                      : v.referrer ? <a href={v.referrer} target="_blank" rel="noopener noreferrer" className="hover:text-primary underline break-all">{host(v.referrer)}</a>
                      : <span className="text-muted-foreground">{v.kind === "visit" ? tx.direct : "—"}</span>}
                    {v.path && v.path !== "/" && <div className="font-mono text-[10px] text-muted-foreground break-all">{v.path}</div>}
                  </td>
                  <td className="p-3 text-xs text-muted-foreground" title={v.userAgent ?? ""}>{device(v.userAgent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
