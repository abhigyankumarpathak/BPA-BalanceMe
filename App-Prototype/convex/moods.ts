import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { award, checkDate, requireUser } from "./lib";
import { FEELINGS, MAX_FEELINGS, MAX_NOTE } from "./options";

// Saves the day's mood check-in, replacing an earlier one from the same day.
// The first check-in of a day earns XP; editing it later doesn't add more.
export const upsert = mutation({
  args: { date: v.string(), mood: v.number(), note: v.optional(v.string()), feelings: v.optional(v.array(v.string())) },
  handler: async (ctx, { date, mood, note, feelings }) => {
    const userId = await requireUser(ctx);
    checkDate(date);
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) throw new Error("Mood must be 1 to 5");
    const text = note?.trim() || undefined;
    if (text && text.length > MAX_NOTE) throw new Error(`Notes can be up to ${MAX_NOTE} characters`);
    const picked = feelings?.length ? feelings : undefined;
    if (picked && (picked.length > MAX_FEELINGS || new Set(picked).size !== picked.length || picked.some((f) => !FEELINGS.includes(f))))
      throw new Error(`Pick up to ${MAX_FEELINGS} feelings from the list`);

    const row = { userId, date, mood, note: text, feelings: picked, at: Date.now() };
    const existing = await ctx.db
      .query("moodCheckins")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
    if (existing) await ctx.db.replace(existing._id, row);
    else await ctx.db.insert("moodCheckins", row);
    return { reward: await award(ctx, userId, { source: "mood", refKey: `mood:${date}`, date }) };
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
    return rows.map(({ date, mood, note, feelings }) => ({ date, mood, note, feelings }));
  },
});
