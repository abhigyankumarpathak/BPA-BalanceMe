// Sample data for the demo account (Jordan). Nothing here comes from a real device or account,
// and the demo never saves anything.
import { DEFAULT_SETTINGS, FOCUS_EARLY_MINUTES, isOverPlan } from '../convex/options';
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
  1: "Thanks for being honest. Rough days happen. Want to try something small?",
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

// Jordan's goals. Check-ins for "screen" goals come from the sample logs above; the others
// use these days (counted back from today). Today is left open so it can be tried out.
const SAMPLE_GOALS = [
  { _id: 'g1', title: 'Stay under my screen time plan', kind: 'screen', daysPerWeek: 5 },
  { _id: 'g2', title: 'Spend 30 minutes offline', kind: 'offline', daysPerWeek: 4, why: 'So I actually hang out with my friends', days: [1, 3, 5, 8, 10, 12, 13] },
  { _id: 'g3', title: 'Finish a focus session', kind: 'focus', daysPerWeek: 3, why: "So homework doesn't take all night", days: [2, 4, 9, 11, 13] },
];

// A fresh copy of the demo data, made each time someone opens the demo
export function makeDemoData() {
  const today = todayKey();
  const settings = { ...DEFAULT_SETTINGS };
  const screenLogs = {};
  const moods = {};
  SAMPLE_DAYS.forEach(([minutes, busiestTime, triggers, mood], ago) => {
    const date = addDays(today, -ago);
    screenLogs[date] = { date, minutes, busiestTime, triggers };
    if (mood) moods[date] = { date, mood };
  });

  const created = Date.now() - 15 * 86400000;
  const goals = SAMPLE_GOALS.map(({ days, ...g }, i) => ({ ...g, active: true, createdAt: created + i }));
  const goalCheckins = [];
  Object.values(screenLogs).forEach((log) => {
    if (!isOverPlan(log.minutes, settings.dailyGoalMinutes)) goalCheckins.push({ goalId: 'g1', date: log.date, auto: true });
  });
  SAMPLE_GOALS.forEach((g) => (g.days || []).forEach((ago) => goalCheckins.push({ goalId: g._id, date: addDays(today, -ago) })));

  // Focus sessions: [days ago, hour started, planned, actual, sound]. The finished ones match
  // the days the focus goal above was checked off.
  const focusSessions = [
    [13, 16, 25, 25, 'lofi'],
    [11, 19, 25, 25, 'rain'],
    [9, 17, 45, 45, 'rain'],
    [6, 20, 25, 14, 'forest'],
    [4, 16, 25, 25, 'rain'],
    [2, 19, 15, 15, 'lofi'],
    [1, 18, 25, 9, 'rain'],
  ].map(([ago, hour, plannedMinutes, actualMinutes, sound]) => {
    const date = addDays(today, -ago);
    const startedAt = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).getTime();
    return { date, startedAt, plannedMinutes, actualMinutes, sound, completed: actualMinutes === plannedMinutes };
  });

  // Offline wins: the days with 30 minutes or more match the offline goal's check-ins above
  const WINS = {
    1: [['Take a quick walk outside', 'active', 10], ['Read a chapter of your book', 'reading', 20], ['Stretch for five minutes', 'active', 5, 'nudge']],
    3: [['Call someone you miss', 'social', 10], ['Play a card or board game', 'social', 20]],
    5: [['Help make dinner', 'social', 20], ['Take a quick walk outside', 'active', 10]],
    6: [['Dance to one song', 'active', 3, 'nudge']],
    8: [['Read a chapter of your book', 'reading', 20], ['Practice an instrument', 'creative', 15]],
    10: [['Play a card or board game', 'social', 20], ['Doodle for five minutes', 'creative', 5], ['Write three lines in a journal', 'creative', 5]],
    12: [['Take a quick walk outside', 'active', 10], ['Help make dinner', 'social', 20]],
    13: [['Practice an instrument', 'creative', 15], ['Read an article you saved', 'reading', 10], ['Doodle for five minutes', 'creative', 5]],
  };
  const offlineWins = Object.entries(WINS).flatMap(([ago, list]) =>
    list.map(([title, category, minutes, source = 'swap']) => ({ date: addDays(today, -ago), title, category, minutes, source })),
  );
  settings.favoriteSwaps = ['Dance to one song'];

  // Recent scroll check-ins: [days ago, time, response, swap]
  const at = (ago, time) => new Date(`${addDays(today, -ago)}T${time}:00`).getTime();
  const nudgeEvents = [
    [1, '21:40', 'swap', 'Stretch for five minutes'],
    [2, '16:15', 'snooze'],
    [3, '20:02', 'good'],
    [4, '22:30', 'dismissed'],
    [6, '19:10', 'swap', 'Dance to one song'],
  ].map(([ago, time, response, swapTitle]) => ({ at: at(ago, time), kind: 'longScroll', response, swapTitle }));

  // Two earlier resets that helped
  const resets = [
    { date: addDays(today, -4), at: at(4, '21:15'), kind: 'breathe', after: 'better' },
    { date: addDays(today, -9), at: at(9, '17:40'), kind: 'ground', after: 'better' },
  ];

  // XP: 680, so Jordan is Level 4 (Steady Stone), 20 XP from Balancer. Today's log already earned
  // its XP (and checked off the screen time goal), so two more things today reach level 5.
  // A log on each of the last 13 days makes a 14-day streak with both rest days left.
  // Badges fall on the days the sample data would have earned them. The last full week (Monday
  // to Sunday) has a log every day, so "Honest week" was earned that Sunday.
  const earned = (key, ago) => ({ key, earnedAt: new Date(`${addDays(today, -ago)}T18:00:00`).getTime() });
  const progress = {
    xp: 680,
    // Running totals, counted from the sample data above
    counts: {
      mood: Object.keys(moods).length,
      log: Object.keys(screenLogs).length,
      plan: Object.values(screenLogs).filter((l) => !isOverPlan(l.minutes, settings.dailyGoalMinutes)).length,
      goal: goalCheckins.length,
      focus: focusSessions.filter((f) => f.completed || f.actualMinutes >= FOCUS_EARLY_MINUTES).length,
      win: offlineWins.length,
      reset: resets.length,
      nudge: nudgeEvents.filter((n) => n.response !== 'dismissed').length,
      friends: 4,
    },
    badges: [
      earned('firstLog', 13),
      earned('firstMood', 13),
      earned('firstWin', 13),
      earned('firstFocus', 13),
      earned('firstFriend', 12),
      earned('streak3', 11),
      earned('firstReset', 9),
      earned('streak7', 7),
      earned('honestWeek', new Date().getDay()),
    ],
    events: [
      { source: 'carryOver', refKey: 'carryOver', date: addDays(today, -14), xp: 525 },
      ...Array.from({ length: 13 }, (_, i) => ({ source: 'log', refKey: `log:${addDays(today, -(i + 1))}`, date: addDays(today, -(i + 1)), xp: 10 })),
      { source: 'log', refKey: `log:${today}`, date: today, xp: 10 },
      { source: 'plan', refKey: `plan:${today}`, date: today, xp: 5 },
      { source: 'goal', refKey: `goal:g1:${today}`, date: today, xp: 10 },
    ],
  };

  // Jordan's friends. Two of them share their level, and Ava is waiting for an answer.
  const since = (ago) => at(ago, '15:30');
  const friends = {
    code: '7KQ3XP',
    list: [
      { id: 'f1', name: 'Leo', since: since(12), level: null, room: { name: 'essay', lastSeen: Infinity } },
      { id: 'f2', name: 'Maya', since: since(12), level: 6, room: { name: 'essay', lastSeen: Infinity } },
      { id: 'f3', name: 'Priya', since: since(10), level: null },
      { id: 'f4', name: 'Sam', since: since(8), level: 3 },
    ],
    incoming: [{ id: 'r1', name: 'Ava' }],
    outgoing: [],
    blocked: [],
  };

  // Maya has a room going with Leo, and invited Jordan
  const inRoom = (name) => ({ name, lastSeen: Infinity, me: false });
  const rooms = [{ id: 'maya-room', name: 'essay', host: 'Maya', mine: false, people: [inRoom('Maya'), inRoom('Leo')], invited: [] }];
  const invites = [{ id: 'i1', roomId: 'maya-room', name: 'essay', from: 'Maya' }];

  // Sam's cheer pops up a few seconds into the demo. Maya's is from a few days ago.
  const cheers = [
    { id: 'c1', name: 'Sam', message: 'goodLuck', at: Date.now() - 20 * 60000, seen: false },
    { id: 'c2', name: 'Maya', message: 'proud', at: at(3, '19:05'), seen: true },
  ];

  return { friends, rooms, invites, cheers, cheered: [], weekly: {}, settings, screenLogs, moods, goals, goalCheckins, focusSessions, offlineWins, swapIdeas: [], nudgeEvents, progress, resets };
}
