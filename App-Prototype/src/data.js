// Reading and saving the user's logs. Signed-in accounts use Convex; the demo uses its sample data.
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { BUILT_IN_SWAPS, isOverPlan, OFFLINE_GOAL_MINUTES, ROOM_KEYS, stonesFor, STONE_UNLOCKS } from '../convex/options';
import { SAMPLE_ROOMS } from './mockData';
import { online, useApp } from './state';

const byDate = (rows) => Object.fromEntries(rows.map((r) => [r.date, r]));
const inRange = (rows, from, to) => rows.filter((r) => r.date >= from && r.date <= to);
// Convex doesn't accept undefined values, so drop empty optional fields before saving
const clean = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined));

// Screen time logs between two dates, as { date: log }. undefined while loading.
export function useScreenLogs(from, to) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.screenLogs.range, live ? { from, to } : 'skip');
  if (isDemo) return byDate(inRange(Object.values(demo.screenLogs), from, to));
  if (!live) return {};
  return remote === undefined ? undefined : byDate(remote || []);
}

export function useSaveScreenLog() {
  const { isDemo, setDemo } = useApp();
  // Show the new log right away; Convex puts it back if the save fails
  const upsert = useMutation(api.screenLogs.upsert).withOptimisticUpdate((store, row) => {
    for (const { args, value } of store.getAllQueries(api.screenLogs.range)) {
      if (!value || row.date < args.from || row.date > args.to) continue;
      store.setQuery(api.screenLogs.range, args, [...value.filter((r) => r.date !== row.date), row]);
    }
  });
  return async (row, onSlow) => {
    if (isDemo) {
      let result;
      setDemo((d) => {
        const next = { ...d, screenLogs: { ...d.screenLogs, [row.date]: row } };
        const done = !isOverPlan(row.minutes, d.settings.dailyGoalMinutes);
        [next.goalCheckins, result] = demoAutoCheck(next, 'screen', row.date, done);
        return withBestStone(next, result);
      });
      return result;
    }
    return online(() => upsert(clean(row)), onSlow);
  };
}

// Mood check-ins between two dates, as { date: check-in }. undefined while loading.
export function useMoods(from, to) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.moods.range, live ? { from, to } : 'skip');
  if (isDemo) return byDate(inRange(Object.values(demo.moods), from, to));
  if (!live) return {};
  return remote === undefined ? undefined : byDate(remote || []);
}

export function useSaveMood() {
  const { isDemo, setDemo } = useApp();
  const upsert = useMutation(api.moods.upsert).withOptimisticUpdate((store, row) => {
    const saved = { date: row.date, mood: row.mood, note: row.note?.trim() || undefined };
    for (const { args, value } of store.getAllQueries(api.moods.range)) {
      if (!value || row.date < args.from || row.date > args.to) continue;
      store.setQuery(api.moods.range, args, [...value.filter((r) => r.date !== row.date), saved]);
    }
  });
  return async (row, onSlow) => {
    if (isDemo) {
      setDemo((d) => ({ ...d, moods: { ...d.moods, [row.date]: { ...row, note: row.note?.trim() || undefined } } }));
      return;
    }
    return online(() => upsert(clean(row)), onSlow);
  };
}

// ---- Goals ----

// Toast text after a check-in that reached a new stone, or null
export function stoneMessage(result) {
  if (!result?.newStone) return null;
  const unlock = STONE_UNLOCKS[result.newStone];
  const line = `New stone! That's ${result.total} check-ins.`;
  return unlock ? `${line}\nNew recap card style: ${unlock}.` : line;
}

