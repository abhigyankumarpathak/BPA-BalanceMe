// Screen Time: today's time next to the plan, the last 7 days, and a sheet to log today's total
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { MAX_LOG_MINUTES, TRIGGERS } from '../../convex/options';
import { SLOW_SAVE, useApp, useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Chip, ChipRow, Divider, ErrorText, focusRing, Group, Icon, Loading, Row, Screen, ScreenIntro, Segmented, Sheet, T, TextButton, TipLine, Toast } from '../ui';
import { easeOut, useElapsed } from '../motion';
import { dayName, dayShort, lastSevenDays, todayKey } from '../dates';
import { stoneMessage, useSaveScreenLog, useScreenLogs } from '../data';
import { fmt, spoken } from '../mockData';

const BUSIEST = [
  { value: 'morning', label: 'Morning', plural: 'mornings' },
  { value: 'afternoon', label: 'Afternoon', plural: 'afternoons' },
  { value: 'evening', label: 'Evening', plural: 'evenings' },
  { value: 'lateNight', label: 'Late night', plural: 'late at night' },
];
const MINUTE_CHIPS = [0, 15, 30, 45];

// Within 5 minutes either way counts as on plan
function compare(minutes, plan) {
  const diff = minutes - plan;
  if (diff <= -5) return { kind: 'under', diff: -diff };
  if (diff <= 5) return { kind: 'on', diff: Math.abs(diff) };
  return { kind: 'over', diff };
}

function summaryLine(log, plan) {
  if (!log) return "Log today's time to see how it compares to your plan.";
  const { kind, diff } = compare(log.minutes, plan);
  if (kind === 'under') return `You're ${fmt(diff)} under your plan today. Nice.`;
  if (kind === 'on') return 'Right on your plan today.';
  return `You're ${fmt(diff)} over your plan today. No stress, tomorrow's a new day.`;
}

// Most picked value, or null when nothing was picked
function mostPicked(values) {
  const counts = {};
  values.forEach((v) => (counts[v] = (counts[v] || 0) + 1));
  let best = null;
  Object.entries(counts).forEach(([v, n]) => {
    if (best === null || n > counts[best]) best = v;
  });
  return best;
}

function TodayRing({ log, plan, runKey }) {
  const t = useTheme();
  const size = 180;
  const stroke = 16;
  const thin = 6;
  const gap = 3;
  const c = size / 2;
  const r = c - thin - gap - stroke / 2;
  const rOuter = r + stroke / 2 + gap + thin / 2;
  const len = 2 * Math.PI * r;
  const lenOuter = 2 * Math.PI * rOuter;

  const p = easeOut(useElapsed(runKey, 800) / 800);
  const minutes = log?.minutes ?? 0;
  const main = Math.min(1, minutes / plan) * p;
  const extra = Math.min(1, Math.max(0, minutes - plan) / plan) * p;
  const time = fmt(minutes);

  return (
    <View
      role="img"
      aria-label={log ? `${spoken(minutes)} of ${spoken(plan)} planned` : `No log yet. ${spoken(plan)} planned`}
      style={{ width: size, height: size, alignSelf: 'center' }}
    >
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={t.mint} strokeWidth={stroke} fill="none" />
        {main > 0.002 && (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={t.pop}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${len} ${len}`}
            strokeDashoffset={len * (1 - main)}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
        {/* Past the plan, the extra time shows as a thinner teal arc outside the ring */}
        {extra > 0.002 && (
          <Circle
            cx={c}
            cy={c}
            r={rOuter}
            stroke={t.primary}
            strokeWidth={thin}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${lenOuter} ${lenOuter}`}
            strokeDashoffset={lenOuter * (1 - extra)}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 }}>
        {log ? (
          <>
            <Text style={{ fontFamily: FONTS.head, fontSize: time.length > 6 ? 30 : time.length > 4 ? 36 : 40, color: t.text, letterSpacing: -0.5 }}>{time}</Text>
            <T variant="small" style={{ textAlign: 'center' }}>of {fmt(plan)} planned</T>
          </>
        ) : (
          <>
            <Text style={{ fontFamily: FONTS.head, fontSize: 18, color: t.text }}>No log yet</Text>
            <T variant="small" style={{ textAlign: 'center' }}>{fmt(plan)} planned</T>
          </>
        )}
      </View>
    </View>
  );
}

