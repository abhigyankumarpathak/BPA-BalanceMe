// The well-being side of the app: "Take a minute" (four short resets) and "Need to talk?"
// (free support lines). Both open full screen over any tab and work with no internet.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './state';
import { FONTS } from './themes';
import { Button, Card, Chip, ChipRow, Divider, ErrorNote, Field, focusRing, Header, HeaderButton, Icon, IconBubble, Portal, Progress, Row, T, TextButton, trapTab } from './ui';
import { useReduceMotion } from './motion';
import { useNow } from './focus';
import { useSaveReset } from './data';
import { rewardMessage, useShowXp } from './progress';
import { todayKey } from './dates';

const WellbeingContext = createContext({ openMinute: () => {}, openSupport: () => {}, minute: null, support: false });
export const useWellbeing = () => useContext(WellbeingContext);

export const RESETS = [
  { kind: 'breathe', name: 'Breathe', time: '1 min', icon: 'cloud-outline', line: 'Slow breaths to calm things down' },
  { kind: 'ground', name: 'Ground', time: '2 min', icon: 'leaf-outline', line: "Notice what's around you, one sense at a time" },
  { kind: 'stretch', name: 'Stretch', time: '1 min', icon: 'body-outline', line: 'Loosen up your shoulders, jaw and hands' },
  { kind: 'kind', name: 'Kind words', time: '2 min', icon: 'heart-outline', line: "Talk to yourself like you'd talk to a friend" },
];
export const resetName = (kind) => RESETS.find((r) => r.kind === kind)?.name;

// A full-screen panel inside the app (and the phone frame on a computer). Takes focus, keeps Tab
// inside it and closes on Escape, like the share card.
function FullScreen({ title, label, icon = 'chevron-back', onClose, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    setTimeout(() => panel.current?.focus?.(), 60);
    const onKey = (e) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab') trapTab(e, panel.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <Portal>
      <View
        ref={panel}
        role="dialog"
        aria-modal
        aria-label={title}
        tabIndex={-1}
        style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, paddingTop: insets.top, outlineStyle: 'none' }]}
      >
        <Header title={title} left={<HeaderButton icon={icon} label={label} onPress={onClose} />} />
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: insets.bottom + 32, gap: 16, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </Portal>
  );
}

// ---- Need to talk? ----

// The way in, made easy to spot: a mint row with a solid icon, like "Badges and rewards" on Goals
// `calm` (the Today tab) drops the pop outline and uses a teal icon, to suit the new design
export function SupportRow({ calm = true }) {
  const t = useTheme();
  const { openSupport } = useWellbeing();
  return (
    <Pressable
      onPress={openSupport}
      accessibilityRole="button"
      aria-label="Need to talk? Free, private support, 24/7."
      style={({ focused, pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, padding: 16, borderRadius: 20, backgroundColor: t.mint, borderWidth: calm ? 0 : 1.5, borderColor: t.pop, opacity: pressed ? 0.8 : 1 },
        focusRing(t, focused),
      ]}
    >
      <IconBubble name="call" tone={calm ? 'white' : 'pop'} size={20} box={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: FONTS.head, fontSize: 18, color: t.text }}>Need to talk?</Text>
        <T variant="small" style={{ color: t.text }}>Free, private support, 24/7.</T>
      </View>
      <Icon name="chevron-forward" size={20} color={t.primary} />
    </Pressable>
  );
}

// Opens the phone's dialer or messages. On a computer this may do nothing, which is fine:
// every number is written out on the screen too.
const open = (url) => Linking.openURL(url).catch(() => {});
const sms = (number, body) => `sms:${number}${Platform.OS === 'ios' ? '&' : '?'}body=${body}`;

// Keeps a phone number on one line, so it never breaks at a dash
const Num = ({ children }) => <Text style={{ whiteSpace: 'nowrap' }}>{children}</Text>;

function SupportLine({ title, children, buttons }) {
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">{title}</T>
      <T>{children}</T>
      {buttons && (
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {buttons}
        </Row>
      )}
    </Card>
  );
}

