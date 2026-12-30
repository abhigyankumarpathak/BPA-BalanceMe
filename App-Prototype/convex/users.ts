import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { components } from "./_generated/api";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";

// Runs once when someone creates an account.
export const createUserPassword = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.any() }) },
  returns: v.id("users"),
  handler: async (ctx) => ctx.db.insert("users", {}),
});

// The signed-in user's name and email, or null when signed out.
export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    if (user === null) return null;
    const username = await ctx.runQuery(components.authUsername.public.getUsername, { userId });
    return { name: user.name ?? null, email: username ?? user.email ?? "" };
  },
});

export const setName = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const trimmed = name.trim().slice(0, 50);
    if (trimmed) await ctx.db.patch(userId, { name: trimmed });
  },
});

export const createUserGoogle = internalMutation({
  args: { method: v.object({ name: v.literal("google"), profile: vGoogleProfile }) },
  returns: v.id("users"),
  handler: async (ctx, { method: { profile } }) =>
    ctx.db.insert("users", {
      name: profile.name?.split(" ")[0].slice(0, 50),
      email: profile.email,
    }),
});