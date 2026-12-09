import { getAuthUserId } from "@convex-dev/auth/server";
import { MutationCtx, QueryCtx } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";
import {
  badgeName,
  badgesFor,
  DAILY_XP_CAP,
  DEFAULT_SETTINGS,
  isDateKey,
  isOverPlan,
  levelFor,
  levelName,
  levelStart,
  MAX_FRIENDS,
  shiftDate,
  streakFrom,
  todayThree,
  weekDays,
  xpFor,
  XpSource,
} from "./options";

// The signed-in user's id, or an error for anyone signed out
export async function requireUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

export function checkDate(date: string) {
  if (!isDateKey(date)) throw new Error("Dates must look like YYYY-MM-DD");
}

// First name only, 20 letters at most. The only thing other people ever see besides a shared level.
export async function firstName(ctx: QueryCtx, userId: Id<"users">) {
  const user = await ctx.db.get(userId);
  return user?.name?.trim().split(/\s+/)[0]?.slice(0, 20) || "Friend";
}

export const friendRow = (ctx: QueryCtx, userId: Id<"users">, friendId: Id<"users">) =>
  ctx.db.query("friends").withIndex("by_pair", (q) => q.eq("userId", userId).eq("friendId", friendId)).first();

export const blockRow = (ctx: QueryCtx, userId: Id<"users">, blockedId: Id<"users">) =>
  ctx.db.query("blocks").withIndex("by_pair", (q) => q.eq("userId", userId).eq("blockedId", blockedId)).first();

export const friendsOf = (ctx: QueryCtx, userId: Id<"users">) =>
  ctx.db.query("friends").withIndex("by_user", (q) => q.eq("userId", userId)).take(MAX_FRIENDS);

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
// balanced is true when the action finished Today's three.
// badges are the names of any new badges.
export type Reward = { xp: number; xpTotal: number; level: number; levelName: string; levelUp: boolean; balanced?: boolean; badges?: string[] };

// Two rewards from the same action (say a log that also checked off a goal) as one
export function mergeRewards(a: Reward | null, b: Reward | null): Reward | null {
  if (!a || !b) return a || b;
  return {
    xp: a.xp + b.xp,
    xpTotal: b.xpTotal,
    level: b.level,
    levelName: b.levelName,
    levelUp: a.levelUp || b.levelUp,
    balanced: a.balanced || b.balanced,
    badges: [...(a.badges ?? []), ...(b.badges ?? [])],
  };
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
  const patch: Partial<Doc<"progress">> = { xp: total, level, counts: { ...progress.counts, [source]: (progress.counts[source] ?? 0) + 1 } };
  // The first thing done on a day can only make the streak longer, so check the record then
  if (!today.some((e) => e.source !== "carryOver")) {
    const { streak } = streakFrom(await activeDates(ctx, userId, date), date);
    if (streak > progress.longestStreak) patch.longestStreak = streak;
  }
  await ctx.db.patch(progress._id, patch);
  let reward: Reward = { xp, xpTotal: total, level, levelName: levelName(level), levelUp: level > progress.level };

  // Finishing Today's three gives the day bonus, once a day
  if (source !== "dayBonus") {
    const before = todayThree(today.map((e) => e.source));
    const after = todayThree([...today.map((e) => e.source), source]);
    if (after.balanced && !before.balanced) {
      const bonus = await award(ctx, userId, { source: "dayBonus", refKey: `day:${date}`, date });
      reward = { ...(mergeRewards(reward, bonus) as Reward), balanced: true };
    }
    const badges = await checkBadges(ctx, userId, date);
    if (badges.length) reward = { ...reward, badges };
  }
  return reward;
}

// Adds any badges the account has just earned and returns their names
export async function checkBadges(ctx: MutationCtx, userId: Id<"users">, today: string) {
  const progress = await getProgressRow(ctx, userId);
  if (!progress) return [];
  const events = await ctx.db
    .query("xpEvents")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", shiftDate(today, -70)).lte("date", today))
    .collect();
  const active = [...new Set(events.filter((e) => e.source !== "carryOver").map((e) => e.date))];
  const { streak } = streakFrom(active, today);
  const earned = badgesFor({ counts: progress.counts, streak, ...weekDays(events, today) });
  const have = new Set(
    (await ctx.db.query("badges").withIndex("by_user", (q) => q.eq("userId", userId)).collect()).map((b) => b.key),
  );
  const fresh = earned.filter((k) => !have.has(k));
  for (const key of fresh) await ctx.db.insert("badges", { userId, key, earnedAt: Date.now() });
  return fresh.map(badgeName);
}

// Days with anything done in the last 10 weeks (the carry-over from before XP doesn't count)
export async function activeDates(ctx: QueryCtx, userId: Id<"users">, today: string) {
  const events = await ctx.db
    .query("xpEvents")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", shiftDate(today, -70)).lte("date", today))
    .collect();
  return [...new Set(events.filter((e) => e.source !== "carryOver").map((e) => e.date))];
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