function SupportScreen({ onClose }) {
  return (
    <FullScreen title="Need to talk?" label="Back" onClose={onClose}>
      <T>
        Talking to someone can really help, whether it's a rough day or something bigger. These are free, private and open 24/7 in the US.
      </T>
      <SupportLine
        title="988 Suicide & Crisis Lifeline"
        buttons={
          <>
            <Button small title="Call 988" label="Call 988, the Suicide and Crisis Lifeline" onPress={() => open('tel:988')} />
            <Button small variant="secondary" title="Text 988" label="Text 988, the Suicide and Crisis Lifeline" onPress={() => open('sms:988')} />
          </>
        }
      >
        Call or text 988. You can also chat online at 988lifeline.org.
      </SupportLine>
      <SupportLine
        title="Crisis Text Line"
        buttons={
          <Button small variant="secondary" title="Text HOME to 741741" label="Text HOME to 741741, Crisis Text Line" onPress={() => open(sms('741741', 'HOME'))} />
        }
      >
        Text HOME to 741741 to reach a trained volunteer crisis counselor.
      </SupportLine>
      <SupportLine
        title="The Trevor Project"
        buttons={
          <>
            <Button small variant="secondary" title="Call" label="Call The Trevor Project at 1-866-488-7386" onPress={() => open('tel:18664887386')} />
            <Button small variant="secondary" title="Text" label="Text START to 678-678, The Trevor Project" onPress={() => open(sms('678678', 'START'))} />
          </>
        }
      >
        For LGBTQ+ young people. Call <Num>1-866-488-7386</Num> or text START to <Num>678-678</Num>.
      </SupportLine>
      <SupportLine
        title="In danger right now?"
        buttons={<Button small variant="secondary" title="Call 911" label="Call 911" onPress={() => open('tel:911')} />}
      >
        Call 911.
      </SupportLine>
      <SupportLine title="Someone you trust">
        A parent, family member, coach, teacher or school counselor can help too. It's okay to start with "Hey, can we talk?"
      </SupportLine>
      <T variant="muted">
        BalanceMe helps you notice how you're doing and build habits that feel good. It isn't a replacement for a counselor, doctor or
        therapist. If things feel like too much, please reach out. You deserve support.
      </T>
    </FullScreen>
  );
}

// The short version, used under a rough check-in and after a reset that didn't help
export function SupportCard() {
  const t = useTheme();
  const { openSupport } = useWellbeing();
  return (
    <View style={{ gap: 4, padding: 16, borderRadius: 16, backgroundColor: t.bg }}>
      <T variant="h2" accessibilityRole="header">Need to talk?</T>
      <T variant="muted">Call or text 988, or text HOME to 741741. Free and private, 24/7.</T>
      <TextButton title="More ways to get support" icon="chevron-forward" onPress={openSupport} />
    </View>
  );
}

// ---- Take a minute ----

const BREATHS = 6;
const IN_MS = 4000;
const OUT_MS = 6000;
const ease = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;

// A running clock that can be paused: elapsed ms, and whether it's running
function usePausableClock(tick = 100) {
  const [running, setRunning] = useState(true);
  const [banked, setBanked] = useState(0);
  const [since, setSince] = useState(Date.now());
  const now = useNow(running, tick);
  const elapsed = banked + (running ? Math.max(0, now - since) : 0);
  const toggle = () => {
    if (running) setBanked(banked + Date.now() - since);
    else setSince(Date.now());
    setRunning(!running);
  };
  const restart = () => {
    setBanked(0);
    setSince(Date.now());
    setRunning(true);
  };
  return { elapsed, running, toggle, restart };
}

