import { getAuthUserId } from "@convex-dev/auth/server";
import { MutationCtx, QueryCtx } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { DEFAULT_SETTINGS, isDateKey, stonesFor } from "./options";

// The signed-in user's id, or an error for anyone signed out
export async function requireUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

export function checkDate(date: string) {
  if (!isDateKey(date)) throw new Error("Dates must look like YYYY-MM-DD");
}

export async function getSettingsRow(ctx: QueryCtx, userId: Id<"users">) {
  return ctx.db
    .query("settings")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

// Total goal check-ins, all time
export async function totalCheckins(ctx: QueryCtx, userId: Id<"users">) {
  const rows = await ctx.db
    .query("goalCheckins")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  return rows.length;
}

// After a check-in, saves a new best stone if a milestone was passed.
// Returns the total and the new stone number (null when no new stone).
export async function updateStack(ctx: MutationCtx, userId: Id<"users">) {
  const total = await totalCheckins(ctx, userId);
  const row = await getSettingsRow(ctx, userId);
  const best = row?.bestStone ?? 0;
  const stones = stonesFor(total);
  if (stones <= best) return { total, newStone: null };
  if (row === null) await ctx.db.insert("settings", { ...DEFAULT_SETTINGS, userId, bestStone: stones });
  else await ctx.db.patch(row._id, { bestStone: stones });
  return { total, newStone: stones };
}

// Checks off every active goal of one kind for a day (done), or takes back the
// check-offs the app made by itself (not done). Check-ins the user made stay.
export async function autoCheck(
  ctx: MutationCtx,
  userId: Id<"users">,
  kind: "screen" | "offline" | "focus",
  date: string,
  done: boolean,
) {
  const goals = await ctx.db
    .query("goals")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.and(q.eq(q.field("active"), true), q.eq(q.field("kind"), kind)))
    .collect();
  let changed = false;
  for (const goal of goals) {
    const existing = await ctx.db
      .query("goalCheckins")
      .withIndex("by_goal_date", (q) => q.eq("goalId", goal._id).eq("date", date))
      .unique();
    if (done && !existing) {
      await ctx.db.insert("goalCheckins", { userId, goalId: goal._id, date, auto: true });
      changed = true;
    } else if (!done && existing?.auto) {
      await ctx.db.delete(existing._id);
      changed = true;
    }
  }
  if (!changed || !done) return { total: null, newStone: null };
  return updateStack(ctx, userId);
}
