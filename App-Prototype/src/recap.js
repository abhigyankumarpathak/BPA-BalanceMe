// Weekly recap on the Reflection tab: the week's screen time with moods, three numbers and a
// short summary, plus a card to screenshot and share. Moods and notes never go on the share card.
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { isOverPlan, MAX_HELPERS, RECAP_STYLE_LEVEL, RECAP_STYLES, WEEKLY_HELPERS } from '../convex/options';
import { useApp, useTheme } from './state';
import { BRAND, FONTS, tint } from './themes';
import { Button, Card, Chip, ChipRow, Divider, ErrorNote, ErrorText, focusRing, Header, HeaderButton, Icon, IconBubble, PlanLegend, Portal, Row, Segmented, Skeleton, T, TextButton, trapTab, Wordmark } from './ui';
import { easeOut, useElapsed } from './motion';
import { addDays, dayShort, fromKey, sevenDays, weekStart } from './dates';
import { useRecapWeek, useSaveWeeklyAnswer, useWeeklyAnswer } from './data';
import { rewardMessage, useProgress, useShowXp } from './progress';
import { LevelStack } from './stack';
import { fmt, MOODS } from './mockData';

const STYLE_NAMES = { stones: 'Stones', waves: 'Waves', sunrise: 'Sunrise', dots: 'Dots' };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const byDate = (rows) => Object.fromEntries(rows.map((r) => [r.date, r]));