function DayBar({ date, log, plan, max, height, progress, selected, isToday, onPress }) {
  const t = useTheme();
  const status = log && compare(log.minutes, plan);
  const over = status?.kind === 'over';
  const h = log ? Math.max(4, (log.minutes / max) * height * progress) : 0;
  const detail = log
    ? `${spoken(log.minutes)}, ${status.kind === 'on' ? 'on plan' : `${spoken(status.diff)} ${status.kind} plan`}`
    : 'no log';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-label={`${dayName(date)}, ${detail}`}
      aria-pressed={selected}
      style={({ focused }) => [{ flex: 1, minWidth: 40, alignItems: 'center', borderRadius: 12 }, focusRing(t, focused)]}
    >
      <View style={{ height, width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
        {log ? (
          <View
            style={{
              width: 24,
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
        ) : (
          <View style={{ width: 24, height: 10, borderRadius: 4, borderWidth: 1.5, borderColor: t.muted }} />
        )}
      </View>
      <Text
        style={{
          marginTop: 6,
          fontSize: 12,
          fontFamily: isToday || selected ? FONTS.heavy : FONTS.semibold,
          color: isToday || selected ? t.text : t.muted,
        }}
      >
        {isToday ? 'Today' : dayShort(date)}
      </Text>
      <View style={{ width: 22, height: 3, marginTop: 3, borderRadius: 2, backgroundColor: selected ? t.pop : 'transparent' }} />
    </Pressable>
  );
}

function WeekCard({ days, logs, plan, today, runKey }) {
  const t = useTheme();
  const [selected, setSelected] = useState(null);
  const height = 140;
  const logged = days.map((d) => logs[d]).filter(Boolean);
  // A steady 0 to 6h scale (taller only when a day goes past 6h), so the plan line moves when the plan changes
  const max = Math.max(360, ...logged.map((l) => l.minutes)) * 1.08;
  const planY = height - (plan / max) * height;
  const elapsed = useElapsed(runKey, 400 + 6 * 40);

  const under = logged.filter((l) => compare(l.minutes, plan).kind !== 'over').length;
  const busiest = mostPicked(logged.map((l) => l.busiestTime).filter(Boolean));
  const reason = mostPicked(logged.flatMap((l) => l.triggers || []));

  let label = 'Tap a bar to see that day.';
  if (selected) {
    const log = logs[selected];
    const name = selected === today ? 'Today' : dayShort(selected);
    if (!log) label = `${name}: no log`;
    else {
      const { kind, diff } = compare(log.minutes, plan);
      label = `${name}: ${fmt(log.minutes)}, ${kind === 'on' ? 'on plan' : `${fmt(diff)} ${kind} plan`}`;
    }
  }

  const busiestLabel = busiest && BUSIEST.find((b) => b.value === busiest);
  return (
    <Card>
      <View style={{ gap: 2 }}>
        <T variant="h2" accessibilityRole="header">Last 7 days</T>
        <T variant="small" weight={selected ? 'bold' : undefined} style={selected && { color: t.text }} aria-live="polite">
          {label}
        </T>
      </View>
      <View style={{ marginHorizontal: -8, marginTop: 4 }}>
        <Row gap={0} style={{ alignItems: 'flex-start' }}>
          {days.map((d, i) => (
            <DayBar
              key={d}
              date={d}
              log={logs[d]}
              plan={plan}
              max={max}
              height={height}
              progress={easeOut((elapsed - i * 40) / 400)}
              selected={selected === d}
              isToday={d === today}
              onPress={() => setSelected(selected === d ? null : d)}
            />
          ))}
        </Row>
        {/* Dashed plan line across the bars */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 8, right: 8, top: planY - 1, height: 2 }}>
          <Svg width="100%" height={2}>
            <Line x1="0" y1="1" x2="100%" y2="1" stroke={t.text} strokeWidth={2} strokeDasharray="6 5" />
          </Svg>
        </View>
      </View>

      {/* Legend: shapes and words, so over plan never depends on color alone */}
      <Row gap={14} style={{ flexWrap: 'wrap' }}>
        <Row gap={6}>
          <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: t.primary }} />
          <T variant="small">Under plan</T>
        </Row>
        <Row gap={6}>
          <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: t.sage, borderWidth: 2, borderColor: t.primary }} />
          <T variant="small">Over plan</T>
        </Row>
        <Row gap={6}>
          <Svg width={18} height={4}>
            <Line x1="0" y1="2" x2="18" y2="2" stroke={t.text} strokeWidth={2} strokeDasharray="5 3" />
          </Svg>
          <T variant="small">Plan {fmt(plan)}</T>
        </Row>
      </Row>

      <Divider />
      {logged.length === 0 ? (
        <T variant="muted">Your week fills in as you log.</T>
      ) : (
        <T>
          At or under your plan on {under} of {logged.length} logged {logged.length === 1 ? 'day' : 'days'}.
        </T>
      )}
      {/* Patterns from the optional questions, as two small facts instead of more sentences */}
      {(busiest || reason) && (
        <Row gap={10} style={{ alignItems: 'stretch' }}>
          {busiest && (
            <Fact label="Busiest time" value={busiestLabel.label} />
          )}
          {reason && <Fact label="Top reason" value={reason} />}
        </Row>
      )}
    </Card>
  );
}

