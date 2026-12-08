// App state. Signed-in accounts read and save everything in Convex. The demo account (Jordan)
// uses sample data that lives only in memory, so it works with no internet.
import { createContext, useContext, useMemo, useState } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { api } from '../convex/_generated/api';
import { DEFAULT_SETTINGS } from '../convex/options';
import { convex } from './convex';
import { THEME } from './themes';
import { makeDemoData } from './mockData';

export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

// Runs a save against the backend, but fails fast instead of waiting forever when offline
export async function online(save) {
  if (!convex.connectionState().isWebSocketConnected) throw new Error('offline');
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), 10000);
  });
  try {
    return await Promise.race([save(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function AppProvider({ children, initialUser = null }) {
  const { signOut: endSession } = useAuthActions();
  const { isAuthenticated } = useConvexAuth();
  const [user, setUser] = useState(initialUser);
  // True between creating an account and finishing onboarding
  const [onboarding, setOnboarding] = useState(false);
  const [demo, setDemo] = useState(makeDemoData);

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
  const theme = useMemo(() => ({ ...THEME, pop }), [pop]);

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
