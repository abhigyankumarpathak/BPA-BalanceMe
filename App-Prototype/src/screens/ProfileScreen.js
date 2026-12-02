// Profile and settings (opened from the avatar in the header)
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useTheme } from '../state';
import { FONTS, POP_COLORS } from '../themes';
import { Avatar, Button, Card, Chip, ChipRow, Disclaimer, focusRing, goToWebsite, Header, HeaderButton, Icon, PopChip, Progress, Row, Screen, T, ToggleRow } from '../ui';
import { FOCUS_AREAS, fmt } from '../mockData';

const LIMITS = [120, 180, 210, 240, 300];

function PopColorPicker() {
  const t = useTheme();
  return (
    <Card>
      <T variant="h2">Pop color</T>
      <T variant="muted">Pick the accent that makes BalanceMe feel like yours. It shows up on highlights, progress and the active tab.</T>
      <Row style={{ justifyContent: 'space-between' }} gap={8} accessibilityRole="radiogroup">
        {POP_COLORS.map((p) => {
          const on = p.color === t.pop;
          return (
            <Pressable
              key={p.name}
              onPress={() => t.setPop(p.color)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${p.name} pop color`}
              style={({ focused }) => [{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4, borderRadius: 16 }, focusRing(t, focused)]}
            >
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 3,
                  borderColor: on ? t.text : 'transparent',
                  padding: 3,
                }}
              >
                <View style={{ flex: 1, alignSelf: 'stretch', borderRadius: 26, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}>
                  {on && <Icon name="checkmark" size={20} color={t.text} />}
                </View>
              </View>
              <Text style={{ fontSize: 12, fontFamily: on ? FONTS.heavy : FONTS.semibold, color: on ? t.text : t.muted }}>{p.name}</Text>
            </Pressable>
          );
        })}
      </Row>
      <View style={{ gap: 10, padding: 14, borderRadius: 16, backgroundColor: t.bg }}>
        <T variant="label">Preview</T>
        <PopChip label="Highlight" icon="star" />
        <Progress value={0.65} />
      </View>
    </Card>
  );
}

export default function ProfileScreen({ onClose }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { user, dailyLimit, setDailyLimit, focusAreas, setFocusAreas, signOut } = useApp();
  const [summary, setSummary] = useState(true);
  const [share, setShare] = useState(false);
  const [motion, setMotion] = useState(false);

  const toggleArea = (a) =>
    setFocusAreas((as) => (as.includes(a) ? as.filter((x) => x !== a) : [...as, a]));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <Header title="Profile" left={<HeaderButton icon="chevron-back" label="Back" onPress={onClose} />} />
      <Screen style={{ paddingBottom: insets.bottom + 32 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Avatar size={80} />
          <T variant="title">{user?.name}</T>
          <T variant="muted">{user?.email}</T>
        </View>

        <PopColorPicker />

        <Card>
          <T variant="h2">Daily screen time goal</T>
          <T variant="muted">Flexible, not a rule. Change it whenever you need to.</T>
          <ChipRow>
            {LIMITS.map((m) => (
              <Chip key={m} label={fmt(m)} selected={m === dailyLimit} onPress={() => setDailyLimit(m)} />
            ))}
          </ChipRow>
        </Card>

        <Card>
          <T variant="h2">What you're working on</T>
          <ChipRow>
            {FOCUS_AREAS.map((a) => (
              <Chip key={a} label={a} selected={focusAreas.includes(a)} onPress={() => toggleArea(a)} />
            ))}
          </ChipRow>
        </Card>

        <Card>
          <T variant="h2">Settings</T>
          <ToggleRow icon="mail-outline" title="Weekly summary" subtitle="A recap every Sunday" value={summary} onValueChange={setSummary} />
          <ToggleRow icon="people-outline" title="Share streaks with friends" subtitle="Off by default for privacy" value={share} onValueChange={setShare} />
          <ToggleRow icon="accessibility-outline" title="Reduce motion" subtitle="Fewer animations" value={motion} onValueChange={setMotion} />
        </Card>

        <Disclaimer />
        <Button title="Sign out" variant="secondary" icon="log-out-outline" onPress={signOut} />
        <Button title="Back to the website" variant="ghost" icon="globe-outline" onPress={goToWebsite} />
      </Screen>
    </View>
  );
}
