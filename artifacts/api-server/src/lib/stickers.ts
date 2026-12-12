/**
 * Chat sticker packs. Free packs are open to everyone; premium packs are
 * store items (category "chat_pack") the player must own. The pictures live
 * in the site (components/stickers.tsx) under the same ids.
 */
export interface StickerPack {
  id: string;
  /** Store item slug that unlocks the pack; null = free for everyone. */
  storeSlug: string | null;
  stickers: string[];
}

const EMOTIONS = ["hi", "lol", "love", "cool", "think", "shock", "cry", "angry"] as const;
const pack = (id: string, storeSlug: string | null, extra: string[] = []): StickerPack => ({
  id,
  storeSlug,
  stickers: [...EMOTIONS, ...extra].map((e) => `${id}.${e}`),
});

export const STICKER_PACKS: StickerPack[] = [
  pack("coin", null, ["gg", "money"]),
  pack("dice", null, ["double", "luck"]),
  pack("shark", "chat_pack_tycoon", ["deal", "mine"]),
  pack("cat", "sticker_pack_cats", ["rich", "sleep"]),
  pack("piggy", "sticker_pack_bankrupt", ["broke", "tax"]),
  pack("crown", "sticker_pack_vip", ["boss", "party"]),
];

const BY_ID = new Map(STICKER_PACKS.flatMap((p) => p.stickers.map((s) => [s, p] as const)));

export const stickerPackOf = (stickerId: string) => BY_ID.get(stickerId) ?? null;

/** Premium packs sold in the store (added at startup if missing). */
export const PREMIUM_STICKER_ITEMS = [
  { slug: "sticker_pack_cats", name: "Стикеры «Котики-магнаты»", description: "10 стикеров для общего чата: коты в костюмах, которые скупают улицы.", priceGems: 250, rarity: "rare", badgeText: "СТИКЕРЫ" },
  { slug: "sticker_pack_bankrupt", name: "Стикеры «Банкрот-шоу»", description: "10 стикеров для общего чата про налоги, долги и пустую копилку.", priceGems: 250, rarity: "rare", badgeText: "СТИКЕРЫ" },
  { slug: "sticker_pack_vip", name: "Стикеры «Золотая корона»", description: "10 золотых стикеров для общего чата: для тех, кто правит полем.", priceGems: 450, rarity: "epic", badgeText: "ПРЕМИУМ" },
];
