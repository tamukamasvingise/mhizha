import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

// Whether the phone is set to reduce motion ("Remove animations" on Android).
// Asked once when the app opens, then followed, so the first sheet already
// knows. The one place screens ask before they move anything.

let reduced = false;
const listeners = new Set<() => void>();
function set(on: boolean) {
  reduced = on;
  for (const tell of listeners) tell();
}
AccessibilityInfo.addEventListener("reduceMotionChanged", set);
AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});

/** Whether to skip animations now, for code that runs outside drawing. */
export const motionReduced = () => reduced;

/** Whether to skip animations; draws again when the phone's setting changes. */
export function useReduceMotion(): boolean {
  return useSyncExternalStore((changed) => {
    listeners.add(changed);
    return () => void listeners.delete(changed);
  }, motionReduced);
}
