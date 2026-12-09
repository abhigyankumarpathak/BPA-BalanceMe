import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { award, checkDate, requireUser } from "./lib";
import { MAX_SWAP_TITLE } from "./options";

// Saves how the user answered a scroll check-in. Answering one (not letting it close by itself)
// earns XP, up to 2 a day.
export const record = mutation({
  args: {
    date: v.string(),
    kind: v.union(v.literal("longScroll"), v.literal("usualTime"), v.literal("bedtime")),
    response: v.union(v.literal("swap"), v.literal("snooze"), v.literal("good"), v.literal("dismissed")),
    swapTitle: v.optional(v.string()),
  },
  handler: async (ctx, { date, kind, response, swapTitle }) => {
    const userId = await requireUser(ctx);
    checkDate(date);
    const title = swapTitle?.trim() || undefined;
    if (title && title.length > MAX_SWAP_TITLE) throw new Error("Unknown idea");
    const at = Date.now();
    await ctx.db.insert("nudgeEvents", { userId, at, kind, response, swapTitle: response === "swap" ? title : undefined });
    if (response === "dismissed") return { reward: null };
    return { reward: await award(ctx, userId, { source: "nudge", refKey: `nudge:${at}`, date }) };
  },
});

// The most recent check-ins, newest first
export const recent = query({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db
      .query("nudgeEvents")
      .withIndex("by_user_at", (q) => q.eq("userId", userId))
      .order("desc")
      .take(Math.max(1, Math.min(20, Math.floor(limit))));
    return rows.map(({ at, kind, response, swapTitle }) => ({ at, kind, response, swapTitle }));
  },
});
