import { getAuthUserId } from "@convex-dev/auth/server";
import { MutationCtx, QueryCtx } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";
import { DAILY_XP_CAP, DEFAULT_SETTINGS, isDateKey, isOverPlan, levelFor, levelName, levelStart, xpFor, XpSource } from "./options";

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

export async function getProgressRow(ctx: QueryCtx, userId: Id<"users">) {
  return ctx.db
    .query("progress")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

// ---- XP ----

// What an action earned. levelUp is true when it reached a new level.
export type Reward = { xp: number; xpTotal: number; level: number; levelName: string; levelUp: boolean };

// Two rewards from the same action (say a log that also checked off a goal) as one
export function mergeRewards(a: Reward | null, b: Reward | null): Reward | null {
  if (!a || !b) return a || b;
  return { xp: a.xp + b.xp, xpTotal: b.xpTotal, level: b.level, levelName: b.levelName, levelUp: a.levelUp || b.levelUp };
}

// The old goal stack gave a stone at each of these total check-ins. Only used to carry stones over.
const OLD_MILESTONES = [3, 7, 14, 21, 30, 45, 60];

// Runs once per account, the first time XP is needed. It works out a starting XP from everything
// logged before today (with the same daily limits), and makes sure nobody drops below the stones
// they had on the old stack. Safe to call again: it does nothing once the row exists.
export async function setupProgress(ctx: MutationCtx, userId: Id<"users">, today: string) {
  const existing = await getProgressRow(ctx, userId);
  if (existing) return existing;

  const moods = await ctx.db
    .query("moodCheckins")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).lt("date", today))
    .collect();
  const logs = await ctx.db
    .query("screenLogs")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).lt("date", today))
    .collect();
  const sessions = await ctx.db
    .query("focusSessions")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).lt("date", today))
    .collect();
  const wins = await ctx.db
    .query("offlineWins")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).lt("date", today))
    .collect();
  const checkins = await ctx.db
    .query("goalCheckins")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const settings = await getSettingsRow(ctx, userId);
  const plan = settings?.dailyGoalMinutes ?? DEFAULT_SETTINGS.dailyGoalMinutes;

  // Replay each day through the same rules the app uses now
  const days: Record<string, { source: string; xp: number }[]> = {};
  const counts: Record<string, number> = {};
  const add = (date: string, source: XpSource) => {
    const list = (days[date] ??= []);
    list.push({ source, xp: xpFor(source, list) });
    counts[source] = (counts[source] ?? 0) + 1;
  };
  moods.forEach((m) => add(m.date, "mood"));
  logs.forEach((l) => {
    add(l.date, "log");
    if (!isOverPlan(l.minutes, plan)) add(l.date, "plan");
  });
  checkins.filter((c) => c.date < today).forEach((c) => add(c.date, "goal"));
  sessions.filter((s) => s.completed).forEach((s) => add(s.date, "focus"));
  wins.forEach((w) => add(w.date, "win"));
  let xp = Object.values(days).reduce((sum, list) => sum + Math.min(DAILY_XP_CAP, list.reduce((s, e) => s + e.xp, 0)), 0);

  // Nobody loses a stone: the old stack's stones become at least that many levels
  const oldStones = Math.max(settings?.bestStone ?? 0, OLD_MILESTONES.filter((m) => checkins.length >= m).length);
  if (levelFor(xp) < oldStones) xp = levelStart(oldStones);

  if (xp > 0) await ctx.db.insert("xpEvents", { userId, date: today, at: Date.now(), source: "carryOver", refKey: "carryOver", xp });
  const id = await ctx.db.insert("progress", { userId, xp, level: levelFor(xp), longestStreak: 0, counts, setupDone: true });
  return (await ctx.db.get(id)) as Doc<"progress">;
}

// Gives XP for one action, once. Skips anything already counted (same refKey), applies the
// action's daily limit and the 120 a day cap, and saves the event even at 0 XP so the day counts.
export async function award(
  ctx: MutationCtx,
  userId: Id<"users">,
  { source, refKey, date, amount }: { source: Exclude<XpSource, "carryOver">; refKey: string; date: string; amount?: number },
): Promise<Reward | null> {
  const progress = await setupProgress(ctx, userId, date);
  const seen = await ctx.db
    .query("xpEvents")
    .withIndex("by_user_ref", (q) => q.eq("userId", userId).eq("refKey", refKey))
    .first();
  if (seen) return null;
  const today = await ctx.db
    .query("xpEvents")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .collect();
  const xp = xpFor(source, today, amount);
  await ctx.db.insert("xpEvents", { userId, date, at: Date.now(), source, refKey, xp });
  const total = progress.xp + xp;
  const level = Math.max(progress.level, levelFor(total));
  await ctx.db.patch(progress._id, { xp: total, level, counts: { ...progress.counts, [source]: (progress.counts[source] ?? 0) + 1 } });
  return { xp, xpTotal: total, level, levelName: levelName(level), levelUp: level > progress.level };
}

// Checks off every active goal of one kind for a day (done), or takes back the
// check-offs the app made by itself (not done). Check-ins the user made stay.
// Each new check-off earns goal XP; XP is never taken back.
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
  let reward: Reward | null = null;
  for (const goal of goals) {
    const existing = await ctx.db
      .query("goalCheckins")
      .withIndex("by_goal_date", (q) => q.eq("goalId", goal._id).eq("date", date))
      .unique();
    if (done && !existing) {
      await ctx.db.insert("goalCheckins", { userId, goalId: goal._id, date, auto: true });
      reward = mergeRewards(reward, await award(ctx, userId, { source: "goal", refKey: `goal:${goal._id}:${date}`, date }));
    } else if (!done && existing?.auto) {
      await ctx.db.delete(existing._id);
    }
  }
  return reward;
}
