// Shared building blocks used by every screen.
// Design rules: cards are white with a soft shadow (no border), mint is for the one callout on a screen,
// teal is for actions, and the pop color is for small accents only (progress, rings, the active tab).
import { createContext, Fragment, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animated, Linking, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp, useOffline, useTheme } from './state';
import { BRAND, FONTS, tint } from './themes';
import Svg, { Circle, Line } from 'react-native-svg';
import { fmt, MOODS } from './mockData';
import { NATIVE, project, rubberband, SPRING, useReduceMotion } from './motion';

// Leave the app for the BalanceMe website. On the web the app lives at /app/, so the site is one level up.
export const WEBSITE_URL = 'https://bpa-balanceme.onrender.com';
export function goToWebsite() {
  if (Platform.OS === 'web') window.location.href = '/';
  else Linking.openURL(WEBSITE_URL);
}

// Keyboard focus ring in the user's pop color. Web only, and only after the Tab key is used,
// so tapping or clicking never leaves a ring behind.
let keyboardNav = false;
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => { if (e.key === 'Tab') keyboardNav = true; }, true);
  window.addEventListener('pointerdown', () => { keyboardNav = false; }, true);
}
export const focusRing = (t, focused) =>
  Platform.OS === 'web' && focused && keyboardNav
    ? { outlineStyle: 'solid', outlineWidth: 3, outlineColor: t.pop, outlineOffset: 2 }
    : null;

// One spacing scale for every screen: page edge 20, 16 between cards, 20 inside a card, 12 between things in a card
export const SPACE = { page: 20, gap: 16, card: 20, inner: 12 };

// Room the floating tab bar takes at the bottom, so the last card can scroll clear of it
export const ChromeContext = createContext({ bottom: 0 });

export function Screen({ children, style }) {
  const t = useTheme();
  const { bottom } = useContext(ChromeContext);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={[{ padding: SPACE.page, paddingTop: 8, paddingBottom: bottom + 40, gap: SPACE.gap }, style]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function T({ variant = 'body', weight, style, children, ...rest }) {
  const t = useTheme();
  const v = {
    big: { fontSize: 40, fontFamily: FONTS.head, color: t.text, letterSpacing: -0.8 },
    title: { fontSize: 28, fontFamily: FONTS.head, color: t.text, letterSpacing: -0.3 },
    h2: { fontSize: 18, fontFamily: FONTS.head, color: t.text, letterSpacing: -0.2 },
    body: { fontSize: 15, fontFamily: FONTS.regular, color: t.text, lineHeight: 22 },
    muted: { fontSize: 14, fontFamily: FONTS.regular, color: t.muted, lineHeight: 20 },
    small: { fontSize: 13, fontFamily: FONTS.regular, color: t.muted, lineHeight: 18 },
    // labels above fields and option rows
    label: { fontSize: 13, fontFamily: FONTS.bold, color: t.text, lineHeight: 18 },
  }[variant];
  return (
    <Text style={[v, weight && { fontFamily: FONTS[weight] }, style]} {...rest}>
      {children}
    </Text>
  );
}

export function Icon({ name, size = 22, color, style }) {
  const t = useTheme();
  return <Ionicons name={name} size={size} color={color || t.text} style={style} />;
}

export function Card({ children, style, tone = 'surface' }) {
  const t = useTheme();
  const bg = { surface: t.surface, mint: t.mint }[tone] || t.surface;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: t.radius,
          padding: SPACE.card,
          gap: SPACE.inner,
          boxShadow: tone === 'surface' ? t.shadow : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children, style, gap = 12 }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Button({ title, onPress, variant = 'primary', icon, iconRight, disabled, style, small, label }) {
  const t = useTheme();
  const v = {
    primary: { bg: t.primary, fg: t.onPrimary, border: t.primary },
    secondary: { bg: 'transparent', fg: t.primary, border: t.primary },
    ghost: { bg: 'transparent', fg: t.muted, border: 'transparent' },
  }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!!disabled}
      style={({ pressed, focused }) => [
        {
          minHeight: small ? 44 : 52,
          paddingHorizontal: small ? 16 : 22,
          borderRadius: 999,
          backgroundColor: v.bg,
          borderWidth: 1.5,
          borderColor: v.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed && !disabled ? 0.97 : 1 }],
          boxShadow: variant === 'primary' && !disabled ? '0px 4px 12px rgba(31, 95, 91, 0.18)' : undefined,
        },
        focusRing(t, focused),
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 16 : 18} color={v.fg} />}
      <Text style={{ color: v.fg, fontFamily: FONTS.bold, fontSize: small ? 14 : 16 }}>{title}</Text>
      {iconRight && <Icon name={iconRight} size={small ? 16 : 18} color={v.fg} />}
    </Pressable>
  );
}

