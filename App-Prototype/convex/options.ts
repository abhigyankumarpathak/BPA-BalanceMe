// Choices and defaults shared by the app and the backend, so both always agree.

export const POP_COLOR_VALUES = ["#f2a65a", "#ef7d6b", "#9a8cf2", "#f2c94c"];

export const FOCUS_AREAS = ["Social media", "Sleep", "Focus for school", "Mood", "Gaming", "Video"];

export const NUDGE_MINUTES = [15, 20, 30, 45];
export const BEDTIMES = ["21:00", "22:00", "23:00", "00:00"];
export const RECAP_STYLES = ["stones", "waves", "sunrise", "dots"];
// The level each recap card style opens at
export const RECAP_STYLE_LEVEL: Record<string, number> = { stones: 1, waves: 2, sunrise: 4, dots: 6 };

// Used until someone changes a setting (and for the demo account)
export const DEFAULT_SETTINGS = {
  dailyGoalMinutes: 210,
  focusAreas: ["Social media", "Sleep"],
  popColor: "#f2a65a",
  weeklySummary: true,
  reduceMotion: false,
  showNameInRooms: true,
  nudgeLongScroll: true,
  nudgeAfterMinutes: 30,
  nudgeUsualTimes: false,
  nudgeBedtime: false,
  bedtime: "22:00",
  favoriteSwaps: [] as string[],
  recapStyle: "stones",
  showXp: true,
};

// Screen time logs
export const MAX_LOG_MINUTES = 16 * 60 + 45;
export const BUSIEST_TIMES = ["morning", "afternoon", "evening", "lateNight"] as const;
export const TRIGGERS = [
  "Boredom",
  "Notifications",
  "Habit",
  "Talking to friends",
  "Putting something off",
  "Winding down",
];

// Mood check-ins
export const MAX_NOTE = 200;
// What's going on, picked with a check-in (up to 2). Private, like notes.
export const FEELINGS = ["Stressed", "Anxious", "Tired", "Lonely", "Bored", "Overwhelmed", "Calm", "Proud"];
export const MAX_FEELINGS = 2;

// "Take a minute" resets
export const RESET_KINDS = ["breathe", "ground", "stretch", "kind"] as const;
export const RESET_AFTER = ["better", "same", "worse"] as const;

// Within 5 minutes of the plan counts as on plan
export const isOverPlan = (minutes: number, plan: number) => minutes - plan > 5;

// Goals
export const GOAL_KINDS = ["screen", "offline", "focus", "bedtime", "custom"] as const;
export const MAX_GOALS = 5;
export const MAX_GOAL_TITLE = 40;
export const MAX_GOAL_WHY = 80;

// ---- XP and levels ----
// XP only comes from healthy actions, has a limit for every kind of action, and is never taken away.
// Nothing here depends on using your phone more.
export const XP_SOURCES = ["mood", "log", "plan", "goal", "focus", "win", "nudge", "reset", "weekly", "dayBonus", "carryOver"] as const;
export type XpSource = (typeof XP_SOURCES)[number];
// XP for each action and how many times a day it counts
export const XP_RULES: Record<string, { xp: number; perDay: number }> = {
  mood: { xp: 10, perDay: 1 },
  log: { xp: 10, perDay: 1 },
  // near your plan: under it, or no more than 5 minutes over
  plan: { xp: 5, perDay: 1 },
  goal: { xp: 10, perDay: 3 },
  // a session ended early after 10 minutes or more gets FOCUS_EARLY_XP, and counts toward the same 3
  focus: { xp: 15, perDay: 3 },
  win: { xp: 5, perDay: 4 },
  nudge: { xp: 5, perDay: 2 },
  reset: { xp: 10, perDay: 2 },
  weekly: { xp: 20, perDay: 1 },
  dayBonus: { xp: 15, perDay: 1 },
};
export const FOCUS_EARLY_XP = 5;
export const FOCUS_EARLY_MINUTES = 10;
// Anything past this in a day still saves and still counts for the day, it just gives 0 XP
export const DAILY_XP_CAP = 120;

