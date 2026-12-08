// Goals: flexible "days a week" goals, and a stack of stones that grows with every check-in
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { MAX_GOAL_TITLE, MAX_GOAL_WHY, MAX_GOALS, MILESTONES, stonesFor } from '../../convex/options';
import { useTheme } from '../state';
import { BRAND, FONTS } from '../themes';
import { Button, Card, Chip, ChipRow, Field, focusRing, Icon, Loading, Progress, Row, Screen, ScreenIntro, Sheet, T, Toast } from '../ui';
import { useReduceMotion } from '../motion';
import { addDays, todayKey, weekStart } from '../dates';
import { stoneMessage, useGoalActions, useGoals, useStack } from '../data';

const TEMPLATES = [
  { kind: 'screen', title: 'Stay under my screen time plan' },
  { kind: 'offline', title: 'Spend 30 minutes offline' },
  { kind: 'focus', title: 'Finish a focus session' },
  { kind: 'bedtime', title: 'Put my phone away before bed' },
  { kind: 'custom', title: '', label: 'Write my own' },
];
const DAY_CHOICES = [3, 4, 5, 6, 7];
// Goals the app checks off by itself
const AUTO_NOTE = {
  screen: 'Checks off by itself when you log a day at or under your plan.',
  offline: 'Checks off by itself once your offline wins reach 30 minutes.',
  focus: 'Checks off by itself when you finish a focus session.',
};
const ERROR = "Couldn't save. Check your connection and try again.";

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Stone sizes from the bottom up, with a small tilt like the logo mark
const STONES = [
  { w: 118, tilt: 0 },
  { w: 102, tilt: -5 },
  { w: 90, tilt: 4 },
  { w: 80, tilt: -4 },
  { w: 70, tilt: 5 },
  { w: 62, tilt: -3 },
  { w: 54, tilt: 3 },
];
const STONE_H = 22;
const STONE_GAP = 4;

function Stone({ index, newest, drop }) {
  const t = useTheme();
  const { w, tilt } = STONES[index];
  const base = index === 0;
  const style = {
    width: w,
    height: STONE_H,
    borderRadius: STONE_H / 2,
    backgroundColor: base ? BRAND.base : BRAND.stone,
    borderWidth: newest ? 3 : 0,
    borderColor: t.pop,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: `${tilt}deg` }],
  };
  const inner = !base && <View style={{ width: w * 0.72, height: 6, borderRadius: 3, backgroundColor: BRAND.stoneInner }} />;
  if (!drop) return <View style={style}>{inner}</View>;
  return (
    <Animated.View style={[style, { transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-70, 0] }) }, { rotate: `${tilt}deg` }] }]}>
      {inner}
    </Animated.View>
  );
}

function StackCard({ stack }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const { total, bestStone } = stack;
  // A stone, once reached, stays even if a check-in is taken back
  const shown = Math.max(bestStone, stonesFor(total));
  const drop = useRef(new Animated.Value(1)).current;
  const seen = useRef(shown);
  const [dropping, setDropping] = useState(false);

  useEffect(() => {
    if (shown > seen.current && !reduce) {
      setDropping(true);
      drop.setValue(0);
      Animated.timing(drop, { toValue: 1, duration: 600, easing: Easing.bounce, useNativeDriver: Platform.OS !== 'web' }).start(() =>
        setDropping(false),
      );
    }
    seen.current = shown;
  }, [shown, reduce, drop]);

  const done = shown >= MILESTONES.length;
  const next = MILESTONES[shown];
  const prev = shown ? MILESTONES[shown - 1] : 0;
  const progress = done ? 1 : Math.max(0, Math.min(1, (total - prev) / (next - prev)));
  const empty = total === 0 && shown === 0;
  const label = `${plural(shown, 'stone')}, ${plural(total, 'check-in')}${done ? '' : `, next stone at ${next}`}`;

  return (
    <Card>
      <T variant="h2" accessibilityRole="header">Your stack</T>
      <Row gap={16} style={{ alignItems: 'flex-end' }}>
        <View role="img" aria-label={label} style={{ width: 124, alignItems: 'center', gap: STONE_GAP, flexDirection: 'column-reverse' }}>
          {Array.from({ length: shown }, (_, i) => (
            <Stone key={i} index={i} newest={i === shown - 1} drop={dropping && i === shown - 1 ? drop : null} />
          ))}
          {!done && (
            <View
              style={{
                width: STONES[shown].w,
                height: STONE_H,
                borderRadius: STONE_H / 2,
                borderWidth: 2,
                borderStyle: 'dashed',
                borderColor: t.muted,
                transform: [{ rotate: `${STONES[shown].tilt}deg` }],
              }}
            />
          )}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ fontFamily: FONTS.head, fontSize: 26, color: t.text }}>{plural(total, 'check-in')}</Text>
          <T variant="muted">
            {done
              ? "You've stacked every stone. Legend."
              : empty
                ? 'Your stack starts with your first check-in.'
                : `Next stone at ${next}.`}
          </T>
          <Progress value={progress} />
        </View>
      </Row>
    </Card>
  );
}