export function Field({ label, error, style, multiline, value, ...props }) {
  const t = useTheme();
  return (
    <View style={[{ gap: 6 }, style]}>
      {label && <T variant="label">{label}</T>}
      <TextInput
        value={value}
        placeholderTextColor={t.hint}
        accessibilityLabel={label}
        multiline={multiline}
        style={{
          minHeight: multiline ? 84 : 52,
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: error ? t.error : t.line,
          backgroundColor: t.surface,
          color: t.text,
          fontFamily: FONTS.regular,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 0,
          fontSize: 16,
          // italic while empty, so the example text never looks like something already typed
          fontStyle: value ? 'normal' : 'italic',
          textAlignVertical: multiline ? 'top' : 'center',
        }}
        {...props}
      />
      {error ? <Text style={{ color: t.error, fontSize: 13, fontFamily: FONTS.semibold }}>{error}</Text> : null}
    </View>
  );
}

// `block` makes a full-width option row, for lists of longer choices
export function Chip({ label, selected, onPress, icon, disabled, a11yLabel, block }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      aria-pressed={!!selected}
      aria-disabled={!!disabled}
      style={({ focused, pressed }) => [
        {
          minHeight: 44,
          paddingHorizontal: 16,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: selected ? t.primary : t.mint,
          opacity: disabled ? 0.5 : 1,
          transform: [{ scale: pressed && !disabled ? 0.96 : 1 }],
        },
        block && { alignSelf: 'stretch', borderRadius: 14, minHeight: 48 },
        focusRing(t, focused),
      ]}
    >
      {icon && <Icon name={icon} size={16} color={selected ? t.onPrimary : t.text} />}
      <Text style={{ flexShrink: 1, color: selected ? t.onPrimary : t.text, fontFamily: FONTS.semibold, fontSize: 14 }}>{label}</Text>
      {block && selected && <Icon name="checkmark" size={18} color={t.onPrimary} style={{ marginLeft: 'auto' }} />}
    </Pressable>
  );
}

