// Study rooms. You start one and your friends can join. Every room runs on the same clock
// (see roomClock in the app), so the backend only keeps track of who is in which room.
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";
import { blockRow, firstName, friendRow, friendsOf, requireUser } from "./lib";
import { INVITE_MS, ROOM_STALE_MS } from "./options";

type UserId = Id<"users">;

const roomName = v.union(v.literal("homework"), v.literal("reading"), v.literal("essay"), v.literal("exam"));

const isHere = (m: Doc<"roomMembers">) => Date.now() - m.lastSeen < ROOM_STALE_MS;

// Only the host and the host's friends. Blocking someone also ends the friendship, so this covers blocks.
const canJoin = async (ctx: QueryCtx, userId: UserId, room: Doc<"rooms">) =>
  room.hostId === userId || !!(await friendRow(ctx, userId, room.hostId));

// Everyone in a room right now, oldest first, leaving out anyone `viewer` blocked or was blocked by
async function peopleIn(ctx: QueryCtx, roomId: Id<"rooms">, viewer: UserId) {
  const rows = await ctx.db.query("roomMembers").withIndex("by_room", (q) => q.eq("roomId", roomId)).take(100);
  const out = [];
  for (const m of rows.filter(isHere).sort((a, b) => a.joinedAt - b.joinedAt)) {
    const me = m.userId === viewer;
    if (!me && ((await blockRow(ctx, viewer, m.userId)) || (await blockRow(ctx, m.userId, viewer)))) continue;
    out.push({ name: await firstName(ctx, m.userId), lastSeen: m.lastSeen, me });
  }
  return out;
}

const myRows = (ctx: QueryCtx, userId: UserId) =>
  ctx.db.query("roomMembers").withIndex("by_user", (q) => q.eq("userId", userId)).collect();

// Deletes a room once nobody is in it, with its invites
async function endIfEmpty(ctx: MutationCtx, roomId: Id<"rooms">) {
  const members = await ctx.db.query("roomMembers").withIndex("by_room", (q) => q.eq("roomId", roomId)).collect();
  if (members.some(isHere)) return;
  const invites = await ctx.db.query("roomInvites").withIndex("by_room_to", (q) => q.eq("roomId", roomId)).collect();
  for (const row of [...members, ...invites]) await ctx.db.delete(row._id);
  if (await ctx.db.get(roomId)) await ctx.db.delete(roomId);
}

async function leaveAll(ctx: MutationCtx, userId: UserId, except?: Id<"rooms">) {
  for (const row of await myRows(ctx, userId)) {
    if (row.roomId === except) continue;
    await ctx.db.delete(row._id);
    await endIfEmpty(ctx, row.roomId);
  }
}

async function sendInvites(ctx: MutationCtx, room: Doc<"rooms">, friendIds: UserId[]) {
  for (const toId of new Set(friendIds)) {
    if (!(await friendRow(ctx, room.hostId, toId))) continue;
    const sent = await ctx.db
      .query("roomInvites")
      .withIndex("by_room_to", (q) => q.eq("roomId", room._id).eq("toId", toId))
      .first();
    if (!sent) await ctx.db.insert("roomInvites", { roomId: room._id, fromId: room.hostId, toId, at: Date.now(), dismissed: false });
  }
}

// ---- Used by friends.ts and focus.ts ----

// Two people stopped being friends: each one leaves any room the other started
export async function leaveEachOther(ctx: MutationCtx, a: UserId, b: UserId) {
  for (const [userId, hostId] of [[a, b], [b, a]]) {
    for (const row of await myRows(ctx, userId)) {
      const room = await ctx.db.get(row.roomId);
      if (room?.hostId !== hostId) continue;
      await ctx.db.delete(row._id);
      await endIfEmpty(ctx, row.roomId);
    }
  }
}

// The room a friend is in, if you could join it too: { name, lastSeen }
export async function currentRoom(ctx: QueryCtx, viewer: UserId, friendId: UserId) {
  const row = (await myRows(ctx, friendId)).find(isHere);
  const room = row && (await ctx.db.get(row.roomId));
  return row && room && (await canJoin(ctx, viewer, room)) ? { name: room.name, lastSeen: row.lastSeen } : null;
}

// Is a friend in the same room right now?
export async function withFriend(ctx: QueryCtx, userId: UserId) {
  for (const mine of await myRows(ctx, userId)) {
    const others = await ctx.db.query("roomMembers").withIndex("by_room", (q) => q.eq("roomId", mine.roomId)).take(100);
    for (const m of others) if (m.userId !== userId && isHere(m) && (await friendRow(ctx, userId, m.userId))) return true;
  }
  return false;
}

// ---- Going in and out ----

