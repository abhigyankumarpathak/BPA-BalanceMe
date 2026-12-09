import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { getProgressRow, requireUser } from "./lib";
import {
  BEDTIMES,
  DEFAULT_SETTINGS,
  FOCUS_AREAS,
  NUDGE_MINUTES,
  POP_COLOR_VALUES,
  RECAP_STYLE_LEVEL,
  ROOM_BACKDROPS,
  STONE_STYLES,
  styleLevel,
  RECAP_STYLES,
} from "./options";

// The signed-in user's settings, with defaults for anything not saved yet.
// Returns null when signed out (the app is switching accounts).
export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const row = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (row === null) return { ...DEFAULT_SETTINGS };
    const { _id, _creationTime, userId: _owner, ...saved } = row;
    return { ...DEFAULT_SETTINGS, ...saved };
  },
});

const fields = {
  dailyGoalMinutes: v.optional(v.number()),
  focusAreas: v.optional(v.array(v.string())),
  popColor: v.optional(v.string()),
  weeklySummary: v.optional(v.boolean()),
  reduceMotion: v.optional(v.boolean()),
  showNameInRooms: v.optional(v.boolean()),
  nudgeLongScroll: v.optional(v.boolean()),
  nudgeAfterMinutes: v.optional(v.number()),
  nudgeUsualTimes: v.optional(v.boolean()),
  nudgeBedtime: v.optional(v.boolean()),
  bedtime: v.optional(v.string()),
  favoriteSwaps: v.optional(v.array(v.string())),
  recapStyle: v.optional(v.string()),
  stoneStyle: v.optional(v.string()),
  roomBackdrop: v.optional(v.string()),
  showXp: v.optional(v.boolean()),
};

// Saves only the fields that are passed in
export const update = mutation({
  args: fields,
  handler: async (ctx, patch) => {
    const userId = await requireUser(ctx);
    const bad = (msg: string) => {
      throw new Error(msg);
    };
    const g = patch.dailyGoalMinutes;
    if (g !== undefined && (!Number.isInteger(g) || g < 15 || g > 24 * 60)) bad("Daily goal is out of range");
    if (patch.focusAreas && patch.focusAreas.some((a) => !FOCUS_AREAS.includes(a))) bad("Unknown focus area");
    if (patch.focusAreas && new Set(patch.focusAreas).size !== patch.focusAreas.length) bad("Focus areas repeat");
    if (patch.popColor !== undefined && !POP_COLOR_VALUES.includes(patch.popColor)) bad("Unknown pop color");
    if (patch.nudgeAfterMinutes !== undefined && !NUDGE_MINUTES.includes(patch.nudgeAfterMinutes)) bad("Unknown nudge time");
    if (patch.bedtime !== undefined && !BEDTIMES.includes(patch.bedtime)) bad("Unknown bedtime");
    if (patch.recapStyle !== undefined && !RECAP_STYLES.includes(patch.recapStyle)) bad("Unknown recap style");
    if (patch.favoriteSwaps && (patch.favoriteSwaps.length > 50 || patch.favoriteSwaps.some((s) => !s.trim() || s.length > 40)))
      bad("Favorites must be 1 to 40 characters, 50 at most");

    // Leave out anything not passed in, so it isn't cleared
    const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
    const row = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    // A recap card style opens at a level
    // Recap card styles, stone styles and room backdrops each open at a level
    if (patch.stoneStyle !== undefined && !STONE_STYLES.some((x) => x.key === patch.stoneStyle)) bad("Unknown stone style");
    if (patch.roomBackdrop !== undefined && !ROOM_BACKDROPS.some((x) => x.key === patch.roomBackdrop)) bad("Unknown room backdrop");
    const level = (await getProgressRow(ctx, userId))?.level ?? 1;
    if (
      (patch.recapStyle !== undefined && level < RECAP_STYLE_LEVEL[patch.recapStyle]) ||
      (patch.stoneStyle !== undefined && level < styleLevel(STONE_STYLES, patch.stoneStyle)) ||
      (patch.roomBackdrop !== undefined && level < styleLevel(ROOM_BACKDROPS, patch.roomBackdrop))
    )
      bad("Not earned yet");
    if (row === null) await ctx.db.insert("settings", { ...DEFAULT_SETTINGS, ...changes, userId });
    else await ctx.db.patch(row._id, changes);
  },
});