// Pick one from a short list of options, laid out in one even row.
// `rows` (a list of option lists) splits a longer list over a few rows in the same control.
export function Segmented({ options, rows, value, onChange, label }) {
  const t = useTheme();
  const lines = rows || [options];
  return (
    <View style={{ gap: 8 }}>
      {label ? <T variant="label">{label}</T> : null}
      <View role="radiogroup" aria-label={label} style={{ gap: 4, padding: 4, borderRadius: lines.length > 1 ? 26 : 999, backgroundColor: t.mint }}>
        {lines.map((line, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 4 }}>
            {line.map((o) => {
              const on = o.value === value;
              return (
                <Pressable
                  key={String(o.value)}
                  onPress={() => onChange(o.value)}
                  accessibilityRole="radio"
                  role="radio"
                  aria-checked={on}
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={o.a11y || o.label}
                  style={({ focused, pressed }) => [
                    // grow from the label's own width, so a longer label like "No sound" never gets cut off
                    { flexGrow: 1, flexBasis: 'auto', minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, backgroundColor: on ? t.primary : 'transparent', transform: [{ scale: pressed ? 0.96 : 1 }] },
                    focusRing(t, focused),
                  ]}
                >
                  <Text numberOfLines={1} style={{ color: on ? t.onPrimary : t.text, fontFamily: FONTS.semibold, fontSize: 14 }}>{o.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

// A label with its controls underneath
export function Group({ label, hint, children }) {
  return (
    <View style={{ gap: 8 }}>
      {label ? <T variant="label">{label}</T> : null}
      {children}
      {hint ? <T variant="small">{hint}</T> : null}
    </View>
  );
}

// Teal text action, for "See all" style links. Still 44px tall to tap.
export function TextButton({ title, onPress, icon, leadIcon, label, expanded, style }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={expanded}
      hitSlop={4}
      style={({ focused }) => [
        { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 2, borderRadius: 10 },
        focusRing(t, focused),
        style,
      ]}
    >
      {leadIcon && <Icon name={leadIcon} size={18} color={t.primary} />}
      <Text style={{ color: t.primary, fontFamily: FONTS.bold, fontSize: 15 }}>{title}</Text>
      {icon && <Icon name={icon} size={18} color={t.primary} />}
    </Pressable>
  );
}

// Section title with an optional action on the right
export function SectionHeader({ title, sub, action }) {
  return (
    <Row style={{ alignItems: 'center', marginTop: 8 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h2" accessibilityRole="header">{title}</T>
        {sub ? <T variant="muted" aria-live="polite">{sub}</T> : null}
      </View>
      {action}
    </Row>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.line }} />;
}

// Quiet line of extra info that sits on the page, not in a card
export function QuietRow({ icon, children }) {
  const t = useTheme();
  return (
    <Row gap={10} style={{ paddingHorizontal: 4 }}>
      {icon && <Icon name={icon} size={18} color={t.muted} />}
      <T variant="muted" style={{ flex: 1 }} aria-live="polite">{children}</T>
    </Row>
  );
}

// A quiet row that opens something: icon, a bold lead-in, a muted line and a chevron
export function LinkRow({ icon, title, children, onPress, label, dot }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label || `${title} ${children || ''}`.trim()}
      style={({ focused, pressed }) => [
        { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, borderRadius: 12, opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        focusRing(t, focused),
      ]}
    >
      {icon && <Icon name={icon} size={18} color={t.primary} />}
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, fontFamily: FONTS.regular, color: t.muted }}>
        <Text style={{ fontFamily: FONTS.bold, color: t.primary }}>{title}</Text>
        {children ? ` ${children}` : null}
      </Text>
      {dot && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.pop }} />}
      <Icon name="chevron-forward" size={18} color={t.primary} />
    </Pressable>
  );
}

export const SAVE_ERROR = "Couldn't save. Check your connection and try again.";

// Error message box, announced as soon as it shows
export function ErrorNote({ children = SAVE_ERROR }) {
  const t = useTheme();
  return (
    <View aria-live="assertive" accessibilityLiveRegion="assertive" style={{ padding: 12, borderRadius: 14, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.error }}>
      <T variant="small" weight="semibold" style={{ color: t.error }}>{children}</T>
    </View>
  );
}

// Inline error text inside a form
export function ErrorText({ children = SAVE_ERROR }) {
  const t = useTheme();
  return (
    <T variant="small" weight="semibold" style={{ color: t.error }} aria-live="assertive">
      {children}
    </T>
  );
}

export function ChipRow({ children }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

// Small label tinted with the pop color (pine text keeps it readable on every option)
export function PopChip({ label, icon }) {
  const t = useTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: t.mint,
        borderWidth: 1.5,
        borderColor: t.pop,
      }}
    >
      {icon && <Icon name={icon} size={14} color={t.text} />}
      <Text style={{ color: t.text, fontFamily: FONTS.semibold, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

// The whole row is the switch, so the touch target is the full row, not just the small track
export function ToggleRow({ title, subtitle, value, onValueChange, icon }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      role="switch"
      aria-checked={!!value}
      accessibilityState={{ checked: !!value }}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ focused }) => [{ minHeight: 52, borderRadius: 14 }, focusRing(t, focused)]}
    >
      <Row style={{ minHeight: 52 }}>
        {icon && <IconBubble name={icon} />}
        <View style={{ flex: 1 }}>
          <T weight="semibold">{title}</T>
          {subtitle ? <T variant="small">{subtitle}</T> : null}
        </View>
        <View
          style={{
            width: 48,
            height: 28,
            borderRadius: 14,
            padding: 3,
            backgroundColor: value ? t.primary : t.switchOff,
            alignItems: value ? 'flex-end' : 'flex-start',
          }}
        >
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#ffffff' }} />
        </View>
      </Row>
    </Pressable>
  );
}

// Progress bars use the pop color unless a card already has its pop accent somewhere else
export function Progress({ value, height = 8, color }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={{ height, borderRadius: height, backgroundColor: t.mint, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: height, backgroundColor: color || t.pop }} />
    </View>
  );
}

