// Profile and settings (opened from the avatar in the header)
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useTheme } from '../state';
import { FONTS, POP_COLORS } from '../themes';
import { Avatar, Button, Card, Chip, ChipRow, Disclaimer, focusRing, goToWebsite, Header, HeaderButton, Icon, PopChip, Progress, Row, Screen, T, ToggleRow } from '../ui';
import { FOCUS_AREAS, fmt } from '../mockData';

const LIMITS = [120, 180, 210, 240, 300];

function PopColorPicker({ onPick }) {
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
              onPress={() => onPick(p.color)}
              accessibilityRole="radio"
              aria-checked={on}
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
  const { user, settings, updateSettings, signOut } = useApp();
  const [error, setError] = useState(false);

  // Changes show right away; if the save fails they go back and the error shows
  const save = (patch) => {
    setError(false);
    updateSettings(patch).catch(() => setError(true));
  };

  const toggleArea = (a) => {
    const as = settings.focusAreas;
    save({ focusAreas: as.includes(a) ? as.filter((x) => x !== a) : [...as, a] });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <Header title="Profile" left={<HeaderButton icon="chevron-back" label="Back" onPress={onClose} />} />
      <Screen style={{ paddingBottom: insets.bottom + 32 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Avatar size={80} />
          <T variant="title">{user?.name}</T>
          <T variant="muted">{user?.email}</T>
        </View>

        {error && (
          <View accessibilityLiveRegion="polite" aria-live="polite" style={{ padding: 12, borderRadius: 14, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.error }}>
            <T variant="small" weight="semibold" style={{ color: t.error }}>
              Couldn't save. Check your connection and try again.
            </T>
          </View>
        )}

        <PopColorPicker onPick={(color) => save({ popColor: color })} />

        <Card>
          <T variant="h2">Daily screen time goal</T>
          <T variant="muted">Flexible, not a rule. Change it whenever you need to.</T>
          <ChipRow>
            {LIMITS.map((m) => (
              <Chip key={m} label={fmt(m)} selected={m === settings.dailyGoalMinutes} onPress={() => save({ dailyGoalMinutes: m })} />
            ))}
          </ChipRow>
        </Card>

        <Card>
          <T variant="h2">What you're working on</T>
          <ChipRow>
            {FOCUS_AREAS.map((a) => (
              <Chip key={a} label={a} selected={settings.focusAreas.includes(a)} onPress={() => toggleArea(a)} />
            ))}
          </ChipRow>
        </Card>

        <Card>
          <T variant="h2">Settings</T>
          <ToggleRow icon="mail-outline" title="Weekly summary" subtitle="A recap every Sunday" value={settings.weeklySummary} onValueChange={(v) => save({ weeklySummary: v })} />
          <ToggleRow icon="people-outline" title="Show my name in study rooms" subtitle="Turn off to show up as Someone" value={settings.showNameInRooms} onValueChange={(v) => save({ showNameInRooms: v })} />
          <ToggleRow icon="accessibility-outline" title="Reduce motion" subtitle="Fewer animations" value={settings.reduceMotion} onValueChange={(v) => save({ reduceMotion: v })} />
        </Card>

        <Disclaimer />
        <Button title="Sign out" variant="secondary" icon="log-out-outline" onPress={signOut} />
        <Button title="Back to the website" variant="ghost" icon="globe-outline" onPress={goToWebsite} />
      </Screen>
    </View>
  );
}
