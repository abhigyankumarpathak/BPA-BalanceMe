// Profile and settings (opened from the avatar in the header)
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useTheme } from '../state';
import { FONTS, POP_COLORS } from '../themes';
import { Avatar, Button, Card, Chip, ChipRow, Disclaimer, Divider, ErrorNote, focusRing, goToWebsite, Header, HeaderButton, Icon, LinkRow, Row, Screen, Segmented, T, ToggleRow } from '../ui';
import { useFriendsScreen, useProgress, useProgressScreen } from '../progress';
import { useFriends } from '../data';
import { useWellbeing } from '../wellbeing';
import { FOCUS_AREAS, fmt } from '../mockData';

const LIMITS = [120, 180, 210, 240, 300];

function PopColorPicker({ onPick }) {
  const t = useTheme();
  return (
    <Card>
      <View style={{ gap: 2 }}>
        <T variant="h2" accessibilityRole="header">Pop color</T>
        <T variant="muted">Your accent for progress, highlights and the active tab.</T>
      </View>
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
              <Text style={{ fontSize: 13, fontFamily: on ? FONTS.heavy : FONTS.semibold, color: on ? t.text : t.muted }}>{p.name}</Text>
            </Pressable>
          );
        })}
      </Row>
    </Card>
  );
}

// Opens the Friends screen. Says how many friends you have, or that someone is waiting.
function FriendsRow({ friends, onPress }) {
  const waiting = friends?.incoming.length || 0;
  const count = friends?.list.length || 0;
  const line = waiting
    ? `${waiting} new request${waiting === 1 ? '' : 's'}`
    : count
      ? `${count} friend${count === 1 ? '' : 's'}`
      : 'Add people you know with a code.';
  return (
    <LinkRow icon="people-outline" title="Friends" onPress={onPress} dot={waiting > 0}>
      {friends ? line : ''}
    </LinkRow>
  );
}

export default function ProfileScreen({ onClose }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { user, settings, updateSettings, signOut } = useApp();
  const progress = useProgress();
  const { openSupport } = useWellbeing();
  const friends = useFriends();
  const openFriends = useFriendsScreen().show;
  const openProgress = useProgressScreen().show;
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
        <View style={{ alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <Avatar size={72} />
          <T variant="title">{user?.name}</T>
          <T variant="muted">{user?.email}</T>
          {progress && (
            <T variant="muted">
              Level {progress.level} · {progress.levelName}
            </T>
          )}
        </View>

        {error && <ErrorNote />}

        <FriendsRow friends={friends} onPress={openFriends} />

        <PopColorPicker onPick={(color) => save({ popColor: color })} />

        <Card>
          <View style={{ gap: 2 }}>
            <T variant="h2" accessibilityRole="header">Daily screen time plan</T>
            <T variant="muted">Flexible, not a rule. Change it whenever you need to.</T>
          </View>
          <Segmented
            value={settings.dailyGoalMinutes}
            onChange={(m) => save({ dailyGoalMinutes: m })}
            options={LIMITS.map((m) => ({ value: m, label: fmt(m) }))}
          />
        </Card>

        <Card>
          <T variant="h2" accessibilityRole="header">What you're working on</T>
          <ChipRow>
            {FOCUS_AREAS.map((a) => (
              <Chip key={a} label={a} selected={settings.focusAreas.includes(a)} onPress={() => toggleArea(a)} />
            ))}
          </ChipRow>
        </Card>

        <Card>
          <T variant="h2" accessibilityRole="header">Settings</T>
          <ToggleRow title="Weekly summary" subtitle="A recap every Sunday" value={settings.weeklySummary} onValueChange={(v) => save({ weeklySummary: v })} />
          <Divider />
          <ToggleRow
            title="Show XP and levels"
            subtitle="Turn it off for a calmer app. Your progress still saves."
            value={settings.showXp !== false}
            onValueChange={(v) => save({ showXp: v })}
          />
          <Divider />
          <ToggleRow title="Show my name in study rooms" subtitle="Turn off to show up as Someone" value={settings.showNameInRooms} onValueChange={(v) => save({ showNameInRooms: v })} />
          <Divider />
          <ToggleRow title="Show my level to friends" subtitle="Friends see your level next to your name" value={!!settings.shareLevel} onValueChange={(v) => save({ shareLevel: v })} />
          <Divider />
          <ToggleRow title="Reduce motion" subtitle="Fewer animations" value={settings.reduceMotion} onValueChange={(v) => save({ reduceMotion: v })} />
        </Card>

        <LinkRow icon="ribbon-outline" title="Your progress" onPress={openProgress}>
          Badges, rewards and how XP works.
        </LinkRow>
        <LinkRow icon="call-outline" title="Need to talk?" onPress={openSupport}>
          Free, private support, 24/7.
        </LinkRow>
        <Disclaimer />
        <Button title="Sign out" variant="secondary" icon="log-out-outline" onPress={signOut} />
        <Button title="Back to the website" variant="ghost" icon="globe-outline" onPress={goToWebsite} />
      </Screen>
    </View>
  );
}
