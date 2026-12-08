import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { checkDate, requireUser } from "./lib";
import { MAX_NOTE } from "./options";

// Saves the day's mood check-in, replacing an earlier one from the same day
export const upsert = mutation({
  args: { date: v.string(), mood: v.number(), note: v.optional(v.string()) },
  handler: async (ctx, { date, mood, note }) => {
    const userId = await requireUser(ctx);
    checkDate(date);
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) throw new Error("Mood must be 1 to 5");
    const text = note?.trim() || undefined;
    if (text && text.length > MAX_NOTE) throw new Error(`Notes can be up to ${MAX_NOTE} characters`);

    const row = { userId, date, mood, note: text, at: Date.now() };
    const existing = await ctx.db
      .query("moodCheckins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
    if (existing) await ctx.db.replace(existing._id, row);
    else await ctx.db.insert("moodCheckins", row);
  },
});

// The user's check-ins from one date to another (both included)
export const range = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const rows = await ctx.db
      .query("moodCheckins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(400);
    return rows.map(({ date, mood, note }) => ({ date, mood, note }));
  },
});
