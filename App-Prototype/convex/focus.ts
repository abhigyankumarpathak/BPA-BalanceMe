import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { autoCheck, checkDate, requireUser } from "./lib";
import { FOCUS_LENGTHS } from "./options";

const sound = v.union(v.literal("rain"), v.literal("forest"), v.literal("lofi"), v.literal("waves"), v.literal("fireplace"), v.literal("piano"), v.literal("none"));
const roomKey = v.union(v.literal("homework"), v.literal("reading"), v.literal("essay"), v.literal("exam"));

// Saves a finished or ended-early session. A finished one checks off "Finish a focus session" goals.
// Returns the goal stack total and new stone, if that check-off added one.
export const save = mutation({
  args: {
    date: v.string(),
    startedAt: v.number(),
    plannedMinutes: v.number(),
    actualMinutes: v.number(),
    sound,
    completed: v.boolean(),
    // Set when the session was a focus block in a study room
    roomKey: v.optional(roomKey),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    checkDate(args.date);
    if (!FOCUS_LENGTHS.includes(args.plannedMinutes)) throw new Error("Unknown session length");
    const m = args.actualMinutes;
    if (!Number.isInteger(m) || m < 1 || m > args.plannedMinutes) throw new Error("Sessions under a minute aren't saved");
    await ctx.db.insert("focusSessions", { userId, ...args });
    if (!args.completed) return { total: null, newStone: null };
    return autoCheck(ctx, userId, "focus", args.date, true);
  },
});

// The user's sessions from one date to another (both included)
export const range = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    checkDate(from);
    checkDate(to);
    const rows = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(500);
    return rows.map(({ date, startedAt, plannedMinutes, actualMinutes, sound, completed }) => ({
      date,
      startedAt,
      plannedMinutes,
      actualMinutes,
      sound,
      completed,
    }));
  },
});
