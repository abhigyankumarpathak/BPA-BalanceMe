// Your progress: your stack, badges, the looks you've earned, and how XP works
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BADGES, ROOM_BACKDROPS, STONE_STYLES, XP_RULES } from '../../convex/options';
import { useApp, useTheme } from '../state';
import { Button, Card, ErrorNote, focusRing, Header, HeaderButton, Icon, Loading, Progress, QuietRow, Row, Screen, Segmented, SectionHeader, Sheet, T, TextButton } from '../ui';
import { levelProgress, useBadges, useProgress, useShowXp } from '../progress';
import { LevelStack } from '../stack';

const XP_ROWS = [
  ['Mood check-in', 'mood', 'once a day'],
  ['Log your screen time', 'log', 'once a day'],
  ['Finish a focus session', 'focus', 'up to 3 a day'],
  ['Take a minute', 'reset', 'up to 2 a day'],
  ['Stay near your plan', 'plan', 'once a day'],
  ['Check off a goal', 'goal', 'up to 3 a day'],
  ['Offline win', 'win', 'up to 4 a day'],
  ['Answer the weekly question', 'weekly', 'once a week'],
  ["Finish today's three", 'dayBonus', 'once a day'],
];

const day = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function Badge({ badge, earned, onPress }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-label={`${badge.name}, ${earned ? 'earned' : 'not earned yet'}`}
      style={({ focused }) => [{ width: '33.33%', alignItems: 'center', gap: 6, paddingVertical: 6, borderRadius: 12 }, focusRing(t, focused)]}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: earned ? t.mint : 'transparent',
          borderWidth: 2,
          borderStyle: earned ? 'solid' : 'dashed',
          borderColor: earned ? t.pop : t.switchOff,
        }}
      >
        <Icon name={badge.icon} size={26} color={earned ? t.text : t.muted} />
      </View>
      <T variant="small" style={{ textAlign: 'center', color: earned ? t.text : t.muted }} numberOfLines={2}>
        {badge.name}
      </T>
    </Pressable>
  );
}

function BadgesCard() {
  const badges = useBadges();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  if (badges === undefined) return <Loading heights={[220]} />;
  const when = Object.fromEntries(badges.map((b) => [b.key, b.earnedAt]));
  // Newest earned first, then the rest in list order
  const list = [...badges.map((b) => BADGES.find((x) => x.key === b.key)).filter(Boolean), ...BADGES.filter((b) => !when[b.key])];
  const shown = all ? list : list.slice(0, 6);
  return (
    <Card>
      <SectionHeader title="Badges" action={<T variant="muted">{badges.length} of {BADGES.length}</T>} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
        {shown.map((b) => (
          <Badge key={b.key} badge={b} earned={!!when[b.key]} onPress={() => setOpen(b)} />
        ))}
      </View>
      <TextButton title={all ? 'Show less' : 'See all badges'} expanded={all} onPress={() => setAll(!all)} />
      <Sheet visible={!!open} title={open?.name} onClose={() => setOpen(null)}>
        <T>{open?.how}</T>
        <T variant="muted">{open && when[open.key] ? `Earned ${day(when[open.key])}` : 'Not yet'}</T>
        <Button title="Close" variant="secondary" onPress={() => setOpen(null)} />
      </Sheet>
    </Card>
  );
}

// The options you've earned, and a quiet line about what's still to come
function RewardRow({ label, list, value, level, onPick }) {
  const earned = list.filter((x) => x.level <= level);
  const next = list.filter((x) => x.level > level);
  return (
    <View style={{ gap: 8 }}>
      <Segmented label={label} value={value} onChange={onPick} options={earned.map((x) => ({ value: x.key, label: x.name }))} />
      {next.length > 0 && <T variant="small">Coming up: {next.map((x) => `${x.name} at level ${x.level}`).join(', ')}</T>}
    </View>
  );
}

function RewardsCard({ level }) {
  const { settings, updateSettings } = useApp();
  const [error, setError] = useState(false);
  const save = (patch) => {
    setError(false);
    updateSettings(patch).catch(() => setError(true));
  };
  return (
    <Card>
      <SectionHeader title="Rewards" sub="Looks you earn as you level up." />
      {error && <ErrorNote />}
      <RewardRow label="Stone style" list={STONE_STYLES} value={settings.stoneStyle || 'classic'} level={level} onPick={(v) => save({ stoneStyle: v })} />
      <RewardRow label="Room backdrop" list={ROOM_BACKDROPS} value={settings.roomBackdrop || 'plain'} level={level} onPick={(v) => save({ roomBackdrop: v })} />
      <T variant="small">Pick your recap card style when you make a share card.</T>
    </Card>
  );
}

function XpCard() {
  const [all, setAll] = useState(false);
  return (
    <Card>
      <SectionHeader title="How to earn XP" />
      {(all ? XP_ROWS : XP_ROWS.slice(0, 4)).map(([name, key, often]) => (
        <QuietRow key={key} icon="add-circle-outline">
          {name} · {XP_RULES[key].xp} XP, {often}
        </QuietRow>
      ))}
      <TextButton title={all ? 'Show less' : 'See all'} expanded={all} onPress={() => setAll(!all)} />
      <T variant="small">XP only comes from things that are good for you. Scrolling more never earns anything.</T>
    </Card>
  );
}

export default function ProgressScreen({ onClose }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const progress = useProgress();
  const showXp = useShowXp();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <Header title="Your progress" left={<HeaderButton icon="chevron-back" label="Back" onPress={onClose} />} />
      <Screen style={{ paddingBottom: insets.bottom + 32 }}>
        {progress === undefined ? (
          <Loading heights={[200, 220, 160]} />
        ) : (
          <>
            <Card>
              <Row gap={16} style={{ alignItems: 'flex-end' }}>
                <LevelStack level={progress.level} label={`Level ${progress.level}, ${progress.levelName}`} />
                <View style={{ flex: 1, gap: 6 }}>
                  <T variant="label">Level {progress.level}</T>
                  <T variant="h2">{progress.levelName}</T>
                  {showXp && <Progress value={levelProgress(progress)} />}
                </View>
              </Row>
              <QuietRow icon="leaf-outline">
                {showXp ? `${progress.xp.toLocaleString('en-US')} XP total · ` : ''}Longest streak: {progress.longestStreak ?? progress.streak} days
              </QuietRow>
            </Card>
            <BadgesCard />
            <RewardsCard level={progress.level} />
            {showXp && <XpCard />}
          </>
        )}
      </Screen>
    </View>
  );
}
