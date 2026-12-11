import { and, asc, count, desc, eq, gte, ilike, inArray, or, sum } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  clanAwardsTable,
  clanInvitesTable,
  clanMatchResultsTable,
  clanMembershipsTable,
  clansTable,
  db,
  playersTable,
  storeItemsTable,
  type StoredRoomState,
} from "@workspace/db";
import {
  CreateClanBody,
  CreateClanResponse,
  DisbandClanParams,
  DisbandClanResponse,
  GetClanTournamentResponse,
  GetMyClanResponse,
  InviteToClanBody,
  InviteToClanParams,
  InviteToClanResponse,
  JoinClanParams,
  JoinClanResponse,
  LeaveClanResponse,
  ListClanInvitesResponse,
  ListClansQueryParams,
  ListClansResponse,
  RemoveClanMemberParams,
  RemoveClanMemberResponse,
  RespondToClanInviteBody,
  RespondToClanInviteParams,
  RespondToClanInviteResponse,
  UpdateClanMemberRoleBody,
  UpdateClanMemberRoleParams,
  UpdateClanMemberRoleResponse,
} from "@workspace/api-zod";
import { getActivePlayer } from "../lib/session";
import { getKyivWeek, shiftCalendarDate } from "../lib/weekly-checkin";

const router: IRouter = Router();
const MAX_CLAN_MEMBERS = 25;
const CLAN_PRIZES = [
  { place: 1, slug: "clan_champion_frame" },
  { place: 2, slug: "clan_runnerup_frame" },
  { place: 3, slug: "clan_third_frame" },
] as const;

function dbErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const value = error as { code?: string; cause?: { code?: string } };
  return value.code ?? value.cause?.code;
}

async function getClanHome(playerId: number) {
  const [membership] = await db
    .select({ clanId: clanMembershipsTable.clanId, role: clanMembershipsTable.role })
    .from(clanMembershipsTable)
    .where(eq(clanMembershipsTable.playerId, playerId));

  let clan: {
    id: number;
    name: string;
    tag: string;
    description: string;
    memberCount: number;
    createdAt: string;
    myRole: "leader" | "officer" | "member";
  } | null = null;
  let members: { playerId: number; username: string; role: "leader" | "officer" | "member"; joinedAt: string }[] = [];

  if (membership) {
    const [row] = await db.select().from(clansTable).where(eq(clansTable.id, membership.clanId));
    if (row) {
      const rows = await db
        .select({
          playerId: playersTable.id,
          username: playersTable.username,
          role: clanMembershipsTable.role,
          joinedAt: clanMembershipsTable.joinedAt,
        })
        .from(clanMembershipsTable)
        .innerJoin(playersTable, eq(playersTable.id, clanMembershipsTable.playerId))
        .where(eq(clanMembershipsTable.clanId, row.id))
        .orderBy(asc(clanMembershipsTable.joinedAt));
      members = rows.map((member) => ({
        playerId: member.playerId,
        username: member.username,
        role: member.role as "leader" | "officer" | "member",
        joinedAt: member.joinedAt.toISOString(),
      }));
      clan = {
        id: row.id,
        name: row.name,
        tag: row.tag,
        description: row.description,
        memberCount: rows.length,
        createdAt: row.createdAt.toISOString(),
        myRole: membership.role as "leader" | "officer" | "member",
      };
    }
  }

  const invites = await db
    .select({
      id: clanInvitesTable.id,
      clanId: clansTable.id,
      clanName: clansTable.name,
      clanTag: clansTable.tag,
      inviterUsername: playersTable.username,
      createdAt: clanInvitesTable.createdAt,
    })
    .from(clanInvitesTable)
    .innerJoin(clansTable, eq(clansTable.id, clanInvitesTable.clanId))
    .innerJoin(playersTable, eq(playersTable.id, clanInvitesTable.inviterId))
    .where(and(
      eq(clanInvitesTable.inviteePlayerId, playerId),
      eq(clanInvitesTable.status, "pending"),
    ))
    .orderBy(desc(clanInvitesTable.createdAt));

  return {
    clan,
    members,
    invites: invites.map((invite) => ({
      id: invite.id,
      clanId: invite.clanId,
      clanName: invite.clanName,
      clanTag: invite.clanTag,
      inviterUsername: invite.inviterUsername,
      createdAt: invite.createdAt.toISOString(),
    })),
  };
}