function Fact({ label, value }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: 2, padding: 12, borderRadius: 14, backgroundColor: t.bg }}>
      <T variant="small">{label}</T>
      <T weight="bold">{value}</T>
    </View>
  );
}

function Stepper({ label, value, min, max, onChange, unit }) {
  const t = useTheme();
  const btn = (icon, next, name, off) => (
    <Pressable
      onPress={() => onChange(next)}
      disabled={off}
      accessibilityRole="button"
      aria-label={name}
      aria-disabled={off}
      style={({ focused }) => [
        { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: t.mint, opacity: off ? 0.4 : 1 },
        focusRing(t, focused),
      ]}
    >
      <Icon name={icon} size={22} color={t.primary} />
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <T variant="label">{label}</T>
      <Row gap={16}>
        {btn('remove', value - 1, `Fewer ${label.toLowerCase()}`, value <= min)}
        <Text aria-live="polite" style={{ minWidth: 64, textAlign: 'center', fontFamily: FONTS.head, fontSize: 40, color: t.text }}>
          {value}
          <Text style={{ fontSize: 16, fontFamily: FONTS.semibold, color: t.muted }}> {unit}</Text>
        </Text>
        {btn('add', value + 1, `More ${label.toLowerCase()}`, value >= max)}
      </Row>
    </View>
  );
}

