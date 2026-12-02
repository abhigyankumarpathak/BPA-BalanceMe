// Sample data for the prototype. Nothing here comes from a real device or account.

export const DEMO_USER = { name: 'Jordan', email: 'jordan@example.com' };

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

export const FOCUS_AREAS = ['Social media', 'Sleep', 'Focus for school', 'Mood', 'Gaming', 'Video'];

export function fmt(minutes) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}
