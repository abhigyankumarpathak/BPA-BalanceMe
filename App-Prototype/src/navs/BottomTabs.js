// Main navigation: Today, then the five sections, in a frosted bar that floats over the content
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../state';
import { fresh, FONTS, tint } from '../themes';
import { ChromeContext, focusRing, Icon } from '../ui';
import { NATIVE, SPRING, useReduceMotion, useSolidChrome } from '../motion';
import { TABS, TabsContext } from '../screens';
import HomeScreen from '../screens/HomeScreen';
import ScreenTimeScreen from '../screens/ScreenTimeScreen';
import ReflectionScreen from '../screens/ReflectionScreen';
import GoalsScreen from '../screens/GoalsScreen';
import FocusScreen from '../screens/FocusScreen';
import NudgesScreen from '../screens/NudgesScreen';
import { clock, roomClock, roomName, useFocus, useNow } from '../focus';
import { levelProgress, useProgress, useShowXp } from '../progress';
import { useWellbeing } from '../wellbeing';
import { useInvites, useRequestCount } from '../data';

const SCREENS = {
  home: HomeScreen,
  'screen-time': ScreenTimeScreen,
  goals: GoalsScreen,
  nudges: NudgesScreen,
  focus: FocusScreen,
  reflection: ReflectionScreen,
};

// Small pill above the tab bar while a focus session runs and you're on another tab
function FocusPill({ onPress, bottom }) {
  const t = useTheme();
  const focus = useFocus();
  const { phase } = focus.session;
  const now = useNow(phase === 'running' || !!focus.room);
  let text;
  let spokenText;
  if (focus.room) {
    // In a study room: the room's own clock
    const c = roomClock(now);
    text = `${roomName(focus.room.key)} · ${c.phase === 'focus' ? 'Focus' : 'Break'} · ${clock(c.leftMs)} left`;
    spokenText = `${roomName(focus.room.key)}, ${c.phase}, ${Math.ceil(c.leftMs / 60000)} minutes left. Go to Focus.`;
  } else if (phase === 'running' || phase === 'paused') {
    text = `${phase === 'paused' ? 'Paused' : 'Focusing'} · ${clock(focus.leftMs(now))} left`;
    spokenText = `${phase === 'paused' ? 'Paused' : 'Focusing'}, ${Math.ceil(focus.leftMs(now) / 60000)} minutes left. Go to Focus.`;
  } else return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center' }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={spokenText}
        style={({ focused }) => [
          { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, borderRadius: 999, backgroundColor: t.ink, boxShadow: '0px 6px 18px rgba(22, 64, 61, 0.22)' },
          focusRing(t, focused),
        ]}
      >
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.pop }} />
        <Text style={{ color: '#ffffff', fontFamily: FONTS.bold, fontSize: 14 }}>
          {text}
        </Text>
      </Pressable>
    </View>
  );
}

// The mint pill behind the active tab. It slides over to the tab you pick instead of jumping there.
function ActivePill({ index, count, width, color }) {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const slot = (width - 2 - 8) / count; // inside the 1px border and 4px side padding
  useEffect(() => {
    if (!width) return;
    if (!placed.current || reduce) {
      x.setValue(index * slot);
      placed.current = true;
    } else Animated.spring(x, { toValue: index * slot, ...SPRING.move, useNativeDriver: NATIVE }).start();
  }, [index, slot, reduce]);
  if (!width) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: 4, top: 3, width: slot, height: 54, borderRadius: 27, backgroundColor: color, transform: [{ translateX: x }] }}
    />
  );
}

