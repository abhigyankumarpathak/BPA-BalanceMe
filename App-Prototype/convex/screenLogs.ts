import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { autoCheck, award, checkDate, getSettingsRow, mergeRewards, requireUser } from "./lib";
import { DEFAULT_SETTINGS, isOverPlan, MAX_LOG_MINUTES, TRIGGERS } from "./options";

const busiestTime = v.optional(
  v.union(v.literal("morning"), v.literal("afternoon"), v.literal("evening"), v.literal("lateNight")),
);

// Saves a day's screen time, replacing that day's log if there already is one.
// Returns the XP it earned: the first log of a day, being near plan, and any goal it checked off.
export const upsert = mutation({
  args: { date: v.string(), minutes: v.number(), busiestTime, triggers: v.array(v.string()) },
  handler: async (ctx, { date, minutes, busiestTime, triggers }) => {
    const userId = await requireUser(ctx);
    checkDate(date);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > MAX_LOG_MINUTES) throw new Error("Minutes are out of range");
    if (triggers.length > 3) throw new Error("Pick up to 3 reasons");
    if (triggers.some((t) => !TRIGGERS.includes(t)) || new Set(triggers).size !== triggers.length)
      throw new Error("Unknown reason");

    const existing = await ctx.db
      .query("screenLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
    if (existing) await ctx.db.replace(existing._id, { userId, date, minutes, busiestTime, triggers });
    else await ctx.db.insert("screenLogs", { userId, date, minutes, busiestTime, triggers });

    // A day at or under plan checks off "Stay under my screen time plan" goals
    const plan = (await getSettingsRow(ctx, userId))?.dailyGoalMinutes ?? DEFAULT_SETTINGS.dailyGoalMinutes;
    const near = !isOverPlan(minutes, plan);
    let reward = await award(ctx, userId, { source: "log", refKey: `log:${date}`, date });
    if (near) reward = mergeRewards(reward, await award(ctx, userId, { source: "plan", refKey: `plan:${date}`, date }));
    reward = mergeRewards(reward, await autoCheck(ctx, userId, "screen", date, near));
    return { reward };
  },
});

// The user's logs from one date to another (both included)
export const range = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const rows = await ctx.db
      .query("screenLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(400);
    return rows.map(({ date, minutes, busiestTime, triggers }) => ({ date, minutes, busiestTime, triggers }));
  },
});
