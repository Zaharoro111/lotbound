import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Dices, Flame, Gift, Minus, Plus, Search, Sparkles, Ticket, Undo2 } from "lucide-react";
import { getListAuditLogsQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { useAdminT } from "@/lib/admin-i18n";
import { adminFetch } from "@/lib/admin-api";
import { errMsg } from "@/components/shell";
import { cn } from "@/lib/utils";

type Item = { id: number; slug: string; category: string; name: string; rarity: string; isActive: boolean };
type Category = "token_skin" | "dice_skin" | "board_theme" | "avatar" | "avatar_frame" | "nickname_effect" | "avatar_effect" | "chat_pack";
interface Inventory {
  player: { id: number; username: string; role: string };
  level: number;
  xp: number;
  activeTitle: string;
  equipped: Record<Exclude<Category, "chat_pack">, string>;
  owned: Item[];
  otherOwnedIds: number[];
  catalog: Item[];
  battlePass: { tier: number; xp: number; premium: boolean; maxTier: number; xpPerTier: number };
  temple: { effect: { kind: "blessing" | "curse"; until: string } | null; offerings: { id: number; gems: number; outcome: string; hours: number; createdAt: string }[] };
  roulette: { spins: number; gemsSpent: number; recent: { id: number; costGems: number; createdAt: string; itemName: string; itemSlug: string; category: string }[] };
  lastCheckin: string | null;
}

const CATEGORIES: Category[] = ["avatar", "avatar_frame", "avatar_effect", "nickname_effect", "token_skin", "dice_skin", "board_theme", "chat_pack"];
const DEFAULTS: Record<string, string> = { token_skin: "classic_gold", dice_skin: "ivory_classic", board_theme: "rentoria_midnight" };

/** Admin › player › Inventory: cosmetics, pass, temple, roulette and level; admins can fix them. */
export function PlayerInventory({ playerId, isAdmin }: { playerId: number; isAdmin: boolean }) {
  const { at } = useAdminT();
  const { t, fmt, lang } = useI18n();
  const { toast } = useToast();
  const qc = useQueryClient();
  const key = ["admin-tools", "inventory", playerId];
  const inv = useQuery({ queryKey: key, queryFn: () => adminFetch<Inventory>(`/admin/players/${playerId}/inventory`) });

  const [grant, setGrant] = useState<number[]>([]);
  const [revoke, setRevoke] = useState<number[]>([]);
  const [equipped, setEquipped] = useState<Record<string, string>>({});
  const [bp, setBp] = useState({ tier: 1, xp: 0, premium: false });
  const [temple, setTemple] = useState<{ effect: "keep" | "none" | "blessing" | "curse"; hours: number }>({ effect: "keep", hours: 24 });
  const [xp, setXp] = useState(0);
  const [title, setTitle] = useState("");
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState<Category | "all">("all");

  const reset = (d: Inventory) => {
    setGrant([]); setRevoke([]); setEquipped({}); setReason("");
    setBp({ tier: d.battlePass.tier, xp: d.battlePass.xp, premium: d.battlePass.premium });
    setTemple({ effect: "keep", hours: 24 }); setXp(d.xp); setTitle(d.activeTitle);
  };
  useEffect(() => { if (inv.data) reset(inv.data); }, [inv.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const regionNames = useMemo(() => new Intl.DisplayNames([lang], { type: "region" }), [lang]);
  const label = (i: Pick<Item, "slug" | "name">) => {
    const code = i.slug.match(/^avatar_flag_([a-z]{2})$/i)?.[1]?.toUpperCase();
    return code ? `${t("flag_prefix")} ${regionNames.of(code) ?? code}` : i.name;
  };

  const save = useMutation({
    mutationFn: (body: object) => adminFetch<Inventory>(`/admin/players/${playerId}/inventory`, { method: "PUT", body }),
    onSuccess: (data) => {
      qc.setQueryData(key, data);
      void qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
      toast({ title: at("inv_saved") });
    },
    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
  });

  if (inv.isLoading || !inv.data) return <Skeleton className="h-72" />;
  const d = inv.data;
  const ownedIds = new Set(d.owned.map((i) => i.id));
  // Items picked to give that the player does not own yet (after a save they are owned).
  const granted = d.catalog.filter((i) => grant.includes(i.id) && !ownedIds.has(i.id));
  const pendingOwned = [...d.owned.filter((i) => !revoke.includes(i.id)), ...granted];
  const q = search.trim().toLowerCase();
  const grantable = d.catalog
    .filter((i) => !ownedIds.has(i.id) && !grant.includes(i.id) && (cat === "all" || i.category === cat))
    .filter((i) => !q || label(i).toLowerCase().includes(q) || i.slug.includes(q))
    .slice(0, 60);

  const dirty = grant.length > 0 || revoke.length > 0 || Object.keys(equipped).length > 0 || temple.effect !== "keep"
    || bp.tier !== d.battlePass.tier || bp.xp !== d.battlePass.xp || bp.premium !== d.battlePass.premium
    || xp !== d.xp || title.trim() !== d.activeTitle;

  const submit = () => save.mutate({
    reason: reason.trim(),
    grant, revoke, equipped,
    battlePass: bp,
    xp,
    activeTitle: title.trim(),
    ...(temple.effect !== "keep" ? { temple: { effect: temple.effect === "none" ? null : temple.effect, hours: temple.hours } } : {}),
  });

  const equippedNow = (c: string) => equipped[c] ?? d.equipped[c as keyof Inventory["equipped"]];
  const readOnly = !isAdmin;

  return (
    <div className="space-y-4" data-testid="player-inventory">
      {readOnly && <p className="text-xs text-muted-foreground">{at("inv_read_only")}</p>}

      <div className="grid sm:grid-cols-3 gap-2">
        <Box icon={Sparkles} title={`${at("level")} ${d.level}`}>
          <Label className="text-xs">XP</Label>
          <Input type="number" min={0} disabled={readOnly} value={xp} onChange={(e) => setXp(Math.max(0, Number(e.target.value) || 0))} className="mt-1 font-mono h-8" data-testid="input-inv-xp" />
          <Label className="text-xs mt-2 block">{at("inv_title")}</Label>
          <Input disabled={readOnly} maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-8" />
        </Box>
        <Box icon={Ticket} title={at("inv_pass")}>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">{at("inv_pass_tier")} (1–{d.battlePass.maxTier})</Label>
              <Input type="number" min={1} max={d.battlePass.maxTier} disabled={readOnly} value={bp.tier} onChange={(e) => setBp({ ...bp, tier: Math.max(1, Math.min(d.battlePass.maxTier, Number(e.target.value) || 1)) })} className="mt-1 font-mono h-8" data-testid="input-inv-pass-tier" /></div>
            <div><Label className="text-xs">XP (0–{d.battlePass.xpPerTier - 1})</Label>
              <Input type="number" min={0} max={d.battlePass.xpPerTier - 1} disabled={readOnly} value={bp.xp} onChange={(e) => setBp({ ...bp, xp: Math.max(0, Math.min(d.battlePass.xpPerTier - 1, Number(e.target.value) || 0)) })} className="mt-1 font-mono h-8" /></div>
          </div>
          <label className="mt-2 flex items-center justify-between text-xs font-semibold">{at("inv_pass_premium")}<Switch disabled={readOnly} checked={bp.premium} onCheckedChange={(v) => setBp({ ...bp, premium: v })} data-testid="switch-inv-premium" /></label>
        </Box>
        <Box icon={Flame} title={at("inv_temple")}>
          <div className="text-xs mb-1.5">
            {d.temple.effect
              ? <span className={d.temple.effect.kind === "blessing" ? "text-primary" : "text-destructive"}>{d.temple.effect.kind === "blessing" ? at("inv_blessing") : at("inv_curse")} · {at("inv_until")} {new Date(d.temple.effect.until).toLocaleString()}</span>
              : <span className="text-muted-foreground">{at("none")}</span>}
          </div>
          <Select disabled={readOnly} value={temple.effect} onValueChange={(v) => setTemple({ ...temple, effect: v as typeof temple.effect })}>
            <SelectTrigger className="h-8" data-testid="select-inv-temple"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="keep">{at("inv_keep")}</SelectItem>
              <SelectItem value="none">{at("inv_temple_clear")}</SelectItem>
              <SelectItem value="blessing">{at("inv_blessing")} +15%</SelectItem>
              <SelectItem value="curse">{at("inv_curse")} −15%</SelectItem>
            </SelectContent>
          </Select>
          {(temple.effect === "blessing" || temple.effect === "curse") && (
            <div className="mt-2"><Label className="text-xs">{at("inv_hours")}</Label>
              <Input type="number" min={1} max={8760} value={temple.hours} onChange={(e) => setTemple({ ...temple, hours: Math.max(1, Math.min(8760, Number(e.target.value) || 1)) })} className="mt-1 font-mono h-8" /></div>
          )}
        </Box>
      </div>

      <div>
        <h4 className="text-sm font-bold mb-2 flex items-center gap-1.5"><Gift className="h-4 w-4 text-primary" />{at("inv_owned")} · {pendingOwned.length}</h4>
        <div className="space-y-3 max-h-80 overflow-y-auto pe-1">
          {CATEGORIES.map((c) => {
            const items = [...d.owned, ...granted].filter((i) => i.category === c);
            if (!items.length && !(c in d.equipped)) return null;
            const slotItems = pendingOwned.filter((i) => i.category === c);
            return (
              <div key={c} className="panel p-2.5">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider">{t(`cat_${c}` as Parameters<typeof t>[0])}</span>
                  {c !== "chat_pack" && (
                    <Select disabled={readOnly} value={equippedNow(c)} onValueChange={(v) => setEquipped({ ...equipped, [c]: v })}>
                      <SelectTrigger className="h-7 w-56 ms-auto text-xs" data-testid={`select-inv-equip-${c}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DEFAULTS[c] ?? "none"}>{at("inv_default")}</SelectItem>
                        {slotItems.filter((i) => i.slug !== (DEFAULTS[c] ?? "none")).map((i) => <SelectItem key={i.id} value={i.slug}>{label(i)}</SelectItem>)}
                        {![DEFAULTS[c] ?? "none", ...slotItems.map((i) => i.slug)].includes(equippedNow(c)) && <SelectItem value={equippedNow(c)}>{equippedNow(c)}</SelectItem>}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                {items.length === 0 ? <p className="text-xs text-muted-foreground">{at("none")}</p> : (
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((i) => {
                      const isNew = grant.includes(i.id);
                      const gone = revoke.includes(i.id);
                      const worn = equippedNow(c) === i.slug;
                      return (
                        <span key={i.id} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs",
                          isNew ? "border-primary text-primary" : gone ? "border-destructive/60 text-destructive line-through" : "border-border")} data-testid={`inv-item-${i.id}`}>
                          {c === "avatar" && <span className="h-5 w-5"><AvatarArtwork slug={i.slug} /></span>}
                          {label(i)}
                          {worn && <Check className="h-3 w-3 text-primary" />}
                          {!readOnly && (isNew
                            ? <button type="button" title={at("inv_undo")} onClick={() => setGrant(grant.filter((g) => g !== i.id))}><Undo2 className="h-3 w-3" /></button>
                            : <button type="button" title={gone ? at("inv_undo") : at("inv_revoke")} onClick={() => setRevoke(gone ? revoke.filter((r) => r !== i.id) : [...revoke, i.id])} data-testid={`button-inv-revoke-${i.id}`}>
                                {gone ? <Undo2 className="h-3 w-3" /> : <Minus className="h-3 w-3 text-destructive" />}
                              </button>)}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {!readOnly && (
        <div className="panel p-3">
          <h4 className="text-sm font-bold mb-2 flex items-center gap-1.5"><Plus className="h-4 w-4 text-primary" />{at("inv_grant")}</h4>
          <div className="flex flex-wrap gap-2 mb-2">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input className="ps-8 h-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={at("inv_search")} data-testid="input-inv-search" />
            </div>
            <Select value={cat} onValueChange={(v) => setCat(v as Category | "all")}>
              <SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{at("inv_all")}</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{t(`cat_${c}` as Parameters<typeof t>[0])}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
            {grantable.map((i) => (
              <button key={i.id} type="button" onClick={() => setGrant([...grant, i.id])}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs hover:border-primary hover:text-primary" data-testid={`button-inv-grant-${i.slug}`}>
                {i.category === "avatar" && <span className="h-5 w-5"><AvatarArtwork slug={i.slug} /></span>}
                {label(i)}<span className="text-[10px] text-muted-foreground">{i.rarity}</span><Plus className="h-3 w-3" />
              </button>
            ))}
            {grantable.length === 0 && <span className="text-xs text-muted-foreground">{at("none")}</span>}
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-2">
        <Box icon={Dices} title={`${at("inv_roulette")} · ${d.roulette.spins} · ${fmt(d.roulette.gemsSpent)} 💎`}>
          {d.roulette.recent.length === 0 ? <p className="text-xs text-muted-foreground">{at("none")}</p> : (
            <ul className="space-y-1 text-xs max-h-40 overflow-y-auto">
              {d.roulette.recent.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  {s.category === "avatar" && <span className="h-5 w-5 shrink-0"><AvatarArtwork slug={s.itemSlug} /></span>}
                  <span className="truncate">{label({ slug: s.itemSlug, name: s.itemName })}</span>
                  <span className="ms-auto text-muted-foreground whitespace-nowrap">{s.costGems} 💎 · {new Date(s.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Box>
        <Box icon={Flame} title={at("inv_offerings")}>
          {d.temple.offerings.length === 0 ? <p className="text-xs text-muted-foreground">{at("none")}</p> : (
            <ul className="space-y-1 text-xs max-h-40 overflow-y-auto">
              {d.temple.offerings.map((o) => (
                <li key={o.id} className="flex gap-2">
                  <span className={o.outcome === "blessing" ? "text-primary" : "text-destructive"}>{o.outcome === "blessing" ? at("inv_blessing") : at("inv_curse")}</span>
                  <span>{o.gems} 💎 · {o.hours} {at("inv_h")}</span>
                  <span className="ms-auto text-muted-foreground">{new Date(o.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">{at("inv_checkin")}: {d.lastCheckin ?? at("none")}</p>
        </Box>
      </div>

      {!readOnly && (
        <div className="space-y-2">
          <div>
            <Label className="text-xs">{at("reason")} *</Label>
            <Textarea className="mt-1" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={at("reason_hint")} data-testid="input-inv-reason" />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" disabled={!dirty || save.isPending} onClick={() => reset(d)} className="h-10 px-4 rounded-md border border-border text-sm font-bold disabled:opacity-40">{at("inv_discard")}</button>
            <button type="button" disabled={!dirty || reason.trim().length < 2 || save.isPending} onClick={submit}
              className="gold-btn h-10 px-6 rounded-md font-bold disabled:opacity-50" data-testid="button-inv-save">{at("save")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Box({ icon: Icon, title, children }: { icon: typeof Gift; title: string; children: ReactNode }) {
  return (
    <div className="panel p-3">
      <div className="text-sm font-bold mb-2 flex items-center gap-1.5"><Icon className="h-4 w-4 text-primary" />{title}</div>
      {children}
    </div>
  );
}
