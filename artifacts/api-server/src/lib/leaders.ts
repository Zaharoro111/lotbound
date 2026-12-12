import { storeItemsTable, db } from "@workspace/db";
import { LEADERS } from "./leaders-data";

/**
 * Leader avatars ("Pocket Summit" wheel): photos of heads of state and
 * government of every country from 1988 to today, from Wikimedia Commons under free licenses.
 * They come only from the leader wheel. Authors: /leaders/credits.html.
 */
export const LEADER_PREFIX = "avatar_leader_";
export const isLeaderSlug = (slug: string) => slug.startsWith(LEADER_PREFIX);

export async function seedLeaderAvatars(): Promise<void> {
  const rows = LEADERS.map(([qid, name, iso, current]) => ({
    slug: `${LEADER_PREFIX}${qid.toLowerCase()}`,
    category: "avatar",
    name,
    description: `Фото лидера (${iso}) с Wikimedia Commons, свободная лицензия.`,
    priceGems: 0,
    rarity: current ? "epic" : "rare",
    isActive: true,
    isRoulettePrize: false,
    isVipExclusive: false,
    badgeText: "ЛИДЕР",
    balanceNote: "Косметический аватар профиля, без игрового преимущества",
  }));
  for (let i = 0; i < rows.length; i += 500) {
    await db.insert(storeItemsTable).values(rows.slice(i, i + 500)).onConflictDoNothing({ target: storeItemsTable.slug });
  }
}
