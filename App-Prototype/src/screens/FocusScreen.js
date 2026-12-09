// Focus Mode: a timer ring with a calm sound (rain, waves, forest, lo-fi, fireplace or piano), then a short break
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { FOCUS_LENGTHS, ROOM_BACKDROPS, ROOM_STALE_MS, styleLevel } from '../../convex/options';
import { ThemeContext, useApp, useOffline, useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Divider, ErrorNote, Group, IconBubble, Loading, QuietRow, Row, Screen, ScreenIntro, SectionHeader, Segmented, Sheet, Skeleton, T } from '../ui';
import { useReduceMotion } from '../motion';
import { todayKey } from '../dates';
import { useFocusSessions, useRoomMembers, useRoomOverview } from '../data';
import { fmt } from '../mockData';
import { BREAK_MS, clock, roomClock, roomName, ROOMS, useFocus, useNow } from '../focus';
import { useWellbeing } from '../wellbeing';
import { useProgress } from '../progress';

// Two rows, so all seven fit on a small phone
const SOUNDS = [
  [
    { value: 'rain', label: 'Rain' },
    { value: 'waves', label: 'Waves' },
    { value: 'forest', label: 'Forest' },
    { value: 'lofi', label: 'Lo-fi' },
  ],
  [
    { value: 'fireplace', label: 'Fireplace' },
    { value: 'piano', label: 'Piano' },
    { value: 'none', label: 'No sound' },
  ],
];
const TIPS = [
  'Stand up and stretch.',
  'Refill your water.',
  'Look at something far away for 20 seconds.',
  'Take five slow breaths.',
  'Step outside for a minute.',
];
const minutesText = (n) => `${n} minute${n === 1 ? '' : 's'}`;

// The room backdrop you picked (a reward from leveling up), drawn behind the timer
function BackdropArt({ kind }) {
  const t = useTheme();
  if (kind === 'plain') return null;
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        {kind === 'rain' &&
          Array.from({ length: 14 }, (_, i) => (
            <Line key={i} x1={i * 8 - 4} y1={(i * 37) % 60} x2={i * 8 - 10} y2={((i * 37) % 60) + 14} stroke={t.sage} strokeWidth={0.6} opacity={0.35} />
          ))}
        {kind === 'hills' && (
          <>
            <Path d="M0 88 Q25 70 50 84 T100 78 V100 H0 Z" fill={t.sage} opacity={0.18} />
            <Path d="M0 94 Q30 82 60 92 T100 90 V100 H0 Z" fill={t.sage} opacity={0.22} />
          </>
        )}
        {kind === 'night' &&
          Array.from({ length: 18 }, (_, i) => (
            <Circle key={i} cx={(i * 53) % 100} cy={(i * 29) % 100} r={i % 3 ? 0.5 : 0.8} fill={t.bg} opacity={0.7} />
          ))}
      </Svg>
    </View>
  );
}

// A timer card with the room backdrop behind it. Night sky turns the card dark with light text.
function BackdropCard({ children }) {
  const t = useTheme();
  const { settings } = useApp();
  const level = useProgress()?.level ?? 1;
  const picked = settings?.roomBackdrop;
  const kind = picked && level >= styleLevel(ROOM_BACKDROPS, picked) ? picked : 'plain';
  const theme =
    kind === 'night'
      ? { ...t, surface: t.ink, text: '#ffffff', muted: t.sageLight, primary: t.mint, onPrimary: t.ink, mint: t.primary, line: '#2a6e66', switchOff: t.sageLight }
      : t;
  return (
    <ThemeContext.Provider value={theme}>
      <Card style={{ gap: 20, overflow: 'hidden' }}>
        <BackdropArt kind={kind} />
        {children}
      </Card>
    </ThemeContext.Provider>
  );
}

function TimerRing({ progress, time, label, breathing, color }) {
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
          borderWidth: 3,
          borderColor: t.pop,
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
            stroke={color || t.pop}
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
      rows={SOUNDS.map((row) => row.map((s) => ({ value: s.value, label: s.label, a11y: s.value === 'none' ? 'No sound' : `${s.label} sound` })))}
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
  const { openMinute } = useWellbeing();
  const { session } = focus;
  const now = useNow(true);
  const left = Math.max(0, session.breakEndAt - now);
  const over = left === 0;
  const tip = TIPS[Math.max(0, Math.min(TIPS.length - 1, Math.floor((now - session.breakStart) / 60000)))];
  // Takes the timer's place until the break is done or skipped
  return (
    <Card style={{ gap: 16 }}>
      <View style={{ gap: 2 }}>
        <T weight="bold" style={{ textAlign: 'center', color: t.primary }} aria-live="polite">
          Nice work! {session.minutes} minutes of focus.
        </T>
        {session.xp && <T variant="small" style={{ textAlign: 'center' }}>{session.xp}</T>}
      </View>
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
      <Button title="Breathe for a minute" icon="heart-outline" variant="ghost" onPress={() => openMinute('breathe')} />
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
    <Row gap={10} style={{ paddingHorizontal: 4 }}>
      <IconBubble name="time-outline" tone="pop" size={16} box={30} />
      <T variant="muted" style={{ flex: 1 }} aria-live="polite">
        {n ? `Today: ${minutes < 60 ? `${minutes} min` : fmt(minutes)} focused · ${n} session${n === 1 ? '' : 's'}` : 'No sessions yet today.'}
      </T>
    </Row>
  );
}

// People still checking in (anyone quiet for 90 seconds has left). Your own row only counts while
// you're actually in that room, so an old row from a closed app never shows you as still there.
const present = (people, now, mine) => (people || []).filter((p) => (p.me ? mine : now - p.lastSeen < ROOM_STALE_MS));
const phaseText = (c) => `${c.phase === 'focus' ? 'Focus' : 'Break'} · ${Math.max(1, Math.ceil(c.leftMs / 60000))} min left`;

