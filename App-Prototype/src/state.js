// In-memory app state. This is a prototype: nothing is saved, and everything resets on reload.
import { createContext, useContext, useState } from 'react';

export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function AppProvider({ children, initialUser = null }) {
  const [user, setUser] = useState(initialUser);
  const [mood, setMood] = useState(null);
  const [dailyLimit, setDailyLimit] = useState(210);
  const [focusAreas, setFocusAreas] = useState(['Social media', 'Sleep']);

  const value = {
    user,
    setUser,
    mood,
    setMood,
    dailyLimit,
    setDailyLimit,
    focusAreas,
    setFocusAreas,
    signOut: () => setUser(null),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
