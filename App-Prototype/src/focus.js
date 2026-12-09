// The running focus session lives here, above the tabs, so it keeps going (sound too)
// while you look at other tabs. Time left is worked out from a saved end time, not by
// counting ticks, so it stays right after switching tabs or locking the phone.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useMutation } from 'convex/react';
import { api } from '../convex/_generated/api';
import { ROOM_BREAK_MINUTES, ROOM_FOCUS_MINUTES } from '../convex/options';
import { dateKey } from './dates';
import { useRoomActions, useSaveFocusSession } from './data';
import { rewardMessage, useRewardText, useShowXp } from './progress';
import { useApp } from './state';
import { Toast } from './ui';

const SOUND_FILES = {
  rain: require('../assets/sounds/rain.mp3'),
  forest: require('../assets/sounds/forest.mp3'),
  lofi: require('../assets/sounds/lofi.m4a'),
  waves: require('../assets/sounds/waves.m4a'),
  fireplace: require('../assets/sounds/fireplace.m4a'),
  piano: require('../assets/sounds/piano.m4a'),
};
export const BREAK_MS = 5 * 60000;
const MINUTE = 60000;
// Minutes of a room's focus block you need to be there for to count it as a finished session
const ROOM_MIN_FINISH = 10;

export const ROOMS = [
  { key: 'homework', name: 'Homework hour' },
  { key: 'reading', name: 'Quiet reading' },
  { key: 'essay', name: 'Essay grind' },
  { key: 'exam', name: 'Exam prep' },
];
export const roomName = (key) => ROOMS.find((r) => r.key === key)?.name;

// The shared study room clock: 25 minutes of focus, then a 5-minute break, starting on the hour
// and the half hour. Every phone works it out from its own clock, so no server timer is needed.
export function roomClock(now = Date.now()) {
  const start = new Date(now);
  start.setMinutes(start.getMinutes() < 30 ? 0 : 30, 0, 0);
  const blockStart = start.getTime();
  const focusEnd = blockStart + ROOM_FOCUS_MINUTES * MINUTE;
  const nextStart = focusEnd + ROOM_BREAK_MINUTES * MINUTE;
  const focus = now < focusEnd;
  const endsAt = focus ? focusEnd : nextStart;
  const phaseMs = (focus ? ROOM_FOCUS_MINUTES : ROOM_BREAK_MINUTES) * MINUTE;
  return { phase: focus ? 'focus' : 'break', blockStart, focusEnd, endsAt, leftMs: endsAt - now, progress: 1 - (endsAt - now) / phaseMs };
}

const FocusContext = createContext(null);
export const useFocus = () => useContext(FocusContext);

// Re-renders every `ms` while `on` is true, and returns the current time
export function useNow(on, ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [on, ms]);
  return now;
}

