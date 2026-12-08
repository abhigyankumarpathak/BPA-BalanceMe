import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib";
import { MAX_SWAP_TITLE } from "./options";

// Saves how the user answered a scroll check-in
export const record = mutation({
  args: {
    kind: v.union(v.literal("longScroll"), v.literal("usualTime"), v.literal("bedtime")),
    response: v.union(v.literal("swap"), v.literal("snooze"), v.literal("good"), v.literal("dismissed")),
    swapTitle: v.optional(v.string()),
  },
  handler: async (ctx, { kind, response, swapTitle }) => {
    const userId = await requireUser(ctx);
    const title = swapTitle?.trim() || undefined;
    if (title && title.length > MAX_SWAP_TITLE) throw new Error("Unknown idea");
    await ctx.db.insert("nudgeEvents", { userId, at: Date.now(), kind, response, swapTitle: response === "swap" ? title : undefined });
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