async function requireClanRole(playerId: number, clanId: number, roles: string[]) {
  const [membership] = await db
    .select()
    .from(clanMembershipsTable)
    .where(and(
      eq(clanMembershipsTable.playerId, playerId),
      eq(clanMembershipsTable.clanId, clanId),
    ));
  return membership && roles.includes(membership.role) ? membership : undefined;
}

async function settleClanWeek(weekStart: string): Promise<void> {
  const totals = await db
    .select({ clanId: clanMatchResultsTable.clanId, points: sum(clanMatchResultsTable.points) })
    .from(clanMatchResultsTable)
    .where(eq(clanMatchResultsTable.weekStart, weekStart))
    .groupBy(clanMatchResultsTable.clanId)
    .orderBy(desc(sum(clanMatchResultsTable.points)), asc(clanMatchResultsTable.clanId));
  const ranked = totals
    .map((row) => ({ clanId: row.clanId, points: Number(row.points ?? 0) }))
    .filter((row) => row.points > 0)
    .slice(0, CLAN_PRIZES.length);

  for (const row of ranked) {
    const prize = CLAN_PRIZES.find((candidate) => candidate.place === ranked.indexOf(row) + 1);
    if (!prize) continue;
    const [item] = await db.select().from(storeItemsTable).where(eq(storeItemsTable.slug, prize.slug));
    if (!item) continue;
    await db.transaction(async (tx) => {
      const [award] = await tx
        .insert(clanAwardsTable)
        .values({ clanId: row.clanId, weekStart, place: prize.place, itemId: item.id })
        .onConflictDoNothing()
        .returning({ id: clanAwardsTable.id });
      if (!award) return;

      const contributors = await tx
        .selectDistinct({ playerId: clanMatchResultsTable.playerId })
        .from(clanMatchResultsTable)
        .where(and(
          eq(clanMatchResultsTable.clanId, row.clanId),
          eq(clanMatchResultsTable.weekStart, weekStart),
        ));
      for (const contributor of contributors) {
        const [profile] = await tx
          .select()
          .from(playersTable)
          .where(eq(playersTable.id, contributor.playerId))
          .for("update");
        if (!profile || profile.ownedItemIds.includes(item.id)) continue;
        await tx
          .update(playersTable)
          .set({ ownedItemIds: [...profile.ownedItemIds, item.id] })
          .where(eq(playersTable.id, profile.id));
      }
    });
  }
}

export async function recordClanMatchResults(state: StoredRoomState, roomId: number): Promise<void> {
  const participants = state.players.filter((player) => player.playerId !== null);
  if (participants.length < 2) return;
  const playerIds = participants.map((player) => player.playerId!).filter((id) => Number.isInteger(id));
  const memberships = await db
    .select({ clanId: clanMembershipsTable.clanId, playerId: clanMembershipsTable.playerId })
    .from(clanMembershipsTable)
    .where(inArray(clanMembershipsTable.playerId, playerIds));
  if (!memberships.length) return;

  const weekStart = getKyivWeek().weekStartDate;
  const pointsByPlayer = new Map(participants.map((player) => [
    player.playerId!,
    player.id === state.winnerGamePlayerId ? 10 : 2,
  ]));
  await db.insert(clanMatchResultsTable).values(
    memberships.flatMap((membership) => {
      const points = pointsByPlayer.get(membership.playerId);
      return points === undefined ? [] : [{
        clanId: membership.clanId,
        playerId: membership.playerId,
        roomId,
        weekStart,
        points,
      }];
    }),
  ).onConflictDoNothing();
}

router.get("/clans", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const parsed = ListClansQueryParams.safeParse(req.query);
  const query = parsed.success ? String(parsed.data.query ?? "").trim() : "";
  const rows = await db
    .select({
      id: clansTable.id,
      name: clansTable.name,
      tag: clansTable.tag,
      description: clansTable.description,
      memberCount: count(clanMembershipsTable.id),
    })
    .from(clansTable)
    .leftJoin(clanMembershipsTable, eq(clanMembershipsTable.clanId, clansTable.id))
    .where(query ? or(ilike(clansTable.name, `%${query}%`), ilike(clansTable.tag, `%${query}%`)) : undefined)
    .groupBy(clansTable.id)
    .orderBy(desc(count(clanMembershipsTable.id)), asc(clansTable.name))
    .limit(50);
  const [myMembership] = await db
    .select({ clanId: clanMembershipsTable.clanId })
    .from(clanMembershipsTable)
    .where(eq(clanMembershipsTable.playerId, player.id));
  res.json(ListClansResponse.parse({
    clans: rows.map((row) => ({
      ...row,
      memberCount: Number(row.memberCount),
      isMember: row.id === myMembership?.clanId,
    })),
  }));
});

