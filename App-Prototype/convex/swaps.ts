import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { getSettingsRow, requireUser } from "./lib";
import { BUILT_IN_SWAPS, MAX_MY_SWAPS, MAX_SWAP_TITLE, SWAP_MINUTES } from "./options";

const category = v.union(v.literal("reading"), v.literal("creative"), v.literal("social"), v.literal("active"));

// Swap ideas the signed-in user added
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const rows = await ctx.db
      .query("swapIdeas")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return rows.map(({ _id, title, category, minutes }) => ({ _id, title, category, minutes }));
  },
});

export const add = mutation({
  args: { title: v.string(), category, minutes: v.number() },
  handler: async (ctx, { title, category, minutes }) => {
    const userId = await requireUser(ctx);
    const name = title.trim();
    if (!name || name.length > MAX_SWAP_TITLE) throw new Error(`Ideas can be 1 to ${MAX_SWAP_TITLE} characters`);
    if (!SWAP_MINUTES.includes(minutes)) throw new Error("Unknown length");
    const mine = await ctx.db
      .query("swapIdeas")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    if (mine.length >= MAX_MY_SWAPS) throw new Error(`You can add up to ${MAX_MY_SWAPS} ideas`);
    // Favorites are saved by title, so titles can't repeat
    const taken = [...BUILT_IN_SWAPS.map(([t]) => t), ...mine.map((m) => m.title)].map((t) => t.toLowerCase());
    if (taken.includes(name.toLowerCase())) throw new Error("You already have that idea");
    return ctx.db.insert("swapIdeas", { userId, title: name, category, minutes });
  },
});

// Deletes one of the user's own ideas (and takes it out of their favorites)
export const remove = mutation({
  args: { ideaId: v.id("swapIdeas") },
  handler: async (ctx, { ideaId }) => {
    const userId = await requireUser(ctx);
    const idea = await ctx.db.get(ideaId);
    if (idea === null || idea.userId !== userId) throw new Error("Idea not found");
    await ctx.db.delete(ideaId);
    const settings = await getSettingsRow(ctx, userId);
    if (settings?.favoriteSwaps.includes(idea.title))
      await ctx.db.patch(settings._id, { favoriteSwaps: settings.favoriteSwaps.filter((t) => t !== idea.title) });
  },
});
