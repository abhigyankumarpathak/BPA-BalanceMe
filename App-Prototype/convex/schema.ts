import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row per account. The login email and password live in the auth components.
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  }),

  // Profile choices. Missing rows fall back to DEFAULT_SETTINGS in options.ts.
  settings: defineTable({
    userId: v.id("users"),
    dailyGoalMinutes: v.number(),
    focusAreas: v.array(v.string()),
    popColor: v.string(),
    weeklySummary: v.boolean(),
    reduceMotion: v.boolean(),
    nudgeLongScroll: v.boolean(),
    nudgeAfterMinutes: v.number(),
    nudgeUsualTimes: v.boolean(),
    nudgeBedtime: v.boolean(),
    bedtime: v.string(),
    favoriteSwaps: v.array(v.string()),
    recapStyle: v.string(),
    stoneStyle: v.optional(v.string()),
    roomBackdrop: v.optional(v.string()),
    // Highest stone reached on the old goal stack. No longer written: XP levels took over, and
    // progress.setup reads it once so nobody drops below the stones they had.
    bestStone: v.optional(v.number()),
    // Show XP numbers, the avatar ring and level-up sheets (optional so older rows still load)
    showXp: v.optional(v.boolean()),
    // Friends see your level next to your name (off unless turned on)
    shareLevel: v.optional(v.boolean()),
    // No longer used, now that rooms are friends-only. Kept so rows saved before still load.
    showNameInRooms: v.optional(v.boolean()),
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
    // Up to 2 from FEELINGS in options.ts. Private, like the note.
    feelings: v.optional(v.array(v.string())),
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

  // Each account's friend code. It's the only way to find someone.
  friendCodes: defineTable({
    userId: v.id("users"),
    code: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_code", ["code"]),

  // Friend requests waiting for an answer. hidden is true when the receiver had blocked the
  // sender: the receiver never sees it, and the sender isn't told.
  friendRequests: defineTable({
    fromId: v.id("users"),
    toId: v.id("users"),
    createdAt: v.number(),
    hidden: v.boolean(),
  })
    .index("by_to", ["toId"])
    .index("by_from", ["fromId"])
    .index("by_pair", ["fromId", "toId"]),

  // Two rows per friendship, one for each person
  friends: defineTable({
    userId: v.id("users"),
    friendId: v.id("users"),
    since: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_pair", ["userId", "friendId"]),

  // userId blocked blockedId
  blocks: defineTable({
    userId: v.id("users"),
    blockedId: v.id("users"),
    at: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_pair", ["userId", "blockedId"]),

  // Codes tried and requests sent per day, so nobody can guess codes
  codeTries: defineTable({
    userId: v.id("users"),
    date: v.string(),
    count: v.number(),
    sent: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  // Preset messages between friends, one a day for each friend. seen is set once the app has shown it.
  cheers: defineTable({
    fromId: v.id("users"),
    toId: v.id("users"),
    message: v.union(
      v.literal("gotThis"),
      v.literal("proud"),
      v.literal("goodLuck"),
      v.literal("thinking"),
      v.literal("niceWeek"),
      v.literal("studyLater"),
    ),
    date: v.string(),
    at: v.number(),
    seen: v.boolean(),
  })
    .index("by_to_at", ["toId", "at"])
    .index("by_from_to_date", ["fromId", "toId", "date"]),

  // Study rooms. Only the host's friends can see or join one, and it ends when everyone has left.
  rooms: defineTable({
    hostId: v.id("users"),
    name: v.union(v.literal("homework"), v.literal("reading"), v.literal("essay"), v.literal("exam")),
    createdAt: v.number(),
  }).index("by_host", ["hostId"]),

  // Who is in a room right now. lastSeen is updated every 30 seconds while someone is in it.
  roomMembers: defineTable({
    roomId: v.id("rooms"),
    userId: v.id("users"),
    joinedAt: v.number(),
    lastSeen: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_user", ["userId"]),

  // Invites from the host. Dismissed ones are kept, so nobody is asked twice for the same room.
  roomInvites: defineTable({
    roomId: v.id("rooms"),
    fromId: v.id("users"),
    toId: v.id("users"),
    at: v.number(),
    dismissed: v.boolean(),
  })
    .index("by_to", ["toId"])
    .index("by_room_to", ["roomId", "toId"]),

  // Badges someone has earned. Each one is only ever added once.
  badges: defineTable({
    userId: v.id("users"),
    key: v.string(),
    earnedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_key", ["userId", "key"]),

  // XP and level, one row per user. counts keeps running totals of each kind of action.
  progress: defineTable({
    userId: v.id("users"),
    xp: v.number(),
    level: v.number(),
    longestStreak: v.number(),
    counts: v.record(v.string(), v.number()),
    lastWelcome: v.optional(v.string()),
    setupDone: v.boolean(),
  }).index("by_user", ["userId"]),

  // Every time XP was given. xp is 0 when a limit was reached, so the day still counts.
  // refKey stops the same thing from counting twice (for example mood:2026-12-08).
  xpEvents: defineTable({
    userId: v.id("users"),
    date: v.string(),
    at: v.number(),
    source: v.union(
      v.literal("mood"),
      v.literal("log"),
      v.literal("plan"),
      v.literal("goal"),
      v.literal("focus"),
      v.literal("win"),
      v.literal("nudge"),
      v.literal("reset"),
      v.literal("weekly"),
      v.literal("dayBonus"),
      v.literal("carryOver"),
    ),
    refKey: v.string(),
    xp: v.number(),
  })
    .index("by_user_date", ["userId", "date"])
    .index("by_user_ref", ["userId", "refKey"]),

  // The weekly question: what helped most, 1 or 2 from WEEKLY_HELPERS in options.ts.
  // weekStart is that week's Monday.
  weeklyReflections: defineTable({
    userId: v.id("users"),
    weekStart: v.string(),
    helped: v.array(v.string()),
    at: v.number(),
  }).index("by_user_week", ["userId", "weekStart"]),

  // Finished "Take a minute" resets. The kind words someone types are never sent or saved.
  resets: defineTable({
    userId: v.id("users"),
    date: v.string(),
    at: v.number(),
    kind: v.union(v.literal("breathe"), v.literal("ground"), v.literal("stretch"), v.literal("kind")),
    after: v.optional(v.union(v.literal("better"), v.literal("same"), v.literal("worse"))),
  }).index("by_user_date", ["userId", "date"]),

  // Scroll check-ins and how the user answered them
  nudgeEvents: defineTable({
    userId: v.id("users"),
    at: v.number(),
    kind: v.union(v.literal("longScroll"), v.literal("usualTime"), v.literal("bedtime")),
    response: v.union(v.literal("swap"), v.literal("snooze"), v.literal("good"), v.literal("dismissed")),
    swapTitle: v.optional(v.string()),
  }).index("by_user_at", ["userId", "at"]),
});