router.get("/clans/me", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  res.json(GetMyClanResponse.parse(await getClanHome(player.id)));
});

router.get("/clans/invites", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const home = await getClanHome(player.id);
  res.json(ListClanInvitesResponse.parse(home.invites));
});

router.get("/clans/tournament", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);
  const week = getKyivWeek();
  const previousWeekStart = shiftCalendarDate(week.weekStartDate, -7);
  await settleClanWeek(previousWeekStart);

  const clans = await db
    .select({
      id: clansTable.id,
      name: clansTable.name,
      tag: clansTable.tag,
      memberCount: count(clanMembershipsTable.id),
    })
    .from(clansTable)
    .leftJoin(clanMembershipsTable, eq(clanMembershipsTable.clanId, clansTable.id))
    .groupBy(clansTable.id);
  const totals = await db
    .select({ clanId: clanMatchResultsTable.clanId, points: sum(clanMatchResultsTable.points) })
    .from(clanMatchResultsTable)
    .where(eq(clanMatchResultsTable.weekStart, week.weekStartDate))
    .groupBy(clanMatchResultsTable.clanId);
  const totalByClan = new Map(totals.map((row) => [row.clanId, Number(row.points ?? 0)]));
  const standings = clans
    .map((clan) => ({
      clanId: clan.id,
      name: clan.name,
      tag: clan.tag,
      memberCount: Number(clan.memberCount),
      points: totalByClan.get(clan.id) ?? 0,
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .map((clan, index) => ({ ...clan, place: index + 1 }));

  const awards = await db
    .select({
      clanId: clanAwardsTable.clanId,
      clanName: clansTable.name,
      weekStartDate: clanAwardsTable.weekStart,
      place: clanAwardsTable.place,
      itemName: storeItemsTable.name,
    })
    .from(clanAwardsTable)
    .innerJoin(clansTable, eq(clansTable.id, clanAwardsTable.clanId))
    .innerJoin(storeItemsTable, eq(storeItemsTable.id, clanAwardsTable.itemId))
    .where(eq(clanAwardsTable.weekStart, previousWeekStart))
    .orderBy(asc(clanAwardsTable.place));

  res.json(GetClanTournamentResponse.parse({
    weekStartDate: week.weekStartDate,
    weekEndDate: week.weekEndDate,
    standings,
    previousWeekAwards: awards,
  }));
});

router.post("/clans", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const parsed = CreateClanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const name = parsed.data.name.trim();
  const tag = parsed.data.tag.trim().toUpperCase();
  const description = parsed.data.description.trim();
  if (name.length < 3 || name.length > 24 || !/^[A-Z0-9]{2,5}$/.test(tag)) {
    res.status(400).json({ error: "Clan name or tag is invalid" });
    return;
  }
  try {
    await db.transaction(async (tx) => {
      await tx.select({ id: playersTable.id }).from(playersTable).where(eq(playersTable.id, player.id)).for("update");
      const [membership] = await tx
        .select({ id: clanMembershipsTable.id })
        .from(clanMembershipsTable)
        .where(eq(clanMembershipsTable.playerId, player.id))
        .for("update");
      if (membership) throw Object.assign(new Error("Already in a clan"), { status: 409 });
      const [clan] = await tx
        .insert(clansTable)
        .values({ name, tag, description, createdBy: player.id })
        .returning({ id: clansTable.id });
      await tx.insert(clanMembershipsTable).values({ clanId: clan.id, playerId: player.id, role: "leader" });
    });
    res.status(201).json(CreateClanResponse.parse(await getClanHome(player.id)));
  } catch (error) {
    if (dbErrorCode(error) === "23505") {
      res.status(409).json({ error: "Clan tag is already in use or player already belongs to a clan" });
      return;
    }
    const status = (error as { status?: number }).status;
    if (status === 409) {
      res.status(409).json({ error: "You already belong to a clan" });
      return;
    }
    throw error;
  }
});

