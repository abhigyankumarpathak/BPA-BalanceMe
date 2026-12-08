// Reminders & Nudges: scroll check-in settings, swap ideas for offline time, and recent check-ins
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { BEDTIMES, MAX_SWAP_TITLE, NUDGE_MINUTES, SWAP_MINUTES } from '../../convex/options';
import { useApp, useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Chip, ChipRow, Field, focusRing, Icon, IconBubble, Loading, Row, Screen, ScreenIntro, Sheet, T, Toast, ToggleRow } from '../ui';
import { useReduceMotion } from '../motion';
import { addDays, dayShort, todayKey, weekStart } from '../dates';
import { stoneMessage, useAddWin, useNudges, useSwapActions, useSwapIdeas, useWins } from '../data';
import { useNudge } from '../nudges';

const ERROR = "Couldn't save. Check your connection and try again.";
const CATEGORIES = [
  { value: 'reading', label: 'Reading', icon: 'book-outline', tone: 'mint' },
  { value: 'creative', label: 'Creative', icon: 'color-palette-outline', tone: 'peach' },
  { value: 'social', label: 'Social', icon: 'people-outline', tone: 'sage' },
  { value: 'active', label: 'Active', icon: 'walk-outline', tone: 'mint' },
];
const catOf = (value) => CATEGORIES.find((c) => c.value === value);
const BEDTIME_LABELS = { '21:00': '9 PM', '22:00': '10 PM', '23:00': '11 PM', '00:00': 'Midnight' };
const RESPONSES = { snooze: 'Snoozed', good: "Said I'm good", dismissed: 'Closed' };

function ErrorNote() {
  const t = useTheme();
  return (
    <View aria-live="assertive" style={{ padding: 12, borderRadius: 14, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.error }}>
      <T variant="small" weight="semibold" style={{ color: t.error }}>{ERROR}</T>
    </View>
  );
}

function SettingsCard() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [error, setError] = useState(false);
  // Changes show right away; if the save fails they go back and the error shows
  const save = (patch) => {
    setError(false);
    updateSettings(patch).catch(() => setError(true));
  };
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">When should we check in?</T>
      {error && <ErrorNote />}
      <ToggleRow title="After a long scroll" value={settings.nudgeLongScroll} onValueChange={(v) => save({ nudgeLongScroll: v })} />
      {settings.nudgeLongScroll && (
        <View style={{ gap: 8 }}>
          <T variant="small" weight="bold" style={{ color: t.text }}>Check in after</T>
          <ChipRow>
            {NUDGE_MINUTES.map((m) => (
              <Chip key={m} label={`${m}m`} a11yLabel={`${m} minutes`} selected={settings.nudgeAfterMinutes === m} onPress={() => save({ nudgeAfterMinutes: m })} />
            ))}
          </ChipRow>
        </View>
      )}
      <View style={{ height: 1, backgroundColor: t.line }} />
      <ToggleRow
        title="At my usual scroll times"
        subtitle="Uses the busiest time from your screen time logs."
        value={settings.nudgeUsualTimes}
        onValueChange={(v) => save({ nudgeUsualTimes: v })}
      />
      <View style={{ height: 1, backgroundColor: t.line }} />
      <ToggleRow title="Before bed" value={settings.nudgeBedtime} onValueChange={(v) => save({ nudgeBedtime: v })} />
      {settings.nudgeBedtime && (
        <View style={{ gap: 8 }}>
          <T variant="small" weight="bold" style={{ color: t.text }}>My bedtime</T>
          <ChipRow>
            {BEDTIMES.map((b) => (
              <Chip key={b} label={BEDTIME_LABELS[b]} selected={settings.bedtime === b} onPress={() => save({ bedtime: b })} />
            ))}
          </ChipRow>
        </View>
      )}
    </Card>
  );
}