export function IconBubble({ name, size = 18, tone = 'mint', box = 38 }) {
  const t = useTheme();
  // mint and sage bubbles get teal icons, peach bubbles get the darker orange (4.1:1, fine for icons)
  const bg = { mint: t.mint, sage: t.sageSoft, peach: t.peachSoft, pop: t.pop, white: t.surface }[tone] || t.mint;
  // pop bubbles get pine icons, since the pop colors are too light for icons on a tint
  const fg = tone === 'peach' ? t.orangeText : tone === 'pop' ? t.text : t.primary;
  return (
    <View style={{ width: box, height: box, borderRadius: box * 0.34, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size} color={fg} />
    </View>
  );
}

export function MoodPicker({ value, onChange }) {
  const t = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between' }} gap={6}>
      {MOODS.map((m) => {
        const on = m.value === value;
        return (
          <Pressable
            key={m.value}
            onPress={() => onChange(m.value)}
            accessibilityRole="button"
            accessibilityLabel={`Mood: ${m.label}`}
            accessibilityState={{ selected: on }}
            aria-pressed={on}
            style={({ focused }) => [
              {
                flex: 1,
                alignItems: 'center',
                paddingVertical: 8,
                borderRadius: 14,
                backgroundColor: on ? t.primary : 'transparent',
              },
              focusRing(t, focused),
            ]}
          >
            <Text style={{ fontSize: 28 }}>{m.emoji}</Text>
            <Text style={{ fontSize: 13, fontFamily: FONTS.semibold, color: on ? t.onPrimary : t.muted }}>{m.label}</Text>
          </Pressable>
        );
      })}
    </Row>
  );
}

export function Disclaimer() {
  const t = useTheme();
  const { isDemo } = useApp();
  return (
    <View
      accessibilityRole="text"
      style={{
        flexDirection: 'row',
        gap: 10,
        padding: 12,
        borderRadius: 14,
        backgroundColor: t.mint,
      }}
    >
      <Icon name="information-circle-outline" size={18} color={t.muted} />
      {isDemo ? (
        <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: t.muted, fontFamily: FONTS.regular }}>
          <Text style={{ fontFamily: FONTS.bold }}>Demo account. </Text>
          This is sample data, and nothing you change here is saved. BalanceMe isn't a replacement for professional help. If you need
          support, tap Need to talk?
        </Text>
      ) : (
        <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: t.muted, fontFamily: FONTS.regular }}>
          <Text style={{ fontFamily: FONTS.bold }}>Student prototype. </Text>
          Everything you log is saved to your account. BalanceMe can't read your
          phone's real screen time yet, so you add it yourself. BalanceMe isn't a replacement for professional help. If you need
          support, tap Need to talk?
        </Text>
      )}
    </View>
  );
}

// Key for the screen time bar charts: shapes and words, so over plan never depends on color alone
export function PlanLegend({ plan }) {
  const t = useTheme();
  return (
    <Row gap={14} style={{ flexWrap: 'wrap' }}>
      <Row gap={6}>
        <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: t.primary }} />
        <T variant="small">At or under plan</T>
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
  );
}

// Title block at the top of each tab, with today's date in a pop chip
export function ScreenIntro({ title, desc }) {
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <View style={{ gap: 6, marginBottom: 8 }}>
      <PopChip label={date} icon="calendar-outline" />
      <T variant="title" accessibilityRole="header" style={{ marginTop: 4 }}>{title}</T>
      <T variant="muted">{desc}</T>
    </View>
  );
}

// Loading placeholder in the shape of the card that is on its way
export function Skeleton({ height = 160 }) {
  const t = useTheme();
  return (
    <View
      accessibilityLabel="Loading"
      style={{ height, borderRadius: t.radius, backgroundColor: t.mint, opacity: 0.8 }}
    />
  );
}