// Starts a room and puts you in it. You're only ever in one room, so this leaves any other.
export const start = mutation({
  args: { name: roomName, invite: v.array(v.id("users")) },
  handler: async (ctx, { name, invite }) => {
    const userId = await requireUser(ctx);
    await leaveAll(ctx, userId);
    // Clean up rooms that were left by closing the app
    const old = await ctx.db.query("rooms").withIndex("by_host", (q) => q.eq("hostId", userId)).collect();
    for (const room of old) await endIfEmpty(ctx, room._id);
    const now = Date.now();
    const roomId = await ctx.db.insert("rooms", { hostId: userId, name, createdAt: now });
    await ctx.db.insert("roomMembers", { roomId, userId, joinedAt: now, lastSeen: now });
    await sendInvites(ctx, (await ctx.db.get(roomId)) as Doc<"rooms">, invite);
    return { roomId };
  },
});

// Joins a friend's room (or goes back into your own). Says "ended" when it's over or not yours to join.
export const join = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const userId = await requireUser(ctx);
    const room = await ctx.db.get(roomId);
    if (!room || !(await canJoin(ctx, userId, room))) return { result: "ended" as const };
    const members = await ctx.db.query("roomMembers").withIndex("by_room", (q) => q.eq("roomId", roomId)).collect();
    if (!members.some(isHere)) return { result: "ended" as const };
    await leaveAll(ctx, userId, roomId);
    const now = Date.now();
    const mine = members.find((m) => m.userId === userId);
    if (mine) await ctx.db.patch(mine._id, { lastSeen: now });
    else await ctx.db.insert("roomMembers", { roomId, userId, joinedAt: now, lastSeen: now });
    return { result: "joined" as const };
  },
});

// Called every 30 seconds while someone is in a room. Returns false when they aren't in one
// anymore (for example after the host removed them as a friend).
export const heartbeat = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const rows = await myRows(ctx, userId);
    for (const row of rows) await ctx.db.patch(row._id, { lastSeen: Date.now() });
    return rows.length > 0;
  },
});

export const leave = mutation({
  args: {},
  handler: async (ctx) => {
    await leaveAll(ctx, await requireUser(ctx));
  },
});

// ---- Looking at rooms ----

// Rooms you can join: yours and your friends', with someone in them
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const hosts = [userId, ...(await friendsOf(ctx, userId)).map((f) => f.friendId)];
    const out = [];
    for (const hostId of hosts) {
      const rooms = await ctx.db.query("rooms").withIndex("by_host", (q) => q.eq("hostId", hostId)).order("desc").take(5);
      for (const room of rooms) {
        const people = await peopleIn(ctx, room._id, userId);
        if (people.length) out.push({ id: room._id, name: room.name, host: await firstName(ctx, hostId), mine: hostId === userId, people });
      }
    }
    return out;
  },
});

// The room you're in: who started it, who's here, and who has been invited (only the host sees that)
export const room = query({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const room = await ctx.db.get(roomId);
    if (!room || !(await canJoin(ctx, userId, room))) return null;
    const mine = room.hostId === userId;
    const invites = mine ? await ctx.db.query("roomInvites").withIndex("by_room_to", (q) => q.eq("roomId", roomId)).collect() : [];
    return { host: await firstName(ctx, room.hostId), mine, people: await peopleIn(ctx, roomId, userId), invited: invites.map((i) => i.toId) };
  },
});

// ---- Invites ----

export const invite = mutation({
  args: { roomId: v.id("rooms"), friendIds: v.array(v.id("users")) },
  handler: async (ctx, { roomId, friendIds }) => {
    const userId = await requireUser(ctx);
    const room = await ctx.db.get(roomId);
    if (room?.hostId === userId) await sendInvites(ctx, room, friendIds);
  },
});

// Invites for rooms that are still going, newest first
export const invites = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db.query("roomInvites").withIndex("by_to", (q) => q.eq("toId", userId)).order("desc").take(20);
    const out = [];
    for (const row of rows) {
      if (row.dismissed || Date.now() - row.at > INVITE_MS) continue;
      const room = await ctx.db.get(row.roomId);
      if (!room || !(await canJoin(ctx, userId, room))) continue;
      const people = await peopleIn(ctx, room._id, userId);
      if (!people.length || people.some((p) => p.me)) continue;
      out.push({ id: row._id, roomId: room._id, name: room.name, from: await firstName(ctx, row.fromId), lastSeen: Math.max(...people.map((p) => p.lastSeen)) });
    }
    return out;
  },
});

export const dismissInvite = mutation({
  args: { inviteId: v.id("roomInvites") },
  handler: async (ctx, { inviteId }) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(inviteId);
    if (row?.toId === userId) await ctx.db.patch(inviteId, { dismissed: true });
  },
});

// Phones that haven't updated yet still ask for this. An empty list keeps them from breaking.
export const overview = query({ args: {}, handler: async () => ({}) });
