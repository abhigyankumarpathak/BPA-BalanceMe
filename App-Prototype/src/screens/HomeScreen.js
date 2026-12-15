// Today: the home tab. Your day at a glance, a one-tap mood check-in and quick ways into the other tabs.
// The big title shrinks into a frosted bar as you scroll, and the quick starts row can be swiped and flicked.
import { useContext, useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ThemeContext, useApp, useTheme } from '../state';
import { fresh, FONTS } from '../themes';
import { Avatar, Card, ChromeContext, focusRing, goToWebsite, HeaderButton, Icon, IconBubble, Loading, Row, SPACE, T, Toast } from '../ui';
import { easeOut, NATIVE, project, rubberband, SPRING, useElapsed, useReduceMotion, useSolidChrome } from '../motion';
import { lastSevenDays, todayKey } from '../dates';
import { useMoods, useSaveMood, useScreenLogs } from '../data';
import { useProgress, useRewardText } from '../progress';
import { useWellbeing, SupportRow } from '../wellbeing';
import { fmt, MOODS, spoken } from '../mockData';
import { useTabs } from '.';

export const BAR = 56;

function greeting(name) {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = (name || '').trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

// Presses in the moment a finger lands, and springs back on release. With Reduce motion it just dims.
export function PressScale({ onPress, onFocus, children, style, label, role = 'button', pressedScale = 0.97, ...rest }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v) => Animated.spring(scale, { toValue: v, ...SPRING.press, useNativeDriver: NATIVE }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onFocus={onFocus}
        onPressIn={() => !reduce && to(pressedScale)}
        onPressOut={() => !reduce && to(1)}
        accessibilityRole={role}
        accessibilityLabel={label}
        style={({ focused, pressed }) => [style, reduce && pressed && { opacity: 0.8 }, focusRing(t, focused)]}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

// ---- Top bar ----

export function TopBar({ scrollY, chrome, title = 'Today' }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const solid = useSolidChrome();
  // The frosted layer and the small title fade in once content starts to slide under the bar
  const material = scrollY.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' });
  const small = scrollY.interpolate({ inputRange: [40, 64], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: BAR, zIndex: 2 }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: material,
          backgroundColor: solid ? t.bg : t.glass,
          backdropFilter: solid ? undefined : 'blur(20px) saturate(180%)',
          boxShadow: '0px 6px 16px -10px rgba(23, 114, 106, 0.2)',
        }}
      />
      <Row gap={10} style={{ flex: 1, paddingHorizontal: SPACE.page }}>
        <Animated.Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          aria-hidden
          numberOfLines={1}
          style={{ flex: 1, opacity: small, fontFamily: FONTS.head, fontSize: 18, letterSpacing: -0.2, color: t.text }}
        >
          {title}
        </Animated.Text>
        {Platform.OS === 'web' && width <= 500 && <HeaderButton icon="globe-outline" label="Back to the website" onPress={goToWebsite} />}
        <HeaderButton icon="heart-outline" label="Take a minute" onPress={chrome.onMinute} />
        <Avatar onPress={chrome.onProfile} progress={chrome.xp?.progress} label={chrome.xp?.label} dot={chrome.dot} />
      </Row>
    </View>
  );
}

// Big title that scales up a little when you pull down past the top (on phones that bounce).
// Every tab uses it, so the top of each screen looks and moves the same way.
export function LargeTitle({ scrollY, title, desc }) {
  const t = useTheme();
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const scale = scrollY.interpolate({ inputRange: [-120, 0], outputRange: [1.08, 1], extrapolate: 'clamp' });
  return (
    <Animated.View style={{ gap: 4, marginBottom: 4, transform: [{ scale }], transformOrigin: 'left center' }}>
      <Text style={{ fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8, textTransform: 'uppercase', color: t.muted }}>{date}</Text>
      <Text accessibilityRole="header" style={{ fontFamily: FONTS.head, fontSize: 34, lineHeight: 38, letterSpacing: -0.7, color: t.text }}>
        {title}
      </Text>
      {desc ? <T variant="muted">{desc}</T> : null}
    </Animated.View>
  );
}

// ---- Today card ----