// Quick check-mark pop on a card after "I did it"
function DonePop() {
  const t = useTheme();
  const reduce = useReduceMotion();
  const pop = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) return;
    Animated.timing(pop, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(2)), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [pop, reduce]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        opacity: pop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
      }}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="checkmark" size={30} color={t.onPrimary} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function IdeaCard({ idea, favorite, onOpen, onFavorite, done }) {
  const t = useTheme();
  const cat = catOf(idea.category);
  return (
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, boxShadow: t.shadow }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${idea.title}, ${idea.minutes} minutes`}
        style={({ focused }) => [{ flex: 1, padding: 12, gap: 8, borderRadius: 18, minHeight: 140 }, focusRing(t, focused)]}
      >
        <IconBubble name={cat.icon} tone={cat.tone} />
        <T weight="bold" style={{ fontSize: 14, lineHeight: 19 }}>{idea.title}</T>
        <View style={{ flex: 1 }} />
        <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: t.mint }}>
          <Text style={{ fontSize: 12, fontFamily: FONTS.bold, color: t.text }}>{idea.minutes} min</Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onFavorite}
        accessibilityRole="button"
        accessibilityLabel={favorite ? `Remove ${idea.title} from favorites` : `Save ${idea.title} to favorites`}
        aria-pressed={favorite}
        style={({ focused }) => [
          { position: 'absolute', top: 4, right: 4, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
          focusRing(t, focused),
        ]}
      >
        <Icon name={favorite ? 'heart' : 'heart-outline'} size={22} color={t.primary} />
      </Pressable>
      {done && <DonePop />}
    </View>
  );
}

function IdeaSheet({ idea, favorite, onClose, onDid, onFavorite, onDelete }) {
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const run = async (work) => {
    setBusy(true);
    setError(false);
    try {
      await work();
    } catch {
      setError(true);
    }
    setBusy(false);
  };
  const cat = idea && catOf(idea.category);
  return (
    <Sheet visible={!!idea} title={idea?.title ?? ''} onClose={onClose}>
      {idea && (
        <>
          <Row>
            <IconBubble name={cat.icon} tone={cat.tone} />
            <T variant="muted">{cat.label} · {idea.minutes} min</T>
          </Row>
          {error && <T variant="small" weight="semibold" style={{ color: t.error }} aria-live="assertive">{ERROR}</T>}
          <Button title="I did it" icon="checkmark" onPress={() => run(onDid)} disabled={busy} />
          <Button
            title={favorite ? 'Remove from favorites' : 'Save to favorites'}
            icon={favorite ? 'heart-dislike-outline' : 'heart-outline'}
            variant="secondary"
            onPress={() => run(onFavorite)}
            disabled={busy}
          />
          {!idea.builtIn && <Button title="Delete" icon="trash-outline" variant="secondary" onPress={() => run(onDelete)} disabled={busy} />}
          <Button title="Cancel" variant="ghost" onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}

function AddIdeaSheet({ visible, ideas, onClose, onAdded }) {
  const t = useTheme();
  const { add } = useSwapActions();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(null);
  const [minutes, setMinutes] = useState(10);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const name = title.trim();
  const taken = ideas.some((i) => i.title.toLowerCase() === name.toLowerCase());

  const submit = async () => {
    if (taken) {
      setError('You already have an idea with that name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await add({ title: name, category, minutes });
      onAdded();
    } catch {
      setError(ERROR);
    }
    setSaving(false);
  };

  return (
    <Sheet visible={visible} title="Add your own idea" onClose={onClose}>
      <View style={{ gap: 4 }}>
        <Field label="Idea" value={title} onChangeText={setTitle} maxLength={MAX_SWAP_TITLE} placeholder="Shoot some hoops" />
        <T variant="small" style={{ alignSelf: 'flex-end' }}>{title.length}/{MAX_SWAP_TITLE}</T>
      </View>
      <View style={{ gap: 8 }}>
        <T variant="small" weight="bold" style={{ color: t.text }}>Category</T>
        <ChipRow>
          {CATEGORIES.map((c) => (
            <Chip key={c.value} label={c.label} icon={c.icon} selected={category === c.value} onPress={() => setCategory(c.value)} />
          ))}
        </ChipRow>
      </View>
      <View style={{ gap: 8 }}>
        <T variant="small" weight="bold" style={{ color: t.text }}>How long does it take?</T>
        <ChipRow>
          {SWAP_MINUTES.map((m) => (
            <Chip key={m} label={`${m} min`} a11yLabel={`${m} minutes`} selected={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </ChipRow>
      </View>
      {error && <T variant="small" weight="semibold" style={{ color: t.error }} aria-live="assertive">{error}</T>}
      <Button title={saving ? 'Adding…' : 'Add idea'} onPress={submit} disabled={saving || !name || !category} />
      <Button title="Cancel" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

function SwapIdeas({ onToast }) {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const ideas = useSwapIdeas();
  const today = todayKey();
  const from = weekStart(today);
  const wins = useWins(from, addDays(from, 6));
  const addWin = useAddWin();
  const { remove } = useSwapActions();
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (!done) return undefined;
    const id = setTimeout(() => setDone(null), 1400);
    return () => clearTimeout(id);
  }, [done]);

  if (ideas === undefined || wins === undefined) return <Loading heights={[420]} />;

  const favorites = settings.favoriteSwaps;
  const isFav = (idea) => favorites.includes(idea.title);
  // Favorites first, then everything else in its usual order
  const shown = ideas
    .filter((i) => filter === 'all' || i.category === filter)
    .sort((a, b) => (isFav(b) ? 1 : 0) - (isFav(a) ? 1 : 0) || (isFav(a) ? favorites.indexOf(a.title) - favorites.indexOf(b.title) : 0));
  const rows = [];
  for (let i = 0; i < shown.length; i += 2) rows.push(shown.slice(i, i + 2));

  const toggleFavorite = (idea) =>
    // The newest favorite goes first
    updateSettings({ favoriteSwaps: isFav(idea) ? favorites.filter((f) => f !== idea.title) : [idea.title, ...favorites] });

  const didIt = async (idea) => {
    const result = await addWin({ date: today, title: idea.title, category: idea.category, minutes: idea.minutes, source: 'swap' });
    setOpen(null);
    setDone(idea.title);
    const stone = stoneMessage(result);
    onToast(stone ? `Nice! That's an offline win.\n${stone}` : "Nice! That's an offline win.");
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <T variant="h2" accessibilityRole="header">Swap ideas</T>
        <T variant="muted" aria-live="polite">Offline wins this week: {wins.length}</T>
      </View>
      <ChipRow>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {CATEGORIES.map((c) => (
          <Chip key={c.value} label={c.label} selected={filter === c.value} onPress={() => setFilter(c.value)} />
        ))}
      </ChipRow>
      {shown.length === 0 ? (
        <Card tone="mint">
          <T variant="muted">Nothing here yet. Add your own idea.</T>
        </Card>
      ) : (
        rows.map((pair) => (
          <Row key={pair[0].title} gap={12} style={{ alignItems: 'stretch' }}>
            {pair.map((idea) => (
              <IdeaCard
                key={idea.title}
                idea={idea}
                favorite={isFav(idea)}
                done={done === idea.title}
                onOpen={() => setOpen(idea)}
                onFavorite={() => toggleFavorite(idea).catch(() => onToast({ text: ERROR, tone: 'error' }))}
              />
            ))}
            {pair.length === 1 && <View style={{ flex: 1 }} />}
          </Row>
        ))
      )}
      <Button
        title="Add your own"
        icon="add"
        variant="secondary"
        onPress={() => {
          setAddKey((k) => k + 1);
          setAdding(true);
        }}
      />
      <IdeaSheet
        idea={open}
        favorite={open ? isFav(open) : false}
        onClose={() => setOpen(null)}
        onDid={() => didIt(open)}
        onFavorite={async () => {
          await toggleFavorite(open);
          setOpen(null);
        }}
        onDelete={async () => {
          await remove(open);
          setOpen(null);
        }}
      />
      <AddIdeaSheet
        key={addKey}
        visible={adding}
        ideas={ideas}
        onClose={() => setAdding(false)}
        onAdded={() => {
          setAdding(false);
          onToast('Idea added.');
        }}
      />
    </View>
  );
}