// Demo versions of the backend's goal rules (see convex/lib.ts)
function demoStack(d, extra = 0) {
  const total = d.goalCheckins.length + extra;
  const best = d.settings.bestStone ?? 0;
  const stones = stonesFor(total);
  return { total, newStone: stones > best ? stones : null };
}
function withBestStone(d, result) {
  if (!result?.newStone) return d;
  return { ...d, settings: { ...d.settings, bestStone: result.newStone } };
}
// Checks off (or takes back the app's own check-offs for) every active goal of a kind on a day
function demoAutoCheck(d, kind, date, done) {
  let rows = d.goalCheckins;
  let changed = false;
  d.goals
    .filter((g) => g.active && g.kind === kind)
    .forEach((g) => {
      const existing = rows.find((c) => c.goalId === g._id && c.date === date);
      if (done && !existing) {
        rows = [...rows, { goalId: g._id, date, auto: true }];
        changed = true;
      } else if (!done && existing?.auto) {
        rows = rows.filter((c) => c !== existing);
        changed = true;
      }
    });
  const result = changed && done ? demoStack({ ...d, goalCheckins: rows }) : null;
  return [rows, result];
}

// Active goals with this week's count, sorted oldest first. undefined while loading.
export function useGoals(from, to, today) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.goals.list, live ? { from, to, today } : 'skip');
  if (isDemo) {
    return demo.goals
      .filter((g) => g.active)
      .map((g) => {
        const days = demo.goalCheckins.filter((c) => c.goalId === g._id && c.date >= from && c.date <= to);
        return { ...g, weekCount: days.length, doneToday: days.some((c) => c.date === today) };
      });
  }
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

// Total check-ins and the best stone. undefined while loading.
export function useStack() {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.goals.stack, live ? {} : 'skip');
  if (isDemo) return { total: demo.goalCheckins.length, bestStone: demo.settings.bestStone ?? 0 };
  if (!live) return { total: 0, bestStone: 0 };
  return remote === undefined ? undefined : remote || { total: 0, bestStone: 0 };
}

export function useGoalActions() {
  const { isDemo, setDemo } = useApp();
  const addRemote = useMutation(api.goals.add);
  const updateRemote = useMutation(api.goals.update);
  const removeRemote = useMutation(api.goals.remove).withOptimisticUpdate((store, { goalId }) => {
    for (const { args, value } of store.getAllQueries(api.goals.list)) {
      if (value) store.setQuery(api.goals.list, args, value.filter((g) => g._id !== goalId));
    }
  });
  // The check shows right away; Convex puts it back if the save fails
  const toggleRemote = useMutation(api.goals.toggle).withOptimisticUpdate((store, { goalId, date }) => {
    let delta = 0;
    for (const { args, value } of store.getAllQueries(api.goals.list)) {
      if (!value) continue;
      store.setQuery(
        api.goals.list,
        args,
        value.map((g) => {
          if (g._id !== goalId || date < args.from || date > args.to) return g;
          const was = date === args.today ? g.doneToday : false;
          delta = was ? -1 : 1;
          return { ...g, doneToday: date === args.today ? !was : g.doneToday, weekCount: g.weekCount + delta };
        }),
      );
    }
    const stack = store.getQuery(api.goals.stack, {});
    if (stack && delta) store.setQuery(api.goals.stack, {}, { ...stack, total: stack.total + delta });
  });

  if (isDemo) {
    return {
      add: async (goal) =>
        setDemo((d) => ({
          ...d,
          goals: [...d.goals, { ...goal, why: goal.why?.trim() || undefined, _id: `g${Date.now()}`, active: true, createdAt: Date.now() }],
        })),
      update: async ({ goalId, ...fields }) =>
        setDemo((d) => ({
          ...d,
          goals: d.goals.map((g) => (g._id === goalId ? { ...g, ...fields, why: fields.why?.trim() || undefined } : g)),
        })),
      remove: async (goalId) =>
        setDemo((d) => ({ ...d, goals: d.goals.map((g) => (g._id === goalId ? { ...g, active: false } : g)) })),
      toggle: async (goalId, date) => {
        let result;
        setDemo((d) => {
          const existing = d.goalCheckins.find((c) => c.goalId === goalId && c.date === date);
          if (existing) {
            result = { done: false, total: d.goalCheckins.length - 1, newStone: null };
            return { ...d, goalCheckins: d.goalCheckins.filter((c) => c !== existing) };
          }
          const next = { ...d, goalCheckins: [...d.goalCheckins, { goalId, date }] };
          result = { done: true, ...demoStack(next) };
          return withBestStone(next, result);
        });
        return result;
      },
    };
  }
  return {
    add: (goal) => online(() => addRemote(clean({ ...goal, why: goal.why?.trim() || undefined }))),
    update: ({ goalId, ...fields }) => online(() => updateRemote(clean({ goalId, ...fields, why: fields.why?.trim() || undefined }))),
    remove: (goalId) => online(() => removeRemote({ goalId })),
    toggle: (goalId, date) => online(() => toggleRemote({ goalId, date })),
  };
}

