// Screen tests: a stand-in for react-native-safe-area-context, on a phone with no notch. Not used by the app.
import type { ReactNode } from "react";

const none = { top: 0, right: 0, bottom: 0, left: 0 };
export const SafeAreaProvider = ({ children }: { children?: ReactNode }) =>
  children;
export const useSafeAreaInsets = () => none;