function RecentCard() {
  const t = useTheme();
  const events = useNudges(5);
  const today = todayKey();
  if (events === undefined) return <Loading heights={[180]} />;
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">Recent check-ins</T>
      {events.length === 0 ? (
        <T variant="muted">No check-ins yet. Try the sample above.</T>
      ) : (
        events.map((e, i) => {
          const d = new Date(e.at);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          const day = key === today ? 'Today' : dayShort(key);
          const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
          const what = e.response === 'swap' ? `Took a swap: ${e.swapTitle}` : RESPONSES[e.response];
          return (
            <Row key={`${e.at}-${i}`} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 8, backgroundColor: e.response === 'swap' ? t.pop : t.sage }} />
              <T style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONTS.bold }}>{day}, {time}</Text> · {what}
              </T>
            </Row>
          );
        })
      )}
    </Card>
  );
}

export default function NudgesScreen({ tab }) {
  const nudge = useNudge();
  const [toast, setToast] = useState(null);
  return (
    <Screen style={{ gap: 18, paddingTop: 8 }}>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      <Card tone="mint">
        <Row style={{ alignItems: 'flex-start' }}>
          <IconBubble name="notifications-outline" tone="peach" />
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="h2" accessibilityRole="header">What a check-in looks like</T>
            <T variant="muted">In the full app, these pop up while you scroll. The prototype can't see your other apps, so tap below to see one.</T>
          </View>
        </Row>
        <Button title="Send me a sample check-in" icon="paper-plane-outline" onPress={nudge.sample} />
      </Card>
      <SettingsCard />
      <SwapIdeas onToast={setToast} />
      <RecentCard />
      <Toast message={toast?.text ?? toast} tone={toast?.tone} onDone={() => setToast(null)} />
    </Screen>
  );
}
