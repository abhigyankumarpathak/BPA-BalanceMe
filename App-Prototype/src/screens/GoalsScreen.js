// Goals: flexible "days a week" goals, and your stack: one stone for every level you reach
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BADGES, badgeName, LEVEL_REWARDS, MAX_GOAL_TITLE, MAX_GOAL_WHY, MAX_GOALS } from '../../convex/options';
import { useTheme } from '../state';
import { Button, Card, Chip, Divider, ErrorNote, ErrorText, Field, focusRing, Group, Icon, LinkRow, Loading, Progress, QuietRow, Row, Segmented, Sheet, T, Toast } from '../ui';
import TabScreen from './TabScreen';
import { addDays, dateKey, todayKey, weekStart } from '../dates';
import { useGoalActions, useGoals } from '../data';
import { levelProgress, useBadges, useProgress, useProgressScreen, useRewardText, useShowXp } from '../progress';
import { LevelStack, MAX_STONES } from '../stack';
import { useTabs } from '.';
import { useWellbeing } from '../wellbeing';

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

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// One of Today's three: a check circle and a short label, the whole thing is the button
function DayItem({ label, done, spokenLabel, onPress }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-label={`${spokenLabel}, ${done ? 'done' : 'not done yet'}`}
      style={({ focused }) => [{ flex: 1, minHeight: 44, alignItems: 'center', gap: 6, paddingVertical: 4, borderRadius: 12 }, focusRing(t, focused)]}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: done ? t.primary : 'transparent',
          borderWidth: done ? 0 : 2,
          borderColor: t.switchOff,
        }}
      >
        {done && <Icon name="checkmark" size={18} color={t.onPrimary} />}
      </View>
      <T variant="small" style={{ color: t.text, textAlign: 'center' }}>{label}</T>
    </Pressable>
  );
}

// Today's three (mood, screen time, one healthy step) and the streak line
function TodayThree({ progress, onStep }) {
  const showXp = useShowXp();
  const { goTo } = useTabs();
  const { three, streak, restLeft } = progress;
  const streakLine =
    streak === 0
      ? 'Do one thing today to start a streak.'
      : `${streak}-day streak · ${restLeft === 0 ? 'Rest days come back Monday' : `${plural(restLeft, 'rest day')} left this week`}`;
  return (
    <View style={{ gap: 12 }}>
      <T variant="label">Today's three</T>
      {three.balanced ? (
        <Row gap={10}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: useTheme().pop, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="checkmark" size={16} />
          </View>
          <T style={{ flex: 1 }} aria-live="polite">Day balanced.{showXp ? ' +15 XP' : ''}</T>
        </Row>
      ) : (
        <Row gap={8}>
          <DayItem label="Mood" spokenLabel="Mood check-in" done={three.mood} onPress={() => goTo('reflection')} />
          <DayItem label="Screen time" spokenLabel="Screen time, log today's time" done={three.log} onPress={() => goTo('screen-time', 'log')} />
          <DayItem label="Healthy step" spokenLabel="One healthy step" done={three.step} onPress={onStep} />
        </Row>
      )}
      <QuietRow icon="leaf-outline">{streakLine}</QuietRow>
    </View>
  );
}

// "One healthy step": any one of these counts
function StepSheet({ visible, onClose }) {
  const { goTo } = useTabs();
  const { openMinute } = useWellbeing();
  const go = (fn) => {
    onClose();
    fn();
  };
  return (
    <Sheet visible={visible} title="One healthy step" onClose={onClose}>
      <T variant="muted">Any one of these counts.</T>
      <View>
        <LinkRow icon="heart-outline" title="Take a minute" onPress={() => go(() => openMinute())} />
        <LinkRow icon="swap-horizontal-outline" title="Do a swap" onPress={() => go(() => goTo('nudges'))} />
        <LinkRow icon="timer-outline" title="Start a focus session" onPress={() => go(() => goTo('focus'))} />
        <LinkRow icon="checkmark-circle-outline" title="Check off a goal" onPress={onClose} />
      </View>
    </Sheet>
  );
}