// 18:42
export const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function FocusProvider({ children }) {
  const save = useSaveFocusSession();
  const rewardText = useRewardText();
  const showXp = useShowXp();
  const { live } = useApp();
  const roomActions = useRoomActions();
  const heartbeatRemote = useMutation(api.rooms.heartbeat);
  const leaveRemote = useMutation(api.rooms.leave);
  const players = {
    rain: useAudioPlayer(SOUND_FILES.rain),
    forest: useAudioPlayer(SOUND_FILES.forest),
    lofi: useAudioPlayer(SOUND_FILES.lofi),
    waves: useAudioPlayer(SOUND_FILES.waves),
    fireplace: useAudioPlayer(SOUND_FILES.fireplace),
    piano: useAudioPlayer(SOUND_FILES.piano),
  };
  const [length, setLength] = useState(25);
  const [sound, setSoundState] = useState('rain');
  // phase: idle, running, paused or break. endAt while running, leftMs while paused.
  const [session, setSession] = useState({ phase: 'idle' });
  const [toast, setToast] = useState(null);
  const latest = useRef(session);
  latest.current = session;
  // The study room you're in: { id, key, mine, joinedAt }, or null. key is its name ('essay').
  const [room, setRoom] = useState(null);
  const roomRef = useRef(room);
  roomRef.current = room;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const [, setRoomTick] = useState(0);

  useEffect(() => {
    Object.values(players).forEach((p) => (p.loop = true));
    // Play even with the phone's silent switch on (the sounds are the point of the session)
    if (Platform.OS !== 'web') setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSound = () =>
    Object.values(players).forEach((p) => {
      p.pause();
      p.seekTo(0).catch(() => {});
    });
  const playSound = (name) => {
    Object.entries(players).forEach(([key, p]) => key !== name && p.pause());
    if (players[name]) players[name].play();
  };

  const record = async (s, actualMinutes, completed) => {
    try {
      const row = {
        date: dateKey(new Date(s.startedAt)),
        startedAt: s.startedAt,
        plannedMinutes: s.minutes,
        actualMinutes,
        sound: s.sound,
        completed,
      };
      if (s.roomKey) row.roomKey = s.roomKey;
      const reward = await save(row, s.withFriend);
      const mins = `${actualMinutes} minute${actualMinutes === 1 ? '' : 's'}`;
      if (s.roomKey && completed) setToast(rewardText(`Nice work! ${mins} of focus. Time for a break.`, reward));
      else if (!completed) setToast(rewardText('Session saved.', reward));
      // A solo session that ran to the end has the break card, which shows the XP quietly
      else setSession((now) => (now.phase === 'break' && now.breakStart === s.endAt ? { ...now, xp: rewardMessage(reward, showXp) } : now));
    } catch {
      setToast({ text: "Couldn't save this session. Check your connection.", tone: 'error' });
    }
  };

  const start = () => {
    const now = Date.now();
    setSession({ phase: 'running', minutes: length, sound, startedAt: now, endAt: now + length * MINUTE });
    if (sound !== 'none') playSound(sound);
  };

  const finish = () => {
    const s = latest.current;
    if (s.phase !== 'running') return;
    stopSound();
    setSession({ phase: 'break', minutes: s.minutes, breakStart: s.endAt, breakEndAt: s.endAt + BREAK_MS });
    record(s, s.minutes, true);
  };

  // Finish on time, and catch up when the app comes back from the background
  useEffect(() => {
    if (session.phase !== 'running') return undefined;
    const id = setTimeout(finish, Math.max(0, session.endAt - Date.now()));
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= latest.current.endAt) finish();
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.phase, session.endAt]);

  // Saves the part of a room's focus block you were there for (a minute or more).
  // Staying until the block ends counts as finishing it, as long as you were there for at least
  // 10 minutes of it. Shorter stays are saved like a session ended early.
  const saveRoomBlock = (r, c, until, completed) => {
    const from = Math.max(r.joinedAt, c.blockStart);
    const mins = Math.min(ROOM_FOCUS_MINUTES, Math.round((until - from) / MINUTE));
    const finished = completed && mins >= ROOM_MIN_FINISH;
    if (mins >= 1) record({ startedAt: from, minutes: ROOM_FOCUS_MINUTES, sound: soundRef.current, roomKey: r.key, withFriend: !r.mine }, mins, finished);
  };

  // At each switch between focus and break: save the block that just ended, and start or stop the sound
  useEffect(() => {
    if (!room) return undefined;
    let id;
    const schedule = () => {
      const c = roomClock();
      id = setTimeout(() => {
        const r = roomRef.current;
        if (!r) return;
        if (c.phase === 'focus') {
          stopSound();
          saveRoomBlock(r, c, c.focusEnd, true);
        } else if (soundRef.current !== 'none') playSound(soundRef.current);
        setRoomTick((n) => n + 1);
        schedule();
      }, Math.max(0, c.endsAt - Date.now()) + 50);
    };
    schedule();
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  const exitRoom = () => {
    const r = roomRef.current;
    if (!r) return;
    const c = roomClock();
    if (c.phase === 'focus') saveRoomBlock(r, c, Date.now(), false);
    stopSound();
    roomRef.current = null;
    setRoom(null);
  };

  // Tell the backend you're still in the room every 30 seconds. If it dropped you (say, after a
  // while offline), join again, or come out if the room is over.
  useEffect(() => {
    if (!room || !live) return undefined;
    const beat = () =>
      heartbeatRemote()
        .then(async (still) => {
          const r = roomRef.current;
          if (still || !r) return;
          const { result } = await roomActions.join(r.id);
          if (result !== 'ended' || roomRef.current?.id !== r.id) return;
          exitRoom();
          setToast('That room ended.');
        })
        .catch(() => {});
    beat();
    const id = setInterval(beat, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, live]);

  // The room only lives in memory, so after a reload or a closed app you're not in one anymore.
  // Clear any row the backend still has for you, so nobody (you included) sees you in a room.
  useEffect(() => {
    if (live && !roomRef.current) leaveRemote().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  // Stop the sound if the app closes this (for example on sign-out), and leave any room
  useEffect(
    () => () => {
      Object.values(players).forEach((p) => p.pause());
      if (roomRef.current) leaveRemote().catch(() => {});
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const enterRoom = (r) => {
    setRoom({ ...r, joinedAt: Date.now() });
    if (roomClock().phase === 'focus' && soundRef.current !== 'none') playSound(soundRef.current);
  };

  const elapsedMs = (s, now = Date.now()) => {
    if (s.phase === 'running') return s.minutes * MINUTE - Math.max(0, s.endAt - now);
    if (s.phase === 'paused') return s.minutes * MINUTE - s.leftMs;
    return 0;
  };

  const value = {
    length,
    setLength,
    sound,
    session,
    leftMs: (now = Date.now()) =>
      session.phase === 'running' ? Math.max(0, session.endAt - now) : session.phase === 'paused' ? session.leftMs : length * MINUTE,
    elapsedMs: (now) => elapsedMs(session, now),
    setSound: (name) => {
      setSoundState(name);
      const inRoomFocus = room && roomClock().phase === 'focus';
      if (session.phase !== 'running' && !inRoomFocus) return;
      if (session.phase === 'running') setSession({ ...session, sound: name });
      if (name === 'none') stopSound();
      else playSound(name);
    },
    room,
    // Joins a friend's study room. Returns false if it already ended, and throws when offline.
    joinRoom: async ({ id, name, mine = false }) => {
      const { result } = await roomActions.join(id);
      if (result === 'ended') return false;
      enterRoom({ id, key: name, mine });
      return true;
    },
    // Starts your own room and goes in
    startRoom: async (name, invite) => {
      const { roomId } = await roomActions.start(name, invite);
      enterRoom({ id: roomId, key: name, mine: true });
    },
    leaveRoom: () => {
      exitRoom();
      if (live) leaveRemote().catch(() => {});
    },
    start,
    pause: () => {
      if (session.phase !== 'running') return;
      setSession({ ...session, phase: 'paused', leftMs: Math.max(0, session.endAt - Date.now()) });
      Object.values(players).forEach((p) => p.pause());
    },
    resume: () => {
      if (session.phase !== 'paused') return;
      setSession({ ...session, phase: 'running', sound, endAt: Date.now() + session.leftMs });
      if (sound !== 'none') playSound(sound);
    },
    // Ends early. Sessions under a minute aren't saved.
    end: () => {
      const s = latest.current;
      const ms = elapsedMs(s);
      stopSound();
      setSession({ phase: 'idle' });
      if (ms >= MINUTE) record(s, Math.min(s.minutes, Math.round(ms / MINUTE)), false);
    },
    // Back to the timer from the break
    reset: () => setSession({ phase: 'idle' }),
  };

  return (
    <FocusContext.Provider value={value}>
      {children}
      <Toast message={toast?.text ?? toast} tone={toast?.tone} onDone={() => setToast(null)} />
    </FocusContext.Provider>
  );
}