router.post("/clans/:clanId/join", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = JoinClanParams.safeParse({ clanId: Number(req.params.clanId) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const result = await db.transaction(async (tx) => {
    const [clan] = await tx.select().from(clansTable).where(eq(clansTable.id, params.data.clanId)).for("update");
    if (!clan) return { ok: false as const, error: "Clan not found", status: 404 };
    await tx.select({ id: playersTable.id }).from(playersTable).where(eq(playersTable.id, player.id)).for("update");
    const [existing] = await tx.select().from(clanMembershipsTable).where(eq(clanMembershipsTable.playerId, player.id));
    if (existing) return { ok: false as const, error: "You already belong to a clan", status: 409 };
    const [{ value }] = await tx
      .select({ value: count() })
      .from(clanMembershipsTable)
      .where(eq(clanMembershipsTable.clanId, clan.id));
    if (value >= MAX_CLAN_MEMBERS) return { ok: false as const, error: "Clan is full", status: 409 };
    await tx.insert(clanMembershipsTable).values({ clanId: clan.id, playerId: player.id, role: "member" });
    return { ok: true as const };
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(JoinClanResponse.parse(await getClanHome(player.id)));
});

router.post("/clans/leave", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const [membership] = await db.select().from(clanMembershipsTable).where(eq(clanMembershipsTable.playerId, player.id));
  if (!membership) {
    res.status(400).json({ error: "You are not in a clan" });
    return;
  }
  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(clanMembershipsTable)
    .where(eq(clanMembershipsTable.clanId, membership.clanId));
  if (membership.role === "leader" && memberCount > 1) {
    res.status(409).json({ error: "The leader must disband the clan before leaving" });
    return;
  }
  await db.transaction(async (tx) => {
    if (membership.role === "leader") await tx.delete(clansTable).where(eq(clansTable.id, membership.clanId));
    else await tx.delete(clanMembershipsTable).where(eq(clanMembershipsTable.playerId, player.id));
  });
  res.json(LeaveClanResponse.parse(await getClanHome(player.id)));
});

router.post("/clans/:clanId/invites", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = InviteToClanParams.safeParse({ clanId: Number(req.params.clanId) });
  const parsed = InviteToClanBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid clan invitation" });
    return;
  }
  const [membership] = await db
    .select()
    .from(clanMembershipsTable)
    .where(and(eq(clanMembershipsTable.clanId, params.data.clanId), eq(clanMembershipsTable.playerId, player.id)));
  if (!membership || !["leader", "officer"].includes(membership.role)) {
    res.status(403).json({ error: "Only clan leaders and officers can invite players" });
    return;
  }
  const [target] = await db.select().from(playersTable).where(eq(playersTable.username, parsed.data.username.trim()));
  if (!target || target.id === player.id) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  const result = await db.transaction(async (tx) => {
    const [clan] = await tx.select().from(clansTable).where(eq(clansTable.id, params.data.clanId)).for("update");
    if (!clan) return { ok: false as const, error: "Clan not found", status: 404 };
    await tx.select({ id: playersTable.id }).from(playersTable).where(eq(playersTable.id, target.id)).for("update");
    const [{ value }] = await tx
      .select({ value: count() })
      .from(clanMembershipsTable)
      .where(eq(clanMembershipsTable.clanId, clan.id));
    if (value >= MAX_CLAN_MEMBERS) return { ok: false as const, error: "Clan is full", status: 409 };
    const [targetMembership] = await tx
      .select()
      .from(clanMembershipsTable)
      .where(eq(clanMembershipsTable.playerId, target.id));
    if (targetMembership) return { ok: false as const, error: "Player already belongs to a clan", status: 409 };
    const [invite] = await tx
      .insert(clanInvitesTable)
      .values({ clanId: clan.id, inviterId: player.id, inviteePlayerId: target.id, status: "pending" })
      .onConflictDoUpdate({
        target: [clanInvitesTable.clanId, clanInvitesTable.inviteePlayerId],
        set: { inviterId: player.id, status: "pending", createdAt: new Date() },
      })
      .returning();
    if (!invite) return { ok: false as const, error: "Could not create invitation", status: 500 };
    return { ok: true as const, invite, clan };
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json(InviteToClanResponse.parse({
    id: result.invite.id,
    clanId: result.clan.id,
    clanName: result.clan.name,
    clanTag: result.clan.tag,
    inviterUsername: player.username,
    createdAt: result.invite.createdAt.toISOString(),
  }));
});

router.post("/clans/invites/:inviteId/respond", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = RespondToClanInviteParams.safeParse({ inviteId: Number(req.params.inviteId) });
  const parsed = RespondToClanInviteBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid invitation response" });
    return;
  }
  const result = await db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(clanInvitesTable)
      .where(and(
        eq(clanInvitesTable.id, params.data.inviteId),
        eq(clanInvitesTable.inviteePlayerId, player.id),
        eq(clanInvitesTable.status, "pending"),
      ))
      .for("update");
    if (!invite) return { ok: false as const, error: "Invitation not found", status: 404 };
    if (parsed.data.accept) {
      const [clan] = await tx.select().from(clansTable).where(eq(clansTable.id, invite.clanId)).for("update");
      if (!clan) return { ok: false as const, error: "Clan no longer exists", status: 404 };
      await tx.select({ id: playersTable.id }).from(playersTable).where(eq(playersTable.id, player.id)).for("update");
      const [existing] = await tx.select().from(clanMembershipsTable).where(eq(clanMembershipsTable.playerId, player.id));
      if (existing) return { ok: false as const, error: "You already belong to a clan", status: 409 };
      const [{ value }] = await tx
        .select({ value: count() })
        .from(clanMembershipsTable)
        .where(eq(clanMembershipsTable.clanId, invite.clanId));
      if (value >= MAX_CLAN_MEMBERS) return { ok: false as const, error: "Clan is full", status: 409 };
      await tx.insert(clanMembershipsTable).values({ clanId: invite.clanId, playerId: player.id, role: "member" });
      await tx
        .update(clanInvitesTable)
        .set({ status: "declined" })
        .where(and(
          eq(clanInvitesTable.inviteePlayerId, player.id),
          eq(clanInvitesTable.status, "pending"),
        ));
      await tx.update(clanInvitesTable).set({ status: "accepted" }).where(eq(clanInvitesTable.id, invite.id));
    } else {
      await tx.update(clanInvitesTable).set({ status: "declined" }).where(eq(clanInvitesTable.id, invite.id));
    }
    return { ok: true as const };
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(RespondToClanInviteResponse.parse(await getClanHome(player.id)));
});