function LogSheet({ visible, existing, plan, date, onClose, onSaved }) {
  const t = useTheme();
  const save = useSaveScreenLog();
  const start = existing?.minutes ?? Math.floor(plan / 60) * 60;
  const [hours, setHours] = useState(Math.floor(start / 60));
  const [mins, setMins] = useState(Math.round((start % 60) / 15) * 15 % 60);
  const [busiest, setBusiest] = useState(existing?.busiestTime ?? null);
  const [triggers, setTriggers] = useState(existing?.triggers ?? []);
  // The two optional questions stay folded away unless this day already has answers
  const [details, setDetails] = useState(!!(existing?.busiestTime || existing?.triggers?.length));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [slow, setSlow] = useState(false);
  // A slow save can land after the sheet was closed, so only react if it's still open
  const open = useRef(visible);
  open.current = visible;

  const total = Math.min(MAX_LOG_MINUTES, hours * 60 + mins);
  const toggleTrigger = (tr) =>
    setTriggers((all) => (all.includes(tr) ? all.filter((x) => x !== tr) : all.length < 3 ? [...all, tr] : all));

  const submit = async () => {
    setSaving(true);
    setError(false);
    setSlow(false);
    try {
      const result = await save({ date, minutes: total, busiestTime: busiest || undefined, triggers }, () => setSlow(true));
      if (open.current) onSaved(result);
    } catch {
      setError(true);
    }
    setSaving(false);
    setSlow(false);
  };

  return (
    <Sheet visible={visible} title="Log today's screen time" onClose={onClose}>
      <T variant="muted">Open your phone's settings and find the screen time page. Add today's total here.</T>
      <Stepper label="Hours" unit="h" value={hours} min={0} max={16} onChange={setHours} />
      <Segmented
        label="Minutes"
        value={mins}
        onChange={setMins}
        options={MINUTE_CHIPS.map((m) => ({ value: m, label: `${m} min`, a11y: `${m} minutes` }))}
      />
      <T variant="muted" aria-live="polite">
        Total: <Text style={{ fontFamily: FONTS.bold, color: t.text }}>{fmt(total)}</Text>
      </T>

      <Divider />
      <TextButton
        title={details ? 'Hide when and why' : 'Add when and why (optional)'}
        icon={details ? 'chevron-up' : 'chevron-down'}
        expanded={details}
        onPress={() => setDetails(!details)}
        style={{ marginTop: -4, marginBottom: -4 }}
      />
      {details && (
        <>
          <Group label="When did you scroll the most? (optional, pick one)">
            <ChipRow>
              {BUSIEST.map((b) => (
                <Chip key={b.value} label={b.label} selected={busiest === b.value} onPress={() => setBusiest(busiest === b.value ? null : b.value)} />
              ))}
            </ChipRow>
          </Group>
          <Group label="What made you pick up your phone? (optional, up to 3)">
            <ChipRow>
              {TRIGGERS.map((tr) => {
                const on = triggers.includes(tr);
                return <Chip key={tr} label={tr} selected={on} disabled={!on && triggers.length >= 3} onPress={() => toggleTrigger(tr)} />;
              })}
            </ChipRow>
          </Group>
        </>
      )}

      {error && <ErrorText />}
      {slow && <ErrorText>{SLOW_SAVE}</ErrorText>}
      <Button title={saving ? 'Saving…' : 'Save'} onPress={submit} disabled={saving} />
      <Button title="Cancel" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

export default function ScreenTimeScreen({ tab }) {
  const { settings } = useApp();
  const today = todayKey();
  const days = lastSevenDays(today);
  const logs = useScreenLogs(days[0], today);
  const plan = settings.dailyGoalMinutes;
  const [sheet, setSheet] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [toast, setToast] = useState(null);

  const open = () => {
    setSheetKey((k) => k + 1); // fresh form every time it opens
    setSheet(true);
  };

  const log = logs?.[today];

  return (
    <Screen>
      <ScreenIntro title={tab.title} desc={tab.desc} />
      {logs === undefined ? (
        <Loading heights={[360, 330]} />
      ) : (
        <>
          <Card style={{ gap: 16 }}>
            <T variant="h2" accessibilityRole="header">Today</T>
            <TodayRing log={log} plan={plan} runKey={runKey} />
            <T style={{ textAlign: 'center', paddingHorizontal: 8 }} aria-live="polite">{summaryLine(log, plan)}</T>
            <Button title={log ? "Edit today's time" : "Log today's time"} icon={log ? 'create-outline' : 'add'} onPress={open} />
          </Card>
          <WeekCard days={days} logs={logs} plan={plan} today={today} runKey={runKey} />
        </>
      )}
      <TipLine id={tab.key}>{tab.tip}</TipLine>
      <LogSheet
        key={sheetKey}
        visible={sheet}
        existing={log}
        plan={plan}
        date={today}
        onClose={() => setSheet(false)}
        onSaved={(result) => {
          setSheet(false);
          setRunKey((k) => k + 1);
          // A day at or under plan can check off a goal, and that can add a stone
          const stone = stoneMessage(result);
          setToast(stone ? `Saved. ${stone}` : 'Saved. Thanks for checking in.');
        }}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </Screen>
  );
}