function Breathe({ onDone, onStop }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const clock = usePausableClock(reduce ? 250 : 50);
  const cycle = IN_MS + OUT_MS;
  const total = BREATHS * cycle;
  const done = clock.elapsed >= total;
  useEffect(() => {
    if (done) onDone();
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const inCycle = clock.elapsed % cycle;
  const breathingIn = inCycle < IN_MS;
  const part = breathingIn ? inCycle / IN_MS : (inCycle - IN_MS) / OUT_MS;
  const scale = reduce ? 0.85 : breathingIn ? 0.7 + 0.3 * ease(part) : 1 - 0.3 * ease(part);
  const breath = Math.min(BREATHS, Math.floor(clock.elapsed / cycle) + 1);
  return (
    <View style={{ gap: 20, alignItems: 'center' }}>
      {/* the soft guide is the full breath; the sage circle grows into it and shrinks back */}
      <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: t.sageSoft, alignItems: 'center', justifyContent: 'center' }} aria-hidden>
        <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: t.sageLight, transform: [{ scale }] }} />
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text aria-live="polite" style={{ fontFamily: FONTS.head, fontSize: 28, color: t.text }}>
          {clock.running ? (breathingIn ? 'Breathe in' : 'Breathe out') : 'Paused'}
        </Text>
        <T variant="muted">
          Breath {breath} of {BREATHS}
        </T>
      </View>
      {reduce && (
        <View style={{ alignSelf: 'stretch' }}>
          <Progress value={part} height={6} />
        </View>
      )}
      <Row gap={10} style={{ alignSelf: 'stretch' }}>
        <Button
          style={{ flex: 1 }}
          variant="secondary"
          title={clock.running ? 'Pause' : 'Resume'}
          icon={clock.running ? 'pause' : 'play'}
          onPress={clock.toggle}
        />
        <Button style={{ flex: 1 }} variant="ghost" title="Stop" onPress={onStop} />
      </Row>
    </View>
  );
}

// Small dots for "step 2 of 5"
function StepDots({ count, at }) {
  const t = useTheme();
  return (
    <Row gap={8} style={{ justifyContent: 'center' }} aria-label={`Step ${at + 1} of ${count}`} role="img">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i <= at ? t.primary : t.line }} />
      ))}
    </Row>
  );
}

const GROUND_STEPS = [
  'Look around. Name 5 things you can see.',
  'Name 4 things you can feel, like your feet on the floor.',
  'Name 3 things you can hear.',
  'Name 2 things you can smell.',
  'Name 1 thing you can taste.',
];

function Ground({ onDone }) {
  const t = useTheme();
  const [step, setStep] = useState(0);
  const last = step === GROUND_STEPS.length - 1;
  return (
    <View style={{ gap: 20 }}>
      <StepDots count={GROUND_STEPS.length} at={step} />
      <Card style={{ minHeight: 160, justifyContent: 'center', gap: 12 }}>
        <Text aria-live="polite" style={{ fontFamily: FONTS.head, fontSize: 22, lineHeight: 30, textAlign: 'center', color: t.text }}>
          {GROUND_STEPS[step]}
        </Text>
        <T variant="muted" style={{ textAlign: 'center' }}>Say them in your head or out loud. Take your time.</T>
      </Card>
      <Button title={last ? 'Done' : 'Next'} icon={last ? 'checkmark' : undefined} iconRight={last ? undefined : 'arrow-forward'} onPress={() => (last ? onDone() : setStep(step + 1))} />
    </View>
  );
}

const STRETCH_STEPS = [
  'Roll your shoulders back, slowly, five times.',
  'Unclench your jaw and let your shoulders drop.',
  'Reach both arms up high, then let them fall.',
  'Shake out your hands for a few seconds.',
];
const STRETCH_MS = 15000;

