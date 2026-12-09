// Scroll check-ins. The banner slides down over whatever tab is open, offers a swap,
// a snooze or a no thanks, and saves the answer. The prototype can't see other apps,
// so check-ins come from the sample button, a snooze, or "At my usual scroll times".
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useTheme } from './state';
import { FONTS } from './themes';
import { Button, focusRing, Icon, IconBubble, Portal, Row, T, Toast } from './ui';
import { useReduceMotion } from './motion';
import { lastSevenDays, todayKey } from './dates';
import { useAddWin, useNudges, useRecordNudge, useScreenLogs, useSwapIdeas } from './data';
import { useRewardText } from './progress';

const AUTO_CLOSE_MS = 20000;
const SNOOZE_MS = 5 * 60000;
const ERROR = "Couldn't save. Check your connection and try again.";

// Busiest-time blocks from the screen time log
export const BLOCKS = [
  { value: 'morning', label: 'morning', from: 6, to: 12 },
  { value: 'afternoon', label: 'afternoon', from: 12, to: 17 },
  { value: 'evening', label: 'evening', from: 17, to: 22 },
  { value: 'lateNight', label: 'late night', from: 22, to: 30 },
];
const blockAt = (d = new Date()) => {
  const h = d.getHours() < 6 ? d.getHours() + 24 : d.getHours();
  return BLOCKS.find((b) => h >= b.from && h < b.to).value;
};

// The time block picked most often in the last 7 days of logs, or null
export function useBusiestTime() {
  const today = todayKey();
  const logs = useScreenLogs(lastSevenDays(today)[0], today);
  if (!logs) return null;
  const counts = {};
  Object.values(logs).forEach((l) => l.busiestTime && (counts[l.busiestTime] = (counts[l.busiestTime] || 0) + 1));
  let best = null;
  Object.entries(counts).forEach(([v, n]) => {
    if (best === null || n > counts[best]) best = v;
  });
  return best;
}

export function nudgeMessage(kind, settings, busiest) {
  if (kind === 'usualTime') {
    const block = BLOCKS.find((b) => b.value === (busiest || blockAt()));
    return `It's ${block.label}, when you usually scroll the most. What do you want the next hour to look like?`;
  }
  if (kind === 'bedtime') return 'Bedtime is in 30 minutes. Maybe start winding down?';
  return `You've been scrolling for ${settings.nudgeAfterMinutes} minutes. Want to take a quick break?`;
}

// Favorites first (newest first), then everything else in a random order
export function suggestionOrder(ideas, favorites) {
  const favs = favorites.map((f) => ideas.find((i) => i.title === f)).filter(Boolean);
  const rest = ideas.filter((i) => !favorites.includes(i.title));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...favs, ...rest];
}

const NudgeContext = createContext(null);
export const useNudge = () => useContext(NudgeContext);

function Banner({ nudge, onSwap, onAnother, onDid, onSnooze, onGood, onClose, onFocusChange }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const slide = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  // The portal mounts the banner a moment after this component, so wait for the node itself
  const [el, setEl] = useState(null);

  useEffect(() => {
    if (!reduce)
      Animated.timing(slide, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [slide, reduce]);

  // While the user is in the banner (they tabbed into it, or clicked or tapped it), it never closes by
  // itself. The app moves focus to the banner itself when it opens, so screen readers start there, but
  // that alone doesn't count.
  useEffect(() => {
    if (Platform.OS !== 'web' || !el?.addEventListener) return undefined;
    const on = (e) => e.target !== el && onFocusChange(true);
    const off = (e) => !el.contains(e.relatedTarget) && onFocusChange(false);
    // A click or tap anywhere on the banner, text included, also keeps it open
    const press = () => onFocusChange(true);
    el.addEventListener('focusin', on);
    el.addEventListener('focusout', off);
    el.addEventListener('pointerdown', press);
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('focusin', on);
      el.removeEventListener('focusout', off);
      el.removeEventListener('pointerdown', press);
      window.removeEventListener('keydown', onKey);
    };
  }, [el, onFocusChange, onClose]);

  // Move keyboard and screen reader focus to the check-in (after the listeners above are set)
  useEffect(() => {
    if (Platform.OS === 'web') el?.focus?.();
  }, [el]);

  const idea = nudge.view === 'swap' ? nudge.pool[nudge.idx] : null;
  return (
    <Portal>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 10, paddingHorizontal: 12 }]}>
        <Animated.View style={{ transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-260, 0] }) }] }}>
          <View
            ref={setEl}
            role="region"
            aria-label="Quick check-in"
            aria-live="polite"
            accessibilityLiveRegion="polite"
            tabIndex={-1}
            style={{
              backgroundColor: t.surface,
              borderRadius: 20,
              padding: 16,
              paddingLeft: 20,
              gap: 12,
              outlineStyle: 'none',
              boxShadow: '0px 12px 32px rgba(22, 64, 61, 0.22)',
            }}
          >
            {/* Pop color accent: a short strip inside the left edge, clear of the rounded corners */}
            <View style={{ position: 'absolute', left: 0, top: 18, bottom: 18, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: t.pop }} />
            <Row style={{ alignItems: 'flex-start', paddingRight: 32 }}>
              <IconBubble name={idea ? 'leaf-outline' : 'notifications-outline'} />
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="h2">Quick check-in</T>
                <T>
                  {idea ? (
                    <>
                      Try this: <Text style={{ fontFamily: FONTS.bold }}>{idea.title}</Text> ({idea.minutes}{'\u00a0'}min)
                    </>
                  ) : (
                    nudge.message
                  )}
                </T>
              </View>
            </Row>
            {/* Main answer on its own row, the other two share the row under it */}
            {idea ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button small style={{ flex: 1, paddingHorizontal: 8 }} title="I did it" icon="checkmark" onPress={() => onDid(idea)} />
                <Button small style={{ flex: 1, paddingHorizontal: 8 }} title="Show another" variant="secondary" onPress={onAnother} />
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                <Button small title="Try a swap" onPress={onSwap} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button small style={{ flex: 1, paddingHorizontal: 8 }} title="5 more minutes" variant="secondary" onPress={onSnooze} />
                  <Button small style={{ flex: 1, paddingHorizontal: 8 }} title="I'm good" variant="ghost" onPress={onGood} />
                </View>
              </View>
            )}
            {/* Last in the tab order, so Tab reaches the answers first */}
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close check-in"
              style={({ focused }) => [
                { position: 'absolute', top: 8, right: 8, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
                focusRing(t, focused),
              ]}
            >
              <Icon name="close" size={22} color={t.muted} />
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Portal>
  );
}