// First-letter bubbles for up to 5 people, then "+n"
function Faces({ people }) {
  const t = useTheme();
  const shown = people.slice(0, 5);
  return (
    <Row gap={4} aria-hidden>
      {shown.map((p, i) => (
        <View
          key={i}
          style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.mint, borderWidth: 1.5, borderColor: t.pop }}
        >
          <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: t.text }}>{p.me ? 'Y' : p.letter}</Text>
        </View>
      ))}
      {people.length > 5 && <T variant="small" weight="semibold">+{people.length - 5}</T>}
    </Row>
  );
}

const JOIN_ERROR = "Couldn't join. Check your connection and try again.";

// The four rooms, all on the same clock, so the phase shows once at the top
function StudyRooms() {
  const t = useTheme();
  const focus = useFocus();
  const overview = useRoomOverview(focus.room?.key);
  const [attempt, setAttempt] = useState(0);
  const offline = useOffline(attempt);
  const now = useNow(true, 5000);
  const [joining, setJoining] = useState(null);
  const [error, setError] = useState(false);
  const c = roomClock(now);

  const join = async (key) => {
    setJoining(key);
    setError(false);
    try {
      await focus.joinRoom(key);
    } catch {
      setError(true);
    }
    setJoining(null);
  };

  let body;
  if (offline) {
    body = (
      <Card style={{ alignItems: 'center', gap: 12 }}>
        <IconBubble name="cloud-offline-outline" />
        <T variant="muted" style={{ textAlign: 'center' }} aria-live="polite">Study rooms need an internet connection.</T>
        <Button title="Try again" icon="refresh" variant="secondary" small onPress={() => setAttempt((n) => n + 1)} />
      </Card>
    );
  } else if (overview === undefined) {
    body = <Skeleton height={300} />;
  } else {
    body = (
      <Card>
        <Row gap={8}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.phase === 'focus' ? t.pop : t.sage }} />
          <T variant="label">Right now: {phaseText(c)}</T>
        </Row>
        {error && <ErrorNote>{JOIN_ERROR}</ErrorNote>}
        {ROOMS.map((r, i) => {
          const people = present(overview[r.key], now, focus.room?.key === r.key);
          const n = people.length;
          const count = n ? `${n} focusing` : 'No one yet';
          return (
            <View key={r.key} style={{ gap: 12 }}>
              <Divider />
              <Row>
                <View style={{ flex: 1, gap: 6 }}>
                  <T weight="bold">
                    {r.name} <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: t.muted }}>· {count}</Text>
                  </T>
                  {n > 0 && <Faces people={people} />}
                </View>
                <Button
                  small
                  variant="secondary"
                  title={joining === r.key ? 'Joining…' : 'Join'}
                  disabled={!!joining}
                  onPress={() => join(r.key)}
                  label={`${r.name}, ${n} ${n === 1 ? 'person' : 'people'} focusing, ${c.phase}, ${Math.max(1, Math.ceil(c.leftMs / 60000))} minutes left, join`}
                />
              </Row>
            </View>
          );
        })}
        <Divider />
        <T variant="small">Only your first name shows, and there's no chat.</T>
      </Card>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title="Study rooms" sub="Focus with other people. Everyone in a room runs on the same clock." />
      {body}
    </View>
  );
}

// Inside a room: the shared ring, who's here, the sound, and a way out
function RoomView() {
  const t = useTheme();
  const focus = useFocus();
  const key = focus.room.key;
  const members = useRoomMembers(key);
  const now = useNow(true);
  const c = roomClock(now);
  const people = present(members, now, true);
  const mins = Math.max(1, Math.ceil(c.leftMs / 60000));
  const label = c.phase === 'focus' ? `Focus, ${minutesText(mins)} left` : `Break, ${minutesText(mins)} until the next focus block`;
  return (
    <BackdropCard>
      <View style={{ gap: 2 }}>
        <T variant="label">Study room</T>
        <T variant="h2" accessibilityRole="header">{roomName(key)}</T>
      </View>
      <TimerRing progress={c.progress} time={clock(c.leftMs)} label={label} breathing={c.phase === 'focus'} />
      <T style={{ textAlign: 'center', marginTop: -4 }} weight="semibold" aria-live="polite">
        {c.phase === 'focus'
          ? 'Phone down, eyes on one thing.'
          : `Break time. The next focus block starts in ${minutesText(mins)}.`}
      </T>
      <Group label={members === undefined ? 'In this room' : `In this room (${people.length})`}>
        {members === undefined ? (
          <Skeleton height={44} />
        ) : (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {people.map((p, i) => (
              <View
                key={`${p.name}-${i}`}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: t.mint, borderWidth: 2, borderColor: p.me ? t.pop : t.mint }}
              >
                <T weight="semibold" style={{ fontSize: 14 }}>{p.me ? 'You' : p.name}</T>
              </View>
            ))}
          </Row>
        )}
      </Group>
      <SoundChips />
      <Button title="Leave room" icon="exit-outline" variant="secondary" onPress={focus.leaveRoom} />
    </BackdropCard>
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
    <BackdropCard>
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
    </BackdropCard>
  );

  // In a study room, the room takes the timer's place until you leave
  if (focus.room) {
    return (
      <Screen>
        <ScreenIntro title={tab.title} desc={tab.desc} />
        <RoomView />
        <TodayRow />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      {session.phase === 'break' ? <BreakCard /> : timer}
      <TodayRow />
      {/* Rooms are for when you're not already in a session of your own */}
      {session.phase === 'idle' && <StudyRooms />}
      <EndSheet visible={ending && active} onClose={() => setEnding(false)} />
    </Screen>
  );
}
