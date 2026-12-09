// The weekly question on the recap: what helped most this week?
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { award, checkDate, requireUser } from "./lib";
import { MAX_HELPERS, mondayOf, shiftDate, WEEKLY_HELPERS } from "./options";

// Saves the answer for this week or last week. XP counts once a week, so changing it adds nothing.
export const answer = mutation({
  args: { weekStart: v.string(), helped: v.array(v.string()), date: v.string() },
  handler: async (ctx, { weekStart, helped, date }) => {
    const userId = await requireUser(ctx);
    checkDate(weekStart);
    checkDate(date);
    const monday = mondayOf(date);
    if (weekStart !== monday && weekStart !== shiftDate(monday, -7)) throw new Error("Only this week or last week");
    if (!helped.length || helped.length > MAX_HELPERS || new Set(helped).size !== helped.length || helped.some((h) => !WEEKLY_HELPERS.includes(h)))
      throw new Error(`Pick 1 or ${MAX_HELPERS} from the list`);
    const row = await ctx.db
      .query("weeklyReflections")
      .withIndex("by_user_week", (q) => q.eq("userId", userId).eq("weekStart", weekStart))
      .unique();
    if (row) await ctx.db.patch(row._id, { helped, at: Date.now() });
    else await ctx.db.insert("weeklyReflections", { userId, weekStart, helped, at: Date.now() });
    return { reward: await award(ctx, userId, { source: "weekly", refKey: `weekly:${weekStart}`, date }) };
  },
});

// That week's answer, or an empty list
export const get = query({
  args: { weekStart: v.string() },
  handler: async (ctx, { weekStart }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const row = await ctx.db
      .query("weeklyReflections")
      .withIndex("by_user_week", (q) => q.eq("userId", userId).eq("weekStart", weekStart))
      .unique();
    return row?.helped ?? [];
  },
});
