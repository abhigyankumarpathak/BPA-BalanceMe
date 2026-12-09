import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { autoCheck, award, checkDate, mergeRewards, requireUser } from "./lib";
import { MAX_SWAP_TITLE, OFFLINE_GOAL_MINUTES } from "./options";

const category = v.union(v.literal("reading"), v.literal("creative"), v.literal("social"), v.literal("active"));

// Logs an offline win (5 XP, up to 4 a day). Once a day's wins reach 30 minutes,
// "Spend 30 minutes offline" goals are checked off. Returns the XP it earned.
export const add = mutation({
  args: {
    date: v.string(),
    title: v.string(),
    category,
    minutes: v.number(),
    source: v.union(v.literal("swap"), v.literal("nudge")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    checkDate(args.date);
    const title = args.title.trim();
    if (!title || title.length > MAX_SWAP_TITLE) throw new Error("Unknown idea");
    if (!Number.isInteger(args.minutes) || args.minutes < 1 || args.minutes > 120) throw new Error("Minutes are out of range");
    const id = await ctx.db.insert("offlineWins", { userId, ...args, title });
    const reward = await award(ctx, userId, { source: "win", refKey: `win:${id}`, date: args.date });

    const day = await ctx.db
      .query("offlineWins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", args.date))
      .collect();
    const minutes = day.reduce((sum, w) => sum + w.minutes, 0);
    if (minutes < OFFLINE_GOAL_MINUTES) return { reward };
    return { reward: mergeRewards(reward, await autoCheck(ctx, userId, "offline", args.date, true)) };
  },
});

// The user's offline wins from one date to another (both included)
export const range = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const rows = await ctx.db
      .query("offlineWins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    return rows.map(({ date, title, category, minutes, source }) => ({ date, title, category, minutes, source }));
  },
});
