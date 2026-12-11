import { Router, type IRouter } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import {
  db,
  playersTable,
  rouletteSpinsTable,
  storeItemsTable,
  templeOfferingsTable,
  weeklyCheckinsTable,
  type PlayerRow,
} from "@workspace/db";
import { BATTLE_PASS_MAX_TIER, BATTLE_PASS_XP_PER_TIER } from "../lib/battle-pass";
import { levelForXp } from "../lib/room-modes";
import { audit, playerIdParam, playerLabel, readReason, requireStaff } from "./admin-tools";

/**
 * Admin › player › Inventory: everything a player owns and has unlocked
 * (cosmetics, equipped items, battle pass, temple, roulette history, level),
 * with admin edits for when something went wrong. Moderators can look; only
 * admins can change anything, always with a reason that goes to the audit log.
 */
const router: IRouter = Router();

/** Item categories a player can own and equip, and the player column that holds the equipped slug. */
const EQUIP_FIELDS = {
  token_skin: "equippedTokenSkin",
  dice_skin: "equippedDiceSkin",
  board_theme: "equippedBoardTheme",
  avatar: "equippedAvatar",
  avatar_frame: "equippedAvatarFrame",
  nickname_effect: "equippedNicknameEffect",
  avatar_effect: "equippedAvatarEffect",
} as const satisfies Record<string, keyof PlayerRow>;
type EquipCategory = keyof typeof EQUIP_FIELDS;

const EQUIP_DEFAULTS: Record<EquipCategory, string> = {
  token_skin: "classic_gold",
  dice_skin: "ivory_classic",
  board_theme: "rentoria_midnight",
  avatar: "none",
  avatar_frame: "none",
  nickname_effect: "none",
  avatar_effect: "none",
};
const OWNABLE = [...Object.keys(EQUIP_FIELDS), "chat_pack"];

const isEquipCategory = (c: string): c is EquipCategory => c in EQUIP_FIELDS;

function templeState(p: PlayerRow) {
  if ((p.templeEffect !== "blessing" && p.templeEffect !== "curse") || !p.templeEffectUntil) return null;
  if (p.templeEffectUntil.getTime() <= Date.now()) return null;
  return { kind: p.templeEffect, until: p.templeEffectUntil.toISOString() };
}

async function inventoryOf(player: PlayerRow) {
  const [catalog, spins, offerings, [lastCheckin]] = await Promise.all([
    db
      .select({ id: storeItemsTable.id, slug: storeItemsTable.slug, category: storeItemsTable.category, name: storeItemsTable.name, rarity: storeItemsTable.rarity, isActive: storeItemsTable.isActive })
      .from(storeItemsTable)
      .where(inArray(storeItemsTable.category, OWNABLE)),
    db
      .select({ id: rouletteSpinsTable.id, costGems: rouletteSpinsTable.costGems, createdAt: rouletteSpinsTable.createdAt, itemName: storeItemsTable.name, itemSlug: storeItemsTable.slug, category: storeItemsTable.category })
      .from(rouletteSpinsTable)
      .innerJoin(storeItemsTable, eq(storeItemsTable.id, rouletteSpinsTable.itemId))
      .where(eq(rouletteSpinsTable.playerId, player.id))
      .orderBy(desc(rouletteSpinsTable.createdAt)),
    db
      .select()
      .from(templeOfferingsTable)
      .where(eq(templeOfferingsTable.playerId, player.id))
      .orderBy(desc(templeOfferingsTable.createdAt))
      .limit(10),
    db
      .select()
      .from(weeklyCheckinsTable)
      .where(eq(weeklyCheckinsTable.playerId, player.id))
      .orderBy(desc(weeklyCheckinsTable.claimedOn))
      .limit(1),
  ]);
  const owned = new Set(player.ownedItemIds ?? []);
  return {
    player: { id: player.id, username: player.username, role: player.role },
    level: player.level,
    xp: player.xp,
    activeTitle: player.activeTitle,
    equipped: Object.fromEntries(Object.entries(EQUIP_FIELDS).map(([cat, field]) => [cat, player[field]])) as Record<EquipCategory, string>,
    owned: catalog.filter((i) => owned.has(i.id)),
    // Shop items that are not cosmetics (VIP, currency...) but sit in the owned list.
    otherOwnedIds: [...owned].filter((id) => !catalog.some((i) => i.id === id)),
    catalog,
    battlePass: {
      tier: player.battlePassTier,
      xp: player.battlePassXp,
      premium: player.battlePassPremium,
      maxTier: BATTLE_PASS_MAX_TIER,
      xpPerTier: BATTLE_PASS_XP_PER_TIER,
    },
    temple: {
      effect: templeState(player),
      offerings: offerings.map((o) => ({ id: o.id, gems: o.gems, outcome: o.outcome, hours: o.hours, createdAt: o.createdAt.toISOString() })),
    },
    roulette: {
      spins: spins.length,
      gemsSpent: spins.reduce((s, x) => s + x.costGems, 0),
      recent: spins.slice(0, 15).map((s) => ({ ...s, createdAt: s.createdAt.toISOString() })),
    },
    lastCheckin: lastCheckin?.claimedOn ?? null,
  };
}

