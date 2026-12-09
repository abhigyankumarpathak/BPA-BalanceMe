// Friends: added only with a private code, and only when the other person says yes.
// Nothing here ever returns an email, mood, note or screen time.
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { blockRow, checkBadges, checkDate, firstName, friendRow, friendsOf, getProgressRow, getSettingsRow, requireUser, setupProgress } from "./lib";
import { currentRoom, leaveEachOther } from "./rooms";
import { cleanCode, CODE_LENGTH, CODE_LETTERS, CIRCLE_MIN_FRIENDS, MAX_CODE_TRIES, MAX_FRIENDS, MAX_REQUESTS_A_DAY, mondayOf, requestExpired, shiftDate } from "./options";

type UserId = Id<"users">;

const codeRow = (ctx: QueryCtx, userId: UserId) =>
  ctx.db.query("friendCodes").withIndex("by_user", (q) => q.eq("userId", userId)).first();

const requestRow = (ctx: QueryCtx, fromId: UserId, toId: UserId) =>
  ctx.db.query("friendRequests").withIndex("by_pair", (q) => q.eq("fromId", fromId).eq("toId", toId)).first();

// A code nobody else has
async function freshCode(ctx: MutationCtx) {
  for (let i = 0; i < 20; i++) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");
    const taken = await ctx.db.query("friendCodes").withIndex("by_code", (q) => q.eq("code", code)).first();
    if (!taken) return code;
  }
  throw new Error("Couldn't make a code");
}

async function dropRequests(ctx: MutationCtx, a: UserId, b: UserId) {
  for (const row of [await requestRow(ctx, a, b), await requestRow(ctx, b, a)]) if (row) await ctx.db.delete(row._id);
}

async function dropFriendship(ctx: MutationCtx, a: UserId, b: UserId) {
  for (const row of [await friendRow(ctx, a, b), await friendRow(ctx, b, a)]) if (row) await ctx.db.delete(row._id);
  await leaveEachOther(ctx, a, b);
}

// Makes two people friends and returns any badges the signed-in one earned.
// Returns null when either of them already has 50 friends.
async function connect(ctx: MutationCtx, me: UserId, other: UserId, today: string) {
  for (const id of [me, other]) if ((await friendsOf(ctx, id)).length >= MAX_FRIENDS) return null;
  await dropRequests(ctx, me, other);
  let mine: string[] = [];
  for (const [userId, friendId] of [[me, other], [other, me]]) {
    if (!(await friendRow(ctx, userId, friendId))) await ctx.db.insert("friends", { userId, friendId, since: Date.now() });
    const progress = await setupProgress(ctx, userId, today);
    await ctx.db.patch(progress._id, { counts: { ...progress.counts, friends: (progress.counts.friends ?? 0) + 1 } });
    const badges = await checkBadges(ctx, userId, today);
    if (userId === me) mine = badges;
  }
  return mine;
}

// ---- Your code ----

// null until makeCode has run for this account
export const myCode = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    return (await codeRow(ctx, userId))?.code ?? null;
  },
});

// Gives the account its first code. Calling it again changes nothing.
export const makeCode = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    if (await codeRow(ctx, userId)) return;
    await ctx.db.insert("friendCodes", { userId, code: await freshCode(ctx) });
  },
});

// Swaps the code for a new one. The old one stops working and friends stay.
export const newCode = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const code = await freshCode(ctx);
    const row = await codeRow(ctx, userId);
    if (row) await ctx.db.patch(row._id, { code });
    else await ctx.db.insert("friendCodes", { userId, code });
  },
});

// ---- Requests ----

// Sends a request to whoever has this code. Always returns { result, name? } instead of an
// error, so the try still gets counted.
export const sendRequest = mutation({
  args: { code: v.string(), today: v.string() },
  handler: async (ctx, { code, today }) => {
    const userId = await requireUser(ctx);
    checkDate(today);

    // Limits go by the server's date, so changing the phone's clock doesn't reset them
    const date = new Date().toISOString().slice(0, 10);
    const tries = await ctx.db
      .query("codeTries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
    if (tries && (tries.count >= MAX_CODE_TRIES || tries.sent >= MAX_REQUESTS_A_DAY)) return { result: "tooMany" as const };
    const triesId = tries?._id ?? (await ctx.db.insert("codeTries", { userId, date, count: 0, sent: 0 }));
    await ctx.db.patch(triesId, { count: (tries?.count ?? 0) + 1 });

    const cleaned = cleanCode(code);
    const match =
      cleaned.length === CODE_LENGTH
        ? await ctx.db.query("friendCodes").withIndex("by_code", (q) => q.eq("code", cleaned)).first()
        : null;
    if (!match) return { result: "notFound" as const };
    const toId = match.userId;
    if (toId === userId) return { result: "own" as const };
    const name = await firstName(ctx, toId);
    if (await friendRow(ctx, userId, toId)) return { result: "already" as const, name };
    if (await blockRow(ctx, userId, toId)) return { result: "blocked" as const, name };

    // They asked first: this counts as saying yes
    const now = Date.now();
    const theirs = await requestRow(ctx, toId, userId);
    if (theirs && !theirs.hidden && !requestExpired(theirs.createdAt, now)) {
      const badges = await connect(ctx, userId, toId, today);
      return badges ? { result: "accepted" as const, name, badges } : { result: "full" as const };
    }

    const mine = await requestRow(ctx, userId, toId);
    if (mine && !requestExpired(mine.createdAt, now)) return { result: "pending" as const, name };
    if (mine) await ctx.db.delete(mine._id);
    if ((await friendsOf(ctx, userId)).length >= MAX_FRIENDS) return { result: "full" as const };
    const hidden = !!(await blockRow(ctx, toId, userId));
    await ctx.db.insert("friendRequests", { fromId: userId, toId, createdAt: now, hidden });
    await ctx.db.patch(triesId, { sent: (tries?.sent ?? 0) + 1 });
    return { result: "sent" as const, name };
  },
});

// { incoming, outgoing }, newest first, each as { id, name }
export const requests = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const now = Date.now();
    const incoming = await ctx.db.query("friendRequests").withIndex("by_to", (q) => q.eq("toId", userId)).order("desc").take(200);
    const outgoing = await ctx.db.query("friendRequests").withIndex("by_from", (q) => q.eq("fromId", userId)).order("desc").take(200);
    return {
      incoming: await Promise.all(
        incoming
          .filter((r) => !r.hidden && !requestExpired(r.createdAt, now))
          .slice(0, 50)
          .map(async (r) => ({ id: r._id, name: await firstName(ctx, r.fromId) })),
      ),
      outgoing: await Promise.all(
        outgoing
          .filter((r) => !requestExpired(r.createdAt, now))
          .slice(0, 50)
          .map(async (r) => ({ id: r._id, name: await firstName(ctx, r.toId) })),
      ),
    };
  },
});

