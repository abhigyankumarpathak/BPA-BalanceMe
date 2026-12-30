// Welcome, sign up, log in and onboarding. Accounts are saved in Convex; the demo account stays local.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from 'convex/react';
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from '@convex-dev/auth/methods/username-password/react';
import { api } from '../../convex/_generated/api';
import { useApp, useTheme } from '../state';
import { FONTS } from '../themes';
import { BrandMark, Button, Card, Chip, ChipRow, Disclaimer, Field, focusRing, goToWebsite, Icon, IconBubble, Link, MoodPicker, Row, Screen, Segmented, T, Wordmark } from '../ui';
import { DEFAULT_SETTINGS } from '../../convex/options';
import { DEMO_USER, FOCUS_AREAS, fmt, MOOD_REPLIES } from '../mockData';
import { useSaveMood } from '../data';
import { todayKey } from '../dates';
import { useOauth, useSignInWithGoogle } from '@convex-dev/auth/methods/google/react';

const isEmail = (e) => /^\S+@\S+\.\S+$/.test(e.trim());
// The email is the account's username, so the same address always finds the same account
const cleanEmail = (e) => e.trim().toLowerCase();
const MIN_PASSWORD = 10;

// Turns the backend's error codes into friendly messages, keyed by the field they belong to
function accountError(userError) {
  switch (userError?.error) {
    case 'USER_NOT_FOUND':
      return { email: 'No account uses this email yet. Create one instead?' };
    case 'USERNAME_TAKEN':
      return { email: 'An account with this email already exists. Log in instead?' };
    case 'INVALID_CREDENTIALS':
      return { password: "That password isn't right. Try again." };
    case 'PASSWORD_TOO_SHORT':
      return { password: `Use at least ${MIN_PASSWORD} characters.` };
    case 'PASSWORD_TOO_LONG':
      return { password: 'That password is too long.' };
    case 'PASSWORD_TOO_COMMON':
      return { password: 'That password is too common. Try something more unique.' };
    case 'PASSWORD_HAS_SURROUNDING_WHITESPACE':
      return { password: 'Remove the spaces at the start or end of your password.' };
    case 'RATE_LIMITED':
      return { password: 'Too many tries. Wait a minute, then try again.' };
    default:
      return { password: "We couldn't reach BalanceMe. Check your connection and try again." };
  }
}

// Sample legal text for the prototype
const TERMS = [
  'BalanceMe is a tool for building healthier digital habits. It is not medical or mental health advice.',
  'You must be 13 or older to create an account.',
  'Be kind. Do not use BalanceMe to harass or harm others.',
  'You can delete your account at any time.',
];
const PRIVACY = [
  'Your screen time, moods and reflections stay private unless you choose to share them.',
  'We never sell your personal data.',
  'Friends only see your first name, plus your level if you turn that on. Study rooms are for friends only.',
  'You can download or delete your data at any time.',
];

function Shell({ children, onBack }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}
    >
      {onBack && (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ focused }) => [
            { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 16, marginTop: 8, borderRadius: 12 },
            focusRing(t, focused),
          ]}
        >
          <Icon name="chevron-back" size={20} color={t.primary} />
          <Text style={{ color: t.primary, fontFamily: FONTS.bold, fontSize: 16 }}>Back</Text>
        </Pressable>
      )}
      <Screen style={{ paddingBottom: insets.bottom + 32, gap: 16 }}>{children}</Screen>
    </KeyboardAvoidingView>
  );
}

function GoogleButton() {
  const t = useTheme();
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (Platform.OS !== 'web') return null;

  const start = async () => {
    setBusy(true);
    setFailed(false);
    const result = await signIn();
    if (result.status === 'error') {
      setBusy(false);
      setFailed(true);
    }
  };

  const message =
    flowError?.error === 'ACCESS_DENIED'
      ? 'Google sign-in was canceled.'
      : failed || flowError
        ? "Google sign-in didn't work. Please try again."
        : null;

  return (
    <View style={{ gap: 8 }}>
      <Button title={busy ? 'Opening Google…' : 'Continue with Google'} variant="secondary" icon="logo-google" onPress={start} disabled={busy} />
      {message && <T variant="small" weight="semibold" style={{ color: t.error }}>{message}</T>}
    </View>
  );
}

