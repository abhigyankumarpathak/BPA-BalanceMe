// BalanceMe's single calm, cool look. Text/background pairs meet WCAG AA (4.5:1 for body text).

export const THEME = {
  bg: '#f2f8f7', // cool mint white
  surface: '#ffffff', // cards
  mint: '#e4f2ee', // soft mint fill
  primary: '#1f7a6c', // cool green: buttons, active tab
  onPrimary: '#ffffff',
  blue: '#2f6f9f', // calming blue: secondary buttons, links, charts
  blueSoft: '#e3eff7', // soft blue fill
  text: '#16403d', // deep pine, same as the logo
  muted: '#4a6461',
  line: '#d6e6e2',
  error: '#b42318',
  radius: 20,
  shadow: '0px 6px 20px rgba(22, 64, 61, 0.07)',
};

// Colors from the logo kit, used only for the logo itself
export const BRAND = {
  sun: '#f2a65a',
  stone: '#7fb89e',
  stoneInner: '#e3f0e8',
  base: '#1f5f5b',
  pine: '#16403d',
  me: '#c4621f',
};

// The user's "pop" accent. These are too light for text on white, so they are only used for
// borders, indicators, progress bars, tinted chips and focus outlines (with pine text on top).
export const POP_COLORS = [
  { name: 'Peach', color: '#f2a65a' },
  { name: 'Coral', color: '#ef7d6b' },
  { name: 'Lavender', color: '#9a8cf2' },
  { name: 'Sunshine', color: '#f2c94c' },
];

// Brand fonts (loaded in App.js): Fredoka for headings, Nunito for everything else
export const FONTS = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
  head: 'Fredoka_600SemiBold',
  headMedium: 'Fredoka_500Medium',
};

// Mix a hex color with white: amount 0 = white, 1 = the color
export function tint(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(255 - (255 - c) * amount);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
