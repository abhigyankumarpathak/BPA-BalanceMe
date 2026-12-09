// Reading and saving the user's logs. Signed-in accounts use Convex; the demo uses its sample data.
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import {
  badgeName,
  badgesFor,
  BUILT_IN_SWAPS,
  CIRCLE_MIN_FRIENDS,
  cleanCode,
  CODE_LENGTH,
  CODE_LETTERS,
  daysBetween,
  FOCUS_EARLY_MINUTES,
  FOCUS_EARLY_XP,
  isOverPlan,
  levelFor,
  levelName,
  mondayOf,
  OFFLINE_GOAL_MINUTES,
  ROOM_STALE_MS,
  streakFrom,
  todayThree,
  weekDays,
  xpFor,
} from '../convex/options';
import { todayKey } from './dates';
import { online, useApp } from './state';
import { useCelebrate } from './progress';

const byDate = (rows) => Object.fromEntries(rows.map((r) => [r.date, r]));
const inRange = (rows, from, to) => rows.filter((r) => r.date >= from && r.date <= to);
// Convex doesn't accept undefined values, so drop empty optional fields before saving
const clean = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined));

// ---- XP ----

// Two rewards from one action as one (same as mergeRewards in convex/lib.ts)
const merge = (a, b) =>
  !a || !b
    ? a || b
    : { xp: a.xp + b.xp, xpTotal: b.xpTotal, level: b.level, levelName: b.levelName, levelUp: a.levelUp || b.levelUp, balanced: a.balanced || b.balanced, badges: [...(a.badges || []), ...(b.badges || [])] };

// The demo's version of award() in convex/lib.ts: same limits, kept in memory.
// `list` is [{ source, refKey, date, amount }]. Returns [next demo data, reward].
function demoAward(d, list) {
  let progress = d.progress;
  let reward = null;
  list.forEach(({ source, refKey, date, amount }) => {
    if (progress.events.some((e) => e.refKey === refKey)) return;
    const xp = xpFor(source, progress.events.filter((e) => e.date === date), amount);
    const total = progress.xp + xp;
    const before = levelFor(progress.xp);
    const level = levelFor(total);
    const sources = progress.events.filter((e) => e.date === date).map((e) => e.source);
    progress = {
      ...progress,
      xp: total,
      counts: { ...progress.counts, [source]: (progress.counts[source] || 0) + 1 },
      events: [...progress.events, { source, refKey, date, xp }],
    };
    reward = merge(reward, { xp, xpTotal: total, level, levelName: levelName(level), levelUp: level > before });
    // Finishing Today's three gives the day bonus, like award() does
    if (!todayThree(sources).balanced && todayThree([...sources, source]).balanced) {
      const bonus = xpFor('dayBonus', progress.events.filter((e) => e.date === date));
      const withBonus = progress.xp + bonus;
      progress = { ...progress, xp: withBonus, events: [...progress.events, { source: 'dayBonus', refKey: `day:${date}`, date, xp: bonus }] };
      const lv = levelFor(withBonus);
      reward = { ...merge(reward, { xp: bonus, xpTotal: withBonus, level: lv, levelName: levelName(lv), levelUp: lv > before }), balanced: true };
    }
  });
  // New badges, the same way checkBadges() works on the server
  if (list.length) {
    const date = list[0].date;
    const events = progress.events.filter((e) => e.source !== 'carryOver');
    const { streak } = streakFrom([...new Set(events.map((e) => e.date))], date);
    const have = new Set(progress.badges.map((b) => b.key));
    const fresh = badgesFor({ counts: progress.counts, streak, ...weekDays(events, date) }).filter((k) => !have.has(k));
    if (fresh.length) {
      progress = { ...progress, badges: [...progress.badges, ...fresh.map((key) => ({ key, earnedAt: Date.now() }))] };
      if (reward) reward = { ...reward, badges: fresh.map(badgeName) };
    }
  }
  return [{ ...d, progress }, reward];
}