// Skeletons while an account's data loads. If the connection is down, a clear message with a retry instead.
export function Loading({ heights = [200] }) {
  const [attempt, setAttempt] = useState(0);
  const offline = useOffline(attempt);
  if (!offline) return heights.map((h, i) => <Skeleton key={i} height={h} />);
  return (
    <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
      <IconBubble name="cloud-offline-outline" size={26} box={56} />
      <T variant="h2" accessibilityRole="header" style={{ textAlign: 'center' }}>You're offline</T>
      <T variant="muted" style={{ textAlign: 'center', maxWidth: 280 }} aria-live="polite">
        We can't load your data right now. Check your connection, then try again.
      </T>
      <Button title="Try again" icon="refresh" variant="secondary" small onPress={() => setAttempt((n) => n + 1)} />
    </Card>
  );
}

// Inline text link in teal
export function Link({ children, onPress, label }) {
  const t = useTheme();
  return (
    <Text onPress={onPress} accessibilityRole="link" accessibilityLabel={label} style={{ color: t.primary, fontFamily: FONTS.bold, textDecorationLine: 'underline' }}>
      {children}
    </Text>
  );
}

// Sheets and toasts render into the PortalHost, which covers the whole app (tab bar included)
// but stays inside the phone frame on a computer.
const PortalContext = createContext(null);

export function PortalHost({ children }) {
  const [items, setItems] = useState({});
  const host = useMemo(
    () => ({
      mount: (key, el) => setItems((all) => ({ ...all, [key]: el })),
      unmount: (key) =>
        setItems((all) => {
          const { [key]: _gone, ...rest } = all;
          return rest;
        }),
    }),
    [],
  );
  return (
    <PortalContext.Provider value={host}>
      <View style={{ flex: 1 }}>
        {children}
        {Object.entries(items).map(([key, el]) => (
          <Fragment key={key}>{el}</Fragment>
        ))}
      </View>
    </PortalContext.Provider>
  );
}

export function Portal({ children }) {
  const host = useContext(PortalContext);
  const key = useId();
  useEffect(() => {
    host.mount(key, children);
  });
  useEffect(() => () => host.unmount(key), [host, key]);
  return null;
}

