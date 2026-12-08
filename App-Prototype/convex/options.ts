// Choices and defaults shared by the app and the backend, so both always agree.

export const POP_COLOR_VALUES = ["#f2a65a", "#ef7d6b", "#9a8cf2", "#f2c94c"];

export const FOCUS_AREAS = ["Social media", "Sleep", "Focus for school", "Mood", "Gaming", "Video"];

export const NUDGE_MINUTES = [15, 20, 30, 45];
export const BEDTIMES = ["21:00", "22:00", "23:00", "00:00"];
export const RECAP_STYLES = ["stones", "waves", "sunrise", "dots"];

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
  bestStone: 0,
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

// Within 5 minutes of the plan counts as on plan
export const isOverPlan = (minutes: number, plan: number) => minutes - plan > 5;

// Goals
export const GOAL_KINDS = ["screen", "offline", "focus", "bedtime", "custom"] as const;
export const MAX_GOALS = 5;
export const MAX_GOAL_TITLE = 40;
export const MAX_GOAL_WHY = 80;
// A new stone at each of these total check-ins. Stones never go away once reached.
export const MILESTONES = [3, 7, 14, 21, 30, 45, 60];
export const stonesFor = (total: number) => MILESTONES.filter((m) => total >= m).length;
// Stones 2, 4 and 6 unlock a new recap card style
export const STONE_UNLOCKS: Record<number, string> = { 2: "Waves", 4: "Sunrise", 6: "Dots" };

// Focus sessions
export const FOCUS_LENGTHS = [15, 25, 45];

// Dates are always the device's local date as YYYY-MM-DD, sent by the app
export const isDateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
