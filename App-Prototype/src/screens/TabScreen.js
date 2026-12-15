// The frame for each main tab: a big title that shrinks into a frosted bar as you scroll
import { useContext, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { useTheme } from '../state';
import { FONTS } from '../themes';
import { ChromeContext, SPACE, T } from '../ui';
import { NATIVE } from '../motion';
import { BAR, TopBar } from './HomeScreen';

export default function TabScreen({ tab, chrome, children }) {
  const t = useTheme();
  const { bottom } = useContext(ChromeContext);
  const scrollY = useRef(new Animated.Value(0)).current;
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        style={{ flex: 1, backgroundColor: t.bg }}
        contentContainerStyle={{ padding: SPACE.page, paddingTop: BAR + 4, paddingBottom: bottom + 32, gap: SPACE.gap }}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: NATIVE })}
      >
        <View style={{ gap: 4, marginBottom: 4 }}>
          <Text style={{ fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8, textTransform: 'uppercase', color: t.muted }}>{date}</Text>
          <Text accessibilityRole="header" style={{ fontFamily: FONTS.head, fontSize: 34, lineHeight: 38, letterSpacing: -0.7, color: t.text }}>
            {tab.title}
          </Text>
          <T variant="muted">{tab.desc}</T>
        </View>
        {children}
      </Animated.ScrollView>
      <TopBar scrollY={scrollY} chrome={chrome} title={tab.title} />
    </View>
  );
}