// Reminders & Nudges: scroll check-in settings, swap ideas for offline time, and recent check-ins
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { BEDTIMES, MAX_SWAP_TITLE, NUDGE_MINUTES, SWAP_MINUTES } from '../../convex/options';
import { useApp, useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Chip, ChipRow, Divider, ErrorNote, ErrorText, Field, focusRing, Group, Icon, IconBubble, LinkRow, Loading, Row, SAVE_ERROR, Screen, ScreenIntro, SectionHeader, Segmented, Sheet, T, TextButton, Toast, ToggleRow } from '../ui';
import { useReduceMotion } from '../motion';
import { addDays, dateKey, dayShort, fromKey, todayKey, weekStart } from '../dates';
import { useAddWin, useCheers, useNudges, useSwapActions, useSwapIdeas, useWins } from '../data';
import { useFriendsScreen, useRewardText } from '../progress';
import { useNudge } from '../nudges';

const ERROR = SAVE_ERROR;
const CATEGORIES = [
  { value: 'reading', label: 'Reading', icon: 'book-outline' },
  { value: 'creative', label: 'Creative', icon: 'color-palette-outline' },
  { value: 'social', label: 'Social', icon: 'people-outline' },
  { value: 'active', label: 'Active', icon: 'walk-outline' },
];
// Ideas shown before "See all"
const PREVIEW_IDEAS = 2;
const catOf = (value) => CATEGORIES.find((c) => c.value === value);