router.get("/admin/players/:playerId/inventory", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = playerIdParam(req);
  const [player] = id ? await db.select().from(playersTable).where(eq(playersTable.id, id)) : [];
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  res.json(await inventoryOf(player));
});

type InventoryChange = {
  grant?: unknown;
  revoke?: unknown;
  equipped?: unknown;
  battlePass?: unknown;
  temple?: unknown;
  xp?: unknown;
  activeTitle?: unknown;
};

const intIn = (v: unknown, min: number, max: number): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const idList = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500) : [];

router.put("/admin/players/:playerId/inventory", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const id = playerIdParam(req);
  const reason = readReason(req.body);
  if (!id || !reason) {
    res.status(400).json({ error: "A reason is required" });
    return;
  }
  const body = (req.body ?? {}) as InventoryChange;
  const grant = idList(body.grant);
  const revoke = idList(body.revoke);

  const result = await db.transaction(async (tx) => {
    const [player] = await tx.select().from(playersTable).where(eq(playersTable.id, id)).for("update");
    if (!player) return { status: 404, error: "Player not found" } as const;
    const touched = [...grant, ...revoke];
    const items = touched.length
      ? await tx.select().from(storeItemsTable).where(inArray(storeItemsTable.id, touched))
      : [];
    const byId = new Map(items.map((i) => [i.id, i]));
    if (touched.some((t) => !byId.has(t) || !OWNABLE.includes(byId.get(t)!.category))) {
      return { status: 400, error: "Only cosmetic items can be granted or taken away" } as const;
    }

    const changes: string[] = [];
    const update: Partial<typeof playersTable.$inferInsert> = {};
    let owned = [...(player.ownedItemIds ?? [])];

    const added = grant.filter((g) => !owned.includes(g));
    if (added.length) {
      owned = [...owned, ...added];
      changes.push(`видано: ${added.map((a) => byId.get(a)!.name).join(", ")}`);
    }
    const removed = revoke.filter((r) => owned.includes(r));
    if (removed.length) {
      owned = owned.filter((o) => !removed.includes(o));
      changes.push(`забрано: ${removed.map((r) => byId.get(r)!.name).join(", ")}`);
      // An item that is taken away cannot stay equipped.
      for (const r of removed) {
        const item = byId.get(r)!;
        if (isEquipCategory(item.category) && player[EQUIP_FIELDS[item.category]] === item.slug) {
          update[EQUIP_FIELDS[item.category]] = EQUIP_DEFAULTS[item.category];
        }
      }
    }
    if (added.length || removed.length) update.ownedItemIds = owned;

    // Equip: a slug the player owns (or the default for that slot).
    if (body.equipped && typeof body.equipped === "object") {
      for (const [cat, slug] of Object.entries(body.equipped as Record<string, unknown>)) {
        if (!isEquipCategory(cat) || typeof slug !== "string") continue;
        if (player[EQUIP_FIELDS[cat]] === slug && update[EQUIP_FIELDS[cat]] === undefined) continue;
        if (slug !== EQUIP_DEFAULTS[cat]) {
          const [item] = await tx.select().from(storeItemsTable).where(eq(storeItemsTable.slug, slug));
          if (!item || item.category !== cat || !owned.includes(item.id)) {
            return { status: 400, error: `The player does not own ${slug}` } as const;
          }
        }
        update[EQUIP_FIELDS[cat]] = slug;
        changes.push(`${cat} → ${slug}`);
      }
    }

    if (body.battlePass && typeof body.battlePass === "object") {
      const bp = body.battlePass as { tier?: unknown; xp?: unknown; premium?: unknown };
      const tier = bp.tier === undefined ? player.battlePassTier : intIn(bp.tier, 1, BATTLE_PASS_MAX_TIER);
      const xp = bp.xp === undefined ? player.battlePassXp : intIn(bp.xp, 0, BATTLE_PASS_XP_PER_TIER - 1);
      if (tier === null || xp === null) return { status: 400, error: `Pass tier must be 1–${BATTLE_PASS_MAX_TIER}, XP 0–${BATTLE_PASS_XP_PER_TIER - 1}` } as const;
      const premium = typeof bp.premium === "boolean" ? bp.premium : player.battlePassPremium;
      if (tier !== player.battlePassTier || xp !== player.battlePassXp || premium !== player.battlePassPremium) {
        Object.assign(update, { battlePassTier: tier, battlePassXp: xp, battlePassPremium: premium });
        changes.push(`пропуск: рівень ${player.battlePassTier}→${tier}, XP ${player.battlePassXp}→${xp}, преміум ${player.battlePassPremium ? "так" : "ні"}→${premium ? "так" : "ні"}`);
      }
    }

    if (body.temple && typeof body.temple === "object") {
      const t = body.temple as { effect?: unknown; hours?: unknown };
      if (t.effect === null || t.effect === "none") {
        if (templeState(player)) {
          Object.assign(update, { templeEffect: null, templeEffectUntil: null });
          changes.push("храм: ефект знято");
        }
      } else if (t.effect === "blessing" || t.effect === "curse") {
        const hours = intIn(t.hours, 1, 24 * 365);
        if (hours === null) return { status: 400, error: "Temple hours must be 1–8760" } as const;
        Object.assign(update, { templeEffect: t.effect, templeEffectUntil: new Date(Date.now() + hours * 3_600_000) });
        changes.push(`храм: ${t.effect === "blessing" ? "благословення" : "прокляття"} на ${hours} год`);
      }
    }

    if (body.xp !== undefined) {
      const xp = intIn(body.xp, 0, 10_000_000);
      if (xp === null) return { status: 400, error: "XP must be 0–10 000 000" } as const;
      if (xp !== player.xp) {
        Object.assign(update, { xp, level: levelForXp(xp) });
        changes.push(`XP ${player.xp}→${xp} (рівень ${player.level}→${levelForXp(xp)})`);
      }
    }

    if (typeof body.activeTitle === "string" && body.activeTitle.trim() && body.activeTitle.trim() !== player.activeTitle) {
      const title = body.activeTitle.trim().slice(0, 40);
      update.activeTitle = title;
      changes.push(`титул → ${title}`);
    }

    if (!changes.length) return { status: 200, player, changes } as const;
    const [updated] = await tx.update(playersTable).set(update).where(eq(playersTable.id, id)).returning();
    return { status: 200, player: updated!, changes } as const;
  });

  if ("error" in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  if (result.changes.length) {
    await audit(actor, "edit_inventory", "player", playerLabel(result.player), `${result.changes.join("; ")} — ${reason}`);
  }
  res.json(await inventoryOf(result.player));
});

export default router;
