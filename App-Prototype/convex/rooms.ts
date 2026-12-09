import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, MutationCtx, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { getSettingsRow, requireUser } from "./lib";
import { ROOM_KEYS, ROOM_STALE_MS } from "./options";

const roomKey = v.union(v.literal("homework"), v.literal("reading"), v.literal("essay"), v.literal("exam"));

// First name only, or "Someone" when the user turned names off (or never set one)
async function displayName(ctx: MutationCtx, userId: Id<"users">) {
  const user = await ctx.db.get(userId);
  const settings = await getSettingsRow(ctx, userId);
  const first = user?.name?.trim().split(/\s+/)[0]?.slice(0, 20);
  return (settings?.showNameInRooms ?? true) && first ? first : "Someone";
}

async function myRows(ctx: MutationCtx, userId: Id<"users">) {
  return ctx.db
    .query("roomPresence")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
}

// Joins a room. You're only ever in one room, so this leaves any other one first.
export const join = mutation({
  args: { roomKey },
  handler: async (ctx, { roomKey }) => {
    const userId = await requireUser(ctx);
    const now = Date.now();
    for (const row of await myRows(ctx, userId)) await ctx.db.delete(row._id);
    // Clean up people who closed the app without leaving
    for (const key of ROOM_KEYS) {
      const rows = await ctx.db
        .query("roomPresence")
        .withIndex("by_room", (q) => q.eq("roomKey", key))
        .take(200);
      for (const row of rows) if (now - row.lastSeen > ROOM_STALE_MS) await ctx.db.delete(row._id);
    }
    await ctx.db.insert("roomPresence", { userId, roomKey, displayName: await displayName(ctx, userId), joinedAt: now, lastSeen: now });
  },
});

// Sent every 30 seconds while in a room. Also picks up a changed name setting.
// Returns false if the user isn't in a room anymore (for example after a long time offline).
export const heartbeat = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const rows = await myRows(ctx, userId);
    if (rows.length === 0) return false;
    const name = await displayName(ctx, userId);
    for (const row of rows) await ctx.db.patch(row._id, { lastSeen: Date.now(), displayName: name });
    return true;
  },
});

export const leave = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    for (const row of await myRows(ctx, userId)) await ctx.db.delete(row._id);
  },
});

// For the room list: the first letter of each person in each room. lastSeen comes along so the
// app can leave out anyone who stopped checking in, even when nothing else changes.
export const overview = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const out: Record<string, { letter: string; lastSeen: number; me: boolean }[]> = {};
    for (const key of ROOM_KEYS) {
      const rows = await ctx.db
        .query("roomPresence")
        .withIndex("by_room", (q) => q.eq("roomKey", key))
        .take(200);
      out[key] = rows.map((r) => ({ letter: r.displayName.charAt(0).toUpperCase(), lastSeen: r.lastSeen, me: r.userId === userId }));
    }
    return out;
  },
});

// Everyone in one room, oldest first, by first name
export const members = query({
  args: { roomKey },
  handler: async (ctx, { roomKey }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db
      .query("roomPresence")
      .withIndex("by_room", (q) => q.eq("roomKey", roomKey))
      .take(200);
    return rows
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((r) => ({ name: r.displayName, lastSeen: r.lastSeen, me: r.userId === userId }));
  },
});