// The way into Your progress: badge count, and what's new or coming next
function ProgressLink({ level }) {
  const t = useTheme();
  const badges = useBadges();
  const { show } = useProgressScreen();
  const today = todayKey();
  const fresh = (badges || []).filter((b) => dateKey(new Date(b.earnedAt)) === today);
  const next = Object.keys(LEVEL_REWARDS).map(Number).find((l) => l > level);
  const line = fresh.length
    ? `New today: ${fresh.map((b) => badgeName(b.key)).join(', ')}`
    : `${badges ? badges.length : 0} of ${BADGES.length} badges${next ? ` · Next reward at level ${next}` : ''}`;
  return (
    <Pressable
      onPress={show}
      accessibilityRole="button"
      aria-label={`Badges and rewards. ${line}`}
      style={({ focused }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, padding: 12, borderRadius: 16, backgroundColor: t.mint },
        focusRing(t, focused),
      ]}
    >
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: t.pop, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="ribbon" size={20} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold">Badges and rewards</T>
        <T variant="small" style={{ color: t.text }} aria-live="polite">{line}</T>
      </View>
      <Icon name="chevron-forward" size={20} color={t.primary} />
    </Pressable>
  );
}

// The main card: your level as a stack of stones, and the XP to the next level
function StackCard({ progress, onStep }) {
  const t = useTheme();
  const showXp = useShowXp();
  const { level, levelName, nextXp, nextName, xp } = progress;
  const toNext = nextXp - xp;
  const label = `Level ${level}, ${levelName}. ${plural(Math.min(level, MAX_STONES), 'stone')}.${showXp ? ` ${toNext} XP to the next level.` : ''}`;
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">Your stack</T>
      <Row gap={16} style={{ alignItems: 'flex-end' }}>
        <LevelStack level={level} label={label} />
        <View style={{ flex: 1, gap: 6 }}>
          <T variant="label">Level {level}</T>
          <T variant="title" style={{ lineHeight: 32 }}>{levelName}</T>
          {showXp ? (
            <>
              <T variant="muted">{toNext} XP to {nextName}</T>
              <Progress value={levelProgress(progress)} />
            </>
          ) : (
            <T variant="muted">Your stack grows every time you take care of yourself.</T>
          )}
        </View>
      </Row>
      <Divider />
      <TodayThree progress={progress} onStep={onStep} />
      <ProgressLink level={level} />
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

// One goal in the "This week" card. Tap the text to edit, tap the circle to check off today.
function GoalRow({ goal, onToggle, onEdit, busy }) {
  const t = useTheme();
  const met = goal.weekCount >= goal.daysPerWeek;
  return (
    <Row gap={14} style={{ alignItems: 'center' }}>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${goal.title}`}
        style={({ focused }) => [{ flex: 1, gap: 6, borderRadius: 12, paddingVertical: 2 }, focusRing(t, focused)]}
      >
        <View style={{ gap: 2 }}>
          <T weight="bold">{goal.title}</T>
          {goal.why ? <T variant="small">{goal.why}</T> : null}
        </View>
        <Progress value={goal.weekCount / goal.daysPerWeek} height={6} color={t.primary} />
        <T variant="small" weight="semibold" style={{ color: t.text }}>
          {met ? 'Done for this week. Anything extra is a bonus.' : `This week: ${goal.weekCount} of ${goal.daysPerWeek} days`}
        </T>
      </Pressable>
      <CheckButton goal={goal} onPress={onToggle} busy={busy} />
    </Row>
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

  const errorText = error && <ErrorText />;

  if (confirm) {
    return (
      <Sheet visible={visible} title="Remove this goal?" onClose={onClose}>
        <T>Your check-ins and the XP they earned stay.</T>
        {errorText}
        <Button title={saving ? 'Removing…' : 'Remove'} onPress={() => run(() => actions.remove(goal._id))} disabled={saving} />
        <Button title="Keep it" variant="ghost" onPress={() => setConfirm(false)} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} title={editing ? 'Edit goal' : 'Add a goal'} onClose={onClose}>
      {!editing && (
        <Group label="Pick a starting point">
          <View style={{ gap: 6 }}>
            {TEMPLATES.map((tpl) => (
              <Chip block key={tpl.kind} label={tpl.label || tpl.title} selected={template === tpl.kind} onPress={() => pick(tpl)} />
            ))}
          </View>
        </Group>
      )}
      <View style={{ gap: 4 }}>
        <Field label="Goal name" value={title} onChangeText={setTitle} maxLength={MAX_GOAL_TITLE} />
        {title.length > 0 && <T variant="small" style={{ alignSelf: 'flex-end' }}>{title.length}/{MAX_GOAL_TITLE}</T>}
      </View>
      <View style={{ gap: 4 }}>
        <Field
          label="Why does this matter to you? (optional)"
          value={why}
          onChangeText={setWhy}
          maxLength={MAX_GOAL_WHY}
          placeholder="So I sleep better before practice"
        />
        {why.length > 0 && <T variant="small" style={{ alignSelf: 'flex-end' }}>{why.length}/{MAX_GOAL_WHY}</T>}
      </View>
      <Group label="How many days a week?" hint="Leave a day or two open for real life.">
        <Segmented
          value={days}
          onChange={setDays}
          options={DAY_CHOICES.map((n) => ({ value: n, label: String(n), a11y: `${n} days a week` }))}
        />
      </Group>
      {AUTO_NOTE[kind] && (
        <Row gap={8} style={{ alignItems: 'flex-start' }}>
          <Icon name="flash-outline" size={16} color={t.muted} style={{ marginTop: 1 }} />
          <T variant="small" style={{ flex: 1 }}>{AUTO_NOTE[kind]}</T>
        </Row>
      )}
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

export default function GoalsScreen({ tab, chrome }) {
  const t = useTheme();
  const today = todayKey();
  const from = weekStart(today);
  const goals = useGoals(from, addDays(from, 6), today);
  const progress = useProgress();
  const rewardText = useRewardText();
  const { toggle } = useGoalActions();
  const [sheet, setSheet] = useState(null); // { goal } while open
  const [sheetKey, setSheetKey] = useState(0);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState(null);
  const [step, setStep] = useState(false);

  const open = (goal = null) => {
    setSheetKey((k) => k + 1);
    setSheet({ goal });
  };

  const check = async (goal) => {
    setBusy(goal._id);
    setError(false);
    try {
      const { done, reward } = await toggle(goal._id, today);
      // Only checking off says anything, and only when there's XP to show: "Checked off. +10 XP"
      const text = done ? rewardText('Checked off.', reward) : null;
      if (text && text !== 'Checked off.') setToast(text.replace('\n', ' '));
    } catch {
      setError(true);
    }
    setBusy(null);
  };

  const full = goals && goals.length >= MAX_GOALS;

  return (
    <TabScreen tab={tab} chrome={chrome}>
      {goals === undefined || progress === undefined ? (
        <Loading heights={[200, 160, 160]} />
      ) : (
        <>
          <StackCard progress={progress} onStep={() => setStep(true)} />
          <Card style={{ gap: 16 }}>
            <T variant="h2" accessibilityRole="header">This week</T>
            {error && <ErrorNote />}
            {goals.length === 0 ? (
              <T variant="muted">No goals yet. Start with one small thing.</T>
            ) : (
              goals.map((g, i) => (
                <View key={g._id} style={{ gap: 16 }}>
                  {i > 0 && <Divider />}
                  <GoalRow goal={g} busy={busy === g._id} onToggle={() => check(g)} onEdit={() => open(g)} />
                </View>
              ))
            )}
            {full && <T variant="small" aria-live="polite">You've got {MAX_GOALS} goals going. Remove one to add another.</T>}
            <Button
              title={goals.length === 0 ? 'Add your first goal' : 'Add a goal'}
              icon="add"
              variant={goals.length === 0 ? 'primary' : 'secondary'}
              onPress={() => open()}
              disabled={full}
            />
          </Card>
        </>
      )}
      <GoalSheet
        key={sheetKey}
        visible={!!sheet}
        goal={sheet?.goal}
        onClose={() => setSheet(null)}
        onDone={() => setSheet(null)}
      />
      <StepSheet visible={step} onClose={() => setStep(false)} />
      <Toast message={toast} onDone={() => setToast(null)} />
    </TabScreen>
  );
}
