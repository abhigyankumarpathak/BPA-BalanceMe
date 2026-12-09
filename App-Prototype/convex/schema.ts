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
    // Highest stone reached on the goal stack (optional so rows saved before goals still load)
    bestStone: v.optional(v.number()),
    // No longer used (the tip lines were removed). Kept so rows saved before still load.
    dismissedTips: v.optional(v.array(v.string())),
  }).index("by_user", ["userId"]),

  // One screen time log per user per day
  screenLogs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    minutes: v.number(),
    busiestTime: v.optional(
      v.union(v.literal("morning"), v.literal("afternoon"), v.literal("evening"), v.literal("lateNight")),
    ),
    triggers: v.array(v.string()),
  }).index("by_user_date", ["userId", "date"]),

  // One mood check-in per user per day
  moodCheckins: defineTable({
    userId: v.id("users"),
    date: v.string(),
    mood: v.number(),
    note: v.optional(v.string()),
    at: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  // Flexible goals, counted in days a week. Removing a goal sets active to false.
  goals: defineTable({
    userId: v.id("users"),
    title: v.string(),
    why: v.optional(v.string()),
    kind: v.union(v.literal("screen"), v.literal("offline"), v.literal("focus"), v.literal("bedtime"), v.literal("custom")),
    daysPerWeek: v.number(),
    active: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  // One row per goal per day it was done. auto is set when the app checked it off by itself.
  goalCheckins: defineTable({
    userId: v.id("users"),
    goalId: v.id("goals"),
    date: v.string(),
    auto: v.optional(v.boolean()),
  })
    .index("by_goal_date", ["goalId", "date"])
    .index("by_user", ["userId"]),

  // Focus sessions of a minute or longer. completed is false when ended early.
  focusSessions: defineTable({
    userId: v.id("users"),
    date: v.string(),
    startedAt: v.number(),
    plannedMinutes: v.number(),
    actualMinutes: v.number(),
    sound: v.union(v.literal("rain"), v.literal("forest"), v.literal("lofi"), v.literal("waves"), v.literal("fireplace"), v.literal("piano"), v.literal("none")),
    completed: v.boolean(),
    roomKey: v.optional(v.string()),
  }).index("by_user_date", ["userId", "date"]),

  // Swap ideas the user added (the built-in ones live in options.ts)
  swapIdeas: defineTable({
    userId: v.id("users"),
    title: v.string(),
    category: v.union(v.literal("reading"), v.literal("creative"), v.literal("social"), v.literal("active")),
    minutes: v.number(),
  }).index("by_user", ["userId"]),

  // Every time someone did a swap instead of scrolling
  offlineWins: defineTable({
    userId: v.id("users"),
    date: v.string(),
    title: v.string(),
    category: v.union(v.literal("reading"), v.literal("creative"), v.literal("social"), v.literal("active")),
    minutes: v.number(),
    source: v.union(v.literal("swap"), v.literal("nudge")),
  }).index("by_user_date", ["userId", "date"]),

  // Who is in a study room right now. lastSeen is updated every 30 seconds while someone is in a room.
  roomPresence: defineTable({
    userId: v.id("users"),
    roomKey: v.union(v.literal("homework"), v.literal("reading"), v.literal("essay"), v.literal("exam")),
    displayName: v.string(),
    joinedAt: v.number(),
    lastSeen: v.number(),
  })
    .index("by_room", ["roomKey"])
    .index("by_user", ["userId"]),

  // Scroll check-ins and how the user answered them
  nudgeEvents: defineTable({
    userId: v.id("users"),
    at: v.number(),
    kind: v.union(v.literal("longScroll"), v.literal("usualTime"), v.literal("bedtime")),
    response: v.union(v.literal("swap"), v.literal("snooze"), v.literal("good"), v.literal("dismissed")),
    swapTitle: v.optional(v.string()),
  }).index("by_user_at", ["userId", "at"]),
});
