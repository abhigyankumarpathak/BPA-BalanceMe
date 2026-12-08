// Reflection & Insights: a daily mood check-in and the last 7 days of moods
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MAX_NOTE } from '../../convex/options';
import { useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Field, focusRing, MoodPicker, Row, Screen, ScreenIntro, Skeleton, T } from '../ui';
import { dayName, dayShort, lastSevenDays, todayKey } from '../dates';
import { useMoods, useSaveMood } from '../data';
import { MOOD_REPLIES, MOODS } from '../mockData';

const moodOf = (value) => MOODS.find((m) => m.value === value);

function CheckInCard({ today, saved }) {
  const t = useTheme();
  const save = useSaveMood();
  const [editing, setEditing] = useState(!saved);
  const [mood, setMood] = useState(saved?.mood ?? null);
  const [note, setNote] = useState(saved?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const startEdit = () => {
    setMood(saved.mood);
    setNote(saved.note ?? '');
    setError(false);
    setEditing(true);
  };

  const submit = async () => {
    setSaving(true);
    setError(false);
    try {
      await save({ date: today, mood, note: note.trim() || undefined });
      setEditing(false);
    } catch {
      setError(true);
    }
    setSaving(false);
  };

  if (saved && !editing) {
    const m = moodOf(saved.mood);
    return (
      <Card>
        <T variant="h2" accessibilityRole="header">How are you feeling today?</T>
        <Row>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.mint, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 30 }} accessibilityElementsHidden importantForAccessibility="no">{m.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="label">Today</T>
            <T weight="bold">{m.label}</T>
          </View>
        </Row>
        <T aria-live="polite">{MOOD_REPLIES[saved.mood]}</T>
        <Pressable
          onPress={startEdit}
          accessibilityRole="button"
          aria-label="Change today's check-in"
          style={({ focused }) => [{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 8, borderRadius: 10 }, focusRing(t, focused)]}
        >
          <Text style={{ color: t.primary, fontFamily: FONTS.bold, fontSize: 15, textDecorationLine: 'underline' }}>Change</Text>
        </Pressable>
      </Card>
    );
  }

  return (
    <Card>
      <T variant="h2" accessibilityRole="header">How are you feeling today?</T>
      <MoodPicker value={mood} onChange={setMood} />
      <View style={{ gap: 4 }}>
        <Field
          label="Anything on your mind? (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={MAX_NOTE}
          multiline
          placeholder="Big test today, so I scrolled a lot after"
        />
        <T variant="small" style={{ alignSelf: 'flex-end' }}>
          {note.length}/{MAX_NOTE}
        </T>
      </View>
      {error && (
        <T variant="small" weight="semibold" style={{ color: t.error }} aria-live="assertive">
          Couldn't save. Check your connection and try again.
        </T>
      )}
      <Button title={saving ? 'Saving…' : 'Save check-in'} onPress={submit} disabled={!mood || saving} />
      {saved && <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} />}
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
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: t.mint,
                  borderWidth: isToday ? 3 : 0,
                  borderColor: t.pop,
                }}
              >
                {m && <Text style={{ fontSize: 22 }}>{m.emoji}</Text>}
              </View>
              <Text style={{ fontSize: 12, fontFamily: isToday ? FONTS.heavy : FONTS.semibold, color: isToday ? t.text : t.muted }}>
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
  return (
    <Screen style={{ gap: 18, paddingTop: 8 }}>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      {moods === undefined ? (
        <>
          <Skeleton height={300} />
          <Skeleton height={150} />
        </>
      ) : (
        <>
          {/* Remount when today's saved check-in changes, so the card starts from it */}
          <CheckInCard key={moods[today] ? `saved-${moods[today].mood}` : 'empty'} today={today} saved={moods[today]} />
          <MoodStrip days={days} moods={moods} today={today} />
        </>
      )}
    </Screen>
  );
}
