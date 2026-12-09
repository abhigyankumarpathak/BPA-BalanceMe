// App state. Signed-in accounts read and save everything in Convex. The demo account (Jordan)
// uses sample data that lives only in memory, so it works with no internet.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { api } from '../convex/_generated/api';
import { DEFAULT_SETTINGS } from '../convex/options';
import { convex } from './convex';
import { THEME, tint } from './themes';
import { makeDemoData } from './mockData';

export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

// Runs a save against the backend. Offline, it fails right away (nothing is sent).
// On a slow connection the save stays queued and still lands later, so with `onSlow` it calls
// onSlow after 10 seconds and keeps waiting; without it, it gives up with an error.
export const SLOW_SAVE = "Still saving. Check your connection. It'll finish once you're back online.";

// The browser knows right away when the network drops, while the backend's socket can take
// up to a minute to notice. Phones only have the socket to go on.
const browserOffline = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
const isConnected = () => convex.connectionState().isWebSocketConnected && !browserOffline();

export async function online(save, onSlow) {
  if (!isConnected()) throw new Error('offline');
  let timer;
  const slow = new Promise((_, reject) => {
    timer = setTimeout(() => (onSlow ? onSlow() : reject(new Error('timeout'))), 10000);
  });
  try {
    return await Promise.race([save(), slow]);
  } finally {
    clearTimeout(timer);
  }
}

// True once a signed-in account has had no connection to the backend for a few seconds.
// Changing `attempt` (the Try again button) starts the wait over.
export function useOffline(attempt = 0) {
  const { live } = useApp();
  const [connected, setConnected] = useState(isConnected);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const update = () => setConnected(isConnected());
    const unsubscribe = convex.subscribeToConnectionState(update);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', update);
      window.addEventListener('offline', update);
    }
    return () => {
      unsubscribe();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', update);
        window.removeEventListener('offline', update);
      }
    };
  }, []);
  useEffect(() => {
    setWaited(false);
    if (connected) return undefined;
    const id = setTimeout(() => setWaited(true), 3000);
    return () => clearTimeout(id);
  }, [connected, attempt]);
  return live && !connected && waited;
}

export function AppProvider({ children, initialUser = null }) {
  const { signOut: endSession } = useAuthActions();
  const { isAuthenticated } = useConvexAuth();
  const [user, setUser] = useState(initialUser);
  // True between creating an account and finishing onboarding
  const [onboarding, setOnboarding] = useState(false);
  const [demo, setDemoState] = useState(makeDemoData);
  // The latest demo data, so changes made one right after another all build on each other
  const demoRef = useRef(demo);
  const setDemo = (next) => {
    demoRef.current = typeof next === 'function' ? next(demoRef.current) : next;
    setDemoState(demoRef.current);
  };

  const isDemo = !!user?.demo;
  // Read and save in Convex (also during onboarding, before `user` is set)
  const live = isAuthenticated && !isDemo;

  const remote = useQuery(api.settings.get, live ? {} : 'skip');
  const saveRemote = useMutation(api.settings.update).withOptimisticUpdate((store, patch) => {
    const current = store.getQuery(api.settings.get, {});
    if (current) store.setQuery(api.settings.get, {}, { ...current, ...patch });
  });

  // undefined while a signed-in account's settings are still loading
  const settings = isDemo ? demo.settings : live ? remote ?? undefined : DEFAULT_SETTINGS;

  const updateSettings = async (patch) => {
    if (isDemo) {
      setDemo((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
      return;
    }
    await online(() => saveRemote(patch));
  };

  const pop = settings?.popColor || DEFAULT_SETTINGS.popColor;
  const theme = useMemo(() => ({ ...THEME, pop, popSoft: tint(pop, 0.25) }), [pop]);

  const value = {
    user,
    setUser: (u) => {
      // Every visit to the demo starts from the same sample data
      if (u?.demo) setDemo(makeDemoData());
      setUser(u);
    },
    onboarding,
    setOnboarding,
    isDemo,
    live,
    demo,
    demoRef,
    setDemo,
    settings,
    updateSettings,
    signOut: async () => {
      // End the saved login first, so it isn't picked up again on the way out
      try {
        await endSession();
      } catch {
        // The demo account has no saved login, and an offline sign-out still clears it locally
      }
      setUser(null);
    },
  };

  return (
    <ThemeContext.Provider value={theme}>
      <AppContext.Provider value={value}>{children}</AppContext.Provider>
    </ThemeContext.Provider>
  );
}
