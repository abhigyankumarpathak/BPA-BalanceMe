import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { query } from "./_generated/server";
import { checkDate, getSettingsRow } from "./lib";
import { DEFAULT_SETTINGS, isOverPlan } from "./options";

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

// One row for each day with a mood check-in: the mood, and which helpful things happened that day.
// The app works out the pattern (whatHelps in options.ts). Notes and feelings are never sent.
export const helps = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const moods = await ctx.db
      .query("moodCheckins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(60);
    const logs = await ctx.db
      .query("screenLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(60);
    const wins = await ctx.db
      .query("offlineWins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    const sessions = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    const resets = await ctx.db
      .query("resets")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    const plan = (await getSettingsRow(ctx, userId))?.dailyGoalMinutes ?? DEFAULT_SETTINGS.dailyGoalMinutes;
    return moods.map(({ date, mood }) => {
      const log = logs.find((l) => l.date === date);
      return {
        date,
        mood,
        win: wins.some((w) => w.date === date),
        focus: sessions.some((s) => s.date === date && s.completed),
        reset: resets.some((r) => r.date === date),
        near: log ? !isOverPlan(log.minutes, plan) : null,
      };
    });
  },
});
