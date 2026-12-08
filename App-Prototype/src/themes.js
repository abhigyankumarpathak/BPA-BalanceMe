// BalanceMe's colors, matched to the website (Website/nav-options/base.css).
// Text/background pairs meet WCAG AA (4.5:1 for body text):
// pine on cream 10.6, pine on mint 9.8, muted on cream 5.9, muted on mint 5.4,
// teal on white 7.4, teal on mint 6.3, white on teal 7.4.

export const THEME = {
  bg: '#f7f6f1', // cream
  surface: '#ffffff', // cards
  text: '#16403d', // deep pine, same as the logo
  muted: '#4a6461',
  primary: '#1f5f5b', // teal: buttons, links, active tab, charts
  onPrimary: '#ffffff',
  mint: '#e3f0e8', // soft fill
  ink: '#163e3b', // dark background
  sage: '#7fb89e', // charts and decoration only (too light for text)
  sageLight: '#9ccbb4',
  sageSoft: '#d9eae2', // soft sage fill
  peach: '#f2a65a', // charts and decoration only (too light for text)
  peachSoft: '#fce9d6', // soft peach fill
  orange: '#c4621f', // "Me" orange, large text only
  orangeText: '#b5561a', // orange for small text
  line: '#e2e6de', // borders
  placeholder: '#eaefe9', // placeholder fill
  hint: '#5f7673', // placeholder text in fields (4.9 on white)
  switchOff: '#6f8a86', // off switch track (3.7 on white)
  error: '#b42318',
  radius: 20,
  shadow: '0px 6px 20px rgba(22, 64, 61, 0.07)',
};

// Colors from the logo kit, used for the logo and the stone drawings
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
