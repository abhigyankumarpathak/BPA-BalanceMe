// XP and levels in the app: the current level for any screen, the one-time setup for accounts
// made before XP existed, and the level-up sheet. The rules themselves live in convex/options.ts.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { LEVEL_REWARDS, levelInfo, levelStart, streakFrom, todayThree } from '../convex/options';
import { useApp, useTheme } from './state';
import { FONTS } from './themes';
import { Button, Sheet, T } from './ui';
import { LevelStack } from './stack';
import { easeOut, useElapsed, useReduceMotion } from './motion';
import { todayKey } from './dates';

// Level, name, XP and what's next: { xp, level, levelName, levelXp, nextXp, nextName, todayXp }.
// undefined while a signed-in account is loading (or being set up for the first time).
export function useProgress() {
  const { live, isDemo, demo } = useApp();
  const today = todayKey();
  const remote = useQuery(api.progress.summary, live ? { today } : 'skip');
  if (isDemo) {
    const events = demo.progress.events.filter((e) => e.source !== 'carryOver');
    const todays = events.filter((e) => e.date === today);
    const { streak, restLeft } = streakFrom([...new Set(events.map((e) => e.date))], today);
    return {
      ...levelInfo(demo.progress.xp),
      todayXp: todays.reduce((sum, e) => sum + e.xp, 0),
      three: todayThree(todays.map((e) => e.source)),
      streak,
      restLeft,
      longestStreak: streak,
      welcomeBack: false,
    };
  }
  const empty = { ...levelInfo(0), todayXp: 0, three: todayThree([]), streak: 0, restLeft: 2, welcomeBack: false };
  if (!live) return empty;
  if (remote === undefined || remote?.needsSetup) return undefined;
  return remote || empty;
}

// Earned badges, newest first: [{ key, earnedAt }]. undefined while loading.
export function useBadges() {
  const { live, isDemo, demo } = useApp();
  const remote = useQuery(api.progress.badges, live ? {} : 'skip');
  if (isDemo) return [...demo.progress.badges].sort((a, b) => b.earnedAt - a.earnedAt);
  if (!live) return [];
  return remote === undefined ? undefined : remote || [];
}

// "Show XP and levels" in Profile. Off hides XP numbers, the avatar ring and level-up sheets.
export function useShowXp() {
  const { settings } = useApp();
  return settings?.showXp !== false;
}

// Share of the way from this level to the next, 0 to 1
export const levelProgress = (p) => (p ? Math.max(0, Math.min(1, (p.xp - p.levelXp) / (p.nextXp - p.levelXp))) : 0);

// "+15 XP", or null when nothing was earned or XP is turned off
export const rewardMessage = (reward, showXp = true) => (showXp && reward?.xp > 0 ? `+${reward.xp} XP` : null);

const RewardContext = createContext({ celebrate: () => {}, showsLevelUp: () => false, levelUp: null, close: () => {}, screen: null, openScreen: () => {}, closeScreen: () => {} });

// Opens and closes the Progress screen (badges and rewards)
export const useProgressScreen = () => {
  const { screen, openScreen, closeScreen } = useContext(RewardContext);
  return { open: screen === 'progress', show: () => openScreen('progress'), hide: closeScreen };
};

// The same for the Friends screen
export const useFriendsScreen = () => {
  const { screen, openScreen, closeScreen } = useContext(RewardContext);
  return { open: screen === 'friends', show: () => openScreen('friends'), hide: closeScreen };
};

// Called by the save hooks after every action with what it earned
export const useCelebrate = () => useContext(RewardContext).celebrate;

// Toast text with the XP line under it. When the action reached a new level, the level-up sheet
// takes over and the toast is skipped, so the two never cover each other.
export function useRewardText() {
  const showXp = useShowXp();
  const { showsLevelUp } = useContext(RewardContext);
  return (text, reward) => {
    if (showsLevelUp(reward)) return null;
    // Finishing Today's three gets its own message (with the day bonus in the XP line)
    if (reward?.balanced) text = 'Day balanced. Nice work today.';
    // New badges come first: "New badge: Touched grass"
    if (reward?.badges?.length) text = `New badge${reward.badges.length > 1 ? 's' : ''}: ${reward.badges.join(', ')}`;
    const line = rewardMessage(reward, showXp);
    if (!line) return text || null;
    return text ? `${text}\n${line}` : line;
  };
}

const fmtXp = (n) => n.toLocaleString('en-US');

