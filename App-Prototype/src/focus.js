// The running focus session lives here, above the tabs, so it keeps going (sound too)
// while you look at other tabs. Time left is worked out from a saved end time, not by
// counting ticks, so it stays right after switching tabs or locking the phone.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { dateKey } from './dates';
import { stoneMessage, useSaveFocusSession } from './data';
import { Toast } from './ui';

const SOUND_FILES = {
  rain: require('../assets/sounds/rain.mp3'),
  forest: require('../assets/sounds/forest.mp3'),
  lofi: require('../assets/sounds/lofi.m4a'),
};
export const BREAK_MS = 5 * 60000;
const MINUTE = 60000;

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
  const players = {
    rain: useAudioPlayer(SOUND_FILES.rain),
    forest: useAudioPlayer(SOUND_FILES.forest),
    lofi: useAudioPlayer(SOUND_FILES.lofi),
  };
  const [length, setLength] = useState(25);
  const [sound, setSoundState] = useState('rain');
  // phase: idle, running, paused or break. endAt while running, leftMs while paused.
  const [session, setSession] = useState({ phase: 'idle' });
  const [toast, setToast] = useState(null);
  const latest = useRef(session);
  latest.current = session;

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
      const result = await save({
        date: dateKey(new Date(s.startedAt)),
        startedAt: s.startedAt,
        plannedMinutes: s.minutes,
        actualMinutes,
        sound: s.sound,
        completed,
      });
      const stone = stoneMessage(result);
      if (stone) setToast(stone);
      else if (!completed) setToast('Session saved.');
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

  // Stop the sound if the app closes this (for example on sign-out)
  useEffect(() => () => Object.values(players).forEach((p) => p.pause()), []); // eslint-disable-line react-hooks/exhaustive-deps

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
      if (session.phase !== 'running') return;
      setSession({ ...session, sound: name });
      if (name === 'none') stopSound();
      else playSound(name);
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
