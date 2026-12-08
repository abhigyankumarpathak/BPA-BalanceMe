// Reading and saving the user's logs. Signed-in accounts use Convex; the demo uses its sample data.
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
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
  return async (row) => {
    if (isDemo) {
      setDemo((d) => ({ ...d, screenLogs: { ...d.screenLogs, [row.date]: row } }));
      return;
    }
    await online(() => upsert(clean(row)));
  };
}
