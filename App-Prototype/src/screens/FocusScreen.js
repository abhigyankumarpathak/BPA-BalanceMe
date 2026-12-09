// Focus Mode: a timer ring with a calm sound (rain, waves, forest, lo-fi, fireplace or piano), then a short break
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { FOCUS_LENGTHS, ROOM_BACKDROPS, ROOM_STALE_MS, styleLevel } from '../../convex/options';
import { ThemeContext, useApp, useOffline, useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Chip, ChipRow, Divider, ErrorNote, Group, IconBubble, Loading, QuietRow, Row, Screen, ScreenIntro, SectionHeader, Segmented, Sheet, Skeleton, T, TextButton } from '../ui';
import { useReduceMotion } from '../motion';
import { todayKey } from '../dates';
import { useFocusSessions, useFriends, useInvites, useRoom, useRoomActions, useRooms } from '../data';
import { fmt } from '../mockData';
import { BREAK_MS, clock, roomClock, roomName, ROOMS, useFocus, useNow } from '../focus';
import { useWellbeing } from '../wellbeing';
import { useFriendsScreen, useProgress } from '../progress';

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
const minsLeft = (c) => Math.max(1, Math.ceil(c.leftMs / 60000));
const phaseText = (c) => `${c.phase === 'focus' ? 'Focus' : 'Break'} · ${minsLeft(c)} min left`;

// First-letter bubbles for up to 5 people, then "+n"
function Faces({ people }) {
  const t = useTheme();
  return (
    <Row gap={4} aria-hidden>
      {people.slice(0, 5).map((p, i) => (
        <View
          key={i}
          style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.mint, borderWidth: 1.5, borderColor: t.pop }}
        >
          <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: t.text }}>{p.name.charAt(0).toUpperCase()}</Text>
        </View>
      ))}
      {people.length > 5 && <T variant="small" weight="semibold">+{people.length - 5}</T>}
    </Row>
  );
}

const JOIN_ERROR = "Couldn't join. Check your connection and try again.";
const ROOM_PREVIEW = 3;