function Welcome({ go }) {
  const t = useTheme();
  const { setUser } = useApp();
  return (
    <Shell>
      <Pressable
        onPress={goToWebsite}
        accessibilityRole="link"
        accessibilityLabel="Back to the BalanceMe website"
        style={({ focused }) => [
          { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 44, paddingRight: 8, borderRadius: 12 },
          focusRing(t, focused),
        ]}
      >
        <Icon name="chevron-back" size={18} color={t.primary} />
        <Text style={{ color: t.primary, fontFamily: FONTS.bold, fontSize: 15 }}>Website</Text>
      </Pressable>
      <View style={{ alignItems: 'center', gap: 14, marginTop: 4 }}>
        <View style={{ width: 128, height: 128, borderRadius: 64, backgroundColor: t.mint, alignItems: 'center', justifyContent: 'center' }}>
          <BrandMark size={76} />
        </View>
        <Wordmark size={38} />
        <T variant="h2" style={{ color: t.primary, fontFamily: FONTS.heavy, fontSize: 18 }}>Less screen. More you.</T>
        <T variant="muted" style={{ textAlign: 'center', maxWidth: 320 }}>
          Understand your screen time, set goals that fit your life and feel better offline. No shame,
          no strict limits.
        </T>
      </View>
      <Card>
        {[
          ['bar-chart-outline', 'See where your time really goes'],
          ['flag-outline', 'Set flexible goals that fit your life'],
          ['happy-outline', 'Check in with how you feel'],
          ['notifications-outline', 'Get kind nudges, not guilt trips'],
        ].map(([icon, label]) => (
          <Row key={label}>
            <IconBubble name={icon} />
            <T weight="semibold" style={{ flex: 1 }}>{label}</T>
          </Row>
        ))}
      </Card>
      <Button title="Create an account" onPress={() => go('signup')} />
      <Button title="I already have an account" variant="secondary" onPress={() => go('login')} />
      <GoogleButton />
      <Button title="Skip login and look around" variant="ghost" iconRight="arrow-forward" onPress={() => setUser(DEMO_USER)} />
      <Disclaimer />
    </Shell>
  );
}

function Login({ go }) {
  const { setUser } = useApp();
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [resetMsg, setResetMsg] = useState(false);

  // On success the app loads the account and moves on by itself (see Root in App.js)
  const submit = async () => {
    const e = {};
    if (!isEmail(email)) e.email = 'Enter a valid email address.';
    if (!password) e.password = 'Enter your password.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const result = await signIn({ username: cleanEmail(email), password });
    if (result.status !== 'complete') setErrors(accountError(result.userError));
  };

  return (
    <Shell onBack={() => go('welcome')}>
      <View style={{ gap: 4 }}>
        <T variant="title">Welcome back</T>
        <T variant="muted">Log in to pick up where you left off.</T>
      </View>
      <Field label="Email" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" />
      <Field label="Password" value={password} onChangeText={setPassword} error={errors.password} secureTextEntry placeholder="Your password" />
      <T style={{ alignSelf: 'flex-end' }}>
        <Link onPress={() => setResetMsg(true)}>Forgot password?</Link>
      </T>
      {resetMsg && <T variant="small">In the real app, we would email you a link to reset your password.</T>}
      <Button title={pending ? 'Logging in…' : 'Log in'} onPress={submit} disabled={pending} />
      <Button title="Use demo account" variant="secondary" icon="person-outline" onPress={() => setUser(DEMO_USER)} />
      <T variant="muted" style={{ textAlign: 'center' }}>
        New here? <Link onPress={() => go('signup')}>Create an account</Link>
      </T>
      <Disclaimer />
    </Shell>
  );
}

