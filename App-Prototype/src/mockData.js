// Sample data for the demo account (Jordan). Nothing here comes from a real device or account,
// and the demo never saves anything.
import { DEFAULT_SETTINGS } from '../convex/options';
import { addDays, todayKey } from './dates';

export { FOCUS_AREAS } from '../convex/options';

export const DEMO_USER = { name: 'Jordan', email: 'jordan@example.com', demo: true };

export const MOODS = [
  { value: 1, emoji: '😞', label: 'Rough' },
  { value: 2, emoji: '😕', label: 'Meh' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Good' },
  { value: 5, emoji: '😄', label: 'Great' },
];

export const MOOD_REPLIES = {
  1: "Thanks for being honest. Rough days happen. Maybe try a short walk or text a friend you trust.",
  2: 'Noted. A small break from the screen might help you reset.',
  3: "Okay is okay. Let's keep the day steady.",
  4: "Nice! Let's keep that good energy going.",
  5: "Love that! Whatever you're doing today, it's working.",
};

// 3h 10m, 45m, 2h
export function fmt(minutes) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  if (!h) return `${m}m`;
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

// The same, written out for screen readers: "3 hours 10 minutes"
export function spoken(minutes) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const parts = [];
  if (h) parts.push(`${h} hour${h === 1 ? '' : 's'}`);
  if (m % 60 || !h) parts.push(`${m % 60} minute${m % 60 === 1 ? '' : 's'}`);
  return parts.join(' ');
}

// Jordan's last two weeks, counted back from today: [minutes, busiest time, reasons, mood]
const SAMPLE_DAYS = [
  [195, 'afternoon', ['Notifications'], null], // today: mood left open so it can be tried out
  [225, 'evening', ['Boredom'], 3],
  [180, 'evening', ['Putting something off'], 4],
  [210, 'lateNight', ['Winding down'], null],
  [240, 'evening', ['Boredom', 'Habit'], 2],
  [180, 'afternoon', ['Talking to friends'], 5],
  [255, 'evening', ['Boredom', 'Notifications'], 3],
  [210, 'evening', [], 4],
  [195, 'morning', ['Habit'], 4],
  [255, 'evening', ['Putting something off', 'Boredom'], 2],
  [180, 'lateNight', ['Winding down'], 4],
  [225, 'evening', ['Boredom'], 3],
  [195, 'afternoon', ['Talking to friends'], 5],
  [240, 'evening', ['Boredom', 'Habit'], 3],
];

// A fresh copy of the demo data, made each time someone opens the demo
export function makeDemoData() {
  const today = todayKey();
  const screenLogs = {};
  const moods = {};
  SAMPLE_DAYS.forEach(([minutes, busiestTime, triggers, mood], ago) => {
    const date = addDays(today, -ago);
    screenLogs[date] = { date, minutes, busiestTime, triggers };
    if (mood) moods[date] = { date, mood };
  });
  return { settings: { ...DEFAULT_SETTINGS }, screenLogs, moods };
}
