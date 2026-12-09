import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { award, checkDate, requireUser } from "./lib";

const kind = v.union(v.literal("breathe"), v.literal("ground"), v.literal("stretch"), v.literal("kind"));
const after = v.optional(v.union(v.literal("better"), v.literal("same"), v.literal("worse")));

// Saves a finished "Take a minute" reset and how the person felt after (10 XP, up to 2 a day).
// The words typed in Kind words are never sent here.
export const save = mutation({
  args: { date: v.string(), kind, after },
  handler: async (ctx, { date, kind, after }) => {
    const userId = await requireUser(ctx);
    checkDate(date);
    const at = Date.now();
    await ctx.db.insert("resets", { userId, date, at, kind, after });
    return { reward: await award(ctx, userId, { source: "reset", refKey: `reset:${at}`, date }) };
  },
});

// The user's resets from one date to another (both included)
export const range = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const rows = await ctx.db
      .query("resets")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(200);
    return rows.map(({ date, at, kind, after }) => ({ date, at, kind, after }));
  },
});
