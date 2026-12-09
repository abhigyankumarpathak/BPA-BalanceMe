// Cheers: a friend picks one of six short messages. There's no typing and no replying.
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { checkBadges, checkDate, firstName, friendRow, requireUser, setupProgress } from "./lib";
import { daysBetween } from "./options";

const message = v.union(
  v.literal("gotThis"),
  v.literal("proud"),
  v.literal("goodLuck"),
  v.literal("thinking"),
  v.literal("niceWeek"),
  v.literal("studyLater"),
);

// Once a day for each friend. Gives no XP, only the "Hype friend" badge the first time.
export const send = mutation({
  args: { toId: v.id("users"), message, date: v.string() },
  handler: async (ctx, { toId, message, date }) => {
    const userId = await requireUser(ctx);
    checkDate(date);
    // The sender's own today, which is never more than a day away from the server's
    if (Math.abs(daysBetween(date, new Date().toISOString().slice(0, 10))) > 1) throw new Error("That isn't today");
    if (!(await friendRow(ctx, userId, toId))) return { result: "notFriends" as const };
    const sent = await ctx.db
      .query("cheers")
      .withIndex("by_from_to_date", (q) => q.eq("fromId", userId).eq("toId", toId).eq("date", date))
      .first();
    if (sent) return { result: "already" as const };
    await ctx.db.insert("cheers", { fromId: userId, toId, message, date, at: Date.now(), seen: false });
    const progress = await setupProgress(ctx, userId, date);
    await ctx.db.patch(progress._id, { counts: { ...progress.counts, cheers: (progress.counts.cheers ?? 0) + 1 } });
    return { result: "sent" as const, badges: await checkBadges(ctx, userId, date) };
  },
});

// The last 20 cheers you got, newest first. Leaves out anyone you're no longer friends with.
export const inbox = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db.query("cheers").withIndex("by_to_at", (q) => q.eq("toId", userId)).order("desc").take(20);
    const out = [];
    for (const c of rows) {
      if (!(await friendRow(ctx, userId, c.fromId))) continue;
      out.push({ id: c._id, name: await firstName(ctx, c.fromId), message: c.message, at: c.at, seen: c.seen });
    }
    return out;
  },
});

export const markSeen = mutation({
  args: { ids: v.array(v.id("cheers")) },
  handler: async (ctx, { ids }) => {
    const userId = await requireUser(ctx);
    for (const id of ids.slice(0, 20)) {
      const row = await ctx.db.get(id);
      if (row && row.toId === userId && !row.seen) await ctx.db.patch(id, { seen: true });
    }
  },
});
