// Reflection & Insights: how you're really doing. A daily mood check-in with what's going on and
// one small thing to try, a gentle card after a run of rough days, the last 7 days of moods,
// the weekly recap and a way to find support.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { FEELINGS, MAX_FEELINGS, MAX_NOTE } from '../../convex/options';
import { SLOW_SAVE, useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Chip, ChipRow, ErrorText, Field, focusRing, Icon, LinkRow, Loading, MoodPicker, Row, Screen, ScreenIntro, T, TextButton } from '../ui';
import { rewardMessage, useShowXp } from '../progress';
import { SupportCard, useWellbeing } from '../wellbeing';
import { useTabs } from '.';
import { RecapCard } from '../recap';
import { addDays, dayName, dayShort, lastSevenDays, todayKey } from '../dates';
import { useMoods, useSaveMood } from '../data';
import { MOOD_REPLIES, MOODS } from '../mockData';

const moodOf = (value) => MOODS.find((m) => m.value === value);

// One small thing to try, from the first feeling picked, or the mood if none was
const SUGGESTIONS = {
  breathe: { line: 'Try a minute of slow breathing.', button: 'Breathe · 1 min', reset: 'breathe' },
  ground: { line: 'Try grounding yourself, one sense at a time.', button: 'Ground · 2 min', reset: 'ground' },
  stretch: { line: 'A quick stretch can wake your body up.', button: 'Stretch · 1 min', reset: 'stretch' },
  stretchDay: { line: 'A quick stretch can reset your day.', button: 'Stretch · 1 min', reset: 'stretch' },
  kind: { line: 'Be a friend to yourself for a minute. Then maybe reach out to someone.', button: 'Kind words · 2 min', reset: 'kind' },
  swap: { line: 'Bored is a good time for a swap.', button: 'See swap ideas', tab: 'nudges' },
  proud: { line: "Love that. What's helping? You could add it to your note." },
};
const BY_FEELING = {
  Stressed: 'breathe',
  Overwhelmed: 'breathe',
  Anxious: 'ground',
  Tired: 'stretch',
  Lonely: 'kind',
  Bored: 'swap',
  Calm: 'proud',
  Proud: 'proud',
};
function suggestionFor(mood, feelings) {
  if (feelings?.length) return SUGGESTIONS[BY_FEELING[feelings[0]]];
  if (mood <= 2) return SUGGESTIONS.breathe;
  if (mood === 3) return SUGGESTIONS.stretchDay;
  return null;
}

function Suggestion({ mood, feelings }) {
  const { openMinute } = useWellbeing();
  const { goTo } = useTabs();
  const s = suggestionFor(mood, feelings);
  if (!s) return null;
  return (
    <View style={{ gap: 8 }}>
      <T>{s.line}</T>
      {s.button && (
        <Button
          small
          variant="secondary"
          title={s.button}
          style={{ alignSelf: 'flex-start' }}
          onPress={() => (s.tab ? goTo(s.tab) : openMinute(s.reset))}
        />
      )}
    </View>
  );
}

// Hidden for the rest of the day once closed (kept in memory, nothing is saved)
let heavyHiddenOn = null;

