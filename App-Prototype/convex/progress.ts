import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { activeDates, checkBadges, checkDate, getProgressRow, requireUser, setupProgress } from "./lib";
import { daysBetween, levelInfo, streakFrom, todayThree } from "./options";

// XP, level and what's next. needsSetup is true until progress.setup has run for this account.
export const summary = query({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(today);
    const row = await getProgressRow(ctx, userId);
    if (row === null) return { needsSetup: true };
    const events = await ctx.db
      .query("xpEvents")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", today))
      .collect();
    const todayXp = events.filter((e) => e.source !== "carryOver").reduce((sum, e) => sum + e.xp, 0);
    const dates = await activeDates(ctx, userId, today);
    const { streak, restLeft } = streakFrom(dates, today);
    // Welcome back: the last active day was 3 or more days ago, and it hasn't been shown today
    const last = dates.filter((d) => d < today).sort().pop();
    const welcomeBack = !!last && daysBetween(last, today) >= 3 && row.lastWelcome !== today;
    return {
      needsSetup: false,
      ...levelInfo(row.xp),
      todayXp,
      three: todayThree(events.map((e) => e.source)),
      streak,
      restLeft,
      longestStreak: Math.max(row.longestStreak, streak),
      welcomeBack,
    };
  },
});

// Called once by the app when summary says needsSetup. Gives XP for everything logged before
// today and keeps every stone from the old stack. Running it twice changes nothing.
export const setup = mutation({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const userId = await requireUser(ctx);
    checkDate(today);
    await setupProgress(ctx, userId, today);
  },
});

// The welcome back sheet was shown, so it doesn't show again today. counts.welcomes is
// how many times someone came back (used for the "Came back" badge).
export const markWelcomed = mutation({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const userId = await requireUser(ctx);
    checkDate(today);
    const row = await getProgressRow(ctx, userId);
    if (!row || row.lastWelcome === today) return;
    await ctx.db.patch(row._id, { lastWelcome: today, counts: { ...row.counts, welcomes: (row.counts.welcomes ?? 0) + 1 } });
    return { badges: await checkBadges(ctx, userId, today) };
  },
});

// The badges this account has earned: [{ key, earnedAt }], newest first
export const badges = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db.query("badges").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    return rows.sort((a, b) => b.earnedAt - a.earnedAt).map(({ key, earnedAt }) => ({ key, earnedAt }));
  },
});
