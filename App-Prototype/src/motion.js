// Animation helpers. Everything here respects Reduce motion: the profile toggle or the phone's own setting.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useApp } from './state';

export function useReduceMotion() {
  const { settings } = useApp();
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((on) => alive && setSystem(!!on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (on) => setSystem(!!on));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return system || !!settings?.reduceMotion;
}

export const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

// Milliseconds since `runKey` last changed, counting up to `total` and then stopping.
// With Reduce motion it jumps straight to the end, so things just appear.
export function useElapsed(runKey, total) {
  const reduce = useReduceMotion();
  const [elapsed, setElapsed] = useState(reduce ? total : 0);
  useEffect(() => {
    if (reduce) {
      setElapsed(total);
      return undefined;
    }
    let frame;
    const start = Date.now();
    const tick = () => {
      const ms = Date.now() - start;
      setElapsed(Math.min(ms, total));
      if (ms < total) frame = requestAnimationFrame(tick);
    };
    setElapsed(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [runKey, total, reduce]);
  return elapsed;
}

// ---- Springs and gestures ----
// Springs are set by how quick they feel (response, in seconds) and how much they bounce
// (damping ratio: 1 = no bounce, lower = bouncier), then turned into the stiffness and damping Animated wants.
export function spring(response = 0.4, dampingRatio = 1) {
  const stiffness = Math.pow((2 * Math.PI) / response, 2);
  const damping = (4 * Math.PI * dampingRatio) / response;
  return { stiffness, damping, mass: 1, overshootClamping: false, restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01 };
}
export const SPRING = {
  move: spring(0.4, 1), // most things: smooth, no overshoot
  press: spring(0.25, 1), // a card or button pressing in and out
  flick: spring(0.35, 0.8), // only after a swipe, when the gesture had momentum
  sheet: spring(0.35, 1), // sheets sliding up and back down
};

// Where a flick would come to rest, like a scroll slowing down. velocity in px per second.
export const project = (velocity, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);

// Past an edge, follow less and less the further you pull, instead of a hard stop
export const rubberband = (over, size, c = 0.55) => (over * size * c) / (size + c * Math.abs(over));

// Animated's native driver isn't on the web
export const NATIVE = Platform.OS !== 'web';

// True when the phone or browser asks for less see-through layers or more contrast.
// The frosted bars turn solid then, so text on them stays easy to read.
export function useSolidChrome() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.matchMedia) return undefined;
      const q = window.matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)');
      const on = () => setSolid(q.matches);
      on();
      q.addEventListener?.('change', on);
      return () => q.removeEventListener?.('change', on);
    }
    let alive = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      .then((on) => alive && setSolid(!!on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', (on) => setSolid(!!on));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return solid;
}
