// App state. Accounts are saved in Convex; everything else is still in memory and resets on reload.
import { createContext, useContext, useState } from 'react';
import { useAuthActions } from '@convex-dev/auth/react';

export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function AppProvider({ children, initialUser = null }) {
  const { signOut: endSession } = useAuthActions();
  const [user, setUser] = useState(initialUser);
  // True between creating an account and finishing onboarding
  const [onboarding, setOnboarding] = useState(false);
  const [mood, setMood] = useState(null);
  const [dailyLimit, setDailyLimit] = useState(210);
  const [focusAreas, setFocusAreas] = useState(['Social media', 'Sleep']);

  const value = {
    user,
    setUser,
    onboarding,
    setOnboarding,
    mood,
    setMood,
    dailyLimit,
    setDailyLimit,
    focusAreas,
    setFocusAreas,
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

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
