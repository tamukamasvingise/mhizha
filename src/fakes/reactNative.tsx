// A phone screen for screen tests: a stand-in for react-native, with only what
// the app uses. Not used by the app. The screen tests (`*.test.tsx`) get it in
// place of react-native from vitest.config.mts, because React Native's own code
// only runs through Metro's Babel. Each component draws a plain element with the
// name React Native gives it (View, Text, TextInput, RCTSwitch, Image), which is
// what React Native Testing Library looks for, and keeps its props, so tests
// find things by what the User sees and reads and press them the same way.
import {
  createElement,
  useImperativeHandle,
  useState,
  type ReactNode,
  type Ref,
} from "react";

type Props = Record<string, unknown> & {
  children?: ReactNode;
  ref?: Ref<unknown>;
};

/** What the screen reader was asked to say, in order. */
export const announced: string[] = [];
/** The short Android toasts shown, in order. */
export const toasts: string[] = [];
/** What the phone's Back button runs, newest first, as Android does. */
const backHandlers: (() => boolean | null | undefined)[] = [];

/** Presses the phone's Back button. Returns whether a screen handled it. */
export function pressBack(): boolean {
  for (const h of [...backHandlers]) if (h()) return true;
  return false;
}

/** Whether the phone is set to reduce motion, and who asked to be told when that changes. */
let reduceMotion = false;
const motionListeners = new Set<(on: boolean) => void>();

/** Sets the phone's reduce motion setting, as in its Settings. */
export function setReduceMotion(on: boolean): void {
  reduceMotion = on;
  for (const tell of motionListeners) tell(on);
}

/** Clears what one test left behind. */
export function resetPhone(): void {
  announced.length = 0;
  toasts.length = 0;
  backHandlers.length = 0;
  setReduceMotion(false);
}

const subscription = { remove() {} };

/** A ref's methods the app calls: focusing, scrolling and measuring do nothing off a phone. */
const nodeMethods = {
  focus() {},
  blur() {},
  clear() {},
  isFocused: () => false,
  measure() {},
  measureLayout() {},
  measureInWindow() {},
  scrollTo() {},
  scrollToEnd() {},
  flashScrollIndicators() {},
  getInnerViewRef: () => null,
  setNativeProps() {},
};

function host(name: string) {
  function Host({ ref, ...props }: Props) {
    useImperativeHandle(ref, () => nodeMethods, []);
    return createElement(name, props, props.children);
  }
  Host.displayName = name;
  return Host;
}

export const View = host("View");
export const Text = host("Text");
export const TextInput = host("TextInput");
export const Image = host("Image");
export const ScrollView = host("ScrollView");
export const ActivityIndicator = host("ActivityIndicator");
export const KeyboardAvoidingView = View;

/** Pressing needs `onPress` on the drawn element; `style` and `children` may be functions of the pressed state, which `pressIn` turns on and `pressOut` off. */
export function Pressable({
  ref,
  style,
  children,
  onPress,
  onLongPress,
  disabled,
  accessibilityState,
  ...props
}: Props) {
  useImperativeHandle(ref, () => nodeMethods, []);
  const [pressed, setPressed] = useState(false);
  const state = { pressed, hovered: false };
  const off = disabled === true;
  return createElement(
    "View",
    {
      ...props,
      accessible: props.accessible ?? true,
      accessibilityState: off
        ? { ...(accessibilityState as object), disabled: true }
        : accessibilityState,
      style: typeof style === "function" ? style(state) : style,
      onPress: off ? undefined : onPress,
      onPressIn: off ? undefined : () => setPressed(true),
      onPressOut: off ? undefined : () => setPressed(false),
      onLongPress: off ? undefined : onLongPress,
    },
    typeof children === "function"
      ? (children as (s: typeof state) => ReactNode)(state)
      : children,
  );
}
export const TouchableOpacity = Pressable;

