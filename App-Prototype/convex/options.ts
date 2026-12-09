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
  nudgeLongScroll: true,
  nudgeAfterMinutes: 30,
  nudgeUsualTimes: false,
  nudgeBedtime: false,
  bedtime: "22:00",
  favoriteSwaps: [] as string[],
  recapStyle: "stones",
  stoneStyle: "classic",
  roomBackdrop: "plain",
  showXp: true,
  shareLevel: false,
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

// The weekly question on the recap (pick up to 2)
export const WEEKLY_HELPERS = ["Sleep", "Friends and family", "Time outside", "Focus sessions", "Less scrolling", "Music", "Something else"];
export const MAX_HELPERS = 2;

// "What helps you": compares the average mood on days with something against days without it.
// Rows are days with a check-in. near is null on days with no screen time logged, so those days
// don't count either way.
export type HelpDay = { date: string; mood: number; win: boolean; focus: boolean; reset: boolean; near: boolean | null };
export const HELP_DAYS = 28;
export const HELP_MIN_CHECKINS = 7;
const HELP_MIN_SIDE = 3;
const HELP_MIN_GAP = 0.5;
export function whatHelps(days: HelpDay[]) {
  if (days.length < HELP_MIN_CHECKINS) return { state: "early" as const };
  const average = (list: HelpDay[]) => list.reduce((sum, d) => sum + d.mood, 0) / list.length;
  let best: { key: "win" | "focus" | "near" | "reset"; withIt: number; without: number; gap: number } | null = null;
  for (const key of ["win", "focus", "near", "reset"] as const) {
    const yes = days.filter((d) => d[key] === true);
    const no = days.filter((d) => d[key] === false);
    if (yes.length < HELP_MIN_SIDE || no.length < HELP_MIN_SIDE) continue;
    const withIt = average(yes);
    const without = average(no);
    const gap = withIt - without;
    if (gap >= HELP_MIN_GAP && (!best || gap > best.gap)) best = { key, withIt, without, gap };
  }
  return best ? { state: "found" as const, ...best } : { state: "none" as const };
}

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

// ---- Today's three and the streak ----
// Today's three: a mood check-in, a screen time log, and one healthy step
export const STEP_SOURCES = ["goal", "focus", "win", "reset"];
export function todayThree(sources: string[]) {
  const mood = sources.includes("mood");
  const log = sources.includes("log");
  const step = sources.some((s) => STEP_SOURCES.includes(s));
  return { mood, log, step, balanced: mood && log && step };
}

// Plain date math on "YYYY-MM-DD" keys (the server has no time zone of its own)
const DAY_MS = 86400000;
const toMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const toKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const shiftDate = (d: string, n: number) => toKey(toMs(d) + n * DAY_MS);
export const daysBetween = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY_MS);
export const mondayOf = (d: string) => shiftDate(d, -((new Date(toMs(d)).getUTCDay() + 6) % 7));

// Every Monday to Sunday week has 2 rest days built in, so missing a day or two never ends
// anything. A streak only ends when one week has a third missed day, and then nothing is said:
// the next active day is just day 1. Today is still open, so it never counts as missed.
export const REST_DAYS = 2;
export function streakFrom(activeDates: string[], today: string) {
  const active = new Set(activeDates);
  const first = activeDates.reduce((min, d) => (d < min ? d : min), today);
  const missed: Record<string, number> = {};
  let streak = active.has(today) ? 1 : 0;
  for (let d = shiftDate(today, -1); d >= first; d = shiftDate(d, -1)) {
    if (active.has(d)) {
      streak++;
      continue;
    }
    const week = mondayOf(d);
    missed[week] = (missed[week] ?? 0) + 1;
    if (missed[week] > REST_DAYS) break;
  }
  const restLeft = Math.max(0, REST_DAYS - (missed[mondayOf(today)] ?? 0));
  return { streak, restLeft };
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
  3: "Speckled stones",
  4: "Sunrise recap card",
  5: "Rain room backdrop",
  6: "Dots recap card",
  7: "Pop stones",
  8: "Hills room backdrop",
  9: "Night stones",
  10: "Night sky room backdrop, and the sun on your stack",
};

// ---- Rewards and badges ----
// Rewards are only looks: nothing in the app is ever held back behind a level.
export const STONE_STYLES = [
  { key: "classic", name: "Classic", level: 1 },
  { key: "speckled", name: "Speckled", level: 3 },
  { key: "pop", name: "Pop", level: 7 },
  { key: "night", name: "Night", level: 9 },
];
export const ROOM_BACKDROPS = [
  { key: "plain", name: "Plain", level: 1 },
  { key: "rain", name: "Rain", level: 5 },
  { key: "hills", name: "Hills", level: 8 },
  { key: "night", name: "Night sky", level: 10 },
];
export const styleLevel = (list: { key: string; level: number }[], key?: string) => list.find((x) => x.key === key)?.level ?? 1;