function Stretch({ onDone, onStop }) {
  const t = useTheme();
  const [step, setStep] = useState(0);
  const clock = usePausableClock(250);
  const left = Math.max(0, Math.ceil((STRETCH_MS - clock.elapsed) / 1000));
  const last = step === STRETCH_STEPS.length - 1;
  const next = () => {
    if (last) onDone();
    else {
      setStep(step + 1);
      clock.restart();
    }
  };
  useEffect(() => {
    if (clock.elapsed >= STRETCH_MS) next();
  }, [clock.elapsed >= STRETCH_MS]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ gap: 20 }}>
      <StepDots count={STRETCH_STEPS.length} at={step} />
      <Card style={{ minHeight: 160, justifyContent: 'center', gap: 12 }}>
        <Text aria-live="polite" style={{ fontFamily: FONTS.head, fontSize: 22, lineHeight: 30, textAlign: 'center', color: t.text }}>
          {STRETCH_STEPS[step]}
        </Text>
        <T variant="muted" style={{ textAlign: 'center' }} aria-label={`${left} seconds left`}>
          {clock.running ? `${left} seconds` : 'Paused'}
        </T>
      </Card>
      <Button title={last ? 'Done' : 'Next'} icon={last ? 'checkmark' : undefined} iconRight={last ? undefined : 'arrow-forward'} onPress={next} />
      <Row gap={10}>
        <Button
          style={{ flex: 1 }}
          variant="secondary"
          title={clock.running ? 'Pause' : 'Resume'}
          icon={clock.running ? 'pause' : 'play'}
          onPress={clock.toggle}
        />
        <Button style={{ flex: 1 }} variant="ghost" title="Stop" onPress={onStop} />
      </Row>
    </View>
  );
}

// The words stay in this screen's memory only. They're never sent or saved, and they're gone on close.
function KindWords({ onDone }) {
  const t = useTheme();
  const [words, setWords] = useState('');
  const [step, setStep] = useState(0);
  if (step === 0) {
    return (
      <View style={{ gap: 16 }}>
        <T>Think about how you're feeling right now. If a friend felt this way, what would you tell them?</T>
        <View style={{ gap: 4 }}>
          <Field
            label="Your words (optional)"
            value={words}
            onChangeText={setWords}
            maxLength={300}
            multiline
            placeholder="You're doing better than you think."
          />
          <T variant="small">Nothing you type here is saved.</T>
        </View>
        <Button title="Next" iconRight="arrow-forward" onPress={() => setStep(1)} />
      </View>
    );
  }
  return (
    <View style={{ gap: 16 }}>
      <T>Now read it back, and say it to yourself.</T>
      <View style={{ padding: 20, borderRadius: 16, backgroundColor: t.mint }}>
        <Text style={{ fontFamily: FONTS.head, fontSize: 20, lineHeight: 28, color: t.text }}>{words.trim() || 'Take a second to think of them.'}</Text>
      </View>
      <Button title="Done" icon="checkmark" onPress={onDone} />
    </View>
  );
}

const AFTER = [
  { value: 'better', label: 'Better' },
  { value: 'same', label: 'About the same' },
  { value: 'worse', label: 'Worse' },
];
const AFTER_REPLY = {
  better: 'Glad that helped. You can come back anytime.',
  same: "That's okay. Sometimes it takes a couple of tries, or a different kind of break.",
  worse: 'Thanks for telling us. Talking to someone might help.',
  none: 'Nice job taking a minute for yourself.',
};