router.patch("/clans/:clanId/members/:playerId/role", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = UpdateClanMemberRoleParams.safeParse({
    clanId: Number(req.params.clanId),
    playerId: Number(req.params.playerId),
  });
  const parsed = UpdateClanMemberRoleBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid role update" });
    return;
  }
  const leader = await requireClanRole(player.id, params.data.clanId, ["leader"]);
  if (!leader || params.data.playerId === player.id) {
    res.status(403).json({ error: "Only the leader can change another member's role" });
    return;
  }
  const [target] = await db
    .update(clanMembershipsTable)
    .set({ role: parsed.data.role })
    .where(and(
      eq(clanMembershipsTable.clanId, params.data.clanId),
      eq(clanMembershipsTable.playerId, params.data.playerId),
    ))
    .returning({ id: clanMembershipsTable.id });
  if (!target) {
    res.status(404).json({ error: "Clan member not found" });
    return;
  }
  res.json(UpdateClanMemberRoleResponse.parse(await getClanHome(player.id)));
});

router.delete("/clans/:clanId/members/:playerId", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = RemoveClanMemberParams.safeParse({
    clanId: Number(req.params.clanId),
    playerId: Number(req.params.playerId),
  });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const leader = await requireClanRole(player.id, params.data.clanId, ["leader"]);
  if (!leader || params.data.playerId === player.id) {
    res.status(403).json({ error: "Only the leader can remove another member" });
    return;
  }
  await db.delete(clanMembershipsTable).where(and(
    eq(clanMembershipsTable.clanId, params.data.clanId),
    eq(clanMembershipsTable.playerId, params.data.playerId),
  ));
  res.json(RemoveClanMemberResponse.parse(await getClanHome(player.id)));
});

router.delete("/clans/:clanId", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = DisbandClanParams.safeParse({ clanId: Number(req.params.clanId) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const leader = await requireClanRole(player.id, params.data.clanId, ["leader"]);
  if (!leader) {
    res.status(403).json({ error: "Only the clan leader can disband it" });
    return;
  }
  await db.delete(clansTable).where(eq(clansTable.id, params.data.clanId));
  res.json(DisbandClanResponse.parse(await getClanHome(player.id)));
});

export default router;