// Runs a backend save and passes what it earned to the level-up sheet. Returns the reward.
function useRewarded() {
  const celebrate = useCelebrate();
  return async (save, onSlow) => {
    const result = await online(save, onSlow);
    celebrate(result?.reward);
    return result?.reward ?? null;
  };
}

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
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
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
        let next = { ...d, screenLogs: { ...d.screenLogs, [row.date]: row } };
        const near = !isOverPlan(row.minutes, d.settings.dailyGoalMinutes);
        let checked;
        [next.goalCheckins, checked] = demoAutoCheck(next, 'screen', row.date, near);
        const list = [{ source: 'log', refKey: `log:${row.date}`, date: row.date }];
        if (near) list.push({ source: 'plan', refKey: `plan:${row.date}`, date: row.date });
        [next, result] = demoAward(next, [...list, ...goalAwards(checked, row.date)]);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => upsert(clean(row)), onSlow);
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
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
  const upsert = useMutation(api.moods.upsert).withOptimisticUpdate((store, row) => {
    const saved = { date: row.date, mood: row.mood, note: row.note?.trim() || undefined, feelings: row.feelings };
    for (const { args, value } of store.getAllQueries(api.moods.range)) {
      if (!value || row.date < args.from || row.date > args.to) continue;
      store.setQuery(api.moods.range, args, [...value.filter((r) => r.date !== row.date), saved]);
    }
  });
  return async (row, onSlow) => {
    if (isDemo) {
      let result;
      setDemo((d) => {
        let next = { ...d, moods: { ...d.moods, [row.date]: { ...row, note: row.note?.trim() || undefined } } };
        [next, result] = demoAward(next, [{ source: 'mood', refKey: `mood:${row.date}`, date: row.date }]);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => upsert(clean({ ...row, feelings: row.feelings?.length ? row.feelings : undefined })), onSlow);
  };
}

// ---- Goals ----

// Goal XP for check-offs the app made by itself
const goalAwards = (goalIds, date) => goalIds.map((id) => ({ source: 'goal', refKey: `goal:${id}:${date}`, date }));

// Checks off (or takes back the app's own check-offs for) every active goal of a kind on a day
// Returns [check-ins, ids of the goals it just checked off]
function demoAutoCheck(d, kind, date, done) {
  let rows = d.goalCheckins;
  const checked = [];
  d.goals
    .filter((g) => g.active && g.kind === kind)
    .forEach((g) => {
      const existing = rows.find((c) => c.goalId === g._id && c.date === date);
      if (done && !existing) {
        rows = [...rows, { goalId: g._id, date, auto: true }];
        checked.push(g._id);
      } else if (!done && existing?.auto) {
        rows = rows.filter((c) => c !== existing);
      }
    });
  return [rows, checked];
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

export function useGoalActions() {
  const { isDemo, setDemo } = useApp();
  const celebrate = useCelebrate();
  const addRemote = useMutation(api.goals.add);
  const updateRemote = useMutation(api.goals.update);
  const removeRemote = useMutation(api.goals.remove).withOptimisticUpdate((store, { goalId }) => {
    for (const { args, value } of store.getAllQueries(api.goals.list)) {
      if (value) store.setQuery(api.goals.list, args, value.filter((g) => g._id !== goalId));
    }
  });
  // The check shows right away; Convex puts it back if the save fails
  const toggleRemote = useMutation(api.goals.toggle).withOptimisticUpdate((store, { goalId, date }) => {
    for (const { args, value } of store.getAllQueries(api.goals.list)) {
      if (!value) continue;
      store.setQuery(
        api.goals.list,
        args,
        value.map((g) => {
          if (g._id !== goalId || date < args.from || date > args.to) return g;
          const was = date === args.today ? g.doneToday : false;
          return { ...g, doneToday: date === args.today ? !was : g.doneToday, weekCount: g.weekCount + (was ? -1 : 1) };
        }),
      );
    }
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
      // Returns { done, reward }
      toggle: async (goalId, date) => {
        let result;
        setDemo((d) => {
          const existing = d.goalCheckins.find((c) => c.goalId === goalId && c.date === date);
          if (existing) {
            result = { done: false, reward: null };
            return { ...d, goalCheckins: d.goalCheckins.filter((c) => c !== existing) };
          }
          const [next, reward] = demoAward({ ...d, goalCheckins: [...d.goalCheckins, { goalId, date }] }, goalAwards([goalId], date));
          result = { done: true, reward };
          return next;
        });
        celebrate(result.reward);
        return result;
      },
    };
  }
  return {
    add: (goal) => online(() => addRemote(clean({ ...goal, why: goal.why?.trim() || undefined }))),
    update: ({ goalId, ...fields }) => online(() => updateRemote(clean({ goalId, ...fields, why: fields.why?.trim() || undefined }))),
    remove: (goalId) => online(() => removeRemote({ goalId })),
    toggle: async (goalId, date) => {
      const result = await online(() => toggleRemote({ goalId, date }));
      celebrate(result?.reward);
      return { done: !!result?.done, reward: result?.reward ?? null };
    },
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
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
  const saveRemote = useMutation(api.focus.save).withOptimisticUpdate((store, row) => {
    for (const { args, value } of store.getAllQueries(api.focus.range)) {
      if (!value || row.date < args.from || row.date > args.to) continue;
      store.setQuery(api.focus.range, args, [...value, row]);
    }
  });
  return async (row, withFriend) => {
    if (isDemo) {
      let result = null;
      setDemo((d) => {
        let next = { ...d, focusSessions: [...d.focusSessions, row] };
        // Counts toward the "Study buddy" badge, like focus.save does
        if (withFriend && row.completed) {
          const counts = next.progress.counts;
          next.progress = { ...next.progress, counts: { ...counts, buddyBlocks: (counts.buddyBlocks || 0) + 1 } };
        }
        const refKey = `focus:${row.startedAt}`;
        if (!row.completed) {
          if (row.actualMinutes < FOCUS_EARLY_MINUTES) return next;
          [next, result] = demoAward(next, [{ source: 'focus', refKey, date: row.date, amount: FOCUS_EARLY_XP }]);
          return next;
        }
        let checked;
        [next.goalCheckins, checked] = demoAutoCheck(next, 'focus', row.date, true);
        [next, result] = demoAward(next, [{ source: 'focus', refKey, date: row.date }, ...goalAwards(checked, row.date)]);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => saveRemote(row));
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

// Logs an offline win. Returns what it earned.
export function useAddWin() {
  const { isDemo, setDemo } = useApp();
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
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
        let next = { ...d, offlineWins: [...d.offlineWins, row] };
        const list = [{ source: 'win', refKey: `win:${next.offlineWins.length}:${Date.now()}`, date: row.date }];
        const minutes = next.offlineWins.filter((w) => w.date === row.date).reduce((sum, w) => sum + w.minutes, 0);
        if (minutes >= OFFLINE_GOAL_MINUTES) {
          let checked;
          [next.goalCheckins, checked] = demoAutoCheck(next, 'offline', row.date, true);
          list.push(...goalAwards(checked, row.date));
        }
        [next, result] = demoAward(next, list);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => addRemote(row));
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
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
  const recordRemote = useMutation(api.nudges.record).withOptimisticUpdate((store, row) => {
    const { date: _day, ...event } = row;
    for (const { args, value } of store.getAllQueries(api.nudges.recent)) {
      if (value) store.setQuery(api.nudges.recent, args, [{ ...event, at: Date.now() }, ...value].slice(0, args.limit));
    }
  });
  // row: { date, kind, response, swapTitle }. Returns what it earned.
  return async (row) => {
    if (isDemo) {
      let result = null;
      const at = Date.now();
      setDemo((d) => {
        const { date, ...event } = row;
        let next = { ...d, nudgeEvents: [...d.nudgeEvents, { ...event, at }] };
        if (row.response !== 'dismissed') [next, result] = demoAward(next, [{ source: 'nudge', refKey: `nudge:${at}`, date }]);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => recordRemote(clean(row)));
  };
}

// ---- Take a minute ----

// Saves a finished reset: { date, kind, after }. The words from Kind words never come here.
export function useSaveReset() {
  const { isDemo, setDemo } = useApp();
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
  const saveRemote = useMutation(api.resets.save);
  return async (row) => {
    if (isDemo) {
      let result = null;
      const at = Date.now();
      setDemo((d) => {
        let next = { ...d, resets: [...d.resets, { ...row, at }] };
        [next, result] = demoAward(next, [{ source: 'reset', refKey: `reset:${at}`, date: row.date }]);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => saveRemote(clean(row)));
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

// One row for each day with a check-in, for "What helps you" (see whatHelps in convex/options.ts).
// undefined while loading.
export function useHelpDays(from, to) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.recap.helps, live ? { from, to } : 'skip');
  if (isDemo) {
    return inRange(Object.values(demo.moods), from, to).map(({ date, mood }) => {
      const log = demo.screenLogs[date];
      return {
        date,
        mood,
        win: demo.offlineWins.some((w) => w.date === date),
        focus: demo.focusSessions.some((s) => s.date === date && s.completed),
        reset: demo.resets.some((r) => r.date === date),
        near: log ? !isOverPlan(log.minutes, demo.settings.dailyGoalMinutes) : null,
      };
    });
  }
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

// What someone said helped that week (a list, empty until answered). undefined while loading.
export function useWeeklyAnswer(weekStart) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.reflections.get, live ? { weekStart } : 'skip');
  if (isDemo) return demo.weekly[weekStart] || [];
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

export function useSaveWeeklyAnswer() {
  const { isDemo, setDemo } = useApp();
  const rewarded = useRewarded();
  const celebrate = useCelebrate();
  const answer = useMutation(api.reflections.answer);
  return async (weekStart, helped) => {
    const date = todayKey();
    if (isDemo) {
      let result = null;
      setDemo((d) => {
        let next = { ...d, weekly: { ...d.weekly, [weekStart]: helped } };
        [next, result] = demoAward(next, [{ source: 'weekly', refKey: `weekly:${weekStart}`, date }]);
        return next;
      });
      celebrate(result);
      return result;
    }
    return rewarded(() => answer({ weekStart, helped, date }));
  };
}

// ---- Friends ----

const noFriends = { code: null, list: [], incoming: [], outgoing: [], blocked: [] };

// { code, list, incoming, outgoing, blocked }. undefined while loading.
export function useFriends() {
  const { live, isDemo, demo } = useApp();
  const args = live ? {} : 'skip';
  const code = useQuery(api.friends.myCode, args);
  const list = useQuery(api.friends.list, args);
  const requests = useQuery(api.friends.requests, args);
  const blocked = useQuery(api.friends.blocked, args);
  if (isDemo) return demo.friends;
  if (!live) return noFriends;
  if ([code, list, requests, blocked].includes(undefined)) return undefined;
  return { code, list: list || [], ...(requests || { incoming: [], outgoing: [] }), blocked: blocked || [] };
}

// How many people are waiting for an answer (for the dots on the avatar and in Profile)
export function useRequestCount() {
  const { live, isDemo, demo } = useApp();
  const requests = useQuery(api.friends.requests, live ? {} : 'skip');
  return (isDemo ? demo.friends.incoming : requests?.incoming || []).length;
}

const byName = (a, b) => a.name.localeCompare(b.name);
const drop = (people, id) => people.filter((p) => p.id !== id);

// Everything you can do with friends. Each one returns a promise that fails when it couldn't save.
// The demo does the same things in memory.
export function useFriendActions() {
  const { isDemo, demoRef, setDemo } = useApp();
  const makeCode = useMutation(api.friends.makeCode);
  const newCode = useMutation(api.friends.newCode);
  const sendRequest = useMutation(api.friends.sendRequest);
  const respond = useMutation(api.friends.respond);
  const cancel = useMutation(api.friends.cancel);
  const remove = useMutation(api.friends.remove);
  const block = useMutation(api.friends.block);
  const unblock = useMutation(api.friends.unblock);

  if (isDemo) {
    const edit = (change) => setDemo((d) => ({ ...d, friends: { ...d.friends, ...change(d.friends) } }));
    const samples = ['Riley', 'Noah', 'Zoe', 'Eli'];
    return {
      makeCode: async () => {},
      newCode: async () =>
        edit(() => ({ code: Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('') })),
      // Any other code finds one of the sample people
      sendRequest: async (code) => {
        const f = demoRef.current.friends;
        if (cleanCode(code) === f.code) return { result: 'own' };
        const known = [...f.list, ...f.outgoing, ...f.blocked].map((p) => p.name);
        const name = samples.find((n) => !known.includes(n));
        if (!name) return { result: 'notFound' };
        edit((x) => ({ outgoing: [{ id: `o-${name}`, name }, ...x.outgoing] }));
        return { result: 'sent', name };
      },
      respond: async (id, answer) => {
        const person = demoRef.current.friends.incoming.find((p) => p.id === id);
        if (!person) return { result: 'gone' };
        edit((x) => ({
          incoming: drop(x.incoming, id),
          list: answer === 'accept' ? [...x.list, { ...person, since: Date.now(), level: null }].sort(byName) : x.list,
          blocked: answer === 'block' ? [...x.blocked, person] : x.blocked,
        }));
        return { result: answer === 'accept' ? 'accepted' : 'done', badges: [] };
      },
      cancel: async (id) => edit((x) => ({ outgoing: drop(x.outgoing, id) })),
      remove: async (id) => edit((x) => ({ list: drop(x.list, id) })),
      block: async (id) => edit((x) => ({ list: drop(x.list, id), blocked: [...x.blocked, x.list.find((p) => p.id === id)] })),
      unblock: async (id) => edit((x) => ({ blocked: drop(x.blocked, id) })),
    };
  }
  return {
    makeCode: () => online(() => makeCode({})),
    newCode: () => online(() => newCode({})),
    sendRequest: (code) => online(() => sendRequest({ code, today: todayKey() })),
    respond: (requestId, answer) => online(() => respond({ requestId, answer, today: todayKey() })),
    cancel: (requestId) => online(() => cancel({ requestId })),
    remove: (friendId) => online(() => remove({ friendId })),
    block: (friendId) => online(() => block({ friendId })),
    unblock: (userId) => online(() => unblock({ userId })),
  };
}

// ---- Cheers ----

// Cheers you got, newest first: [{ id, name, message, at, seen }]. undefined while loading.
export function useCheers() {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.cheers.inbox, live ? {} : 'skip');
  if (isDemo) return demo.cheers;
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

// send(friendId, message) returns { result: 'sent' | 'already' | 'notFriends', badges }
export function useCheerActions() {
  const { isDemo, demoRef, setDemo } = useApp();
  const sendRemote = useMutation(api.cheers.send);
  const seenRemote = useMutation(api.cheers.markSeen);
  if (isDemo) {
    return {
      send: async (id) => {
        const d = demoRef.current;
        if (d.cheered.includes(id)) return { result: 'already' };
        const first = !d.progress.badges.some((b) => b.key === 'firstCheer');
        const badges = first ? [...d.progress.badges, { key: 'firstCheer', earnedAt: Date.now() }] : d.progress.badges;
        const counts = { ...d.progress.counts, cheers: (d.progress.counts.cheers || 0) + 1 };
        setDemo({ ...d, cheered: [...d.cheered, id], progress: { ...d.progress, badges, counts } });
        return { result: 'sent', badges: first ? [badgeName('firstCheer')] : [] };
      },
      markSeen: async (ids) => setDemo((d) => ({ ...d, cheers: d.cheers.map((c) => (ids.includes(c.id) ? { ...c, seen: true } : c)) })),
    };
  }
  return {
    send: (toId, message) => online(() => sendRemote({ toId, message, date: todayKey() })),
    markSeen: (ids) => online(() => seenRemote({ ids })),
  };
}

// Days you and your friends showed up this week, as one number. null with fewer than 2 friends,
// undefined while loading.
export function useCircleWeek() {
  const { live, isDemo, demo } = useApp();
  const today = todayKey();
  const remote = useQuery(api.friends.circleWeek, live ? { today } : 'skip');
  if (isDemo) {
    // Everyone showed up every day so far this week, except for a day here and there
    const days = daysBetween(mondayOf(today), today) + 1;
    return demo.friends.list.length < CIRCLE_MIN_FRIENDS ? null : (demo.friends.list.length + 1) * days - Math.floor(days / 2);
  }
  return live ? remote : null;
}

// ---- Study rooms ----

// Rooms you can join, as [{ id, name, host, mine, people: [{ name, lastSeen, me }] }]. undefined while loading.
export function useRooms() {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.rooms.list, live ? {} : 'skip');
  if (isDemo) return demo.rooms.filter((r) => r.people.length);
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

// The room you're in: { host, mine, people, invited }. undefined while loading, null if it's gone.
export function useRoom(roomId) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.rooms.room, live && roomId ? { roomId } : 'skip');
  if (isDemo) {
    const room = demo.rooms.find((r) => r.id === roomId);
    return room ? { ...room, people: [...room.people, { name: 'You', lastSeen: Infinity, me: true }] } : null;
  }
  return live ? remote : null;
}

// Invites to rooms that are still going at `now`: [{ id, roomId, name, from }]
export function useInvites(now) {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.rooms.invites, live ? {} : 'skip');
  if (isDemo) return demo.invites;
  return (live && remote ? remote : []).filter((i) => now - i.lastSeen < ROOM_STALE_MS);
}

// Starting rooms and inviting people. Each one fails when it couldn't save.
export function useRoomActions() {
  const { isDemo, setDemo } = useApp();
  const startRemote = useMutation(api.rooms.start);
  const joinRemote = useMutation(api.rooms.join);
  const inviteRemote = useMutation(api.rooms.invite);
  const dismissRemote = useMutation(api.rooms.dismissInvite);
  if (isDemo) {
    return {
      start: async (name, invite) => {
        const id = `mine-${Date.now()}`;
        setDemo((d) => ({ ...d, rooms: [...d.rooms, { id, name, host: 'Jordan', mine: true, people: [], invited: invite }] }));
        return { roomId: id };
      },
      join: async (roomId) => {
        setDemo((d) => ({ ...d, invites: d.invites.filter((i) => i.roomId !== roomId) }));
        return { result: 'joined' };
      },
      invite: async (roomId, friendIds) =>
        setDemo((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === roomId ? { ...r, invited: [...r.invited, ...friendIds] } : r)) })),
      dismiss: async (id) => setDemo((d) => ({ ...d, invites: d.invites.filter((i) => i.id !== id) })),
    };
  }
  return {
    start: (name, invite) => online(() => startRemote({ name, invite })),
    join: (roomId) => online(() => joinRemote({ roomId })),
    invite: (roomId, friendIds) => online(() => inviteRemote({ roomId, friendIds })),
    dismiss: (inviteId) => online(() => dismissRemote({ inviteId })),
  };
}