function CheckButton({ goal, onPress, busy }) {
  const t = useTheme();
  const on = goal.doneToday;
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="checkbox"
      role="checkbox"
      aria-checked={on}
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${goal.title}, done today`}
      style={({ focused }) => [
        {
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: on ? t.primary : t.surface,
          borderWidth: 2,
          borderColor: t.primary,
        },
        focusRing(t, focused),
      ]}
    >
      <Icon name="checkmark" size={24} color={on ? t.onPrimary : t.mint} />
    </Pressable>
  );
}

function GoalCard({ goal, onToggle, onEdit, busy }) {
  const t = useTheme();
  const met = goal.weekCount >= goal.daysPerWeek;
  return (
    <Card>
      <Row style={{ alignItems: 'flex-start' }}>
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${goal.title}`}
          style={({ focused }) => [{ flex: 1, gap: 4, borderRadius: 12 }, focusRing(t, focused)]}
        >
          <T weight="bold" style={{ fontSize: 16 }}>{goal.title}</T>
          {goal.why ? <T variant="muted">{goal.why}</T> : null}
        </Pressable>
        <CheckButton goal={goal} onPress={onToggle} busy={busy} />
      </Row>
      <View style={{ gap: 6 }}>
        <T variant="small" weight="semibold" style={{ color: t.text }}>
          {met ? 'Done for this week. Anything extra is a bonus.' : `This week: ${goal.weekCount} of ${goal.daysPerWeek} days`}
        </T>
        <Progress value={goal.weekCount / goal.daysPerWeek} />
        {AUTO_NOTE[goal.kind] && (
          <Row gap={6} style={{ alignItems: 'flex-start' }}>
            <Icon name="flash-outline" size={14} color={t.muted} style={{ marginTop: 2 }} />
            <T variant="small" style={{ flex: 1 }}>{AUTO_NOTE[goal.kind]}</T>
          </Row>
        )}
      </View>
    </Card>
  );
}