function SignUp({ go, onDone }) {
  const t = useTheme();
  const { setOnboarding } = useApp();
  const { signUp, pending } = useSignUpWithUsernamePassword(api.auth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agree, setAgree] = useState(false);
  const [doc, setDoc] = useState(null);
  const [errors, setErrors] = useState({});

  const submit = async () => {
    const e = {};
    if (!name.trim()) e.name = 'Tell us what to call you.';
    if (!isEmail(email)) e.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD) e.password = `Use at least ${MIN_PASSWORD} characters.`;
    if (confirm !== password) e.confirm = "Passwords don't match.";
    if (!agree) e.agree = 'Please agree to continue.';
    setErrors(e);
    if (Object.keys(e).length) return;
    // Flag onboarding first, so the new login doesn't skip straight past it
    setOnboarding(true);
    const result = await signUp({ username: cleanEmail(email), password });
    if (result.status === 'complete') {
      onDone({ name: name.trim(), email: cleanEmail(email) });
    } else {
      setOnboarding(false);
      setErrors(accountError(result.userError));
    }
  };

  const docLink = (key, label) => (
    <Text
      style={{ color: t.primary, fontFamily: FONTS.bold, textDecorationLine: 'underline' }}
      onPress={(e) => {
        e?.stopPropagation?.();
        setDoc(key);
      }}
    >
      {label}
    </Text>
  );

  return (
    <Shell onBack={() => go('welcome')}>
      <View style={{ gap: 4 }}>
        <T variant="title">Create your account</T>
        <T variant="muted">It takes less than a minute.</T>
      </View>
      <Field label="First name" value={name} onChangeText={setName} error={errors.name} placeholder="Jordan" autoComplete="given-name" />
      <Field label="Email" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" />
      <Field label="Password" value={password} onChangeText={setPassword} error={errors.password} secureTextEntry placeholder={`At least ${MIN_PASSWORD} characters`} />
      <Field label="Confirm password" value={confirm} onChangeText={setConfirm} error={errors.confirm} secureTextEntry placeholder="Type it again" />
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48 }}>
        <Pressable
          onPress={() => setAgree(!agree)}
          accessibilityRole="checkbox"
          accessibilityLabel="I agree to the Terms of Use and Privacy Policy"
          aria-checked={agree}
          hitSlop={12}
          style={({ focused }) => [
            {
              width: 28,
              height: 28,
              borderRadius: 8,
              borderWidth: 2,
              borderColor: errors.agree && !agree ? t.error : t.primary,
              backgroundColor: agree ? t.primary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            },
            focusRing(t, focused),
          ]}
        >
          {agree && <Icon name="checkmark" size={18} color={t.onPrimary} />}
        </Pressable>
        <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: t.text, fontFamily: FONTS.regular }} onPress={() => setAgree(!agree)}>
          I agree to the {docLink('terms', 'Terms of Use')} and {docLink('privacy', 'Privacy Policy')}.
        </Text>
      </View>
      {doc && (
        <Card tone="mint">
          <T variant="h2">{doc === 'terms' ? 'Terms of Use' : 'Privacy Policy'} (sample)</T>
          {(doc === 'terms' ? TERMS : PRIVACY).map((line) => (
            <T key={line} variant="muted">• {line}</T>
          ))}
          <Button
            small
            title={agree ? 'Close' : 'I agree'}
            icon={agree ? undefined : 'checkmark'}
            onPress={() => {
              setAgree(true);
              setDoc(null);
            }}
          />
        </Card>
      )}
      {errors.agree && <T variant="small" weight="semibold" style={{ color: t.error }}>{errors.agree}</T>}
      <Button title={pending ? 'Creating account…' : 'Create account'} onPress={submit} disabled={pending} />
      <T variant="muted" style={{ textAlign: 'center' }}>
        Already have an account? <Link onPress={() => go('login')}>Log in</Link>
      </T>
      <Disclaimer />
    </Shell>
  );
}