// How much XP an action earns, given what was already earned that day ({ source, xp } rows).
// The carry-over from before XP existed never counts toward a day's limits.
export function xpFor(source: string, today: { source: string; xp: number }[], amount = XP_RULES[source].xp) {
  const rule = XP_RULES[source];
  if (today.filter((e) => e.source === source).length >= rule.perDay) return 0;
  const earned = today.filter((e) => e.source !== "carryOver").reduce((sum, e) => sum + e.xp, 0);
  return Math.max(0, Math.min(amount, DAILY_XP_CAP - earned));
}

// One stone per level up to 7, then the sun rises over the stack. Levels are never lost.
export const LEVELS = [
  { name: "Pebble", xp: 0 },
  { name: "Skipping Stone", xp: 100 },
  { name: "River Stone", xp: 250 },
  { name: "Steady Stone", xp: 450 },
  { name: "Balancer", xp: 700 },
  { name: "Stacker", xp: 1000 },
  { name: "Cairn", xp: 1400 },
  { name: "Trail Marker", xp: 1900 },
  { name: "Ridge", xp: 2500 },
  { name: "Sunrise", xp: 3200 },
];
// After level 10, every level is another 800 XP (Sunrise 2, Sunrise 3, ...)
export const XP_PER_LEVEL_AFTER_10 = 800;

export function levelFor(xp: number) {
  const top = LEVELS[LEVELS.length - 1].xp;
  if (xp >= top) return LEVELS.length + Math.floor((xp - top) / XP_PER_LEVEL_AFTER_10);
  let level = 1;
  LEVELS.forEach((l, i) => xp >= l.xp && (level = i + 1));
  return level;
}
// Total XP where a level starts
export const levelStart = (level: number) =>
  level <= LEVELS.length ? LEVELS[Math.max(1, level) - 1].xp : LEVELS[LEVELS.length - 1].xp + (level - LEVELS.length) * XP_PER_LEVEL_AFTER_10;
export const levelName = (level: number) => (level <= LEVELS.length ? LEVELS[Math.max(1, level) - 1].name : `Sunrise ${level - LEVELS.length + 1}`);

// Everything the app shows about a total: level, name, where it started and what's next
export function levelInfo(xp: number) {
  const level = levelFor(xp);
  return { xp, level, levelName: levelName(level), levelXp: levelStart(level), nextXp: levelStart(level + 1), nextName: levelName(level + 1) };
}

// What a new level brings, shown in the level-up sheet
export const LEVEL_REWARDS: Record<number, string> = {
  2: "Waves recap card",
  4: "Sunrise recap card",
  6: "Dots recap card",
};

// Focus sessions
export const FOCUS_LENGTHS = [15, 25, 45];

// Swap ideas and offline wins
export const SWAP_CATEGORIES = ["reading", "creative", "social", "active"] as const;
export const SWAP_MINUTES = [5, 10, 15, 20, 30];
export const MAX_SWAP_TITLE = 40;
export const MAX_MY_SWAPS = 30;
// Built-in ideas: [title, category, minutes]
export const BUILT_IN_SWAPS: [string, (typeof SWAP_CATEGORIES)[number], number][] = [
  ["Read a chapter of your book", "reading", 20],
  ["Read an article you saved", "reading", 10],
  ["Read one poem", "reading", 3],
  ["Doodle for five minutes", "creative", 5],
  ["Write three lines in a journal", "creative", 5],
  ["Practice an instrument", "creative", 15],
  ["Call someone you miss", "social", 10],
  ["Help make dinner", "social", 20],
  ["Play a card or board game", "social", 20],
  ["Take a quick walk outside", "active", 10],
  ["Stretch for five minutes", "active", 5],
  ["Dance to one song", "active", 3],
];
// Offline wins that add up to this many minutes in a day check off "Spend 30 minutes offline"
export const OFFLINE_GOAL_MINUTES = 30;

// Study rooms: everyone runs on the same clock, 25 minutes of focus then 5 of break,
// starting on the hour and the half hour
export const ROOM_KEYS = ["homework", "reading", "essay", "exam"] as const;
export const ROOM_FOCUS_MINUTES = 25;
export const ROOM_BREAK_MINUTES = 5;
// Someone who hasn't checked in for this long has left (closed the app without leaving)
export const ROOM_STALE_MS = 90000;

// Scroll check-ins
export const NUDGE_KINDS = ["longScroll", "usualTime", "bedtime"] as const;

// Dates are always the device's local date as YYYY-MM-DD, sent by the app
export const isDateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
