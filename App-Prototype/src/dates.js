// Dates are the device's local date as YYYY-MM-DD. The app always sends them to the backend,
// so "today" means the user's today, not the server's.

const pad = (n) => String(n).padStart(2, '0');

export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dateKey(new Date());

// YYYY-MM-DD back to a local Date at noon (noon keeps daylight saving changes from shifting the day)
export const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (key, n) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

// Weeks start on Monday
export const weekStart = (key = todayKey()) => {
  const day = fromKey(key).getDay(); // 0 = Sunday
  return addDays(key, day === 0 ? -6 : 1 - day);
};

// Seven date keys in a row, starting at `from`
export const sevenDays = (from) => Array.from({ length: 7 }, (_, i) => addDays(from, i));

// The last seven days, ending today
export const lastSevenDays = (today = todayKey()) => sevenDays(addDays(today, -6));

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dayName = (key) => DAY_NAMES[fromKey(key).getDay()];
export const dayShort = (key) => dayName(key).slice(0, 3);