const LIMITS = [120, 180, 210, 240, 300];

function Onboarding({ pending }) {
  const t = useTheme();
  const { setUser, setOnboarding, updateSettings } = useApp();
  const saveName = useMutation(api.users.setName);
  const saveMood = useSaveMood();
  const [step, setStep] = useState(0);
  const [focusAreas, setFocusAreas] = useState(DEFAULT_SETTINGS.focusAreas);
  const [dailyLimit, setDailyLimit] = useState(DEFAULT_SETTINGS.dailyGoalMinutes);
  const [mood, setMood] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const finish = async () => {
    setSaving(true);
    setError(false);
    try {
      await saveName({ name: pending.name });
    } catch {
      // Not fatal: the account still works, and the name falls back to the email
    }
    try {
      await updateSettings({ dailyGoalMinutes: dailyLimit, focusAreas });
      // The mood from this step becomes today's check-in on the Reflection tab
      if (mood) await saveMood({ date: todayKey(), mood });
    } catch {
      setSaving(false);
      setError(true);
      return;
    }
    setUser(pending);
    setOnboarding(false);
  };

  const toggleArea = (a) =>
    setFocusAreas((as) => (as.includes(a) ? as.filter((x) => x !== a) : [...as, a]));

  const steps = [
    {
      title: `Nice to meet you, ${pending.name}!`,
      sub: 'What would you like to work on? Pick as many as you like.',
      body: (
        <ChipRow>
          {FOCUS_AREAS.map((a) => (
            <Chip key={a} label={a} selected={focusAreas.includes(a)} onPress={() => toggleArea(a)} />
          ))}
        </ChipRow>
      ),
    },
    {
      title: 'Pick a daily screen time plan',
      sub: 'This is a starting point, not a rule. You can change it anytime.',
      body: (
        <Segmented value={dailyLimit} onChange={setDailyLimit} options={LIMITS.map((m) => ({ value: m, label: fmt(m) }))} />
      ),
    },
    {
      title: 'How are you feeling right now?',
      sub: "BalanceMe is about how you feel, not just your screen time. Quick check-ins help you spot what affects your mood.",
      body: (
        <View style={{ gap: 12 }}>
          <MoodPicker value={mood} onChange={setMood} />
          {mood && <T>{MOOD_REPLIES[mood]}</T>}
        </View>
      ),
    },
  ];
  const s = steps[step];
  const last = step === steps.length - 1;

  return (
    // No way back to sign-up from the first step: the account already exists by then
    <Shell onBack={step ? () => setStep(step - 1) : undefined}>
      {/* Step progress in the pop color */}
      <Row gap={6}>
        {steps.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? t.pop : t.mint }} />
        ))}
      </Row>
      <T variant="small" weight="semibold">Step {step + 1} of {steps.length}</T>
      <View style={{ gap: 6 }}>
        <T variant="title">{s.title}</T>
        <T variant="muted">{s.sub}</T>
      </View>
      <Card>{s.body}</Card>
      {error && (
        <T variant="small" weight="semibold" style={{ color: t.error }}>
          Couldn't save. Check your connection and try again.
        </T>
      )}
      <Button
        title={last ? (saving ? 'Saving…' : 'Start using BalanceMe') : 'Next'}
        icon={last ? 'leaf' : undefined}
        iconRight={last ? undefined : 'arrow-forward'}
        disabled={saving}
        onPress={() => (last ? finish() : setStep(step + 1))}
      />
    </Shell>
  );
}

export default function AuthFlow() {
  const [screen, setScreen] = useState('welcome');
  const [pending, setPending] = useState(null);

  if (screen === 'login') return <Login go={setScreen} />;
  if (screen === 'signup')
    return (
      <SignUp
        go={setScreen}
        onDone={(u) => {
          setPending(u);
          setScreen('onboarding');
        }}
      />
    );
  if (screen === 'onboarding' && pending) return <Onboarding pending={pending} />;
  return <Welcome go={setScreen} />;
}