// Ten small dots that drift up and fade behind the new stone
function Sparkles({ runKey }) {
  const t = useTheme();
  const elapsed = useElapsed(runKey, 900);
  const p = easeOut(elapsed / 900);
  const colors = [t.sage, t.peach, t.pop];
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {Array.from({ length: 10 }, (_, i) => {
        const x = 50 + Math.sin(i * 2.4) * 42;
        const size = 6 + (i % 3) * 2;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: `${x}%`,
              bottom: 10 + (i % 4) * 8 + p * (50 + (i % 5) * 10),
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors[i % 3],
              opacity: elapsed >= 900 ? 0 : 1 - p,
            }}
          />
        );
      })}
    </View>
  );
}

function LevelUpSheet({ reward, onClose }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const level = reward?.level ?? 1;
  const top = level >= 10;
  const extra = LEVEL_REWARDS[level];
  return (
    <Sheet visible={!!reward} title={`Level ${level}`} onClose={onClose}>
      <View aria-live="polite" style={{ gap: 12 }}>
        <View style={{ alignItems: 'center', justifyContent: 'flex-end', paddingTop: 24 }}>
          {reward && <LevelStack level={level} k={0.7} showNext={false} dropOnMount />}
          {reward && !reduce && <Sparkles runKey={reward.xpTotal} />}
        </View>
        <Text accessibilityRole="header" style={{ fontFamily: FONTS.head, fontSize: 28, lineHeight: 34, color: t.text, textAlign: 'center' }}>
          {reward?.levelName}
        </Text>
        <T style={{ textAlign: 'center' }}>
          {top
            ? 'Your stack is complete and the sun is up. Less screen. More you.'
            : `You've earned ${fmtXp(levelStart(level))} XP by showing up for yourself.`}
        </T>
        {extra && (
          <T variant="muted" style={{ textAlign: 'center' }}>
            New for you: <Text style={{ fontFamily: FONTS.bold }}>{extra}</Text>
          </T>
        )}
      </View>
      <Button title="Nice" onPress={onClose} />
    </Sheet>
  );
}

// Shown once after 3 or more days away. Never mentions the streak or missed days.
function WelcomeBack() {
  const { user } = useApp();
  const progress = useProgress();
  const markWelcomed = useMutation(api.progress.markWelcomed);
  const [closed, setClosed] = useState(false);
  const close = () => {
    setClosed(true);
    markWelcomed({ today: todayKey() }).catch(() => {});
  };
  return (
    <Sheet visible={!!progress?.welcomeBack && !closed} title={`Welcome back, ${user?.name || 'friend'}`} onClose={close}>
      <T>Good to see you. Your stack and XP are right where you left them.</T>
      <Button title="Let's go" onPress={close} />
    </Sheet>
  );
}

// Shows the level-up and welcome back sheets. Goes inside the PortalHost.
export function LevelUpHost() {
  const { levelUp, close } = useContext(RewardContext);
  return (
    <>
      <LevelUpSheet reward={levelUp} onClose={close} />
      {!levelUp && <WelcomeBack />}
    </>
  );
}

// Wraps the main app (outside the PortalHost, so sheets and full-screen panels can use it too):
// runs the one-time XP setup for older accounts and keeps track of level-ups
export function ProgressProvider({ children }) {
  const { live } = useApp();
  const showXp = useShowXp();
  const today = todayKey();
  const summary = useQuery(api.progress.summary, live ? { today } : 'skip');
  const setup = useMutation(api.progress.setup);
  const started = useRef(false);
  const [levelUp, setLevelUp] = useState(null);
  const [screen, setScreen] = useState(null);
  const showXpRef = useRef(showXp);
  showXpRef.current = showXp;

  useEffect(() => {
    if (!summary?.needsSetup || started.current) return;
    started.current = true;
    setup({ today }).catch(() => {
      started.current = false;
    });
  }, [summary, setup, today]);

  const actions = useMemo(
    () => ({
      showsLevelUp: (reward) => !!reward?.levelUp && showXpRef.current,
      celebrate: (reward) => {
        if (reward?.levelUp && showXpRef.current) setLevelUp(reward);
      },
      close: () => setLevelUp(null),
      openScreen: (name) => setScreen(name),
      closeScreen: () => setScreen(null),
    }),
    [],
  );
  const value = useMemo(() => ({ ...actions, levelUp, screen }), [actions, levelUp, screen]);

  return <RewardContext.Provider value={value}>{children}</RewardContext.Provider>;
}
