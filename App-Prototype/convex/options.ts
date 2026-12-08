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

// Dates are always the device's local date as YYYY-MM-DD, sent by the app
export const isDateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