function Ring({ minutes, plan, size = 120 }) {
  const t = useTheme();
  const stroke = 12;
  const c = size / 2;
  const r = c - stroke / 2;
  const len = 2 * Math.PI * r;
  const p = easeOut(useElapsed(minutes ?? -1, 900) / 900);
  const fill = Math.min(1, (minutes ?? 0) / plan) * p;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={t.mint} strokeWidth={stroke} fill="none" />
        {fill > 0.002 && (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={t.pop}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${len} ${len}`}
            strokeDashoffset={len * (1 - fill)}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: FONTS.head, fontSize: minutes == null ? 15 : size < 110 ? 22 : 26, letterSpacing: -0.4, color: t.text }}>
          {minutes == null ? 'No log yet' : fmt(minutes)}
        </Text>
        <Text style={{ fontFamily: FONTS.semibold, fontSize: 12, color: t.muted }}>of {fmt(plan)}</Text>
      </View>
    </View>
  );
}

function ThreeItem({ label, done, spokenLabel, onPress }) {
  const t = useTheme();
  return (
    <PressScale
      onPress={onPress}
      label={`${spokenLabel}, ${done ? 'done' : 'not done yet'}`}
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, borderRadius: 12 }}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: done ? t.primary : 'transparent',
          borderWidth: done ? 0 : 2,
          borderColor: t.switchOff,
        }}
      >
        {done && <Icon name="checkmark" size={16} color={t.onPrimary} />}
      </View>
      <Text style={{ flex: 1, fontFamily: done ? FONTS.semibold : FONTS.bold, fontSize: 15, color: done ? t.muted : t.text }}>{label}</Text>
    </PressScale>
  );
}

function TodayCard({ log, plan, progress }) {
  const t = useTheme();
  const { goTo } = useTabs();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const { three, streak } = progress;
  const left = [three.mood, three.log, three.step].filter((x) => !x).length;
  return (
    <Card style={{ gap: 16, borderRadius: 28 }}>
      <Row gap={narrow ? 12 : 18} style={{ alignItems: 'center' }}>
        <PressScale
          onPress={() => goTo('screen-time', log ? null : 'log')}
          label={log ? `Screen time today: ${spoken(log.minutes)} of ${spoken(plan)} planned. Open Screen Time.` : `No screen time logged yet. ${spoken(plan)} planned. Log today's time.`}
          style={{ borderRadius: 60 }}
        >
          <Ring minutes={log?.minutes ?? null} plan={plan} size={narrow ? 100 : 120} />
        </PressScale>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="label" style={{ color: t.muted, letterSpacing: 0.6, textTransform: 'uppercase', fontSize: 12 }}>Today's three</T>
          <ThreeItem label="Mood" spokenLabel="Mood check-in" done={three.mood} onPress={() => goTo('reflection')} />
          <ThreeItem label="Screen time" spokenLabel="Log screen time" done={three.log} onPress={() => goTo('screen-time', 'log')} />
          <ThreeItem label="Healthy step" spokenLabel="One healthy step" done={three.step} onPress={() => goTo('goals')} />
        </View>
      </Row>
      <View style={{ height: 1, backgroundColor: t.line }} />
      <Row gap={8}>
        <Icon name="leaf" size={16} color={t.primary} />
        <T variant="small" style={{ flex: 1, color: t.text }} aria-live="polite">
          {left === 0
            ? `All three done. ${streak}-day streak.`
            : streak > 0
              ? `${streak}-day streak · ${left} left today`
              : 'Do one thing today to start a streak.'}
        </T>
      </Row>
    </Card>
  );
}

// ---- One-tap mood ----

function MoodCard({ today, saved }) {
  const t = useTheme();
  const save = useSaveMood();
  const rewardText = useRewardText();
  const { goTo } = useTabs();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState(null);
  const mood = MOODS.find((m) => m.value === saved?.mood);

  const pick = async (value) => {
    setBusy(value);
    setError(false);
    try {
      const result = await save({ date: today, mood: value });
      setToast(rewardText('Checked in. Thanks for noticing.', result));
    } catch {
      setError(true);
    }
    setBusy(null);
  };

  return (
    <Card style={{ borderRadius: 28 }}>
      {mood ? (
        <Row gap={14}>
          <Text style={{ fontSize: 34 }} aria-hidden>{mood.emoji}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h2" accessibilityRole="header">Feeling {mood.label.toLowerCase()} today</T>
            <T variant="small">Your check-in is saved.</T>
          </View>
          <PressScale
            onPress={() => goTo('reflection')}
            label="Add a note on Reflection"
            style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.mint, justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: t.primary }}>Add a note</Text>
          </PressScale>
        </Row>
      ) : (
        <>
          <T variant="h2" accessibilityRole="header">How are you feeling?</T>
          <Row gap={6} style={{ justifyContent: 'space-between' }}>
            {MOODS.map((m) => (
              <View key={m.value} style={{ flex: 1 }}>
                <PressScale
                  onPress={() => pick(m.value)}
                  disabled={busy !== null}
                  label={`Mood: ${m.label}`}
                  pressedScale={0.9}
                  style={{ alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: 16, backgroundColor: busy === m.value ? t.mint : 'transparent' }}
                >
                  <Text style={{ fontSize: 30 }}>{m.emoji}</Text>
                  <Text style={{ fontSize: 12, fontFamily: FONTS.semibold, color: t.muted }}>{m.label}</Text>
                </PressScale>
              </View>
            ))}
          </Row>
          {error && <T variant="small" style={{ color: t.error }}>Couldn't save. Check your connection and try again.</T>}
        </>
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </Card>
  );
}

// ---- Quick starts: a row you can swipe or flick ----

const GAP = 12;

function QuickCard({ item, width, onFocus }) {
  const t = useTheme();
  return (
    <View style={{ width }}>
      <PressScale
        onPress={item.onPress}
        onFocus={onFocus}
        label={`${item.title}. ${item.sub}`}
        style={{ height: 148, padding: 18, borderRadius: 24, backgroundColor: t.surface, boxShadow: t.shadow, justifyContent: 'space-between' }}
      >
        <IconBubble name={item.icon} size={20} box={42} />
        <View style={{ gap: 2 }}>
          <Text numberOfLines={1} style={{ fontFamily: FONTS.head, fontSize: 18, letterSpacing: -0.2, color: t.text }}>{item.title}</Text>
          <T variant="small" numberOfLines={2}>{item.sub}</T>
        </View>
      </PressScale>
    </View>
  );
}

function QuickStarts({ items }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const [box, setBox] = useState(0);
  const [index, setIndex] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const live = useRef(0); // where the row is on screen right now
  const start = useRef(0);
  const finger = useRef({ x0: 0, trail: [] });
  const dragged = useRef(0); // when the last drag ended, so letting go of a drag never counts as a tap

  const edge = SPACE.page;
  const card = Math.min(260, Math.max(200, box - edge * 2 - 64));
  const step = card + GAP;
  const content = edge * 2 + items.length * card + (items.length - 1) * GAP;
  const maxScroll = Math.max(0, content - box);
  // Resting spots: each card lined up with the page edge, plus the very end
  const stops = [...new Set(items.map((_, i) => Math.min(i * step, maxScroll)))];

  useEffect(() => {
    const id = x.addListener(({ value }) => {
      live.current = value;
      const nearest = stops.reduce((best, s, i) => (Math.abs(-value - s) < Math.abs(-value - stops[best]) ? i : best), 0);
      setIndex((cur) => (cur === nearest ? cur : nearest));
    });
    return () => x.removeListener(id);
  }, [stops.join(',')]);

  const settle = (to, velocity = 0, flicked = false) => {
    if (reduce) {
      x.setValue(-to);
      return;
    }
    Animated.spring(x, { toValue: -to, velocity, ...(flicked ? SPRING.flick : SPRING.move), useNativeDriver: NATIVE }).start();
  };

  const pan = useRef(null);
  pan.current = PanResponder.create({
    // Only take over once the finger has clearly moved sideways, so taps and page scrolling still work
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      // Catch it mid-flight: start from where it is on screen, not where it was headed
      x.stopAnimation((v) => {
        live.current = v;
      });
      start.current = live.current;
      finger.current = { x0: e.nativeEvent.pageX, trail: [{ x: e.nativeEvent.pageX, t: Date.now() }] };
    },
    onPanResponderMove: (e) => {
      // follow the finger 1:1, and keep the last few points to work out its speed on release
      const px = e.nativeEvent.pageX;
      const now = Date.now();
      finger.current.trail = [...finger.current.trail.filter((p) => now - p.t < 100), { x: px, t: now }];
      let next = start.current + (px - finger.current.x0);
      if (next > 0) next = rubberband(next, box);
      else if (next < -maxScroll) next = -maxScroll - rubberband(-maxScroll - next, box);
      x.setValue(next);
    },
    onPanResponderRelease: () => {
      dragged.current = Date.now();
      const trail = finger.current.trail.filter((p) => Date.now() - p.t < 100);
      const first = trail[0];
      const last = trail[trail.length - 1];
      const v = trail.length > 1 && last.t > first.t ? ((last.x - first.x) / (last.t - first.t)) * 1000 : 0; // px per second
      // Aim for where the flick would land, then snap to the closest card from there
      const landing = -(live.current + project(v));
      const target = stops.reduce((best, s) => (Math.abs(s - landing) < Math.abs(best - landing) ? s : best), stops[0]);
      settle(target, v, Math.abs(v) > 300);
    },
    onPanResponderTerminate: () => {
      dragged.current = Date.now();
      settle(stops[index]);
    },
  });

  return (
    <View style={{ gap: 12, marginHorizontal: -SPACE.page }}>
      <Row style={{ paddingHorizontal: edge, justifyContent: 'space-between' }}>
        <T variant="h2" accessibilityRole="header">Quick starts</T>
        <Row gap={6} aria-hidden>
          {stops.map((_, i) => (
            <View key={i} style={{ width: i === index ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? t.pop : t.line }} />
          ))}
        </Row>
      </Row>
      {/* on the web, the browser keeps up-and-down scrolling and leaves sideways swipes to this row */}
      <View
        onLayout={(e) => setBox(e.nativeEvent.layout.width)}
        style={{ overflow: 'hidden', paddingVertical: 10, marginVertical: -10, touchAction: 'pan-y' }}
        {...pan.current.panHandlers}
      >
        {box > 0 && (
          <Animated.View style={{ flexDirection: 'row', gap: GAP, paddingHorizontal: edge, width: content, transform: [{ translateX: x }] }}>
            {items.map((item, i) => (
              <QuickCard
                key={item.key}
                item={{ ...item, onPress: () => Date.now() - dragged.current > 350 && item.onPress() }}
                width={card} onFocus={() => settle(Math.min(i * step, maxScroll))}
              />
            ))}
          </Animated.View>
        )}
      </View>
    </View>
  );
}

// ---- The screen ----

// The new design's softer tones, for everything drawn on this tab
export default function HomeScreen(props) {
  const base = useTheme();
  return (
    <ThemeContext.Provider value={fresh(base)}>
      <Home {...props} />
    </ThemeContext.Provider>
  );
}

function Home({ chrome }) {
  const t = useTheme();
  const { user, settings } = useApp();
  const { goTo } = useTabs();
  const { openMinute } = useWellbeing();
  const { bottom } = useContext(ChromeContext);
  const today = todayKey();
  const days = lastSevenDays(today);
  const logs = useScreenLogs(days[0], today);
  const moods = useMoods(today, today);
  const progress = useProgress();
  const scrollY = useRef(new Animated.Value(0)).current;
  const plan = settings.dailyGoalMinutes;

  const quick = [
    { key: 'focus', icon: 'timer', title: 'Focus for 25', sub: 'Pick a sound and start the timer.', onPress: () => goTo('focus') },
    { key: 'minute', icon: 'leaf', title: 'Take a minute', sub: 'A short breathing or stretch reset.', onPress: () => openMinute() },
    { key: 'swap', icon: 'swap-horizontal', title: 'Swap the scroll', sub: 'Trade some scrolling for something you like.', onPress: () => goTo('nudges') },
    { key: 'goals', icon: 'flag', title: 'Your goals', sub: 'Check one off and grow your stack.', onPress: () => goTo('goals') },
    { key: 'recap', icon: 'stats-chart', title: 'Your week', sub: 'Mood and screen time, side by side.', onPress: () => goTo('reflection') },
  ];

  const loading = logs === undefined || moods === undefined || progress === undefined;

  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        style={{ flex: 1, backgroundColor: t.bg }}
        contentContainerStyle={{ padding: SPACE.page, paddingTop: BAR + 4, paddingBottom: bottom + 32, gap: SPACE.gap }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: NATIVE })}
      >
        <LargeTitle scrollY={scrollY} title={greeting(user?.name)} />
        {loading ? (
          <Loading heights={[200, 150, 170]} />
        ) : (
          <>
            <TodayCard log={logs[today]} plan={plan} progress={progress} />
            <MoodCard today={today} saved={moods[today]} />
            <QuickStarts items={quick} />
          </>
        )}
        <SupportRow calm />
      </Animated.ScrollView>
      <TopBar scrollY={scrollY} chrome={chrome} />
    </View>
  );
}
