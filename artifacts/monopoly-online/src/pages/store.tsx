import { useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Crown, Heart, Dices, Frame, Gem, Map, MessageCircle, Scale, Shield, Sparkles, Ticket, Coins, Zap, Receipt, UserRound } from "lucide-react";
import {
  useListStoreItems, usePurchaseStoreItem, useListMyOrders, useGetCurrentPlayer, useUpdateCurrentPlayer,
  useSpinCosmeticRoulette, useSpinAvatarRoulette, getListStoreItemsQueryKey, getListMyOrdersQueryKey, getGetCurrentPlayerQueryKey, getGetBattlePassQueryKey, type StoreItem, type PlayerProfileUpdate,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import { ErrorState, PageHeader, errMsg } from "@/components/shell";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { useAvatarLabel } from "@/lib/leaders";
import { LeaderRoulette } from "@/components/leader-roulette";
import { PACK_STICKERS, Sticker, type StickerPackId } from "@/components/stickers";
import { DonateDialog, DonateHero, PendingDonations, uahPrice, useDonateConfig, useDonateT, type DonatePayment } from "@/components/donate";

/** Store items that unlock a chat sticker pack (server: lib/stickers.ts). */
const STICKER_PACK_OF_ITEM: Record<string, StickerPackId> = {
  chat_pack_tycoon: "shark", sticker_pack_cats: "cat", sticker_pack_bankrupt: "piggy", sticker_pack_vip: "crown",
};
import { cn } from "@/lib/utils";
import type { TKey } from "@/lib/i18n";
import { Link } from "wouter";

export const CATS = ["all", "vip", "battle_pass", "currency", "token_skin", "dice_skin", "board_theme", "avatar", "avatar_frame", "nickname_effect", "avatar_effect", "chat_pack", "casual_boost"] as const;
export const CAT_ICON: Record<string, typeof Gem> = { all: Sparkles, vip: Crown, battle_pass: Ticket, currency: Coins, token_skin: Shield, dice_skin: Dices, board_theme: Map, avatar: UserRound, avatar_frame: Frame, nickname_effect: Sparkles, avatar_effect: Sparkles, chat_pack: MessageCircle, casual_boost: Zap };
export const EQUIP_FIELD: Partial<Record<string, keyof PlayerProfileUpdate>> = { token_skin: "equippedTokenSkin", dice_skin: "equippedDiceSkin", board_theme: "equippedBoardTheme", avatar: "equippedAvatar", avatar_frame: "equippedAvatarFrame", nickname_effect: "equippedNicknameEffect", avatar_effect: "equippedAvatarEffect" };

export default function Store() {
  const { t, fmt } = useI18n();
  const itemLabel = useAvatarLabel();
  const reduceMotion = useReducedMotion();
  const { toast } = useToast();
  const qc = useQueryClient();
  const items = useListStoreItems({ query: { queryKey: getListStoreItemsQueryKey() } });
  const orders = useListMyOrders({ query: { queryKey: getListMyOrdersQueryKey() } });
  const { data: me } = useGetCurrentPlayer();
  const [cat, setCat] = useState<string>("all");
  const [justBought, setJustBought] = useState<StoreItem | null>(null);
  const donateCfg = useDonateConfig();
  const dtx = useDonateT();
  const [donateItem, setDonateItem] = useState<StoreItem | null>(null);
  const [donatePayment, setDonatePayment] = useState<DonatePayment | null>(null);
  const donations = donateCfg.data?.enabled ? donateCfg.data : null;
  const [roulettePrize, setRoulettePrize] = useState<StoreItem | null>(null);
  const [rouletteRolling, setRouletteRolling] = useState(false);
  const [rouletteReel, setRouletteReel] = useState<{
    runId: string;
    items: StoreItem[];
    prize: StoreItem;
    targetX: number;
  } | null>(null);
  const rouletteRequestId = useRef<string | null>(null);
  const rouletteRunningRef = useRef(false);
  const [avatarRoulettePrize, setAvatarRoulettePrize] = useState<StoreItem | null>(null);
  const [avatarRouletteRolling, setAvatarRouletteRolling] = useState(false);
  const [avatarRouletteReel, setAvatarRouletteReel] = useState<{
    runId: string;
    items: StoreItem[];
    prize: StoreItem;
    targetX: number;
  } | null>(null);
  const avatarRouletteRequestId = useRef<string | null>(null);
  const avatarRouletteRunningRef = useRef(false);
  const purchase = usePurchaseStoreItem();
  const roulette = useSpinCosmeticRoulette({
    mutation: {
      onSuccess: (result) => {
        rouletteRequestId.current = null;
        qc.setQueryData(getGetCurrentPlayerQueryKey(), result.player);
        const fillers = (items.data ?? []).filter((item) =>
          item.isActive &&
          item.isRoulettePrize &&
          item.id !== result.prize.id &&
          !result.player.ownedItemIds.includes(item.id) &&
          (!item.isVipExclusive || result.player.isVip),
        );
        const reelItems = Array.from({ length: 28 }, () =>
          fillers[Math.floor(Math.random() * fillers.length)] ?? result.prize,
        );
        reelItems.push(result.prize);
        setRouletteReel({
          runId: crypto.randomUUID(),
          items: reelItems,
          prize: result.prize,
          targetX: -((reelItems.length - 1) * 112 + 52),
        });
      },
      onError: (e) => {
        rouletteRunningRef.current = false;
        setRouletteRolling(false);
        toast({ title: errMsg(e), variant: "destructive" });
      },
    },
  });
  const avatarRoulette = useSpinAvatarRoulette({
    mutation: {
      onSuccess: (result) => {
        avatarRouletteRequestId.current = null;
        qc.setQueryData(getGetCurrentPlayerQueryKey(), result.player);
        const fillers = (items.data ?? []).filter((item) =>
          item.category === "avatar" &&
          item.isActive &&
          item.id !== result.prize.id &&
          !result.player.ownedItemIds.includes(item.id),
        );
        const reelItems = Array.from({ length: 28 }, () =>
          fillers[Math.floor(Math.random() * fillers.length)] ?? result.prize,
        );
        reelItems.push(result.prize);
        setAvatarRouletteReel({
          runId: crypto.randomUUID(),
          items: reelItems,
          prize: result.prize,
          targetX: -((reelItems.length - 1) * 112 + 52),
        });
      },
      onError: (e) => {
        avatarRouletteRunningRef.current = false;
        setAvatarRouletteRolling(false);
        avatarRouletteRequestId.current = null;
        toast({ title: errMsg(e), variant: "destructive" });
      },
    },
  });
  const update = useUpdateCurrentPlayer({ mutation: { onSuccess: (p) => { qc.setQueryData(getGetCurrentPlayerQueryKey(), p); setJustBought(null); toast({ title: t("equipped") }); } } });

  const buy = (item: StoreItem, method: "gems") => {
    purchase.mutate({ data: { itemId: item.id, paymentMethod: method } }, {
      onSuccess: (r) => {
        qc.setQueryData(getGetCurrentPlayerQueryKey(), r.player);
        qc.invalidateQueries({ queryKey: getGetBattlePassQueryKey() });
        qc.invalidateQueries({ queryKey: getListMyOrdersQueryKey() });
        setJustBought(item);
      },
      onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
    });
  };

  // Shop avatars (avatar_premium_*) are sold for gems; the other avatars only come from the wheel.
  const shopAvatar = (i: { category: string; slug: string }) => i.category === "avatar" && i.slug.startsWith("avatar_premium_");
  const list = (items.data ?? []).filter((i) =>
    i.isActive &&
    (cat === "all" ? i.category !== "avatar" || shopAvatar(i) : i.category === cat) &&
    (cat !== "avatar" || shopAvatar(i) || !!me?.ownedItemIds.includes(i.id)),
  );
  const canWinRoulettePrize = (items.data ?? []).some((item) =>
    item.isActive && item.isRoulettePrize && !me?.ownedItemIds.includes(item.id) && (!item.isVipExclusive || me?.isVip),
  );
  const canWinAvatarPrize = (items.data ?? []).some((item) =>
    item.isActive && item.category === "avatar" && !shopAvatar(item) && !me?.ownedItemIds.includes(item.id),
  );

  const spinRoulette = () => {
    if (rouletteRunningRef.current || avatarRouletteRunningRef.current) return;
    rouletteRunningRef.current = true;
    rouletteRequestId.current ??= crypto.randomUUID();
    setRoulettePrize(null);
    setAvatarRoulettePrize(null);
    setRouletteReel(null);
    setRouletteRolling(true);
    roulette.mutate({ data: { requestId: rouletteRequestId.current } });
  };
  const spinAvatarRoulette = () => {
    if (rouletteRunningRef.current || avatarRouletteRunningRef.current) return;
    avatarRouletteRunningRef.current = true;
    avatarRouletteRequestId.current ??= crypto.randomUUID();
    setAvatarRoulettePrize(null);
    setRoulettePrize(null);
    setAvatarRouletteReel(null);
    setAvatarRouletteRolling(true);
    avatarRoulette.mutate({ data: { requestId: avatarRouletteRequestId.current } });
  };

  return (
    <div className="mx-auto max-w-[1400px] px-3 sm:px-6 py-10">
      <PageHeader kicker={t("fair_play")} title={t("store_title")} sub={t("store_sub")}
        right={me && <div className="panel px-4 py-3 flex items-center gap-4 text-sm tabular"><span className="flex items-center gap-1.5"><Gem className="h-4 w-4 text-secondary" />{fmt(me.gems)}</span><span className="flex items-center gap-1.5"><Coins className="h-4 w-4 text-primary" />{fmt(me.coins)}</span></div>} />

      {donations && <PendingDonations cfg={donations} onOpen={(p) => setDonatePayment(p)} />}
      {donations && (
        <DonateHero cfg={donations} label={itemLabel} onDonate={setDonateItem}
          packs={(items.data ?? []).filter((i) => i.isActive && i.priceUsd > 0 && (i.category === "currency" || i.category === "vip")).sort((a, b) => a.priceUsd - b.priceUsd).slice(0, 3)} />
      )}

      <Link href="/battle-pass" className="panel mb-6 flex items-center justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 px-4 py-4 transition-colors hover:bg-primary/10 sm:px-5" data-testid="link-battle-pass-track">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary"><Ticket className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block font-semibold">{t("bp_title")}</span>
            <span className="block truncate text-xs text-muted-foreground">{t("bp_tracks_subtitle")}</span>
          </span>
        </span>
        <span className="shrink-0 text-xs font-bold text-primary">{t("bp_tracks_title")} →</span>
      </Link>

      <section className="panel mb-6 overflow-hidden rounded-xl border border-secondary/30 bg-gradient-to-br from-secondary/10 via-card to-card p-5 md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-secondary"><Dices className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-[0.2em]">{t("roulette_title")}</span></div>
            <h2 className="mt-2 font-display text-2xl">{t("roulette_subtitle")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("roulette_cosmetics_only")}</p>
            <div className="mt-4 inline-flex rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs font-semibold">
              {t("roulette_equal_odds")}
            </div>
          </div>
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="flex items-center gap-2 text-lg font-bold text-secondary"><Gem className="h-5 w-5" />500</div>
            <button
              type="button"
              onClick={spinRoulette}
              disabled={roulette.isPending || rouletteRolling || avatarRoulette.isPending || avatarRouletteRolling || !me || me.gems < 500 || !canWinRoulettePrize}
              className="gold-btn h-11 rounded-md px-6 font-bold disabled:opacity-50"
              data-testid="button-roulette-spin"
              title={!canWinRoulettePrize ? t("roulette_all_owned") : me && me.gems < 500 ? t("not_enough_gems") : undefined}
            >
              {roulette.isPending || rouletteRolling ? t("loading") : t("roulette_spin")}
            </button>
            {!canWinRoulettePrize && <span className="text-xs text-muted-foreground">{t("roulette_all_owned")}</span>}
          </div>
        </div>
        {rouletteRolling && roulette.isPending && !rouletteReel && (
          <div role="status" data-testid="roulette-waiting" className="mt-5 flex items-center justify-center gap-3 rounded-lg border border-secondary/30 bg-background/50 p-5 text-sm font-semibold text-secondary">
            <motion.div
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={reduceMotion ? undefined : { duration: 0.8, ease: "linear", repeat: Infinity }}
            >
              <Dices className="h-6 w-6" />
            </motion.div>
            {t("roulette_spinning")}
          </div>
        )}
        {rouletteReel && (
          <div
            className="relative mt-5 h-32 overflow-hidden rounded-xl border border-secondary/35 bg-[#0A111B] shadow-inner"
            data-testid="roulette-reel"
            aria-label={t("roulette_spinning")}
          >
            <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[3px] -translate-x-1/2 rounded-full bg-primary shadow-[0_0_14px_rgba(245,197,24,0.85)]" />
            <motion.div
              key={rouletteReel.runId}
              initial={{ x: 0 }}
              animate={{ x: rouletteReel.targetX }}
              transition={{
                duration: reduceMotion ? 0.35 : 5,
                ease: [0.12, 0.82, 0.16, 1],
              }}
              onAnimationComplete={() => {
                setRoulettePrize(rouletteReel.prize);
                setJustBought(rouletteReel.prize);
                setRouletteRolling(false);
                rouletteRunningRef.current = false;
                setRouletteReel(null);
              }}
              className="absolute left-1/2 top-1/2 flex -translate-y-1/2 gap-2"
            >
              {rouletteReel.items.map((item, index) => {
                const Icon = CAT_ICON[item.category] ?? Gem;
                const winner = index === rouletteReel.items.length - 1;
                return (
                  <div
                    key={`${rouletteReel.runId}-${index}`}
                    className={cn(
                      "grid h-28 w-[104px] shrink-0 place-items-center rounded-lg border bg-card/95 p-2 text-center shadow-md",
                      winner ? "border-primary/80" : "border-border",
                    )}
                  >
                    <Icon className={cn("h-6 w-6", winner ? "text-primary" : "text-secondary")} />
                    <span className="line-clamp-2 text-[10px] font-semibold leading-tight">{itemLabel(item)}</span>
                    <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{t(`rarity_${item.rarity}` as TKey)}</span>
                  </div>
                );
              })}
            </motion.div>
          </div>
        )}
        <AnimatePresence mode="wait">
          {roulettePrize && (
            <motion.div key={roulettePrize.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
              className="mt-5 flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3" data-testid="roulette-last-prize">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                {(() => { const Icon = CAT_ICON[roulettePrize.category] ?? Gem; return <Icon className="h-5 w-5" />; })()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">{t(`rarity_${roulettePrize.rarity}` as TKey)}</div>
                <div className="truncate font-semibold">{itemLabel(roulettePrize)}</div>
              </div>
              {roulettePrize.badgeText && <span className="text-[10px] font-bold text-primary">{roulettePrize.badgeText}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section className="panel mb-8 overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-5 md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-primary"><UserRound className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-[0.2em]">{t("avatar_roulette_title")}</span></div>
            <h2 className="mt-2 font-display text-2xl">{t("avatar_roulette_subtitle")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("avatar_roulette_description")}</p>
            <a href={`${import.meta.env.BASE_URL}cats/credits.html`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-primary/80 underline-offset-2 hover:underline">{t("avatar_photo_credits")}</a>
            <div className="mt-4 inline-flex rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs font-semibold">
              {t("roulette_equal_odds")}
            </div>
          </div>
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="flex items-center gap-2 text-lg font-bold text-primary"><Gem className="h-5 w-5" />300</div>
            <button
              type="button"
              onClick={spinAvatarRoulette}
              disabled={avatarRoulette.isPending || avatarRouletteRolling || roulette.isPending || rouletteRolling || !me || me.gems < 300 || !canWinAvatarPrize}
              className="gold-btn h-11 rounded-md px-6 font-bold disabled:opacity-50"
              data-testid="button-avatar-roulette-spin"
              title={!canWinAvatarPrize ? t("roulette_all_owned") : me && me.gems < 300 ? t("not_enough_gems") : undefined}
            >
              {avatarRoulette.isPending || avatarRouletteRolling ? t("loading") : t("avatar_roulette_spin")}
            </button>
            {!canWinAvatarPrize && <span className="text-xs text-muted-foreground">{t("roulette_all_owned")}</span>}
          </div>
        </div>
        {avatarRouletteRolling && avatarRoulette.isPending && !avatarRouletteReel && (
          <div role="status" data-testid="avatar-roulette-waiting" className="mt-5 flex items-center justify-center gap-3 rounded-lg border border-primary/30 bg-background/50 p-5 text-sm font-semibold text-primary">
            <motion.div
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={reduceMotion ? undefined : { duration: 0.8, ease: "linear", repeat: Infinity }}
            >
              <Dices className="h-6 w-6" />
            </motion.div>
            {t("roulette_spinning")}
          </div>
        )}
        {avatarRouletteReel && (
          <div
            className="relative mt-5 h-32 overflow-hidden rounded-xl border border-primary/35 bg-[#0A111B] shadow-inner"
            data-testid="avatar-roulette-reel"
            aria-label={t("roulette_spinning")}
          >
            <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[3px] -translate-x-1/2 rounded-full bg-primary shadow-[0_0_14px_rgba(245,197,24,0.85)]" />
            <motion.div
              key={avatarRouletteReel.runId}
              initial={{ x: 0 }}
              animate={{ x: avatarRouletteReel.targetX }}
              transition={{ duration: reduceMotion ? 0.35 : 5, ease: [0.12, 0.82, 0.16, 1] }}
              onAnimationComplete={() => {
                setAvatarRoulettePrize(avatarRouletteReel.prize);
                setJustBought(avatarRouletteReel.prize);
                setAvatarRouletteRolling(false);
                avatarRouletteRunningRef.current = false;
                setAvatarRouletteReel(null);
              }}
              className="absolute left-1/2 top-1/2 flex -translate-y-1/2 gap-2"
            >
              {avatarRouletteReel.items.map((item, index) => {
                const winner = index === avatarRouletteReel.items.length - 1;
                return (
                  <div key={`${avatarRouletteReel.runId}-${index}`}
                    className={cn("grid h-28 w-[104px] shrink-0 place-items-center rounded-lg border bg-card/95 p-2 text-center shadow-md", winner ? "border-primary/80" : "border-border")}>
                    <div className="h-14 w-14"><AvatarArtwork slug={item.slug} /></div>
                    <span className="line-clamp-2 text-[10px] font-semibold leading-tight">{itemLabel(item)}</span>
                    <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{t(`rarity_${item.rarity}` as TKey)}</span>
                  </div>
                );
              })}
            </motion.div>
          </div>
        )}
        <AnimatePresence mode="wait">
          {avatarRoulettePrize && (
            <motion.div key={avatarRoulettePrize.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
              className="mt-5 flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3" data-testid="avatar-roulette-last-prize">
              <div className="h-12 w-12 shrink-0"><AvatarArtwork slug={avatarRoulettePrize.slug} /></div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">{t(`rarity_${avatarRoulettePrize.rarity}` as TKey)}</div>
                <div className="truncate font-semibold">{itemLabel(avatarRoulettePrize)}</div>
              </div>
              {avatarRoulettePrize.badgeText && <span className="text-[10px] font-bold text-primary">{avatarRoulettePrize.badgeText}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      <LeaderRoulette />

      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-3 px-3">
        {CATS.map((c) => {
          const Icon = c === "all" ? Sparkles : CAT_ICON[c];
          return (
            <button key={c} onClick={() => setCat(c)} data-testid={`button-cat-${c}`}
              className={cn("h-9 px-3.5 rounded-full border text-sm font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors",
                cat === c ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground")}>
              <Icon className="h-4 w-4" />{t(`cat_${c}` as TKey)}
            </button>
          );
        })}
      </div>

      {items.isLoading ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-64" />)}</div> :
        items.isError ? <ErrorState onRetry={() => items.refetch()} /> :
        cat === "avatar" && list.length === 0 ? <div className="panel p-8 text-center text-sm text-muted-foreground">{t("avatar_collection_empty")}</div> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {list.map((it, i) => {
              const Icon = CAT_ICON[it.category] ?? Gem;
              const owned = me?.ownedItemIds.includes(it.id) && !["currency", "vip", "casual_boost"].includes(it.category);
              const vipLocked = it.isVipExclusive && !me?.isVip;
              const featured = it.category === "vip" || it.category === "battle_pass" || it.rarity === "legendary";
              return (
                <motion.div key={it.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className={cn("relative rounded-xl border p-5 flex flex-col overflow-hidden", featured ? "border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card" : "border-border bg-card")}
                  data-testid={`card-item-${it.id}`}>
                  <div className="flex items-start justify-between">
                    <div className={cn("h-12 w-12 rounded-lg grid place-items-center", featured ? "gold-btn" : "bg-muted text-secondary")}>
                      {it.category === "avatar" ? <AvatarArtwork slug={it.slug} /> : <Icon className="h-6 w-6" />}
                    </div>
                    <div className="flex gap-1">
                      {it.isPopular && <span className="text-[10px] uppercase font-bold px-2 py-1 rounded bg-primary/15 text-primary">{t("popular")}</span>}
                      {it.badgeText && <span className="text-[10px] uppercase font-bold px-2 py-1 rounded bg-secondary/15 text-secondary">{it.badgeText}</span>}
                    </div>
                  </div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-4">{t(`cat_${it.category}` as TKey)}</div>
                  <div className="font-display text-lg mt-1">{itemLabel(it)}</div>
                  <p className="text-sm text-muted-foreground mt-1.5 flex-1">{it.description}</p>
                  {STICKER_PACK_OF_ITEM[it.slug] && (
                    <div className="mt-3 flex gap-1 rounded-lg bg-background/40 p-1.5" data-testid={`sticker-preview-${it.slug}`}>
                      {PACK_STICKERS[STICKER_PACK_OF_ITEM[it.slug]!].slice(0, 4).map((st) => <Sticker key={st} id={st} size={52} animate={false} className="hover:scale-110 transition-transform" />)}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 mt-3 text-xs">
                    {it.gemsReward > 0 && <span className="flex items-center gap-1 text-secondary"><Gem className="h-3.5 w-3.5" />+{fmt(it.gemsReward)}</span>}
                    {it.coinsReward > 0 && <span className="flex items-center gap-1 text-primary"><Coins className="h-3.5 w-3.5" />+{fmt(it.coinsReward)}</span>}
                    {it.vipDays > 0 && <span className="flex items-center gap-1 text-primary"><Crown className="h-3.5 w-3.5" />{it.vipDays} {t("days")}</span>}
                  </div>
                  <div className="mt-3 rounded-md border border-[#2FB57A]/30 bg-[#2FB57A]/5 px-2.5 py-2 text-[11px] flex gap-2 text-[#7ee0b4]">
                    <Scale className="h-3.5 w-3.5 shrink-0 mt-0.5" /><span><b>{t("fair_play")}:</b> {it.balanceNote}</span>
                  </div>
                  <div className="mt-4 flex gap-2">
                    {owned ? <div className="flex-1 h-10 rounded-md border border-border grid place-items-center text-sm text-muted-foreground"><span className="flex items-center gap-1"><Check className="h-4 w-4" />{t("owned")}</span></div> : vipLocked ? (
                      <div className="flex-1 h-10 rounded-md border border-primary/30 grid place-items-center text-sm text-primary">{t("vip_required")}</div>
                    ) : <>
                      {it.priceGems > 0 && (
                        <button onClick={() => buy(it, "gems")} disabled={purchase.isPending || (me ? me.gems < it.priceGems : true)} title={me && me.gems < it.priceGems ? t("not_enough_gems") : undefined}
                          className="flex-1 h-10 rounded-md border border-secondary/50 text-secondary font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-secondary/10 disabled:opacity-40 active:scale-95 transition-transform" data-testid={`button-buy-gems-${it.id}`}>
                          <Gem className="h-4 w-4" />{fmt(it.priceGems)}
                        </button>
                      )}
                      {it.priceUsd > 0 && donations ? (
                        <button onClick={() => setDonateItem(it)}
                          className="flex-1 gold-btn h-10 rounded-md font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-transform" data-testid={`button-buy-card-${it.id}`}>
                          <Heart className="h-4 w-4 fill-current" />{uahPrice(it.priceUsd, donations.uahPerUsd)} ₴
                        </button>
                      ) : it.priceGems <= 0 && (
                        <div className="flex-1 h-10 rounded-md border border-border grid place-items-center text-sm text-muted-foreground">{dtx.soon}</div>
                      )}
                    </>}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

      <div className="mt-14">
        <h2 className="text-xl flex items-center gap-2 mb-4"><Receipt className="h-5 w-5 text-primary" />{t("my_orders")}</h2>
        <div className="panel divide-y divide-border">
          {orders.isLoading ? <div className="p-4"><Skeleton className="h-10" /></div> : !orders.data?.length ? <div className="p-8 text-center text-muted-foreground text-sm">{t("no_orders")}</div> :
            orders.data.map((o) => (
              <div key={o.id} className="p-4 flex items-center gap-4 text-sm" data-testid={`row-order-${o.id}`}>
                <div className="flex-1 font-semibold">{o.itemName}</div>
                <div className="text-muted-foreground text-xs">{new Date(o.createdAt).toLocaleString()}</div>
                <div className="font-mono tabular w-24 text-end">{o.paymentMethod === "gems" ? `${o.amountGems} gems` : o.paymentMethod === "monobank" ? `${uahPrice(o.amountUsd, donateCfg.data?.uahPerUsd ?? 42)} ₴` : `$${o.amountUsd.toFixed(2)}`}</div>
                <span className={cn("text-[10px] uppercase font-bold px-2 py-0.5 rounded", o.status === "completed" ? "bg-[#2FB57A]/15 text-[#2FB57A]" : "bg-destructive/15 text-destructive")}>{o.status}</span>
              </div>
            ))}
        </div>
      </div>

      <DonateDialog item={donateItem} payment={donatePayment} auto={!!donations?.auto} label={itemLabel}
        onClose={() => { setDonateItem(null); setDonatePayment(null); }} />

      <Dialog open={!!justBought} onOpenChange={(v) => !v && setJustBought(null)}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader><DialogTitle className="sr-only">{t("purchased")}</DialogTitle></DialogHeader>
          <AnimatePresence>
            {justBought && (
              <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="flex flex-col items-center gap-3 py-4">
                <div className="h-20 w-20 rounded-full gold-btn grid place-items-center pulse-gold"><Check className="h-10 w-10" /></div>
                <div className="text-xs uppercase tracking-[0.3em] text-primary font-bold">{t("purchased")}</div>
                <div className="font-display text-xl">{itemLabel(justBought)}</div>
                {EQUIP_FIELD[justBought.category] ? (
                  <button onClick={() => update.mutate({ data: { [EQUIP_FIELD[justBought.category]!]: justBought.slug } })} disabled={update.isPending}
                    className="gold-btn h-10 px-6 rounded-md font-bold mt-2" data-testid="button-equip-now">{t("equip_now")}</button>
                ) : <button onClick={() => setJustBought(null)} className="h-10 px-6 rounded-md border border-border mt-2">{t("done")}</button>}
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
    </div>
  );
}