// The short list: an idea you just added, then favorites, then ideas from categories not shown yet,
// so the preview always mixes kinds of swaps. Which idea shows from each category changes daily.
function previewIdeas(ideas, favorites, justAdded, today) {
  const day = Math.floor(fromKey(today).getTime() / 86400000);
  const picked = [];
  const add = (idea) => idea && !picked.includes(idea) && picked.push(idea);
  add(ideas.find((i) => i.title === justAdded));
  favorites.forEach((f) => add(ideas.find((i) => i.title === f)));
  for (let k = 0; k < CATEGORIES.length; k++) {
    const cat = CATEGORIES[(day + k) % CATEGORIES.length].value;
    if (picked.some((i) => i.category === cat)) continue;
    const inCat = ideas.filter((i) => i.category === cat);
    if (inCat.length) add(inCat[day % inCat.length]);
  }
  return picked.slice(0, PREVIEW_IDEAS);
}
const BEDTIME_LABELS = { '21:00': '9 PM', '22:00': '10 PM', '23:00': '11 PM', '00:00': 'Midnight' };
const RESPONSES = { snooze: 'Snoozed', good: "Said I'm good", dismissed: 'Closed' };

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
        <Segmented
          label="Check in after"
          value={settings.nudgeAfterMinutes}
          onChange={(m) => save({ nudgeAfterMinutes: m })}
          options={NUDGE_MINUTES.map((m) => ({ value: m, label: `${m}m`, a11y: `${m} minutes` }))}
        />
      )}
      <Divider />
      <ToggleRow
        title="At my usual scroll times"
        subtitle="Uses the busiest time from your screen time logs."
        value={settings.nudgeUsualTimes}
        onValueChange={(v) => save({ nudgeUsualTimes: v })}
      />
      <Divider />
      <ToggleRow title="Before bed" value={settings.nudgeBedtime} onValueChange={(v) => save({ nudgeBedtime: v })} />
      {settings.nudgeBedtime && (
        <Segmented
          label="My bedtime"
          value={settings.bedtime}
          onChange={(b) => save({ bedtime: b })}
          options={BEDTIMES.map((b) => ({ value: b, label: BEDTIME_LABELS[b] }))}
        />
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
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: t.surface, boxShadow: t.shadow }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${idea.title}, ${idea.minutes} minutes`}
        style={({ focused }) => [{ flex: 1, padding: 14, gap: 10, borderRadius: 18, minHeight: 128 }, focusRing(t, focused)]}
      >
        <IconBubble name={cat.icon} size={16} box={34} tone="pop" />
        <T weight="bold" style={{ fontSize: 14, lineHeight: 19 }}>{idea.title}</T>
        <View style={{ flex: 1 }} />
        <T variant="small">{idea.minutes} min</T>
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
            <IconBubble name={cat.icon} tone="pop" />
            <T variant="muted">{cat.label} · {idea.minutes} min</T>
          </Row>
          {error && <ErrorText />}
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
      onAdded(name);
    } catch {
      setError(ERROR);
    }
    setSaving(false);
  };

  return (
    <Sheet visible={visible} title="Add your own idea" onClose={onClose}>
      <View style={{ gap: 4 }}>
        <Field label="Idea" value={title} onChangeText={setTitle} maxLength={MAX_SWAP_TITLE} placeholder="Shoot some hoops" />
        {title.length > 0 && <T variant="small" style={{ alignSelf: 'flex-end' }}>{title.length}/{MAX_SWAP_TITLE}</T>}
      </View>
      <Group label="Category">
        <ChipRow>
          {CATEGORIES.map((c) => (
            <Chip key={c.value} label={c.label} icon={c.icon} selected={category === c.value} onPress={() => setCategory(c.value)} />
          ))}
        </ChipRow>
      </Group>
      <Segmented
        label="How long does it take?"
        value={minutes}
        onChange={setMinutes}
        options={SWAP_MINUTES.map((m) => ({ value: m, label: `${m} min`, a11y: `${m} minutes` }))}
      />
      {error && <ErrorText>{error}</ErrorText>}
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
  const rewardText = useRewardText();
  const { remove } = useSwapActions();
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [done, setDone] = useState(null);
  const [justAdded, setJustAdded] = useState(null);
  // Only a few ideas show until "See all" is tapped; the filters come with the full list
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (!done) return undefined;
    const id = setTimeout(() => setDone(null), 1400);
    return () => clearTimeout(id);
  }, [done]);

  if (ideas === undefined || wins === undefined) return <Loading heights={[420]} />;

  const favorites = settings.favoriteSwaps;
  const isFav = (idea) => favorites.includes(idea.title);
  // Favorites first, then everything else in its usual order
  const sorted = ideas
    .filter((i) => !all || filter === 'all' || i.category === filter)
    .sort((a, b) => (isFav(b) ? 1 : 0) - (isFav(a) ? 1 : 0) || (isFav(a) ? favorites.indexOf(a.title) - favorites.indexOf(b.title) : 0));
  const shown = all ? sorted : previewIdeas(ideas, favorites, justAdded, today);
  const rows = [];
  for (let i = 0; i < shown.length; i += 2) rows.push(shown.slice(i, i + 2));

  const toggleFavorite = (idea) =>
    // The newest favorite goes first
    updateSettings({ favoriteSwaps: isFav(idea) ? favorites.filter((f) => f !== idea.title) : [idea.title, ...favorites] });

  const didIt = async (idea) => {
    const result = await addWin({ date: today, title: idea.title, category: idea.category, minutes: idea.minutes, source: 'swap' });
    setOpen(null);
    setDone(idea.title);
    onToast(rewardText("Nice! That's an offline win.", result));
  };

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader
        title="Swap ideas"
        sub={`Offline wins this week: ${wins.length}`}
        action={
          <TextButton
            title="Add your own"
            leadIcon="add"
            onPress={() => {
              setAddKey((k) => k + 1);
              setAdding(true);
            }}
          />
        }
      />
      {all && (
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[{ value: 'all', label: 'All', a11y: 'All ideas' }, ...CATEGORIES.map((c) => ({ value: c.value, label: c.label }))]}
        />
      )}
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
      {ideas.length > PREVIEW_IDEAS && (
        <TextButton
          title={all ? 'Show less' : `See all ${ideas.length} ideas`}
          icon={all ? 'chevron-up' : 'chevron-down'}
          expanded={all}
          onPress={() => {
            setAll(!all);
            setFilter('all');
          }}
          style={{ alignSelf: 'center' }}
        />
      )}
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
        onAdded={(title) => {
          setAdding(false);
          // Show the new idea right away, even when only the short list is open
          setJustAdded(title);
          setFilter('all');
          onToast('Idea added.');
        }}
      />
    </View>
  );
}

// Recent check-ins, inside the sample card: the newest one shows and the rest are a tap away
function RecentList() {
  const events = useNudges(5);
  const today = todayKey();
  const [more, setMore] = useState(false);
  if (events === undefined) return <T variant="muted">Loading recent check-ins…</T>;
  const shown = more ? events : events.slice(0, 1);
  return (
    <View style={{ gap: 8 }}>
      <T variant="label" accessibilityRole="header">Recent check-ins</T>
      {events.length === 0 ? (
        <T variant="muted">No check-ins yet. Try the sample above.</T>
      ) : (
        shown.map((e, i) => {
          const d = new Date(e.at);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          const day = key === today ? 'Today' : dayShort(key);
          const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
          const what = e.response === 'swap' ? `Took a swap: ${e.swapTitle}` : RESPONSES[e.response];
          return (
            <T key={`${e.at}-${i}`}>
              <Text style={{ fontFamily: FONTS.bold }}>{day}, {time}</Text> · {what}
            </T>
          );
        })
      )}
      {events.length > 1 && (
        <TextButton
          title={more ? 'Show less' : `See all ${events.length}`}
          icon={more ? 'chevron-up' : 'chevron-down'}
          expanded={more}
          onPress={() => setMore(!more)}
          style={{ marginBottom: -8 }}
        />
      )}
    </View>
  );
}

// Only there on days a friend sent you something
function CheersRow() {
  const openFriends = useFriendsScreen().show;
  const today = todayKey();
  const cheers = (useCheers() || []).filter((c) => dateKey(new Date(c.at)) === today);
  if (!cheers.length) return null;
  return (
    <LinkRow icon="megaphone-outline" title="Cheers" onPress={openFriends}>
      {cheers.length === 1 ? `${cheers[0].name} sent you one today.` : `${cheers.length} from friends today.`}
    </LinkRow>
  );
}

export default function NudgesScreen({ tab }) {
  const nudge = useNudge();
  const [toast, setToast] = useState(null);
  return (
    <Screen>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      <Card tone="mint">
        <View style={{ gap: 4 }}>
          <T variant="h2" accessibilityRole="header">What a check-in looks like</T>
          <T variant="muted">In the full app, these pop up while you scroll. The prototype can't see your other apps, so try one here.</T>
        </View>
        <Button title="Send me a sample check-in" icon="paper-plane-outline" onPress={nudge.sample} />
        <Divider />
        <RecentList />
      </Card>
      <CheersRow />
      <SettingsCard />
      <SwapIdeas onToast={setToast} />
      <Toast message={toast?.text ?? toast} tone={toast?.tone} onDone={() => setToast(null)} />
    </Screen>
  );
}
