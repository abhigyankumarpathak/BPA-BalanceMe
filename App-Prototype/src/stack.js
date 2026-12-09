// The stone stack: one stone per level up to 7, then the sun rises behind the top stone
// (a sliver at level 8, half at 9, the whole sun from 10), so the stack becomes the logo mark.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { useApp, useTheme } from './state';
import { BRAND, THEME, tint } from './themes';
import { STONE_STYLES, styleLevel } from '../convex/options';
import { useReduceMotion } from './motion';

// Stone sizes from the bottom up, with a small tilt like the logo mark
const STONES = [
  { w: 118, tilt: 0 },
  { w: 102, tilt: -5 },
  { w: 90, tilt: 4 },
  { w: 80, tilt: -4 },
  { w: 70, tilt: 5 },
  { w: 62, tilt: -3 },
  { w: 54, tilt: 3 },
];
const STONE_H = 22;
const GAP = 4;
const SUN = 40;
export const MAX_STONES = STONES.length;

// How much of the sun shows over the stack at a level (0 = none)
const sunShown = (level) => (level >= 10 ? 1 : level === 9 ? 0.5 : level === 8 ? 0.3 : 0);

// Colors for each stone style: base stone, stones, and the highlight on each stone
function stoneColors(style, pop) {
  if (style === 'pop') return { base: BRAND.base, stone: tint(pop, 0.6), inner: tint(pop, 0.2) };
  if (style === 'night') return { base: BRAND.pine, stone: THEME.ink, inner: THEME.mint };
  return { base: BRAND.base, stone: BRAND.stone, inner: BRAND.stoneInner };
}

function Stone({ index, k, drop, colors, speckled }) {
  const { w, tilt } = STONES[index];
  const base = index === 0;
  const style = {
    width: w * k,
    height: STONE_H * k,
    borderRadius: (STONE_H * k) / 2,
    backgroundColor: base ? colors.base : colors.stone,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: `${tilt}deg` }],
  };
  const inner =
    !base &&
    (speckled ? (
      <View style={{ flexDirection: 'row', gap: 10 * k }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ width: 5 * k, height: 5 * k, borderRadius: 3 * k, backgroundColor: colors.inner, marginTop: (i % 2 ? 4 : -3) * k }} />
        ))}
      </View>
    ) : (
      <View style={{ width: w * k * 0.72, height: 6 * k, borderRadius: 3 * k, backgroundColor: colors.inner }} />
    ));
  if (!drop) return <View style={style}>{inner}</View>;
  return (
    <Animated.View style={[style, { transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-70 * k, 0] }) }, { rotate: `${tilt}deg` }] }]}>
      {inner}
    </Animated.View>
  );
}

// `k` scales the whole drawing. The newest stone drops in when the level goes up (or right away
// with dropOnMount), unless Reduce motion is on.
export function LevelStack({ level, k = 1, showNext = true, dropOnMount = false, label, stoneStyle }) {
  const t = useTheme();
  const { settings } = useApp();
  // The picked stone style, as long as this level has earned it
  const picked = stoneStyle ?? settings?.stoneStyle;
  const style = level >= styleLevel(STONE_STYLES, picked) ? picked : 'classic';
  const colors = stoneColors(style, t.pop);
  const reduce = useReduceMotion();
  const stones = Math.min(Math.max(1, level), MAX_STONES);
  const sun = sunShown(level);
  const startDrop = dropOnMount && level <= MAX_STONES;
  const drop = useRef(new Animated.Value(startDrop ? 0 : 1)).current;
  const seen = useRef(dropOnMount ? level - 1 : level);
  const [dropping, setDropping] = useState(startDrop);

  useEffect(() => {
    if (reduce) {
      drop.setValue(1);
      setDropping(false);
    } else if (level > seen.current && level <= MAX_STONES) {
      setDropping(true);
      drop.setValue(0);
      Animated.timing(drop, { toValue: 1, duration: 600, easing: Easing.bounce, useNativeDriver: Platform.OS !== 'web' }).start(() =>
        setDropping(false),
      );
    }
    seen.current = level;
  }, [level, reduce, drop]);

  return (
    <View
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: 124 * k, alignItems: 'center', gap: GAP * k }}
    >
      {sun > 0 && (
        // The bottom of the sun tucks behind the top stone, like it's rising behind the stack
        <View style={{ width: SUN * k, height: SUN * k * sun, overflow: 'hidden', marginBottom: sun < 1 ? -(GAP + 3) * k : 2 * k }}>
          <View style={{ width: SUN * k, height: SUN * k, borderRadius: (SUN * k) / 2, backgroundColor: BRAND.sun }} />
        </View>
      )}
      {showNext && stones < MAX_STONES && (
        <View
          style={{
            width: STONES[stones].w * k,
            height: STONE_H * k,
            borderRadius: (STONE_H * k) / 2,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: t.muted,
            transform: [{ rotate: `${STONES[stones].tilt}deg` }],
          }}
        />
      )}
      {Array.from({ length: stones }, (_, i) => stones - 1 - i).map((i) => (
        <Stone key={i} index={i} k={k} drop={dropping && i === stones - 1 ? drop : null} colors={colors} speckled={style === 'speckled'} />
      ))}
    </View>
  );
}