// Shows when 3 of the last 4 days' check-ins (today included) were Rough or Meh
function HeavyDaysCard({ moods, today }) {
  const t = useTheme();
  const { openMinute, openSupport } = useWellbeing();
  const [hidden, setHidden] = useState(heavyHiddenOn === today);
  const heavy = [0, 1, 2, 3].filter((n) => (moods[addDays(today, -n)]?.mood ?? 5) <= 2).length;
  if (heavy < 3 || hidden) return null;
  return (
    <Card tone="mint">
      <Row style={{ alignItems: 'flex-start' }}>
        <T variant="h2" accessibilityRole="header" style={{ flex: 1, marginTop: 10 }}>Rough few days?</T>
        <Pressable
          onPress={() => {
            heavyHiddenOn = today;
            setHidden(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Hide for today"
          style={({ focused }) => [
            { width: 44, height: 44, marginRight: -10, marginTop: -4, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
            focusRing(t, focused),
          ]}
        >
          <Icon name="close" size={20} color={t.muted} />
        </Pressable>
      </Row>
      <T>You don't have to figure it out alone. A quick reset can help, and so can talking to someone.</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Button small title="Take a minute" onPress={() => openMinute()} />
        <Button small variant="secondary" title="Need to talk?" onPress={openSupport} />
      </Row>
    </Card>
  );
}

function CheckInCard({ today, saved }) {
  const t = useTheme();
  const save = useSaveMood();
  const showXp = useShowXp();
  const [editing, setEditing] = useState(!saved);
  const [mood, setMood] = useState(saved?.mood ?? null);
  const [note, setNote] = useState(saved?.note ?? '');
  const [feelings, setFeelings] = useState(saved?.feelings ?? []);
  // "Add what's going on" stays folded until tapped (or open when editing one that has something)
  const [more, setMore] = useState(!!(saved?.note || saved?.feelings?.length));
  const [xp, setXp] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [slow, setSlow] = useState(false);

  const startEdit = () => {
    setMood(saved.mood);
    setNote(saved.note ?? '');
    setFeelings(saved.feelings ?? []);
    setMore(!!(saved.note || saved.feelings?.length));
    setXp(null);
    setError(false);
    setEditing(true);
  };

  // Up to 2: a third does nothing until one is unselected
  const toggleFeeling = (f) => {
    if (feelings.includes(f)) setFeelings(feelings.filter((x) => x !== f));
    else if (feelings.length < MAX_FEELINGS) setFeelings([...feelings, f]);
  };

  const submit = async () => {
    setSaving(true);
    setError(false);
    setSlow(false);
    try {
      const reward = await save({ date: today, mood, note: note.trim() || undefined, feelings }, () => setSlow(true));
      setXp(rewardMessage(reward, showXp));
      setEditing(false);
    } catch {
      setError(true);
    }
    setSaving(false);
    setSlow(false);
  };

  // The form stays up while a save is on its way, even though the new mood already shows elsewhere
  if (saved && !editing && !saving) {
    const m = moodOf(saved.mood);
    return (
      <Card>
        <T variant="h2" accessibilityRole="header">How are you feeling today?</T>
        <Row>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.mint, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 30 }} accessibilityElementsHidden importantForAccessibility="no">{m.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="small">Today</T>
            <T weight="bold">{m.label}</T>
          </View>
          <TextButton title="Change" label="Change today's check-in" onPress={startEdit} />
        </Row>
        <View style={{ gap: 2 }}>
          <T aria-live="polite">{MOOD_REPLIES[saved.mood]}</T>
          {xp && <T variant="small">{xp}</T>}
        </View>
        <Suggestion mood={saved.mood} feelings={saved.feelings} />
        {saved.mood === 1 && <SupportCard />}
      </Card>
    );
  }

  return (
    <Card>
      <T variant="h2" accessibilityRole="header">How are you feeling today?</T>
      <MoodPicker value={mood} onChange={setMood} />
      {mood && !more && (
        <TextButton title="Add what's going on (optional)" leadIcon="add" expanded={false} onPress={() => setMore(true)} />
      )}
      {mood && more && (
        <>
          <View style={{ gap: 8 }}>
            <T variant="label">What's going on? Pick up to 2.</T>
            <ChipRow>
              {FEELINGS.map((f) => (
                <Chip
                  key={f}
                  label={f}
                  selected={feelings.includes(f)}
                  onPress={() => toggleFeeling(f)}
                  a11yLabel={feelings.includes(f) ? `${f}, selected` : f}
                />
              ))}
            </ChipRow>
          </View>
          <View style={{ gap: 4 }}>
            <Field
              label="Anything on your mind? (optional)"
              value={note}
              onChangeText={setNote}
              maxLength={MAX_NOTE}
              multiline
              placeholder="Big test today, so I scrolled a lot after"
            />
            {note.length > 0 && (
              <T variant="small" style={{ alignSelf: 'flex-end' }}>
                {note.length}/{MAX_NOTE}
              </T>
            )}
          </View>
        </>
      )}
      {error && <ErrorText />}
      {slow && <ErrorText>{SLOW_SAVE}</ErrorText>}
      <Button title={saving ? 'Saving…' : 'Save check-in'} onPress={submit} disabled={!mood || saving} />
      {saved && !saving && <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} />}
    </Card>
  );
}

function MoodStrip({ days, moods, today }) {
  const t = useTheme();
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">Last 7 days</T>
      <Row gap={0} style={{ justifyContent: 'space-between', marginHorizontal: -4 }}>
        {days.map((d) => {
          const m = moods[d] && moodOf(moods[d].mood);
          const isToday = d === today;
          return (
            <View
              key={d}
              role="img"
              aria-label={`${isToday ? 'Today' : dayName(d)}, ${m ? m.label : 'no check-in'}`}
              style={{ flex: 1, alignItems: 'center', gap: 6 }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: t.mint,
                  borderWidth: isToday ? 3 : 0,
                  borderColor: t.pop,
                }}
              >
                {m && <Text style={{ fontSize: 20 }}>{m.emoji}</Text>}
              </View>
              <Text style={{ fontSize: 13, fontFamily: isToday ? FONTS.heavy : FONTS.semibold, color: isToday ? t.text : t.muted }}>
                {isToday ? 'Today' : dayShort(d)}
              </Text>
            </View>
          );
        })}
      </Row>
      <T variant="small">Notes stay private. Only you can see them.</T>
    </Card>
  );
}

export default function ReflectionScreen({ tab }) {
  const today = todayKey();
  const days = lastSevenDays(today);
  const moods = useMoods(days[0], today);
  const { openSupport } = useWellbeing();
  return (
    <Screen>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      {moods === undefined ? (
        <Loading heights={[300, 150]} />
      ) : (
        <>
          <HeavyDaysCard moods={moods} today={today} />
          <CheckInCard today={today} saved={moods[today]} />
          <MoodStrip days={days} moods={moods} today={today} />
          <RecapCard today={today} />
          <LinkRow icon="call-outline" title="Need to talk?" onPress={openSupport}>
            Free, private support, 24/7.
          </LinkRow>
        </>
      )}
    </Screen>
  );
}
