// The frame for each main tab: a big title that shrinks into a frosted bar as you scroll
import { useContext, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useTheme } from '../state';
import { ChromeContext, SPACE } from '../ui';
import { NATIVE } from '../motion';
import { BAR, LargeTitle, TopBar } from './HomeScreen';

export default function TabScreen({ tab, chrome, children }) {
  const t = useTheme();
  const { bottom } = useContext(ChromeContext);
  const scrollY = useRef(new Animated.Value(0)).current;
  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        style={{ flex: 1, backgroundColor: t.bg }}
        contentContainerStyle={{ padding: SPACE.page, paddingTop: BAR + 4, paddingBottom: bottom + 32, gap: SPACE.gap }}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: NATIVE })}
      >
        <LargeTitle scrollY={scrollY} title={tab.title} desc={tab.desc} />
        {children}
      </Animated.ScrollView>
      <TopBar scrollY={scrollY} chrome={chrome} title={tab.title} />
    </View>
  );
}