import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { checkDate, getProgressRow, requireUser, setupProgress } from "./lib";
import { levelInfo } from "./options";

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
    return { needsSetup: false, ...levelInfo(row.xp), todayXp };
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