// ---- Focus sessions ----

// Sessions between two dates, oldest first. undefined while loading.
export function useFocusSessions(from, to) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.focus.range, live ? { from, to } : 'skip');
  if (isDemo) return inRange(demo.focusSessions, from, to);
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

export function useSaveFocusSession() {
  const { isDemo, setDemo } = useApp();
  const saveRemote = useMutation(api.focus.save).withOptimisticUpdate((store, row) => {
    for (const { args, value } of store.getAllQueries(api.focus.range)) {
      if (!value || row.date < args.from || row.date > args.to) continue;
      store.setQuery(api.focus.range, args, [...value, row]);
    }
  });
  return async (row) => {
    if (isDemo) {
      let result = null;
      setDemo((d) => {
        let next = { ...d, focusSessions: [...d.focusSessions, row] };
        if (!row.completed) return next;
        [next.goalCheckins, result] = demoAutoCheck(next, 'focus', row.date, true);
        return withBestStone(next, result);
      });
      return result;
    }
    return online(() => saveRemote(row));
  };
}

// ---- Swap ideas and offline wins ----

const BUILT_INS = BUILT_IN_SWAPS.map(([title, category, minutes]) => ({ title, category, minutes, builtIn: true }));

// Built-in ideas plus the user's own. undefined while loading.
export function useSwapIdeas() {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.swaps.listMine, live ? {} : 'skip');
  if (isDemo) return [...BUILT_INS, ...demo.swapIdeas];
  if (!live) return BUILT_INS;
  return remote === undefined ? undefined : [...BUILT_INS, ...(remote || [])];
}

export function useSwapActions() {
  const { isDemo, setDemo } = useApp();
  const addRemote = useMutation(api.swaps.add);
  const removeRemote = useMutation(api.swaps.remove).withOptimisticUpdate((store, { ideaId }) => {
    const mine = store.getQuery(api.swaps.listMine, {});
    if (mine) store.setQuery(api.swaps.listMine, {}, mine.filter((i) => i._id !== ideaId));
  });
  if (isDemo) {
    return {
      add: async (idea) => setDemo((d) => ({ ...d, swapIdeas: [...d.swapIdeas, { ...idea, _id: `s${Date.now()}` }] })),
      remove: async (idea) =>
        setDemo((d) => ({
          ...d,
          swapIdeas: d.swapIdeas.filter((i) => i._id !== idea._id),
          settings: { ...d.settings, favoriteSwaps: d.settings.favoriteSwaps.filter((t) => t !== idea.title) },
        })),
    };
  }
  return {
    add: (idea) => online(() => addRemote(idea)),
    remove: (idea) => online(() => removeRemote({ ideaId: idea._id })),
  };
}

// Offline wins between two dates. undefined while loading.
export function useWins(from, to) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.wins.range, live ? { from, to } : 'skip');
  if (isDemo) return inRange(demo.offlineWins, from, to);
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

