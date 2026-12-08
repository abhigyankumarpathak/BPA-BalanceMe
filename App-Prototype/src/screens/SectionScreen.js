// One of the five sections. For now it shows a title, a short description and an empty card.
import { View } from 'react-native';
import { useTheme } from '../state';
import { Card, IconBubble, PopChip, Screen, T } from '../ui';
import { TABS } from '.';

export default function SectionScreen({ index }) {
  const t = useTheme();
  const tab = TABS[index];
  return (
    <Screen style={{ gap: 18, paddingTop: 8 }}>
      <View style={{ gap: 8 }}>
        <PopChip label={`Section ${index + 1} of ${TABS.length}`} />
        <T variant="title">{tab.title}</T>
        <T variant="muted">{tab.desc}</T>
      </View>

      <Card style={{ minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: 14, overflow: 'hidden' }}>
        {/* Slim pop-color strip along the top edge */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 5, backgroundColor: t.pop }} />
        <IconBubble name={`${tab.icon}-outline`} tone={index % 2 ? 'peach' : 'mint'} size={28} box={64} />
        <T variant="h2">Features go here</T>
        <T variant="muted" style={{ textAlign: 'center', maxWidth: 240 }}>
          This space is saved for the {tab.title.toLowerCase()} features.
        </T>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
          {[0.9, 0.6, 0.35].map((o, i) => (
            <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.pop, opacity: o }} />
          ))}
        </View>
      </Card>
    </Screen>
  );
}
