// Focus Mode: a timer ring with rain, forest or lo-fi sounds, then a short break
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { FOCUS_LENGTHS } from '../../convex/options';
import { useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Loading, QuietRow, Row, Screen, ScreenIntro, Segmented, Sheet, T } from '../ui';
import { useReduceMotion } from '../motion';
import { todayKey } from '../dates';
import { useFocusSessions } from '../data';
import { fmt } from '../mockData';
import { BREAK_MS, clock, useFocus, useNow } from '../focus';

const SOUNDS = [
  { value: 'rain', label: 'Rain' },
  { value: 'forest', label: 'Forest' },
  { value: 'lofi', label: 'Lo-fi' },
  { value: 'none', label: 'No sound' },
];
const TIPS = [
  'Stand up and stretch.',
  'Refill your water.',
  'Look at something far away for 20 seconds.',
  'Take five slow breaths.',
  'Step outside for a minute.',
];
const minutesText = (n) => `${n} minute${n === 1 ? '' : 's'}`;

function TimerRing({ progress, time, label, breathing }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const size = 220;
  const stroke = 14;
  const c = size / 2;
  const r = c - stroke / 2;
  const len = 2 * Math.PI * r;
  const breath = useRef(new Animated.Value(0)).current;

  // A soft circle that slowly breathes in and out (8 seconds a breath) while focusing
  useEffect(() => {
    if (!breathing || reduce) {
      breath.setValue(0);
      return undefined;
    }
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(breath, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breathing, reduce, breath]);

  const disk = size - stroke * 2 - 20;
  return (
    <View role="img" aria-label={label} style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: disk,
          height: disk,
          borderRadius: disk / 2,
          backgroundColor: t.mint,
          transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
        }}
      />
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={c} cy={c} r={r} stroke={t.mint} strokeWidth={stroke} fill="none" />
        {progress > 0.002 && (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={t.pop}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${len} ${len}`}
            strokeDashoffset={len * (1 - Math.min(1, progress))}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
      </Svg>
      <Text aria-hidden style={{ fontFamily: FONTS.head, fontSize: 40, color: t.text, letterSpacing: -0.5 }}>{time}</Text>
    </View>
  );
}

function SoundChips() {
  const focus = useFocus();
  return (
    <Segmented
      label="Sound"
      value={focus.sound}
      onChange={focus.setSound}
      options={SOUNDS.map((s) => ({ value: s.value, label: s.label, a11y: s.value === 'none' ? 'No sound' : `${s.label} sound` }))}
    />
  );
}

function EndSheet({ visible, onClose }) {
  const focus = useFocus();
  const now = useNow(visible);
  const ms = focus.elapsedMs(now);
  const mins = Math.round(ms / 60000);
  return (
    <Sheet visible={visible} title="End this session?" onClose={onClose}>
      <T aria-live="polite">
        {ms < 60000
          ? "You've focused for less than a minute, so this one won't be saved."
          : `You've focused for ${minutesText(mins)}. That still counts.`}
      </T>
      <Button
        title="End session"
        onPress={() => {
          onClose();
          focus.end();
        }}
      />
      <Button title="Keep going" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

function BreakCard() {
  const t = useTheme();
  const focus = useFocus();
  const { session } = focus;
  const now = useNow(true);
  const left = Math.max(0, session.breakEndAt - now);
  const over = left === 0;
  const tip = TIPS[Math.max(0, Math.min(TIPS.length - 1, Math.floor((now - session.breakStart) / 60000)))];
  // Takes the timer's place until the break is done or skipped
  return (
    <Card style={{ gap: 16 }}>
      <T weight="bold" style={{ textAlign: 'center', color: t.primary }} aria-live="polite">
        Nice work! {session.minutes} minutes of focus.
      </T>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T variant="h2" accessibilityRole="header">{over ? "Break's over" : 'Take a 5-minute break'}</T>
        <Text
          aria-label={over ? 'Break done' : `${Math.ceil(left / 60000)} minutes of break left`}
          style={{ fontFamily: FONTS.head, fontSize: 40, color: t.text, textAlign: 'center' }}
        >
          {clock(left)}
        </Text>
      </View>
      <View style={{ padding: 14, borderRadius: 16, backgroundColor: t.mint }}>
        <T style={{ textAlign: 'center' }} aria-live="polite">{over ? 'Ready when you are.' : tip}</T>
      </View>
      <Button title="Start another session" icon="play" onPress={focus.start} />
      <Button title={over ? 'Back to the timer' : 'Skip break'} variant="ghost" onPress={focus.reset} />
    </Card>
  );
}

function TodayRow() {
  const today = todayKey();
  const sessions = useFocusSessions(today, today);
  if (sessions === undefined) return <Loading heights={[24]} />;
  const minutes = sessions.reduce((sum, s) => sum + s.actualMinutes, 0);
  const n = sessions.length;
  return (
    <QuietRow icon="time-outline">
      {n ? `Today: ${minutes < 60 ? `${minutes} min` : fmt(minutes)} focused · ${n} session${n === 1 ? '' : 's'}` : 'No sessions yet today.'}
    </QuietRow>
  );
}

export default function FocusScreen({ tab }) {
  const focus = useFocus();
  const { session } = focus;
  const active = session.phase === 'running' || session.phase === 'paused';
  const now = useNow(session.phase === 'running');
  const [ending, setEnding] = useState(false);

  const total = (active ? session.minutes : focus.length) * 60000;
  const left = focus.leftMs(now);
  const minsLeft = Math.ceil(left / 60000);
  // Read out once a minute, not every second
  const label = active ? `${minutesText(minsLeft)} left${session.phase === 'paused' ? ', paused' : ''}` : `${focus.length} minute session`;

  const timer = (
    <Card style={{ gap: 20 }}>
      {session.phase === 'idle' && (
        <Segmented
          label="Session length"
          value={focus.length}
          onChange={focus.setLength}
          options={FOCUS_LENGTHS.map((m) => ({ value: m, label: `${m} min`, a11y: `${m} minutes` }))}
        />
      )}
      <TimerRing progress={active ? 1 - left / total : 0} time={clock(left)} label={label} breathing={session.phase === 'running'} />
      {active && (
        <T style={{ textAlign: 'center', marginTop: -4 }} weight="semibold">
          {session.phase === 'paused' ? "Paused. Pick it back up when you're ready." : 'Phone down, eyes on one thing.'}
        </T>
      )}
      <SoundChips />
      {session.phase === 'idle' && <Button title="Start focusing" icon="play" onPress={focus.start} />}
      {active && (
        <Row gap={10}>
          <Button
            style={{ flex: 1 }}
            title={session.phase === 'paused' ? 'Resume' : 'Pause'}
            icon={session.phase === 'paused' ? 'play' : 'pause'}
            variant="secondary"
            onPress={session.phase === 'paused' ? focus.resume : focus.pause}
          />
          <Button style={{ flex: 1 }} title="End early" variant="ghost" onPress={() => setEnding(true)} />
        </Row>
      )}
    </Card>
  );

  return (
    <Screen>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      {session.phase === 'break' ? <BreakCard /> : timer}
      <TodayRow />
      <EndSheet visible={ending && active} onClose={() => setEnding(false)} />
    </Screen>
  );
}
