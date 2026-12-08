// Animation helpers. Everything here respects Reduce motion: the profile toggle or the phone's own setting.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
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