// "Dec 7 to Dec 13"
const rangeText = (from, to) => {
  const f = (key) => fromKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${f(from)} to ${f(to)}`;
};

// Everything the card and the share card say about one week
function summarize(week, plan, which) {
  const moods = byDate(week.moods);
  const under = week.logs.filter((l) => !isOverPlan(l.minutes, plan));
  const over = week.logs.filter((l) => isOverPlan(l.minutes, plan));
  const avg = (logs) => {
    const values = logs.map((l) => moods[l.date]?.mood).filter(Boolean);
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  };
  const sentences = [];
  if (week.logs.length) {
    sentences.push(`You stayed at or under your plan on ${under.length} of ${plural(week.logs.length, 'logged day', 'logged days')}.`);
  } else {
    sentences.push(
      which === 'this'
        ? 'Log your screen time a few days this week and your recap will fill in.'
        : "You didn't log any screen time last week.",
    );
  }
  const underMood = avg(under);
  const overMood = avg(over);
  if (underMood !== null && overMood !== null) {
    sentences.push(
      underMood - overMood >= 0.5
        ? 'Your moods were a little better on lower screen time days.'
        : `Your mood stayed pretty steady ${which === 'this' ? 'this' : 'last'} week.`,
    );
  }
  const wins = plural(week.wins, 'offline win', 'offline wins');
  if (week.focusMinutes > 0) {
    sentences.push(week.wins ? `You focused for ${fmt(week.focusMinutes)} and logged ${wins}.` : `You focused for ${fmt(week.focusMinutes)}.`);
  } else {
    if (week.wins) sentences.push(`You logged ${wins}.`);
    sentences.push(`Try one focus session ${which === 'this' ? 'this' : 'next'} week. Even 15 minutes counts.`);
  }
  const empty = !week.logs.length && !week.moods.length && !week.focusMinutes && !week.wins && !week.checkins;
  return { under: under.length, logged: week.logs.length, sentences, empty };
}

// Seven bars, Monday to Sunday, against the dashed plan line, with that day's mood above each bar
function RecapChart({ days, week, plan, today, runKey, label }) {
  const t = useTheme();
  const height = 90;
  // Moods sit in one even row above the bars, clear of the plan line
  const moodRow = 30;
  const logs = byDate(week.logs);
  const moods = byDate(week.moods);
  // Scaled to the week (and the plan), so the bars fill the chart
  const max = Math.max(plan, ...week.logs.map((l) => l.minutes)) * 1.15;
  const planY = height - (plan / max) * height;
  const elapsed = useElapsed(runKey, 400 + 6 * 40);
  return (
    <View role="img" aria-label={label} style={{ marginHorizontal: -4 }}>
      <Row gap={0} style={{ alignItems: 'flex-end' }}>
        {days.map((d, i) => {
          const log = logs[d];
          const mood = moods[d] && MOODS.find((m) => m.value === moods[d].mood);
          const over = log && isOverPlan(log.minutes, plan);
          const h = log ? Math.max(4, (log.minutes / max) * height * easeOut((elapsed - i * 40) / 400)) : 0;
          return (
            <View key={d} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ height: moodRow, justifyContent: 'flex-start' }}>
                {mood && <Text style={{ fontSize: 16, lineHeight: 20 }}>{mood.emoji}</Text>}
              </View>
              <View style={{ height, width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                {log ? (
                  <View
                    style={{
                      width: 22,
                      height: h,
                      borderTopLeftRadius: 8,
                      borderTopRightRadius: 8,
                      borderBottomLeftRadius: 3,
                      borderBottomRightRadius: 3,
                      backgroundColor: over ? t.sage : t.primary,
                      borderWidth: over ? 2 : 0,
                      borderColor: t.primary,
                    }}
                  />
                ) : d <= today ? (
                  <View style={{ width: 22, height: 10, borderRadius: 4, borderWidth: 1.5, borderColor: t.muted }} />
                ) : null}
              </View>
              <Text style={{ marginTop: 6, fontSize: 13, fontFamily: d === today ? FONTS.heavy : FONTS.semibold, color: d === today ? t.text : t.muted }}>
                {d === today ? 'Today' : dayShort(d)}
              </Text>
            </View>
          );
        })}
      </Row>
      <View pointerEvents="none" style={{ position: 'absolute', left: 4, right: 4, top: moodRow + planY - 1, height: 2 }}>
        <Svg width="100%" height={2}>
          <Line x1="0" y1="1" x2="100%" y2="1" stroke={t.text} strokeWidth={2} strokeDasharray="6 5" />
        </Svg>
      </View>
    </View>
  );
}

// One of the three numbers. They fade and rise in one after another.
function Tile({ icon, value, label, index, elapsed }) {
  const t = useTheme();
  const p = easeOut((elapsed - index * 60) / 300);
  return (
    <View style={{ flex: 1, gap: 4, padding: 10, borderRadius: 14, backgroundColor: t.mint, opacity: p, transform: [{ translateY: (1 - p) * 8 }] }}>
      <Row gap={6}>
        <IconBubble name={icon} size={14} box={26} tone="pop" />
        <T variant="h2">{value}</T>
      </Row>
      <T variant="small">{label}</T>
    </View>
  );
}

// "What helped most this week?" Pick 1 or 2. It earns XP once a week and can be changed later.
function WeeklyQuestion({ from, which }) {
  const answer = useWeeklyAnswer(from);
  const save = useSaveWeeklyAnswer();
  const showXp = useShowXp();
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [xp, setXp] = useState(null);
  if (answer === undefined) return <Skeleton height={60} />;

  if (answer.length && !editing)
    return (
      <View>
        <Row>
          <T style={{ flex: 1 }} aria-live="polite">You said: {answer.join(', ')}.</T>
          <TextButton
            title="Change"
            label="Change what helped"
            onPress={() => {
              setPicked(answer);
              setXp(null);
              setEditing(true);
            }}
          />
        </Row>
        {xp && <T variant="small">{xp}</T>}
      </View>
    );

  const toggle = (h) => {
    if (picked.includes(h)) setPicked(picked.filter((x) => x !== h));
    else if (picked.length < MAX_HELPERS) setPicked([...picked, h]);
  };
  const submit = async () => {
    setBusy(true);
    setError(false);
    try {
      setXp(rewardMessage(await save(from, picked), showXp));
      setEditing(false);
    } catch {
      setError(true);
    }
    setBusy(false);
  };
  return (
    <View style={{ gap: 12 }}>
      <T variant="label">What helped most {which === 'this' ? 'this' : 'last'} week? Pick up to {MAX_HELPERS}.</T>
      <ChipRow>
        {WEEKLY_HELPERS.map((h) => (
          <Chip key={h} label={h} selected={picked.includes(h)} onPress={() => toggle(h)} />
        ))}
      </ChipRow>
      {error && <ErrorText />}
      {picked.length > 0 && <Button title={busy ? 'Saving…' : 'Save'} disabled={busy} onPress={submit} />}
    </View>
  );
}

export function RecapCard({ today }) {
  const t = useTheme();
  const { settings } = useApp();
  const plan = settings.dailyGoalMinutes;
  const thisFrom = weekStart(today);
  const lastFrom = addDays(thisFrom, -7);
  const thisWeek = useRecapWeek(thisFrom, addDays(thisFrom, 6));
  const lastWeek = useRecapWeek(lastFrom, addDays(lastFrom, 6));
  const [picked, setPicked] = useState(null);
  const [sharing, setSharing] = useState(false);
  const tiles = useElapsed(picked ?? 'auto', 300 + 2 * 60);

  if (thisWeek === undefined || lastWeek === undefined) return <Skeleton height={420} />;

  // Early in the week there's not much to show yet, so it opens on last week (if there's anything
  // there) until this week has 3 logged days
  const lastEmpty = summarize(lastWeek, plan, 'last').empty;
  const which = picked ?? (thisWeek.logs.length >= 3 || lastEmpty ? 'this' : 'last');
  const week = which === 'this' ? thisWeek : lastWeek;
  const from = which === 'this' ? thisFrom : lastFrom;
  const days = sevenDays(from);
  const sum = summarize(week, plan, which);
  const name = which === 'this' ? 'This week' : 'Last week';

  return (
    <Card>
      <View style={{ gap: 2 }}>
        <T variant="h2" accessibilityRole="header">Your week</T>
        <T variant="small">{rangeText(days[0], days[6])}</T>
      </View>
      <Segmented
        value={which}
        onChange={setPicked}
        options={[
          { value: 'this', label: 'This week' },
          { value: 'last', label: 'Last week' },
        ]}
      />
      {sum.empty ? (
        <T variant="muted" aria-live="polite">Nothing to recap yet. Check back after a few days of logging.</T>
      ) : (
        <>
          <RecapChart
            days={days}
            week={week}
            plan={plan}
            today={today}
            runKey={which}
            label={`${name}: ${sum.under} of ${sum.logged} logged days at or under plan`}
          />
          <PlanLegend plan={plan} />
          <Row gap={8} style={{ alignItems: 'stretch' }}>
            <Tile icon="timer-outline" value={week.focusMinutes ? fmt(week.focusMinutes) : 'None'} label="Focus time" index={0} elapsed={tiles} />
            <Tile icon="leaf-outline" value={week.wins || 'None'} label="Offline wins" index={1} elapsed={tiles} />
            <Tile icon="checkmark-circle-outline" value={week.checkins || 'None'} label={'Goal check\u2011ins'} index={2} elapsed={tiles} />
          </Row>
          <T aria-live="polite">{sum.sentences.join(' ')}</T>
          <Button title="Make a share card" icon="image-outline" variant="secondary" onPress={() => setSharing(true)} />
          <Divider />
          <WeeklyQuestion key={from} from={from} which={which} />
        </>
      )}
      {sharing && (
        <ShareScreen
          onClose={() => setSharing(false)}
          info={{ range: rangeText(days[0], days[6]), under: sum.under, logged: sum.logged, focus: week.focusMinutes, wins: week.wins }}
        />
      )}
    </Card>
  );
}

// ---- Share card ----

// Background art for each card style, drawn in brand colors (pop color only as dots and borders)
function CardArt({ kind, w, h, level }) {
  const t = useTheme();
  if (kind === 'waves') {
    const y = h * 0.13;
    return (
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Path d={`M0 0 H${w} V${y + 14} C${w * 0.7} ${y + 44} ${w * 0.35} ${y - 16} 0 ${y + 22} Z`} fill={t.mint} />
        <Path d={`M0 0 H${w} V${y - 8} C${w * 0.65} ${y + 18} ${w * 0.3} ${y - 34} 0 ${y} Z`} fill={t.sageLight} />
        <Path d={`M0 0 H${w} V${y - 30} C${w * 0.6} ${y - 6} ${w * 0.25} ${y - 52} 0 ${y - 24} Z`} fill={t.sage} />
      </Svg>
    );
  }
  if (kind === 'sunrise') {
    const r = w * 0.28;
    return (
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Circle cx={w * 0.98} cy={h * 0.56} r={r * 1.45} fill={tint(BRAND.sun, 0.25)} />
        <Circle cx={w * 0.98} cy={h * 0.56} r={r} fill={BRAND.sun} />
      </Svg>
    );
  }
  if (kind === 'dots') {
    const dots = [];
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4 - row; col++) {
        dots.push([w - 18 - col * 22, 18 + row * 22, 7 - row - col * 0.6]);
        dots.push([w - 18 - col * 22, h - 18 - row * 22, 6 - row - col * 0.6]);
      }
    return (
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {dots.filter(([, , r]) => r > 1.5).map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r * (w / 300)} fill={t.pop} />
        ))}
      </Svg>
    );
  }
  // Stones: your own stack (your level), on the right
  const k = w / 300;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: 14 * k, bottom: h * 0.2, alignItems: 'center' }}>
      <LevelStack level={level} k={0.8 * k} showNext={false} />
    </View>
  );
}

function ShareCard({ kind, width, info }) {
  const t = useTheme();
  const k = width / 300;
  const h = (width * 16) / 9;
  const bg = kind === 'stones' || kind === 'sunrise' ? t.mint : t.surface;
  const stats = [
    info.logged ? [`${info.under} of ${info.logged}`, 'days at or under my plan'] : null,
    info.focus ? [fmt(info.focus), 'of focus'] : null,
    info.wins ? [String(info.wins), info.wins === 1 ? 'offline win' : 'offline wins'] : null,
    [`Level ${info.level}`, info.levelName],
  ].filter(Boolean);
  const label = `My week on BalanceMe, ${info.range}. ${stats.map((s) => s.join(' ')).join('. ')}. Less screen. More you.`;
  return (
    <View
      role="img"
      aria-label={label}
      style={{ width, height: h, alignSelf: 'center', borderRadius: 24 * k, overflow: 'hidden', backgroundColor: bg, boxShadow: t.shadow }}
    >
      <CardArt kind={kind} w={width} h={h} level={info.level} />
      <View style={{ flex: 1, padding: 26 * k, paddingTop: kind === 'waves' ? h * 0.17 : 30 * k, justifyContent: 'space-between' }}>
        <View style={{ gap: 4 * k }}>
          <Text style={{ fontFamily: FONTS.head, fontSize: 28 * k, lineHeight: 32 * k, color: t.text }}>My week on BalanceMe</Text>
          <Text style={{ fontFamily: FONTS.semibold, fontSize: 14 * k, color: t.muted }}>{info.range}</Text>
        </View>
        <View style={{ gap: 14 * k }}>
          {stats.map(([value, what]) => (
            <View key={what}>
              <Text style={{ fontFamily: FONTS.head, fontSize: 28 * k, lineHeight: 32 * k, color: t.text }}>{value}</Text>
              <Text style={{ fontFamily: FONTS.semibold, fontSize: 14 * k, color: t.muted }}>{what}</Text>
            </View>
          ))}
        </View>
        <View style={{ gap: 2 * k }}>
          <Wordmark size={22 * k} />
          <Text style={{ fontFamily: FONTS.semibold, fontSize: 13 * k, color: t.muted }}>Less screen. More you.</Text>
        </View>
      </View>
    </View>
  );
}

function StyleOption({ kind, level, selected, onPress }) {
  const t = useTheme();
  const need = RECAP_STYLE_LEVEL[kind];
  const locked = level < need;
  const swatch = { stones: BRAND.stone, waves: t.sageLight, sunrise: BRAND.sun, dots: t.pop }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      role="radio"
      accessibilityRole="radio"
      aria-checked={selected}
      aria-disabled={locked}
      accessibilityState={{ checked: selected, disabled: locked }}
      accessibilityLabel={locked ? `${STYLE_NAMES[kind]}, not earned yet. Earn at level ${need}` : `${STYLE_NAMES[kind]} card style`}
      style={({ focused }) => [
        { flexBasis: '47%', flexGrow: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: selected ? t.primary : t.mint },
        focusRing(t, focused),
      ]}
    >
      {locked ? (
        <Icon name="lock-closed" size={18} color={t.muted} />
      ) : (
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: swatch, borderWidth: 2, borderColor: selected ? t.onPrimary : t.surface }} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: selected ? t.onPrimary : t.text }}>{STYLE_NAMES[kind]}</Text>
        {locked && <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: t.muted }}>Earn at level {need}</Text>}
      </View>
      {selected && <Icon name="checkmark" size={18} color={t.onPrimary} />}
    </Pressable>
  );
}

// Full-screen view with the share card and its styles
function ShareScreen({ onClose, info }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { settings, updateSettings } = useApp();
  const progress = useProgress();
  const panel = useRef(null);
  const level = progress?.level ?? 1;
  // Worked out on every render, so the saved style shows once the level has loaded
  const saved = settings.recapStyle;
  const [picked, setPicked] = useState(null);
  const kind = picked ?? (level >= (RECAP_STYLE_LEVEL[saved] ?? 1) ? saved : 'stones');
  const [error, setError] = useState(false);
  // The card fits the phone frame (420 wide on a computer) and keeps its 9:16 shape
  const cardWidth = Math.min(Math.min(width, 420) - 40, 320);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    setTimeout(() => panel.current?.focus?.(), 60);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') trapTab(e, panel.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (next) => {
    const before = picked;
    setPicked(next);
    setError(false);
    updateSettings({ recapStyle: next }).catch(() => {
      setPicked(before);
      setError(true);
    });
  };

  return (
    <Portal>
      <View
        ref={panel}
        role="dialog"
        aria-modal
        aria-label="Share card"
        tabIndex={-1}
        style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, paddingTop: insets.top, outlineStyle: 'none' }]}
      >
        <Header title="Share card" left={<HeaderButton icon="chevron-back" label="Back" onPress={onClose} />} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: insets.bottom + 32, gap: 16 }}>
          {progress === undefined ? (
            <Skeleton height={(cardWidth * 16) / 9} />
          ) : (
            <ShareCard kind={kind} width={cardWidth} info={{ ...info, level, levelName: progress.levelName }} />
          )}
          <View style={{ gap: 8 }}>
            <T variant="label">Card style</T>
            <View role="radiogroup" aria-label="Card style" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {RECAP_STYLES.map((s) => (
                <StyleOption key={s} kind={s} level={level} selected={kind === s} onPress={() => pick(s)} />
              ))}
            </View>
          </View>
          {error && <ErrorNote />}
          <T variant="muted">Screenshot this card to share it. Your notes and moods stay private.</T>
          <Button title="Done" onPress={onClose} />
        </ScrollView>
      </View>
    </Portal>
  );
}