// "How do you feel now?", then the reply. Saving never holds anything up.
function AfterReset({ kind, onClose, onAnother }) {
  const save = useSaveReset();
  const showXp = useShowXp();
  const [after, setAfter] = useState(null);
  const [sent, setSent] = useState(false);
  const [xp, setXp] = useState(null);
  const [error, setError] = useState(false);

  const finish = () => {
    setSent(true);
    save({ date: todayKey(), kind, after: after || undefined })
      .then((reward) => setXp(rewardMessage(reward, showXp)))
      .catch(() => setError(true));
  };

  if (!sent) {
    return (
      <View style={{ gap: 16 }}>
        <T variant="h2" accessibilityRole="header">How do you feel now?</T>
        <ChipRow>
          {AFTER.map((a) => (
            <Chip key={a.value} label={a.label} selected={after === a.value} onPress={() => setAfter(after === a.value ? null : a.value)} />
          ))}
        </ChipRow>
        <T variant="small">Picking one is optional.</T>
        <Button title="Done" onPress={finish} />
      </View>
    );
  }
  return (
    <View style={{ gap: 16 }}>
      <T variant="h2" accessibilityRole="header" aria-live="polite">{AFTER_REPLY[after || 'none']}</T>
      {xp && <T variant="small">{xp}</T>}
      {error && <ErrorNote>Couldn't save this one. Check your connection.</ErrorNote>}
      {after === 'worse' && <SupportCard />}
      <Button title="Close" onPress={onClose} />
      <Button title="Try another one" variant="ghost" onPress={onAnother} />
    </View>
  );
}

function ResetRow({ reset, onPress }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${reset.name}, ${reset.time}. ${reset.line}`}
      style={({ focused, pressed }) => [
        { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderRadius: 12, opacity: pressed ? 0.7 : 1 },
        focusRing(t, focused),
      ]}
    >
      <IconBubble name={reset.icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <Row gap={8}>
          <T weight="bold" style={{ flex: 1 }}>{reset.name}</T>
          <T variant="small">{reset.time}</T>
        </Row>
        <T variant="small">{reset.line}</T>
      </View>
      <Icon name="chevron-forward" size={18} color={t.primary} />
    </Pressable>
  );
}

function TakeMinute({ start, onClose }) {
  // step: null (the list), a reset kind, or 'after'
  const [kind, setKind] = useState(start || null);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);
  const pick = (k) => {
    setKind(k);
    setFinished(false);
    setRound((n) => n + 1);
  };
  const back = () => pick(null);
  const done = () => setFinished(true);

  let body;
  if (!kind) {
    body = (
      <>
        <T>Pick what fits right now. You can stop anytime.</T>
        <Card style={{ paddingVertical: 8, gap: 0 }}>
          {RESETS.map((r, i) => (
            <View key={r.kind}>
              {i > 0 && <Divider />}
              <ResetRow reset={r} onPress={() => pick(r.kind)} />
            </View>
          ))}
        </Card>
        <View style={{ flex: 1 }} />
        <SupportRow />
      </>
    );
  } else if (finished) {
    body = <AfterReset key={round} kind={kind} onClose={onClose} onAnother={back} />;
  } else {
    const r = RESETS.find((x) => x.kind === kind);
    body = (
      <>
        <Row gap={12}>
          <IconBubble name={r.icon} />
          <View style={{ flex: 1 }}>
            <T variant="h2" accessibilityRole="header">{r.name}</T>
            <T variant="small">{r.time}</T>
          </View>
        </Row>
        {kind === 'breathe' && <Breathe key={round} onDone={done} onStop={back} />}
        {kind === 'ground' && <Ground key={round} onDone={done} />}
        {kind === 'stretch' && <Stretch key={round} onDone={done} onStop={back} />}
        {kind === 'kind' && <KindWords key={round} onDone={done} />}
      </>
    );
  }
  return (
    <FullScreen title="Take a minute" label="Close" icon="close" onClose={onClose}>
      {body}
    </FullScreen>
  );
}

// Keeps track of the open screens. It wraps the PortalHost, so everything inside the panels can
// open the others ("Need to talk?" can open on top of "Take a minute" and goes back to it).
export function WellbeingProvider({ children }) {
  const [minute, setMinute] = useState(null); // { kind, at } while open
  const [support, setSupport] = useState(false);
  const value = {
    minute,
    support,
    openMinute: (kind) => setMinute({ kind: kind || null, at: Date.now() }),
    closeMinute: () => setMinute(null),
    openSupport: () => setSupport(true),
    closeSupport: () => setSupport(false),
  };
  return <WellbeingContext.Provider value={value}>{children}</WellbeingContext.Provider>;
}

// The open panels. Goes inside the PortalHost.
export function WellbeingScreens() {
  const { minute, support, closeMinute, closeSupport } = useWellbeing();
  return (
    <>
      {minute && <TakeMinute key={minute.at} start={minute.kind} onClose={closeMinute} />}
      {support && <SupportScreen onClose={closeSupport} />}
    </>
  );
}