export default function BottomTabs({ onProfile }) {
  const t = useTheme();
  const solid = useSolidChrome();
  const [barWidth, setBarWidth] = useState(0);
  const f = fresh(t); // the new design's tones, for the tab bar and the Today tab
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState(0);
  const Tab = SCREENS[TABS[active].key];
  const { openMinute } = useWellbeing();
  const progress = useProgress();
  const showXp = useShowXp();
  // intent asks the new tab to open something, for example 'log' opens the Screen Time log sheet
  const [intent, setIntent] = useState(null);
  const goTo = (key, next = null) => {
    setIntent(next);
    setActive(TABS.findIndex((x) => x.key === key));
  };
  // The avatar's ring shows XP toward the next level (a plain ring when XP is turned off)
  const xp =
    showXp && progress
      ? { progress: levelProgress(progress), label: `Open profile. Level ${progress.level}, ${progress.xp} of ${progress.nextXp} XP.` }
      : null;
  const requests = useRequestCount();
  // A room invite puts a dot on the Focus tab
  const focusState = useFocus();
  const inRoom = !!focusState.room;
  const invited = useInvites(useNow(true, 15000)).length > 0 && !inRoom;
  const label = (xp?.label || 'Open profile.') + (requests ? ` ${requests} friend request${requests === 1 ? '' : 's'}.` : '');

  const dot = (tab) => tab.key === 'focus' && active !== TABS.indexOf(tab) && invited;

  // The bar floats a little above the bottom edge; screens leave this much room under their last card
  const barHeight = 62;
  const barBottom = Math.max(12, insets.bottom + 4);
  const focusOn = TABS[active].key !== 'focus' && (inRoom || ['running', 'paused'].includes(focusState.session.phase));
  const chromeBottom = barHeight + barBottom + (focusOn ? 56 : 0);
  const isHome = TABS[active].key === 'home';
  const chrome = { onProfile, onMinute: () => openMinute(), xp: { progress: xp?.progress, label }, dot: requests > 0 };

  return (
    <TabsContext.Provider value={{ goTo }}>
      <ChromeContext.Provider value={{ bottom: chromeBottom }}>
        <View style={{ flex: 1, backgroundColor: isHome ? f.bg : t.bg, paddingTop: insets.top }}>
          <Tab key={active} tab={TABS[active]} intent={intent} chrome={chrome} />
          {TABS[active].key !== 'focus' && <FocusPill bottom={barHeight + barBottom + 8} onPress={() => goTo('focus')} />}
          <View
            accessibilityRole="tablist"
            onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              bottom: barBottom,
              height: barHeight,
              maxWidth: 520,
              alignSelf: 'center',
              marginHorizontal: 'auto',
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 4,
              borderRadius: 31,
              backgroundColor: solid ? t.surface : 'rgba(255, 255, 255, 0.78)',
              backdropFilter: solid ? undefined : 'blur(20px) saturate(180%)',
              borderWidth: 1,
              borderColor: solid ? t.line : 'rgba(255, 255, 255, 0.7)',
              boxShadow: '0px 10px 30px rgba(23, 114, 106, 0.14), 0px 1px 3px rgba(23, 114, 106, 0.08)',
            }}
          >
            <ActivePill index={active} count={TABS.length} width={barWidth} color={f.mint} />
            {TABS.map((tab, i) => {
              const on = i === active;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActive(i)}
                  accessibilityRole="tab"
                  aria-selected={on}
                  accessibilityLabel={dot(tab) ? `${tab.title}, study room invite` : tab.title}
                  style={({ focused, pressed }) => [
                    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: 54, borderRadius: 27, backgroundColor: on && !barWidth ? f.mint : 'transparent', opacity: pressed && !on ? 0.6 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] },
                    focusRing(t, focused),
                  ]}
                >
                  <View>
                    <Icon name={on ? tab.icon : `${tab.icon}-outline`} size={21} color={on ? f.primary : t.muted} />
                    {dot(tab) && <View style={{ position: 'absolute', right: -6, top: -2, width: 11, height: 11, borderRadius: 6, backgroundColor: t.pop, borderWidth: 2, borderColor: t.surface }} />}
                  </View>
                  <Text numberOfLines={1} style={{ fontSize: 10.5, letterSpacing: 0.1, fontFamily: on ? FONTS.bold : FONTS.semibold, color: on ? f.primary : t.muted }}>
                    {tab.short}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ChromeContext.Provider>
    </TabsContext.Provider>
  );
}