// Friends to invite, as chips. Anyone in `invited` already got one for this room.
function FriendChips({ friends, picked, onToggle, invited = [] }) {
  return (
    <ChipRow>
      {friends.map((f) => {
        const done = invited.includes(f.id);
        return (
          <Chip
            key={f.id}
            label={done ? `${f.name} · Invited` : f.name}
            icon={picked.includes(f.id) ? 'checkmark' : undefined}
            selected={picked.includes(f.id)}
            disabled={done}
            onPress={() => onToggle(f.id)}
          />
        );
      })}
    </ChipRow>
  );
}
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function StartRoomSheet({ visible, onClose, friends }) {
  const focus = useFocus();
  const [name, setName] = useState(ROOMS[0].key);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const start = async () => {
    setBusy(true);
    setError(false);
    try {
      await focus.startRoom(name, picked);
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <Sheet visible={visible} title="Start a room" onClose={onClose}>
      <Group label="Pick a name">
        {ROOMS.map((r) => (
          <Chip key={r.key} block label={r.name} selected={name === r.key} onPress={() => setName(r.key)} />
        ))}
      </Group>
      <Group label="Invite friends (optional)" hint="All your friends can see your room. Invites just give them a heads-up.">
        <FriendChips friends={friends} picked={picked} onToggle={(id) => setPicked(toggle(picked, id))} />
      </Group>
      {error && <ErrorNote>Couldn't start it. Check your connection and try again.</ErrorNote>}
      <Button title={busy ? 'Starting…' : 'Start room'} disabled={busy} onPress={start} />
      <Button title="Cancel" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

// A friend asked you to join their room
function InviteCard({ invite, onJoin, onDismiss, joining }) {
  const t = useTheme();
  return (
    <Card style={{ overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: t.pop }} />
      <T aria-live="polite">
        <Text style={{ fontFamily: FONTS.bold }}>{invite.from}</Text> invited you to {roomName(invite.name)}.
      </T>
      <Row gap={8}>
        <Button title={joining ? 'Joining…' : 'Join'} small disabled={joining} label={`Join ${invite.from}'s room`} onPress={onJoin} />
        <Button title="Not now" variant="ghost" small label={`Not now, ${invite.from}`} onPress={onDismiss} />
      </Row>
    </Card>
  );
}

// Your friends' rooms, all on the same clock, so the phase shows once at the top
function StudyRooms() {
  const t = useTheme();
  const focus = useFocus();
  const openFriends = useFriendsScreen().show;
  const friends = useFriends();
  const rooms = useRooms();
  const actions = useRoomActions();
  const [attempt, setAttempt] = useState(0);
  const offline = useOffline(attempt);
  const now = useNow(true, 5000);
  const invites = useInvites(now);
  const [joining, setJoining] = useState(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const [all, setAll] = useState(false);
  const c = roomClock(now);

  const join = async (room) => {
    setJoining(room.id);
    setError(null);
    try {
      if (!(await focus.joinRoom(room))) setError('That room just ended. Start your own?');
    } catch {
      setError(JOIN_ERROR);
    }
    setJoining(null);
  };
  const dismiss = (invite) => {
    setError(null);
    actions.dismiss(invite.id).catch(() => setError("Couldn't save. Check your connection and try again."));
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
  } else if (rooms === undefined || friends === undefined) {
    body = <Skeleton height={200} />;
  } else if (!friends.list.length) {
    body = (
      <Card style={{ alignItems: 'center' }}>
        <IconBubble name="people-outline" tone="pop" size={24} box={52} />
        <T weight="bold" style={{ textAlign: 'center' }}>Study rooms are just for you and your friends.</T>
        <T variant="muted" style={{ textAlign: 'center' }}>Add a friend to start one together.</T>
        <Button title="Add a friend" onPress={openFriends} style={{ alignSelf: 'stretch' }} />
        {friends.code && <T variant="small">Your friend code: {`${friends.code.slice(0, 3)} ${friends.code.slice(3)}`}</T>}
      </Card>
    );
  } else {
    const open = rooms.map((r) => ({ ...r, people: present(r.people, now, false) })).filter((r) => r.people.length);
    const shown = all ? open : open.slice(0, ROOM_PREVIEW);
    body = (
      <>
        {error && <ErrorNote>{error}</ErrorNote>}
        {invites.map((i) => (
          <InviteCard key={i.id} invite={i} joining={joining === i.roomId} onJoin={() => join({ id: i.roomId, name: i.name })} onDismiss={() => dismiss(i)} />
        ))}
        <Card>
          <Row gap={8}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.phase === 'focus' ? t.pop : t.sage }} />
            <T variant="label">Right now: {phaseText(c)}</T>
          </Row>
          {!open.length && <T variant="muted">None of your friends are in a room right now.</T>}
          {shown.map((r) => {
            const n = r.people.length;
            const whose = r.mine ? 'Your room' : `${r.host}'s room`;
            return (
              <View key={r.id} style={{ gap: 12 }}>
                <Divider />
                <Row>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View>
                      <T weight="bold">{roomName(r.name)}</T>
                      <T variant="small">{whose} · {n} here</T>
                    </View>
                    <Faces people={r.people} />
                  </View>
                  <Button
                    small
                    variant="secondary"
                    title={joining === r.id ? 'Joining…' : 'Join'}
                    disabled={!!joining}
                    onPress={() => join(r)}
                    label={`${roomName(r.name)}, ${whose}, ${n} ${n === 1 ? 'person' : 'people'} here, ${c.phase}, ${minutesText(minsLeft(c))} left, join`}
                  />
                </Row>
              </View>
            );
          })}
          {open.length > ROOM_PREVIEW && <TextButton title={all ? 'Show less' : 'See all'} expanded={all} onPress={() => setAll(!all)} />}
          <Button title="Start a room" icon="add" variant="secondary" onPress={() => setStarting(true)} />
        </Card>
        <StartRoomSheet visible={starting} onClose={() => setStarting(false)} friends={friends.list} />
      </>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title="Study rooms" sub="Focus with your friends on the same clock." />
      {body}
    </View>
  );
}

function InviteSheet({ visible, onClose, roomId, invited }) {
  const friends = useFriends();
  const actions = useRoomActions();
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState(false);
  const send = async () => {
    setError(false);
    try {
      await actions.invite(roomId, picked);
      setPicked([]);
      onClose();
    } catch {
      setError(true);
    }
  };
  return (
    <Sheet visible={visible} title="Invite friends" onClose={onClose}>
      {friends?.list.length ? (
        <FriendChips friends={friends.list} picked={picked} invited={invited} onToggle={(id) => setPicked(toggle(picked, id))} />
      ) : (
        <T variant="muted">No friends here yet. Add some from your profile.</T>
      )}
      {error && <ErrorNote>Couldn't send it. Check your connection and try again.</ErrorNote>}
      <Button title={picked.length > 1 ? 'Send invites' : 'Send invite'} disabled={!picked.length} onPress={send} />
      <Button title="Cancel" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

// Inside a room: the shared ring, who's here, the sound, and a way out
function RoomView() {
  const t = useTheme();
  const focus = useFocus();
  const { id, key, mine } = focus.room;
  const room = useRoom(id);
  const [inviting, setInviting] = useState(false);
  const now = useNow(true);
  const c = roomClock(now);
  const people = present(room?.people, now, true);
  const mins = minsLeft(c);
  const label = c.phase === 'focus' ? `Focus, ${minutesText(mins)} left` : `Break, ${minutesText(mins)} until the next focus block`;
  return (
    <>
      <BackdropCard>
        <View style={{ gap: 2 }}>
          <T variant="label">Study room</T>
          <T variant="h2" accessibilityRole="header">{roomName(key)}</T>
          <T variant="small">{mine ? 'Your room' : room ? `Started by ${room.host}` : ' '}</T>
        </View>
        <TimerRing progress={c.progress} time={clock(c.leftMs)} label={label} breathing={c.phase === 'focus'} />
        <T style={{ textAlign: 'center', marginTop: -4 }} weight="semibold" aria-live="polite">
          {c.phase === 'focus'
            ? 'Phone down, eyes on one thing.'
            : `Break time. The next focus block starts in ${minutesText(mins)}.`}
        </T>
        <Group label={room ? `In this room (${people.length})` : 'In this room'}>
          {!room ? (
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
        <Row gap={10}>
          {mine && <Button style={{ flex: 1 }} title="Invite" icon="person-add-outline" label="Invite friends" variant="secondary" onPress={() => setInviting(true)} />}
          <Button style={{ flex: 1 }} title="Leave" icon="exit-outline" label="Leave room" variant={mine ? 'ghost' : 'secondary'} onPress={focus.leaveRoom} />
        </Row>
        <T variant="small">{mine ? 'Only your friends can join.' : room ? `Only ${room.host}'s friends can join.` : ' '} No chat, just the clock.</T>
      </BackdropCard>
      {mine && <InviteSheet visible={inviting} onClose={() => setInviting(false)} roomId={id} invited={room?.invited} />}
    </>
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
  const leftMins = Math.ceil(left / 60000);
  // Read out once a minute, not every second
  const label = active ? `${minutesText(leftMins)} left${session.phase === 'paused' ? ', paused' : ''}` : `${focus.length} minute session`;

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
