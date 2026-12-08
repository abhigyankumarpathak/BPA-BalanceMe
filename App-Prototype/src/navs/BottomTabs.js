// Main navigation: a calm bottom tab bar with the five sections
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../state';
import { FONTS, tint } from '../themes';
import { focusRing, Header, Icon } from '../ui';
import { TABS } from '../screens';
import SectionScreen from '../screens/SectionScreen';
import ScreenTimeScreen from '../screens/ScreenTimeScreen';
import ReflectionScreen from '../screens/ReflectionScreen';
import GoalsScreen from '../screens/GoalsScreen';

// Tabs that are built so far; the rest still show their placeholder
const SCREENS = { 'screen-time': ScreenTimeScreen, goals: GoalsScreen, reflection: ReflectionScreen };

export default function BottomTabs({ onProfile }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState(0);
  const Built = SCREENS[TABS[active].key];

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <Header onProfile={onProfile} />
      {Built ? <Built key={active} tab={TABS[active]} /> : <SectionScreen key={active} index={active} />}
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
              accessibilityLabel={tab.title}
              style={({ focused }) => [
                { flex: 1, alignItems: 'center', gap: 4, minHeight: 56, paddingTop: 0 },
                focusRing(t, focused),
              ]}
            >
              {/* Active-tab indicator in the user's pop color */}
              <View style={{ width: 28, height: 3, borderRadius: 2, backgroundColor: on ? t.pop : 'transparent', marginBottom: 5 }} />
              <View style={{ paddingHorizontal: 14, paddingVertical: 3, borderRadius: 999, backgroundColor: on ? tint(t.pop, 0.3) : 'transparent' }}>
                <Icon name={on ? tab.icon : `${tab.icon}-outline`} size={22} color={on ? t.primary : t.muted} />
              </View>
              <Text
                numberOfLines={1}
                style={{ fontSize: 11, fontFamily: on ? FONTS.heavy : FONTS.semibold, color: on ? t.primary : t.muted }}
              >
                {tab.short}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