// Keeps Tab and Shift+Tab cycling inside `box` (web only)
const FOCUSABLE = 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])';
export function trapTab(e, box) {
  if (!box?.querySelectorAll) return;
  const items = [...box.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const inside = box.contains(document.activeElement);
  if (e.shiftKey && (!inside || document.activeElement === first || document.activeElement === box)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
    e.preventDefault();
    first.focus();
  }
}

// Bottom sheet with a dimmed backdrop. Tapping outside or pressing Escape closes it.
// Slides up from the bottom. Drag the top of it down, or flick it, to close: it leaves the way it came.
// Opening it again while it's still sliding away turns it around from where it is.
export function Sheet({ visible, title, onClose, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const { height: screenH } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [panelH, setPanelH] = useState(0);
  const y = useRef(new Animated.Value(screenH)).current; // how far below its open spot the panel is
  const fade = useRef(new Animated.Value(1)).current; // Reduce motion fades instead of sliding
  const panel = useRef(null);
  const live = useRef(screenH);
  const start = useRef(0);
  const leaving = useRef(false);
  const height = useRef(screenH);
  height.current = panelH || screenH;
  // keep showing what was there while it slides away, even if the screen behind has cleared it
  const kept = useRef({ title, children });
  if (visible) kept.current = { title, children };
  const shown = kept.current;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const id = y.addListener(({ value }) => {
      live.current = value;
    });
    return () => y.removeListener(id);
  }, [y]);

  const leave = (velocity = 0) => {
    leaving.current = true;
    const done = ({ finished }) => finished && leaving.current && setMounted(false);
    if (reduce) Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: NATIVE }).start(done);
    else
      Animated.spring(y, { toValue: height.current + 60, velocity, ...SPRING.sheet, restDisplacementThreshold: 1, restSpeedThreshold: 20, useNativeDriver: NATIVE }).start(done);
  };
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;

  useEffect(() => {
    if (visible) {
      leaving.current = false;
      setMounted(true);
      if (reduce) {
        y.setValue(0);
        fade.setValue(0);
        Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: NATIVE }).start();
      } else {
        fade.setValue(1);
        Animated.spring(y, { toValue: 0, ...SPRING.sheet, useNativeDriver: NATIVE }).start();
      }
      // Move keyboard and screen reader focus into the sheet
      if (Platform.OS === 'web') setTimeout(() => panel.current?.focus?.({ preventScroll: true }), 60);
    } else if (!leaving.current) {
      leave();
    }
  }, [visible]);

  const back = (velocity = 0) => {
    if (reduceRef.current) y.setValue(0);
    else Animated.spring(y, { toValue: 0, velocity, ...(Math.abs(velocity) > 300 ? SPRING.flick : SPRING.sheet), useNativeDriver: NATIVE }).start();
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        // only once the finger has clearly moved up or down, so a tap on the title is still a tap
        onMoveShouldSetPanResponder: (_, g) => !leaving.current && Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          // catch it from where it is on screen right now
          y.stopAnimation((v) => {
            live.current = v;
          });
          start.current = live.current;
        },
        onPanResponderMove: (_, g) => {
          let next = start.current + g.dy;
          if (next < 0) next = -rubberband(-next, height.current);
          y.setValue(next);
        },
        onPanResponderRelease: (_, g) => {
          const v = g.vy * 1000; // px per second
          // close if the flick would carry it past halfway down
          if (live.current + project(v) > height.current / 2) {
            leaveRef.current(v);
            close.current();
          } else back(v);
        },
        onPanResponderTerminate: () => back(),
      }),
    [],
  );

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') trapTab(e, panel.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, onClose]);

  if (!mounted) return null;
  const scrim = y.interpolate({ inputRange: [0, Math.max(1, height.current)], outputRange: [1, 0], extrapolate: 'clamp' });
  return (
    <Portal>
      <View pointerEvents={visible ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(scrim, fade) }]}>
          <Pressable onPress={onClose} accessibilityLabel="Close" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(22, 64, 61, 0.42)' }]} />
        </Animated.View>
        {/* white under the panel's edge, shown only while it's lifted, so a bounce never leaves a gap */}
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 80, backgroundColor: t.surface, opacity: y.interpolate({ inputRange: [-1, 0], outputRange: [1, 0], extrapolate: 'clamp' }) }}
        />
        <Animated.View
          ref={panel}
          role="dialog"
          aria-modal
          aria-label={shown.title}
          accessibilityViewIsModal
          tabIndex={-1}
          onLayout={(e) => setPanelH(Math.round(e.nativeEvent.layout.height))}
          style={{
            backgroundColor: t.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            maxHeight: '92%',
            boxShadow: '0px -8px 30px rgba(22, 64, 61, 0.15)',
            outlineStyle: 'none',
            opacity: fade,
            transform: [{ translateY: y }],
          }}
        >
          <View {...pan.panHandlers} style={{ paddingHorizontal: 20, paddingTop: 10, gap: 16, cursor: 'grab', touchAction: 'none' }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.line }} />
            <T variant="h2" accessibilityRole="header">{shown.title}</T>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ padding: 20, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            {shown.children}
          </ScrollView>
        </Animated.View>
      </View>
    </Portal>
  );
}

// Short message at the bottom of the screen that goes away by itself
export function Toast({ message, onDone, tone }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!message) return undefined;
    const id = setTimeout(() => done.current(), 3000);
    return () => clearTimeout(id);
  }, [message]);
  if (!message) return null;
  return (
    <Portal>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', alignItems: 'center', padding: 20, paddingBottom: insets.bottom + 108 }]}>
        <View
          role="status"
          aria-live="polite"
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            maxWidth: 360,
            paddingVertical: 12,
            paddingHorizontal: 18,
            borderRadius: 18,
            backgroundColor: t.ink,
            boxShadow: '0px 8px 24px rgba(22, 64, 61, 0.25)',
          }}
        >
          <Icon name={tone === 'error' ? 'alert-circle' : 'checkmark-circle'} size={20} color={t.pop} />
          <Text style={{ flexShrink: 1, color: '#ffffff', fontFamily: FONTS.bold, fontSize: 14, lineHeight: 19 }}>{message}</Text>
        </View>
      </View>
    </Portal>
  );
}