export function NudgeProvider({ children }) {
  const { settings } = useApp();
  const ideas = useSwapIdeas();
  const recent = useNudges(5);
  const busiest = useBusiestTime();
  const record = useRecordNudge();
  const addWin = useAddWin();
  const rewardText = useRewardText();
  const [nudge, setNudge] = useState(null);
  const [step, setStep] = useState(0); // restarts the auto-close timer
  const [focused, setFocused] = useState(false);
  const [toast, setToast] = useState(null);
  const snooze = useRef(null);
  const autoShown = useRef(null);

  const show = (kind) => {
    clearTimeout(snooze.current);
    setFocused(false);
    setNudge({ kind, message: nudgeMessage(kind, settings, busiest), view: 'ask', pool: [], idx: 0 });
    setStep((n) => n + 1);
  };

  const answer = async (response, swap, message) => {
    const kind = nudge.kind;
    setNudge(null);
    try {
      const date = todayKey();
      let won = null;
      if (swap) won = await addWin({ date, title: swap.title, category: swap.category, minutes: swap.minutes, source: 'nudge' });
      const answered = await record({ date, kind, response, swapTitle: swap?.title });
      // A swap earns for the win and for answering, so the toast shows both as one number
      const reward = won && answered ? { ...answered, xp: won.xp + answered.xp, levelUp: won.levelUp || answered.levelUp } : won || answered;
      if (message) setToast(rewardText(message, reward));
    } catch {
      setToast({ text: ERROR, tone: 'error' });
    }
    if (response === 'snooze') snooze.current = setTimeout(() => show(kind), SNOOZE_MS);
  };

  // Closes by itself after 20 seconds with no tap (logged as "Closed")
  useEffect(() => {
    if (!nudge || focused) return undefined;
    const id = setTimeout(() => answer('dismissed'), AUTO_CLOSE_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nudge, step, focused]);

  useEffect(() => () => clearTimeout(snooze.current), []);

  // "At my usual scroll times": one check-in the first time the app is open in that block each day
  useEffect(() => {
    if (!settings?.nudgeUsualTimes || !busiest || recent === undefined) return undefined;
    const check = () => {
      const now = new Date();
      const key = `${todayKey()}-${blockAt(now)}`;
      if (blockAt(now) !== busiest || autoShown.current === key) return;
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      autoShown.current = key;
      if (recent.some((e) => e.kind === 'usualTime' && e.at >= start)) return;
      setNudge((current) => current || { kind: 'usualTime', message: nudgeMessage('usualTime', settings, busiest), view: 'ask', pool: [], idx: 0 });
      setStep((n) => n + 1);
    };
    check();
    const id = setInterval(check, 60000);
    return () => clearInterval(id);
  }, [settings, busiest, recent]);

  // The sample button uses the first type that's turned on, or a long scroll if they're all off
  const sample = () => {
    const kind = settings.nudgeLongScroll ? 'longScroll' : settings.nudgeUsualTimes ? 'usualTime' : settings.nudgeBedtime ? 'bedtime' : 'longScroll';
    show(kind);
  };

  return (
    <NudgeContext.Provider value={{ sample, show }}>
      {children}
      {nudge && (
        <Banner
          nudge={nudge}
          onFocusChange={setFocused}
          onSwap={() => {
            setNudge({ ...nudge, view: 'swap', pool: suggestionOrder(ideas || [], settings.favoriteSwaps), idx: 0 });
            setStep((n) => n + 1);
          }}
          onAnother={() => {
            setNudge({ ...nudge, idx: (nudge.idx + 1) % nudge.pool.length });
            setStep((n) => n + 1);
          }}
          onDid={(idea) => answer('swap', idea, "Nice! That's an offline win.")}
          onSnooze={() => answer('snooze', null, "Got it. We'll check in again in 5.")}
          onGood={() => answer('good', null, 'No problem. You know yourself best.')}
          onClose={() => answer('dismissed')}
        />
      )}
      <Toast message={toast?.text ?? toast} tone={toast?.tone} onDone={() => setToast(null)} />
    </NudgeContext.Provider>
  );
}