export function Switch({
  ref,
  value,
  onValueChange,
  disabled,
  ...props
}: Props) {
  useImperativeHandle(ref, () => nodeMethods, []);
  return createElement("RCTSwitch", {
    ...props,
    value,
    disabled,
    onValueChange: disabled ? undefined : onValueChange,
    accessibilityRole: "switch",
  });
}

export function Modal({
  visible,
  children,
  onRequestClose,
  animationType,
}: Props) {
  return visible === false
    ? null
    : createElement("Modal", { onRequestClose, animationType }, children);
}

export function FlatList({
  ref,
  data,
  renderItem,
  keyExtractor,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  ...props
}: Props) {
  useImperativeHandle(
    ref,
    () => ({ ...nodeMethods, scrollToIndex() {}, scrollToOffset() {} }),
    [],
  );
  const items = (data as readonly unknown[] | null | undefined) ?? [];
  const draw = (x: unknown) =>
    typeof x === "function"
      ? createElement(x as () => ReactNode)
      : (x as ReactNode);
  return createElement(
    "ScrollView",
    props,
    draw(ListHeaderComponent),
    items.length === 0
      ? draw(ListEmptyComponent)
      : items.map((item, index) =>
          createElement(
            "View",
            {
              key: keyExtractor
                ? (keyExtractor as (i: unknown, n: number) => string)(
                    item,
                    index,
                  )
                : String(index),
            },
            (renderItem as (x: { item: unknown; index: number }) => ReactNode)({
              item,
              index,
            }),
          ),
        ),
    draw(ListFooterComponent),
  );
}

type Style =
  Record<string, unknown> | null | undefined | false | readonly Style[];
function flatten(style: Style): Record<string, unknown> {
  if (!style) return {};
  if (Array.isArray(style))
    return Object.assign({}, ...style.map((s) => flatten(s)));
  return { ...(style as Record<string, unknown>) };
}

export const StyleSheet = {
  create: <T,>(styles: T): T => styles,
  flatten,
  compose: (a: Style, b: Style) => [a, b],
  hairlineWidth: 1,
  absoluteFill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  absoluteFillObject: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
};

export const Platform = {
  OS: "android" as const,
  Version: 36,
  select: <T,>(o: { android?: T; native?: T; default?: T }) =>
    o.android ?? o.native ?? o.default,
};

export const AccessibilityInfo = {
  announceForAccessibility: (text: string) => void announced.push(text),
  isScreenReaderEnabled: async () => false,
  isReduceMotionEnabled: async () => reduceMotion,
  addEventListener: (event: string, tell: (on: boolean) => void) => {
    if (event !== "reduceMotionChanged") return subscription;
    motionListeners.add(tell);
    return { remove: () => void motionListeners.delete(tell) };
  },
};

export const AppState = {
  currentState: "active",
  addEventListener: () => subscription,
};

export const BackHandler = {
  addEventListener: (
    _: "hardwareBackPress",
    handler: () => boolean | null | undefined,
  ) => {
    backHandlers.unshift(handler);
    return {
      remove() {
        const i = backHandlers.indexOf(handler);
        if (i >= 0) backHandlers.splice(i, 1);
      },
    };
  },
  exitApp() {},
};

export const Keyboard = {
  addListener: () => subscription,
  dismiss() {},
  isVisible: () => false,
};
export const Linking = {
  openURL: async () => {},
  canOpenURL: async () => true,
  addEventListener: () => subscription,
};
export const PanResponder = { create: () => ({ panHandlers: {} }) };
export const ToastAndroid = {
  SHORT: 0,
  LONG: 1,
  show: (text: string) => void toasts.push(text),
};
export const Dimensions = {
  get: () => ({ width: 360, height: 640, scale: 2, fontScale: 1 }),
  addEventListener: () => subscription,
};

export const useColorScheme = (): "light" | "dark" => "light";
export const useWindowDimensions = () => Dimensions.get();