// `progress` (0 to 1) turns the thin pop ring into an arc for XP toward the next level
export function Avatar({ size = 34, onPress, progress, label = 'Open profile', dot }) {
  const t = useTheme();
  const { user } = useApp();
  const initial = (user?.name || '?').trim().charAt(0).toUpperCase();
  const ring = Math.max(2, Math.round(size / 26));
  const outer = size + ring * 4;
  const r = (outer - ring) / 2;
  const len = 2 * Math.PI * r;
  const arc = progress !== undefined && progress !== null && (
    <Svg width={outer} height={outer} style={{ position: 'absolute', left: -ring, top: -ring }}>
      <Circle cx={outer / 2} cy={outer / 2} r={r} stroke={t.line} strokeWidth={ring} fill="none" />
      {progress > 0.01 && (
        <Circle
          cx={outer / 2}
          cy={outer / 2}
          r={r}
          stroke={t.pop}
          strokeWidth={ring}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={len * (1 - Math.min(1, progress))}
          transform={`rotate(-90 ${outer / 2} ${outer / 2})`}
        />
      )}
    </Svg>
  );
  // Thin pop-color ring around the avatar (or the XP arc)
  const body = (
    <View style={{ padding: ring, borderRadius: size, borderWidth: ring, borderColor: arc ? 'transparent' : t.pop }}>
      {arc}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: t.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: t.onPrimary, fontFamily: FONTS.head, fontSize: size * 0.44 }}>{initial}</Text>
      </View>
      {dot && <View style={{ position: 'absolute', right: 0, top: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: t.pop, borderWidth: 2, borderColor: t.bg }} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      // at least 44px to tap, even on the web where hitSlop does nothing
      style={({ focused }) => [{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: size }, focusRing(t, focused)]}
    >
      {body}
    </Pressable>
  );
}

// The BalanceMe logo mark (sun, tilted stone, base stone), drawn from the logo kit's proportions
export function BrandMark({ size = 72 }) {
  const k = size / 150;
  const box = (x, y, w, h, r, color) => ({
    position: 'absolute',
    left: x * k,
    top: y * k,
    width: w * k,
    height: h * k,
    borderRadius: r * k,
    backgroundColor: color,
  });
  return (
    <View style={{ width: size, height: size * (145 / 150) }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={box(53, 1, 44, 44, 22, BRAND.sun)} />
      <View style={[box(24, 52, 100, 32, 9, BRAND.stone), { transform: [{ rotate: '-5deg' }] }]}>
        <View style={box(11, 8, 78, 16, 5, BRAND.stoneInner)} />
      </View>
      <View style={box(2, 99, 146, 42, 21, BRAND.base)} />
    </View>
  );
}

export function Wordmark({ size = 22 }) {
  return (
    <Text accessibilityRole="header" accessibilityLabel="BalanceMe" style={{ fontFamily: FONTS.head, fontSize: size, color: BRAND.pine, letterSpacing: -0.3 }}>
      Balance <Text style={{ color: BRAND.me }}>Me</Text>
    </Text>
  );
}

// Header: the brand on the main screens, or a back button and title on inner screens.
// On the main screens it also has the "Take a minute" heart and the avatar with its XP ring.
export function Header({ title, left, onProfile, onMinute, xp, dot }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View
      style={{
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 20,
        backgroundColor: t.bg,
      }}
    >
      {left}
      {title ? (
        <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 19, fontFamily: FONTS.head, color: t.text }}>
          {title}
        </Text>
      ) : (
        <Row gap={8} style={{ flex: 1 }}>
          <BrandMark size={28} />
          {/* smaller on very narrow phones, so it stays on one line */}
          <Wordmark size={width < 350 ? 16 : 21} />
        </Row>
      )}
      {/* On a phone's browser there is no frame around the app, so offer the way back here */}
      {onProfile && Platform.OS === 'web' && width <= 500 && <HeaderButton icon="globe-outline" label="Back to the website" onPress={goToWebsite} />}
      {onMinute && <HeaderButton icon="heart-outline" label="Take a minute" onPress={onMinute} />}
      {onProfile && <Avatar onPress={onProfile} progress={xp?.progress} label={xp?.label} dot={dot} />}
    </View>
  );
}

export function HeaderButton({ icon, label, onPress }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      style={({ focused }) => [
        { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface },
        focusRing(t, focused),
      ]}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
}
