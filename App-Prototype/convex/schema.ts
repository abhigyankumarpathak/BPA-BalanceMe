import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row per account. The login email and password live in the auth components.
  users: defineTable({
    name: v.optional(v.string()),
  }),

  // Profile choices. Missing rows fall back to DEFAULT_SETTINGS in options.ts.
  settings: defineTable({
    userId: v.id("users"),
    dailyGoalMinutes: v.number(),
    focusAreas: v.array(v.string()),
    popColor: v.string(),
    weeklySummary: v.boolean(),
    reduceMotion: v.boolean(),
    showNameInRooms: v.boolean(),
    nudgeLongScroll: v.boolean(),
    nudgeAfterMinutes: v.number(),
    nudgeUsualTimes: v.boolean(),
    nudgeBedtime: v.boolean(),
    bedtime: v.string(),
    favoriteSwaps: v.array(v.string()),
    recapStyle: v.string(),
  }).index("by_user", ["userId"]),
});