// Accept, decline or block someone who sent you a request
export const respond = mutation({
  args: { requestId: v.id("friendRequests"), answer: v.union(v.literal("accept"), v.literal("decline"), v.literal("block")), today: v.string() },
  handler: async (ctx, { requestId, answer, today }) => {
    const userId = await requireUser(ctx);
    checkDate(today);
    const row = await ctx.db.get(requestId);
    // Already answered, taken back or not yours
    if (!row || row.toId !== userId || row.hidden) return { result: "gone" as const };
    if (answer === "accept") {
      const badges = await connect(ctx, userId, row.fromId, today);
      return badges ? { result: "accepted" as const, badges } : { result: "full" as const };
    }
    if (answer === "block") await blockUser(ctx, userId, row.fromId);
    else await ctx.db.delete(row._id);
    return { result: "done" as const };
  },
});

export const cancel = mutation({
  args: { requestId: v.id("friendRequests") },
  handler: async (ctx, { requestId }) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(requestId);
    if (row && row.fromId === userId) await ctx.db.delete(row._id);
  },
});

// ---- Friends ----

// Everyone you're friends with: first name, since when, the room they're in (if you could join it),
// and their level if they share it
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await friendsOf(ctx, userId);
    const people = await Promise.all(
      rows.map(async (r) => {
        const shares = (await getSettingsRow(ctx, r.friendId))?.shareLevel === true;
        return {
          id: r.friendId,
          name: await firstName(ctx, r.friendId),
          since: r.since,
          room: await currentRoom(ctx, userId, r.friendId),
          level: shares ? ((await getProgressRow(ctx, r.friendId))?.level ?? 1) : null,
        };
      }),
    );
    return people.sort((a, b) => a.name.localeCompare(b.name));
  },
});

// How many days you and your friends showed up this week (Monday to Sunday), as one total.
// Only the total is ever sent, and null when there aren't enough friends to keep it anonymous.
export const circleWeek = query({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(today);
    const friends = await friendsOf(ctx, userId);
    if (friends.length < CIRCLE_MIN_FRIENDS) return null;
    const from = mondayOf(today);
    let total = 0;
    for (const id of [userId, ...friends.map((f) => f.friendId)]) {
      const events = await ctx.db
        .query("xpEvents")
        .withIndex("by_user_date", (q) => q.eq("userId", id).gte("date", from).lte("date", shiftDate(from, 6)))
        .take(300);
      total += new Set(events.filter((e) => e.source !== "carryOver").map((e) => e.date)).size;
    }
    return total;
  },
});

export const remove = mutation({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }) => {
    await dropFriendship(ctx, await requireUser(ctx), friendId);
  },
});

// ---- Blocking ----

async function blockUser(ctx: MutationCtx, userId: UserId, blockedId: UserId) {
  await dropFriendship(ctx, userId, blockedId);
  await dropRequests(ctx, userId, blockedId);
  if (!(await blockRow(ctx, userId, blockedId))) await ctx.db.insert("blocks", { userId, blockedId, at: Date.now() });
}

// Only works on a friend. People who sent a request are blocked through respond.
export const block = mutation({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }) => {
    const userId = await requireUser(ctx);
    if (await friendRow(ctx, userId, friendId)) await blockUser(ctx, userId, friendId);
  },
});

export const unblock = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId: blockedId }) => {
    const userId = await requireUser(ctx);
    const row = await blockRow(ctx, userId, blockedId);
    if (!row) return;
    await ctx.db.delete(row._id);
    // Clear anything they sent while blocked, so they can ask again
    const sent = await requestRow(ctx, blockedId, userId);
    if (sent?.hidden) await ctx.db.delete(sent._id);
  },
});

export const blocked = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db.query("blocks").withIndex("by_user", (q) => q.eq("userId", userId)).take(200);
    return Promise.all(rows.map(async (r) => ({ id: r.blockedId, name: await firstName(ctx, r.blockedId) })));
  },
});