function GoalSheet({ visible, goal, onClose, onDone }) {
  const t = useTheme();
  const actions = useGoalActions();
  const editing = !!goal;
  const [template, setTemplate] = useState(null);
  const [kind, setKind] = useState(goal?.kind ?? 'custom');
  const [title, setTitle] = useState(goal?.title ?? '');
  const [why, setWhy] = useState(goal?.why ?? '');
  const [days, setDays] = useState(goal?.daysPerWeek ?? 5);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const pick = (tpl) => {
    setTemplate(tpl.kind);
    setKind(tpl.kind);
    setTitle(tpl.title);
  };

  const run = async (work) => {
    setSaving(true);
    setError(false);
    try {
      await work();
      onDone();
    } catch {
      setError(true);
    }
    setSaving(false);
  };

  const save = () =>
    run(() =>
      editing
        ? actions.update({ goalId: goal._id, title: title.trim(), why, daysPerWeek: days })
        : actions.add({ title: title.trim(), why, kind, daysPerWeek: days }),
    );

  const errorText = error && (
    <T variant="small" weight="semibold" style={{ color: t.error }} aria-live="assertive">{ERROR}</T>
  );

  if (confirm) {
    return (
      <Sheet visible={visible} title="Remove this goal?" onClose={onClose}>
        <T>Your check-ins still count toward your stack.</T>
        {errorText}
        <Button title={saving ? 'Removing…' : 'Remove'} onPress={() => run(() => actions.remove(goal._id))} disabled={saving} />
        <Button title="Keep it" variant="ghost" onPress={() => setConfirm(false)} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} title={editing ? 'Edit goal' : 'Add a goal'} onClose={onClose}>
      {!editing && (
        <View style={{ gap: 8 }}>
          <T variant="small" weight="bold" style={{ color: t.text }}>Pick a starting point</T>
          <ChipRow>
            {TEMPLATES.map((tpl) => (
              <Chip key={tpl.kind} label={tpl.label || tpl.title} selected={template === tpl.kind} onPress={() => pick(tpl)} />
            ))}
          </ChipRow>
        </View>
      )}
      <View style={{ gap: 4 }}>
        <Field label="Goal name" value={title} onChangeText={setTitle} maxLength={MAX_GOAL_TITLE} />
        <T variant="small" style={{ alignSelf: 'flex-end' }}>{title.length}/{MAX_GOAL_TITLE}</T>
      </View>
      <View style={{ gap: 4 }}>
        <Field
          label="Why does this matter to you? (optional)"
          value={why}
          onChangeText={setWhy}
          maxLength={MAX_GOAL_WHY}
          placeholder="So I sleep better before practice"
        />
        <T variant="small" style={{ alignSelf: 'flex-end' }}>{why.length}/{MAX_GOAL_WHY}</T>
      </View>
      <View style={{ gap: 8 }}>
        <T variant="small" weight="bold" style={{ color: t.text }}>How many days a week?</T>
        <ChipRow>
          {DAY_CHOICES.map((n) => (
            <Chip key={n} label={String(n)} a11yLabel={`${n} days a week`} selected={days === n} onPress={() => setDays(n)} />
          ))}
        </ChipRow>
        <T variant="small">Leave a day or two open for real life.</T>
      </View>
      {errorText}
      <Button
        title={saving ? 'Saving…' : editing ? 'Save changes' : 'Add goal'}
        onPress={save}
        disabled={saving || !title.trim()}
      />
      {editing && <Button title="Remove goal" variant="secondary" icon="trash-outline" onPress={() => setConfirm(true)} />}
      <Button title="Cancel" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

export default function GoalsScreen({ tab }) {
  const t = useTheme();
  const today = todayKey();
  const from = weekStart(today);
  const goals = useGoals(from, addDays(from, 6), today);
  const stack = useStack();
  const { toggle } = useGoalActions();
  const [sheet, setSheet] = useState(null); // { goal } while open
  const [sheetKey, setSheetKey] = useState(0);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState(null);

  const open = (goal = null) => {
    setSheetKey((k) => k + 1);
    setSheet({ goal });
  };

  const check = async (goal) => {
    setBusy(goal._id);
    setError(false);
    try {
      const result = await toggle(goal._id, today);
      const msg = stoneMessage(result);
      if (msg) setToast(msg);
    } catch {
      setError(true);
    }
    setBusy(null);
  };

  const full = goals && goals.length >= MAX_GOALS;

  return (
    <Screen style={{ gap: 18, paddingTop: 8 }}>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      {goals === undefined || stack === undefined ? (
        <Loading heights={[200, 160, 160]} />
      ) : (
        <>
          <StackCard stack={stack} />
          <View style={{ gap: 12 }}>
            <T variant="h2" accessibilityRole="header">This week</T>
            {error && (
              <View aria-live="assertive" style={{ padding: 12, borderRadius: 14, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.error }}>
                <T variant="small" weight="semibold" style={{ color: t.error }}>{ERROR}</T>
              </View>
            )}
            {goals.length === 0 ? (
              <Card tone="mint">
                <T variant="muted">No goals yet. Start with one small thing.</T>
              </Card>
            ) : (
              goals.map((g) => <GoalCard key={g._id} goal={g} busy={busy === g._id} onToggle={() => check(g)} onEdit={() => open(g)} />)
            )}
          </View>
          {full && <T variant="muted" aria-live="polite">You've got {MAX_GOALS} goals going. Remove one to add another.</T>}
          <Button
            title={goals.length === 0 ? 'Add your first goal' : 'Add a goal'}
            icon="add"
            variant={goals.length === 0 ? 'primary' : 'secondary'}
            onPress={() => open()}
            disabled={full}
          />
        </>
      )}
      <GoalSheet
        key={sheetKey}
        visible={!!sheet}
        goal={sheet?.goal}
        onClose={() => setSheet(null)}
        onDone={() => setSheet(null)}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </Screen>
  );
}
