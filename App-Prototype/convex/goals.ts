import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, MutationCtx, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { checkDate, getSettingsRow, requireUser, totalCheckins, updateStack } from "./lib";
import { MAX_GOAL_TITLE, MAX_GOAL_WHY, MAX_GOALS } from "./options";

const kind = v.union(v.literal("screen"), v.literal("offline"), v.literal("focus"), v.literal("bedtime"), v.literal("custom"));

function checkFields(title: string, why: string | undefined, daysPerWeek: number) {
  const name = title.trim();
  if (!name || name.length > MAX_GOAL_TITLE) throw new Error(`Goal names can be 1 to ${MAX_GOAL_TITLE} characters`);
  const reason = why?.trim() || undefined;
  if (reason && reason.length > MAX_GOAL_WHY) throw new Error(`The why can be up to ${MAX_GOAL_WHY} characters`);
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 3 || daysPerWeek > 7) throw new Error("Pick 3 to 7 days a week");
  return { title: name, why: reason, daysPerWeek };
}

// The goal, if it belongs to the signed-in user and hasn't been removed
async function ownGoal(ctx: MutationCtx, goalId: Id<"goals">) {
  const userId = await requireUser(ctx);
  const goal = await ctx.db.get(goalId);
  if (goal === null || goal.userId !== userId || !goal.active) throw new Error("Goal not found");
  return { userId, goal };
}

// Active goals with how many days they were done between two dates (the current week)
export const list = query({
  args: { from: v.string(), to: v.string(), today: v.string() },
  handler: async (ctx, { from, to, today }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    checkDate(today);
    const goals = await ctx.db
      .query("goals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
    const out = [];
    for (const g of goals) {
      const days = await ctx.db
        .query("goalCheckins")
        .withIndex("by_goal_date", (q) => q.eq("goalId", g._id).gte("date", from).lte("date", to))
        .collect();
      out.push({
        _id: g._id,
        title: g.title,
        why: g.why,
        kind: g.kind,
        daysPerWeek: g.daysPerWeek,
        createdAt: g.createdAt,
        weekCount: days.length,
        doneToday: days.some((d) => d.date === today),
      });
    }
    return out.sort((a, b) => a.createdAt - b.createdAt);
  },
});

// Total check-ins and the highest stone reached
export const stack = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const total = await totalCheckins(ctx, userId);
    const row = await getSettingsRow(ctx, userId);
    return { total, bestStone: row?.bestStone ?? 0 };
  },
});

export const add = mutation({
  args: { title: v.string(), why: v.optional(v.string()), kind, daysPerWeek: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const fields = checkFields(args.title, args.why, args.daysPerWeek);
    const active = await ctx.db
      .query("goals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
    if (active.length >= MAX_GOALS) throw new Error(`You can have up to ${MAX_GOALS} goals`);
    return ctx.db.insert("goals", { userId, ...fields, kind: args.kind, active: true, createdAt: Date.now() });
  },
});

export const update = mutation({
  args: { goalId: v.id("goals"), title: v.string(), why: v.optional(v.string()), daysPerWeek: v.number() },
  handler: async (ctx, { goalId, ...rest }) => {
    await ownGoal(ctx, goalId);
    const fields = checkFields(rest.title, rest.why, rest.daysPerWeek);
    await ctx.db.patch(goalId, fields);
  },
});

// Removes a goal from the list. Its check-ins stay, so the stack doesn't shrink.
export const remove = mutation({
  args: { goalId: v.id("goals") },
  handler: async (ctx, { goalId }) => {
    await ownGoal(ctx, goalId);
    await ctx.db.patch(goalId, { active: false });
  },
});

// Checks a goal off for a day, or un-checks it if it was already done
export const toggle = mutation({
  args: { goalId: v.id("goals"), date: v.string() },
  handler: async (ctx, { goalId, date }) => {
    const { userId } = await ownGoal(ctx, goalId);
    checkDate(date);
    const existing = await ctx.db
      .query("goalCheckins")
      .withIndex("by_goal_date", (q) => q.eq("goalId", goalId).eq("date", date))
      .unique();
    if (existing) {
      await ctx.db.delete(existing._id);
      return { done: false, total: await totalCheckins(ctx, userId), newStone: null };
    }
    await ctx.db.insert("goalCheckins", { userId, goalId, date });
    return { done: true, ...(await updateStack(ctx, userId)) };
  },
});
