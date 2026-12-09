// Main navigation: a calm bottom tab bar with the five sections
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../state';
import { FONTS, tint } from '../themes';
import { focusRing, Header, Icon } from '../ui';
import { TABS, TabsContext } from '../screens';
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
  'screen-time': ScreenTimeScreen,
  goals: GoalsScreen,
  nudges: NudgesScreen,
  focus: FocusScreen,
  reflection: ReflectionScreen,
};

// Small pill above the tab bar while a focus session runs and you're on another tab
function FocusPill({ onPress }) {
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
    <View style={{ alignItems: 'center', paddingVertical: 8, backgroundColor: t.bg }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={spokenText}
        style={({ focused }) => [
          { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, borderRadius: 999, backgroundColor: t.ink },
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

export default function BottomTabs({ onProfile }) {
  const t = useTheme();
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
  const inRoom = !!useFocus().room;
  const invited = useInvites(useNow(true, 15000)).length > 0 && !inRoom;
  const label = (xp?.label || 'Open profile.') + (requests ? ` ${requests} friend request${requests === 1 ? '' : 's'}.` : '');

  const dot = (tab) => tab.key === 'focus' && active !== TABS.indexOf(tab) && invited;

  return (
    <TabsContext.Provider value={{ goTo }}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        <Header onProfile={onProfile} onMinute={() => openMinute()} xp={{ progress: xp?.progress, label }} dot={requests > 0} />
        <Tab key={active} tab={TABS[active]} intent={intent} />
        {TABS[active].key !== 'focus' && <FocusPill onPress={() => goTo('focus')} />}
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: 'row',
            backgroundColor: t.surface,
            borderTopWidth: 1,
            borderColor: t.line,
            paddingBottom: insets.bottom + 6,
            boxShadow: '0px -4px 20px rgba(22, 64, 61, 0.05)',
          }}
        >
          {TABS.map((tab, i) => {
            const on = i === active;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActive(i)}
                accessibilityRole="tab"
                aria-selected={on}
                accessibilityLabel={dot(tab) ? `${tab.title}, study room invite` : tab.title}
                style={({ focused }) => [
                  { flex: 1, alignItems: 'center', gap: 4, minHeight: 56, paddingTop: 8 },
                  focusRing(t, focused),
                ]}
              >
                {/* Active tab: a soft pill in the user's pop color */}
                <View style={{ paddingHorizontal: 14, paddingVertical: 3, borderRadius: 999, backgroundColor: on ? t.mint : 'transparent', borderWidth: 1.5, borderColor: on ? t.pop : 'transparent' }}>
                  <Icon name={on ? tab.icon : `${tab.icon}-outline`} size={22} color={on ? t.primary : t.muted} />
                  {dot(tab) && <View style={{ position: 'absolute', right: 8, top: 0, width: 11, height: 11, borderRadius: 6, backgroundColor: t.pop, borderWidth: 2, borderColor: t.surface }} />}
                </View>
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 11, fontFamily: on ? FONTS.bold : FONTS.semibold, color: on ? t.primary : t.muted }}
                >
                  {tab.short}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </TabsContext.Provider>
  );
}