export const BADGES = [
  { key: "firstMood", name: "First check-in", how: "Do your first mood check-in", icon: "happy-outline" },
  { key: "firstLog", name: "Real number", how: "Log your screen time for the first time", icon: "time-outline" },
  { key: "firstFocus", name: "Locked in", how: "Finish your first focus session", icon: "timer-outline" },
  { key: "firstWin", name: "Touched grass", how: "Log your first offline win", icon: "leaf-outline" },
  { key: "firstReset", name: "Deep breath", how: 'Finish your first "Take a minute"', icon: "heart-outline" },
  { key: "firstFriend", name: "Plus one", how: "Add your first friend", icon: "person-add-outline" },
  { key: "streak3", name: "Warming up", how: "Reach a 3-day streak", icon: "sunny-outline" },
  { key: "streak7", name: "Full week", how: "Reach a 7-day streak", icon: "calendar-outline" },
  { key: "streak30", name: "Steady", how: "Reach a 30-day streak", icon: "ribbon-outline" },
  { key: "comeback", name: "Came back", how: "Come back after a few days away. That counts.", icon: "refresh-outline" },
  { key: "honestWeek", name: "Honest week", how: "Log your screen time all 7 days of a week", icon: "checkmark-done-outline" },
  { key: "planWeek", name: "On plan", how: "Stay near your plan 5 days in one week", icon: "flag-outline" },
  { key: "focus10", name: "Ten sessions", how: "Finish 10 focus sessions", icon: "hourglass-outline" },
  { key: "wins25", name: "Offline regular", how: "Log 25 offline wins", icon: "walk-outline" },
  { key: "moods30", name: "In tune", how: "Do 30 mood check-ins", icon: "musical-notes-outline" },
  { key: "resets10", name: "Calm keeper", how: "Finish 10 resets", icon: "water-outline" },
  { key: "firstCheer", name: "Hype friend", how: "Send your first cheer", icon: "megaphone-outline" },
  { key: "studyBuddy", name: "Study buddy", how: "Finish a focus block in a room with a friend", icon: "people-outline" },
];
export const badgeName = (key: string) => BADGES.find((b) => b.key === key)?.name ?? key;

// Which badges these numbers have earned. counts are the running totals in progress.counts,
// logDays and planDays are this week's days with a log, and days near the plan.
export function badgesFor({ counts, streak, logDays, planDays }: { counts: Record<string, number>; streak: number; logDays: number; planDays: number }) {
  const c = (k: string) => counts[k] ?? 0;
  const rules: Record<string, boolean> = {
    firstMood: c("mood") >= 1,
    firstLog: c("log") >= 1,
    firstFocus: c("focus") >= 1,
    firstWin: c("win") >= 1,
    firstReset: c("reset") >= 1,
    firstFriend: c("friends") >= 1,
    streak3: streak >= 3,
    streak7: streak >= 7,
    streak30: streak >= 30,
    comeback: c("welcomes") >= 1,
    honestWeek: logDays >= 7,
    planWeek: planDays >= 5,
    focus10: c("focus") >= 10,
    wins25: c("win") >= 25,
    moods30: c("mood") >= 30,
    resets10: c("reset") >= 10,
    firstCheer: c("cheers") >= 1,
    studyBuddy: c("buddyBlocks") >= 1,
  };
  return BADGES.filter((b) => rules[b.key]).map((b) => b.key);
}

// This week's (Monday to today) days with a log, and days near the plan, from { source, date } rows
export function weekDays(events: { source: string; date: string }[], today: string) {
  const monday = shiftDate(today, -((new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7));
  const days = (src: string) => new Set(events.filter((e) => e.source === src && e.date >= monday && e.date <= today).map((e) => e.date)).size;
  return { logDays: days("log"), planDays: days("plan"), monday };
}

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

// Friends
// No 0, 1, I, L or O in codes, since they're easy to mix up
export const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;
export const MAX_FRIENDS = 50;
export const MAX_CODE_TRIES = 20;
export const MAX_REQUESTS_A_DAY = 10;
export const REQUEST_DAYS = 14;
// "7kq 3xp" -> "7KQ3XP"
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const requestExpired = (createdAt: number, now: number) => now - createdAt > REQUEST_DAYS * 86400000;

// Cheers: the only messages friends can send each other
export const CHEERS = [
  { key: "gotThis", text: "You've got this" },
  { key: "proud", text: "Proud of you" },
  { key: "goodLuck", text: "Good luck today" },
  { key: "thinking", text: "Thinking of you" },
  { key: "niceWeek", text: "Nice work this week" },
  { key: "studyLater", text: "Study room later?" },
] as const;
export const cheerText = (key: string) => CHEERS.find((c) => c.key === key)?.text ?? "";
// Circle week needs this many friends. With only one, you could work out their days from the total.
export const CIRCLE_MIN_FRIENDS = 2;

// Study rooms: everyone runs on the same clock, 25 minutes of focus then 5 of break,
// starting on the hour and the half hour
export const ROOM_FOCUS_MINUTES = 25;
export const ROOM_BREAK_MINUTES = 5;
// Invites stop showing after 2 hours
export const INVITE_MS = 2 * 60 * 60 * 1000;
// Someone who hasn't checked in for this long has left (closed the app without leaving)
export const ROOM_STALE_MS = 90000;

// Scroll check-ins
export const NUDGE_KINDS = ["longScroll", "usualTime", "bedtime"] as const;

// Dates are always the device's local date as YYYY-MM-DD, sent by the app
export const isDateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