// Logs an offline win. Returns the goal stack result (for a "New stone!" message).
export function useAddWin() {
  const { isDemo, setDemo } = useApp();
  const addRemote = useMutation(api.wins.add).withOptimisticUpdate((store, row) => {
    for (const { args, value } of store.getAllQueries(api.wins.range)) {
      if (!value || row.date < args.from || row.date > args.to) continue;
      store.setQuery(api.wins.range, args, [...value, row]);
    }
  });
  return async (row) => {
    if (isDemo) {
      let result = null;
      setDemo((d) => {
        const next = { ...d, offlineWins: [...d.offlineWins, row] };
        const minutes = next.offlineWins.filter((w) => w.date === row.date).reduce((sum, w) => sum + w.minutes, 0);
        if (minutes < OFFLINE_GOAL_MINUTES) return next;
        [next.goalCheckins, result] = demoAutoCheck(next, 'offline', row.date, true);
        return withBestStone(next, result);
      });
      return result;
    }
    return online(() => addRemote(row));
  };
}

// ---- Scroll check-ins ----

// The latest check-ins, newest first. undefined while loading.
export function useNudges(limit = 5) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.nudges.recent, live ? { limit } : 'skip');
  if (isDemo) return [...demo.nudgeEvents].sort((a, b) => b.at - a.at).slice(0, limit);
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

export function useRecordNudge() {
  const { isDemo, setDemo } = useApp();
  const recordRemote = useMutation(api.nudges.record).withOptimisticUpdate((store, row) => {
    for (const { args, value } of store.getAllQueries(api.nudges.recent)) {
      if (value) store.setQuery(api.nudges.recent, args, [{ ...row, at: Date.now() }, ...value].slice(0, args.limit));
    }
  });
  return async (row) => {
    if (isDemo) {
      setDemo((d) => ({ ...d, nudgeEvents: [...d.nudgeEvents, { ...row, at: Date.now() }] }));
      return;
    }
    await online(() => recordRemote(clean(row)));
  };
}

// ---- Weekly recap ----

const EMPTY_RECAP = { logs: [], moods: [], focusMinutes: 0, wins: 0, checkins: 0 };

// One week of logs, moods and totals for the recap. undefined while loading.
export function useRecapWeek(from, to) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.recap.week, live ? { from, to } : 'skip');
  if (isDemo) {
    return {
      logs: inRange(Object.values(demo.screenLogs), from, to).map(({ date, minutes }) => ({ date, minutes })),
      moods: inRange(Object.values(demo.moods), from, to).map(({ date, mood }) => ({ date, mood })),
      focusMinutes: inRange(demo.focusSessions, from, to).reduce((sum, s) => sum + s.actualMinutes, 0),
      wins: inRange(demo.offlineWins, from, to).length,
      checkins: inRange(demo.goalCheckins, from, to).length,
    };
  }
  if (!live) return EMPTY_RECAP;
  return remote === undefined ? undefined : remote || EMPTY_RECAP;
}

// ---- Study rooms ----

// The first letter of everyone in each room: { homework: [{ letter, lastSeen, me }], ... }.
// The demo uses sample people. undefined while loading.
export function useRoomOverview(myRoom) {
  const { live, isDemo } = useApp();
  const remote = useQuery(api.rooms.overview, live ? {} : 'skip');
  if (isDemo || !live) {
    return Object.fromEntries(
      ROOM_KEYS.map((key) => {
        const people = SAMPLE_ROOMS[key].map((name) => ({ letter: name.charAt(0), lastSeen: Infinity, me: false }));
        if (myRoom === key) people.push({ letter: 'Y', lastSeen: Infinity, me: true });
        return [key, people];
      }),
    );
  }
  return remote === undefined ? undefined : remote || {};
}

// Everyone in one room, as [{ name, lastSeen, me }]. undefined while loading.
export function useRoomMembers(roomKey) {
  const { live, isDemo } = useApp();
  const remote = useQuery(api.rooms.members, live && roomKey ? { roomKey } : 'skip');
  if (isDemo || !live) {
    return [...(SAMPLE_ROOMS[roomKey] || []).map((name) => ({ name, lastSeen: Infinity, me: false })), { name: 'You', lastSeen: Infinity, me: true }];
  }
  return remote === undefined ? undefined : remote || [];
}
