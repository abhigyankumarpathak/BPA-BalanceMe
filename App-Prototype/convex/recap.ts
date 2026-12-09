import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { query } from "./_generated/server";
import { checkDate } from "./lib";

// Everything the weekly recap needs for one week, in one query. Mood notes are never sent.
export const week = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const logs = await ctx.db
      .query("screenLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(50);
    const moods = await ctx.db
      .query("moodCheckins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(50);
    const sessions = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    const wins = await ctx.db
      .query("offlineWins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    const checkins = await ctx.db
      .query("goalCheckins")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .filter((q) => q.and(q.gte(q.field("date"), from), q.lte(q.field("date"), to)))
      .collect();
    return {
      logs: logs.map(({ date, minutes }) => ({ date, minutes })),
      moods: moods.map(({ date, mood }) => ({ date, mood })),
      focusMinutes: sessions.reduce((sum, s) => sum + s.actualMinutes, 0),
      wins: wins.length,
      checkins: checkins.length,
    };
  },
});
