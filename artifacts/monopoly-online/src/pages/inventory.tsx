import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Coins, Crown, Gem, Gift, Package, Shirt, UserRound } from "lucide-react";
import { Link } from "wouter";
import {
  useGetCurrentPlayer, useListStoreItems, useUpdateCurrentPlayer, getListStoreItemsQueryKey, getGetCurrentPlayerQueryKey, type StoreItem,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { PageHeader } from "@/components/shell";
import { SwipePages } from "@/components/swipe-pages";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { useAvatarLabel } from "@/lib/leaders";
import { CAT_ICON, EQUIP_FIELD } from "@/pages/store";
import { PackBox, PackScene, packColors, usePacks, type Pack } from "@/components/packs";
import type { TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TX = {
  uk: {
    kicker: "Колекція", title: "Інвентар", sub: "Ваші набори, косметика й аватарки. Набори відкривайте, коли захочете.",
    packs: "Набори", cosmetics: "Косметика", avatars: "Аватарки", open: "Відкрити",
    no_packs: "Наборів поки немає. Їх можна отримати, підтримавши гру.", to_store: "До крамниці",
    no_cos: "Косметики ще немає. Її дає рулетка, пропуск і крамниця.", no_av: "Аватарок ще немає. Їх дає рулетка аватарок у крамниці.",
    equip: "Надіти", equipped: "Надіто", vip_note: "VIP-дні почнуть рахуватися з моменту відкриття.",
  },
  ru: {
    kicker: "Коллекция", title: "Инвентарь", sub: "Ваши наборы, косметика и аватарки. Наборы открывайте, когда захотите.",
    packs: "Наборы", cosmetics: "Косметика", avatars: "Аватарки", open: "Открыть",
    no_packs: "Наборов пока нет. Их можно получить, поддержав игру.", to_store: "В магазин",
    no_cos: "Косметики пока нет. Её дают рулетка, пропуск и магазин.", no_av: "Аватарок пока нет. Их даёт рулетка аватарок в магазине.",
    equip: "Надеть", equipped: "Надето", vip_note: "VIP-дни начнут считаться с момента открытия.",
  },
  en: {
    kicker: "Collection", title: "Inventory", sub: "Your packs, cosmetics and avatars. Open packs whenever you like.",
    packs: "Packs", cosmetics: "Cosmetics", avatars: "Avatars", open: "Open",
    no_packs: "No packs yet. You get them by supporting the game.", to_store: "Go to the store",
    no_cos: "No cosmetics yet. The roulette, the pass and the store give them.", no_av: "No avatars yet. The avatar roulette in the store gives them.",
    equip: "Equip", equipped: "Equipped", vip_note: "VIP days start counting when you open it.",
  },
};

const COSMETIC_CATS = ["token_skin", "dice_skin", "board_theme", "avatar_frame", "nickname_effect", "avatar_effect", "chat_pack"];

export default function Inventory() {
  const { t, lang, fmt } = useI18n();
  const tx = TX[(lang === "uk" || lang === "ru" ? lang : "en") as "uk" | "ru" | "en"];
  const label = useAvatarLabel();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: me } = useGetCurrentPlayer();
  const items = useListStoreItems({ query: { queryKey: getListStoreItemsQueryKey() } });
  const packs = usePacks(!!me);
  const [tab, setTab] = useState<"packs" | "cosmetics" | "avatars">("packs");
  const [opening, setOpening] = useState<Pack | null>(null);
  const update = useUpdateCurrentPlayer({
    mutation: { onSuccess: (p) => { qc.setQueryData(getGetCurrentPlayerQueryKey(), p); toast({ title: tx.equipped }); } },
  });

  const owned = (items.data ?? []).filter((i) => me?.ownedItemIds.includes(i.id));
  const cosmetics = owned.filter((i) => COSMETIC_CATS.includes(i.category));
  const avatars = owned.filter((i) => i.category === "avatar");
  const isEquipped = (i: StoreItem) => {
    const f = EQUIP_FIELD[i.category];
    return !!f && !!me && (me as unknown as Record<string, unknown>)[f] === i.slug;
  };
  const equip = (i: StoreItem) => {
    const f = EQUIP_FIELD[i.category];
    if (f) update.mutate({ data: { [f]: i.slug } });
  };

  const tabs = [
    { id: "packs" as const, label: tx.packs, icon: Gift, n: packs.data?.length ?? 0 },
    { id: "cosmetics" as const, label: tx.cosmetics, icon: Shirt, n: cosmetics.length },
    { id: "avatars" as const, label: tx.avatars, icon: UserRound, n: avatars.length },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-10 sm:px-6">
      <PageHeader kicker={tx.kicker} title={tx.title} sub={tx.sub}
        right={me && <div className="panel flex items-center gap-4 px-4 py-3 text-sm tabular"><span className="flex items-center gap-1.5"><Gem className="h-4 w-4 text-secondary" />{fmt(me.gems)}</span><span className="flex items-center gap-1.5"><Coins className="h-4 w-4 text-primary" />{fmt(me.coins)}</span></div>} />

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((x) => (
          <button key={x.id} type="button" onClick={() => setTab(x.id)} data-testid={`inv-tab-${x.id}`}
            className={cn("flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors",
              tab === x.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}>
            <x.icon className="h-4 w-4" />{x.label}
            <span className={cn("rounded-full px-2 py-0.5 text-[11px]", tab === x.id ? "bg-black/20" : x.id === "packs" && x.n ? "bg-red-500 text-white" : "bg-muted")}>{x.n}</span>
          </button>
        ))}
      </div>

      {items.isLoading || packs.isLoading ? <Skeleton className="h-64" /> : tab === "packs" ? (
        !packs.data?.length ? <Empty text={tx.no_packs} link={tx.to_store} /> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {packs.data.map((p, i) => {
              const colors = packColors(p);
              return (
                <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                  className="relative flex flex-col items-center overflow-hidden rounded-2xl border p-6 text-center" data-testid={`inv-pack-${p.id}`}
                  style={{ borderColor: `${colors[0]}66`, background: `radial-gradient(circle at 50% 30%, ${colors[0]}33, transparent 65%)` }}>
                  <button type="button" onClick={() => setOpening(p)} className="transition-transform hover:scale-105"><PackBox colors={colors} size={120} shake /></button>
                  <div className="mt-4 font-display text-lg leading-tight">{p.itemName}</div>
                  <div className="mt-2 flex flex-wrap justify-center gap-x-3 text-xs">
                    {p.gemsReward > 0 && <span className="flex items-center gap-1 text-secondary"><Gem className="h-3.5 w-3.5" />+{fmt(p.gemsReward)}</span>}
                    {p.coinsReward > 0 && <span className="flex items-center gap-1 text-primary"><Coins className="h-3.5 w-3.5" />+{fmt(p.coinsReward)}</span>}
                    {p.vipDays > 0 && <span className="flex items-center gap-1 text-primary"><Crown className="h-3.5 w-3.5" />{p.vipDays} {t("days")}</span>}
                  </div>
                  {p.vipDays > 0 && <div className="mt-2 text-[11px] text-muted-foreground">{tx.vip_note}</div>}
                  <button type="button" onClick={() => setOpening(p)} className="gold-btn mt-5 h-11 w-full rounded-xl font-black" data-testid={`inv-open-${p.id}`}>{tx.open}</button>
                </motion.div>
              );
            })}
          </div>
        )
      ) : tab === "cosmetics" ? (
        !cosmetics.length ? <Empty text={tx.no_cos} link={tx.to_store} /> : (
          <SwipePages key="cosmetics" items={cosmetics} perPage={[6, 8, 12]} getKey={(c) => c.id} testId="inv-cosmetics-pages"
            gridClassName="gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            renderItem={(c) => {
              const Icon = CAT_ICON[c.category] ?? Package;
              const on = isEquipped(c);
              return (
                <div key={c.id} className={cn("flex items-center gap-3 rounded-xl border bg-card p-4", on ? "border-primary/60" : "border-border")} data-testid={`inv-item-${c.id}`}>
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-muted text-secondary"><Icon className="h-6 w-6" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{t(`cat_${c.category}` as TKey)}</div>
                    <div className="truncate font-semibold">{label(c)}</div>
                  </div>
                  {EQUIP_FIELD[c.category] && (on
                    ? <span className="flex items-center gap-1 text-xs font-bold text-primary"><Check className="h-4 w-4" />{tx.equipped}</span>
                    : <button type="button" onClick={() => equip(c)} disabled={update.isPending} className="rounded-md border border-border px-3 py-1.5 text-xs font-bold hover:bg-muted">{tx.equip}</button>)}
                </div>
              );
            }} />
        )
      ) : (
        !avatars.length ? <Empty text={tx.no_av} link={tx.to_store} /> : (
          <SwipePages key="avatars" items={avatars} perPage={[9, 16, 18]} getKey={(a) => a.id} testId="inv-avatar-pages"
            gridClassName="grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6"
            renderItem={(a) => {
              const on = isEquipped(a);
              return (
                <button key={a.id} type="button" onClick={() => !on && equip(a)} disabled={update.isPending} data-testid={`inv-avatar-${a.id}`}
                  className={cn("flex h-full w-full flex-col items-center gap-1.5 rounded-xl border bg-card p-2 transition-colors hover:bg-muted sm:gap-2 sm:p-3", on ? "border-primary ring-2 ring-primary/40" : "border-border")}>
                  <div className="h-16 w-16 overflow-hidden rounded-xl sm:h-20 sm:w-20"><AvatarArtwork slug={a.slug} /></div>
                  <div className="line-clamp-2 text-center text-[11px] font-semibold leading-tight sm:text-xs">{label(a)}</div>
                  <span className={cn("mt-auto text-[11px] font-bold", on ? "text-primary" : "text-muted-foreground")}>{on ? `✓ ${tx.equipped}` : tx.equip}</span>
                </button>
              );
            }} />
        )
      )}

      <AnimatePresence>{opening && <PackScene key={opening.id} pack={opening} arrival={false} onClose={() => setOpening(null)} />}</AnimatePresence>
    </div>
  );
}

function Empty({ text, link }: { text: string; link: string }) {
  return (
    <div className="panel flex flex-col items-center gap-4 p-12 text-center">
      <Package className="h-10 w-10 text-muted-foreground" />
      <p className="max-w-md text-muted-foreground">{text}</p>
      <Link href="/store" className="gold-btn rounded-lg px-5 py-2.5 text-sm font-bold">{link}</Link>
    </div>
  );
}
