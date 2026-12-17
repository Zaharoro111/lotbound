import { sql } from "drizzle-orm";
import { storeItemsTable, db } from "@workspace/db";
import { LEADERS } from "./leaders-data";

/**
 * Leader avatars ("Pocket Summit" wheel): photos of heads of state and
 * government of every country from 1988 to today, from Wikimedia Commons under free licenses.
 * They come only from the leader wheel. Authors: /leaders/credits.html.
 */
export const LEADER_PREFIX = "avatar_leader_";
export const isLeaderSlug = (slug: string) => slug.startsWith(LEADER_PREFIX);

/** Leaders taken out of the game for good: off the wheel, out of every inventory, unequipped. */
const RETIRED_LEADER_SLUGS = [`${LEADER_PREFIX}q7747`];

export async function retireLeaderAvatars(): Promise<void> {
  for (const slug of RETIRED_LEADER_SLUGS) {
    await db.execute(sql`
      WITH item AS (UPDATE store_items SET is_active = false WHERE slug = ${slug} RETURNING id)
      UPDATE players SET
        owned_item_ids = array_remove(owned_item_ids, (SELECT id FROM item)),
        equipped_avatar = CASE WHEN equipped_avatar = ${slug} THEN 'none' ELSE equipped_avatar END
      WHERE (SELECT id FROM item) = ANY(owned_item_ids) OR equipped_avatar = ${slug}`);
  }
}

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
