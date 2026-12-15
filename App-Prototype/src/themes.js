// BalanceMe's colors, matched to the website (Website/nav-options/base.css).
// Text/background pairs meet WCAG AA (4.5:1 for body text):
// pine on cream 10.6, pine on mint 9.8, muted on cream 5.9, muted on mint 5.4,
// teal on white 7.4, teal on mint 6.3, white on teal 7.4.

export const THEME = {
  bg: '#eef5f1', // misty mint
  surface: '#ffffff', // cards
  text: '#16403d', // deep pine, same as the logo
  muted: '#4a6461',
  primary: '#17726a', // teal: buttons, links, active tab, charts
  onPrimary: '#ffffff',
  mint: '#d6eee3', // soft fill
  ink: '#163e3b', // dark background
  sage: '#7fb89e', // charts and decoration only (too light for text)
  sageLight: '#9ccbb4',
  sageSoft: tint('#7fb89e', 0.3), // soft sage fill (#d9eae2)
  peach: '#f2a65a', // charts and decoration only (too light for text)
  peachSoft: tint('#f2a65a', 0.25), // soft peach fill (#fce9d6)
  orange: '#c4621f', // "Me" orange, large text only
  orangeText: '#b5561a', // orange for small text
  line: '#d6e5de', // borders
  placeholder: '#eaefe9', // placeholder fill
  hint: tint('#4a6461', 0.9), // muted, a little lighter: placeholder text in fields (#5c7471, 5.0 on white)
  switchOff: tint('#4a6461', 0.8), // muted, lighter: off switch track (#6e8381, 4.0 on white)
  error: '#b42318',
  radius: 20,
  shadow: '0px 8px 24px rgba(23, 114, 106, 0.1)',
  glass: 'rgba(238, 245, 241, 0.8)',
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

// Mix a hex color with white: amount 0 = white, 1 = the color.
// The soft fills and lighter grays in THEME are made this way from the brand colors.
export function tint(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(255 - (255 - c) * amount);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// Cooler, clearer tones for the new design (the Today tab, the floating tab bar and the website).
// Text and the logo colors stay the same. Contrast: muted on bg 5.8, teal on white 5.8, teal on bg 5.2,
// teal on mint 4.7, pine on mint 9.4. Small orange text isn't used on these parts (4.4 on this bg).
export const FRESH = {
  bg: '#eef5f1', // misty mint instead of warm cream, so the frosted bars read cleanly
  mint: '#d6eee3',
  primary: '#17726a',
  line: '#d6e5de',
  shadow: '0px 8px 24px rgba(23, 114, 106, 0.1)',
  glass: 'rgba(238, 245, 241, 0.8)', // the frosted top bar, made from bg
};
export const fresh = (t) => ({ ...t, ...FRESH });
