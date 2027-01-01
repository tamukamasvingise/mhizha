import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "./Icon";
import { useReduceMotion } from "./motion";
import { useColours } from "./theme";
import {
  lineHeight,
  pressedOpacity,
  radius,
  size,
  space,
  type,
} from "./tokens";

// Shared parts of every screen. Screens use these, never their own copies.

type TappableProps = Omit<PressableProps, "style"> & {
  style?:
    | StyleProp<ViewStyle>
    | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
};

/**
 * Anything tappable. Draws the focus ring when a keyboard or switch moves focus
 * to it, and fades while pressed, so every tap shows at once. With `style` as a
 * function of `pressed`, that function alone decides how a press shows.
 */
export function Tappable({ style, onFocus, onBlur, ...rest }: TappableProps) {
  const c = useColours();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={(state) => [
        typeof style === "function"
          ? style(state)
          : [style, state.pressed && { opacity: pressedOpacity }],
        focused && {
          outlineWidth: size.ring,
          outlineColor: c.ring,
          outlineOffset: space.s05,
          outlineStyle: "solid",
        },
      ]}
    />
  );
}

/** A 44x44 button holding one icon. `label` is what a screen reader says. */
export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const c = useColours();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { backgroundColor: c.tint },
      ]}
    >
      <Icon name={icon} colour={c.fg} />
    </Tappable>
  );
}

/** The bar at the top of a screen: content on the left, actions on the right. */
export function TopBar({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  const c = useColours();
  return (
    <View
      style={[
        styles.topBar,
        { backgroundColor: c.surface, borderBottomColor: c.line },
      ]}
    >
      <View style={styles.topBarTitle}>{children}</View>
      {actions}
    </View>
  );
}

/**
 * Text that must never be cut off at large system text sizes, such as a title:
 * it first shrinks, down to 80% of its size, then wraps to a
 * second line.
 */
const shrinkThenWrap = {
  numberOfLines: 2,
  adjustsFontSizeToFit: true,
  minimumFontScale: 0.8,
} as const;

/**
 * A tab name: always on one line. It grows with the system text size only up to
 * 1.3 times, and shrinks to 80% at most, as a title does, where a narrow phone
 * leaves less room.
 */
export const tabName = {
  numberOfLines: 1,
  maxFontSizeMultiplier: 1.3,
  adjustsFontSizeToFit: true,
  minimumFontScale: 0.8,
} as const;

export function TopBarTitle({ children }: { children: string }) {
  const c = useColours();
  return (
    <Text
      accessibilityRole="header"
      {...shrinkThenWrap}
      style={[styles.topTitle, { color: c.fg }]}
    >
      {children}
    </Text>
  );
}

/** A sub screen's top bar: back on the left, then the title. */
export function SubTopBar({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const c = useColours();
  return (
    <View
      style={[
        styles.topBar,
        styles.subBar,
        { backgroundColor: c.surface, borderBottomColor: c.line },
      ]}
    >
      <IconButton icon="back" label="Back" onPress={onBack} />
      <View style={styles.topBarTitle}>
        <TopBarTitle>{title}</TopBarTitle>
      </View>
    </View>
  );
}

/** What an empty screen says: a bold title, then what to do next. */
export function EmptyState({ title, body }: { title: string; body: string }) {
  const c = useColours();
  return (
    <View style={styles.empty}>
      <Text
        accessibilityRole="header"
        style={[styles.emptyTitle, { color: c.fg }]}
      >
        {title}
      </Text>
      <Text style={[styles.body, styles.centre, { color: c.label }]}>
        {body}
      </Text>
    </View>
  );
}

/** A plain button: grey border on the surface, or `primary` for the one main action. */
/** A full-width button. `primary` is the one main action; `danger` (red text and border) is only for Cancel. */
export function Button({
  label,
  onPress,
  primary,
  danger,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  const c = useColours();
  const main = (pressed: boolean) => (pressed ? c.primaryPressed : c.primary);
  return (
    <Tappable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: main(pressed), borderColor: main(pressed) }
          : {
              backgroundColor: pressed ? c.tint : c.surface,
              borderColor: danger ? c.bad : c.input,
            },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          { color: primary ? c.primaryFg : danger ? c.bad : c.fg },
        ]}
      >
        {label}
      </Text>
    </Tappable>
  );
}

/** True while another screen covers this one, such as a How this works topic; its sheets hide until it shows again. */
export const Covered = createContext(false);

/**
 * False while the sheet a field sits in is not yet on screen. A field that focuses
 * itself waits for it: focusing before the sheet's window is ready can leave the
 * keyboard typing into nothing (seen on Android 16). Outside a sheet it is true.
 */
export const SheetShown = createContext(true);

/**
 * A bottom sheet over a scrim: a bold title, its content, then Close. Slides in, or just shows when the phone is set to reduce motion.
 * With `action` (such as Done) that is the button at the bottom and a ✕ beside the title closes it instead;
 * with `onBack` a back arrow stands before the title (a second page of the same sheet).
 */
export function Sheet({
  visible,
  title,
  onClose,
  onBack,
  action,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const covered = useContext(Covered);
  const reduceMotion = useReduceMotion();
  const open = visible && !covered;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!open) setShown(false);
  }, [open]);
  return (
    <Modal
      visible={open}
      onShow={() => setShown(true)}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduceMotion ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.scrim, { backgroundColor: c.scrim }]}
      >
        <Tappable
          style={styles.scrimTap}
          onPress={onClose}
          importantForAccessibility="no"
          accessible={false}
          focusable={false}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: c.surface,
              paddingBottom: space.s4 + insets.bottom,
            },
          ]}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.sheetBody}
          >
            {onBack || action ? (
              <View style={styles.sheetHead}>
                {onBack ? (
                  <IconButton icon="back" label="Back" onPress={onBack} />
                ) : null}
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.sheetTitle,
                    styles.sheetHeadTitle,
                    { color: c.fg },
                  ]}
                >
                  {title}
                </Text>
                {action && !onBack ? (
                  <IconButton icon="close" label="Close" onPress={onClose} />
                ) : null}
              </View>
            ) : (
              <Text
                accessibilityRole="header"
                style={[styles.sheetTitle, { color: c.fg }]}
              >
                {title}
              </Text>
            )}
            <SheetShown.Provider value={shown}>{children}</SheetShown.Provider>
            {action ? (
              <Button primary label={action.label} onPress={action.onPress} />
            ) : (
              <Button label="Close" onPress={onClose} />
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A short message at the bottom of the screen, read out by screen readers, with an optional action such as Undo. */
export function Toast({
  message,
  action,
}: {
  message: string;
  action?: { label: string; onPress: () => void };
}) {
  const c = useColours();
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: c.toast }]}
    >
      <Text style={[styles.body, styles.toastText, { color: c.toastFg }]}>
        {message}
      </Text>
      {action ? (
        <Tappable
          accessibilityRole="button"
          onPress={action.onPress}
          style={styles.toastAction}
        >
          <Text style={[styles.buttonText, { color: c.toastFg }]}>
            {action.label}
          </Text>
        </Tappable>
      ) : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  iconButton: {
    minWidth: size.touch,
    minHeight: size.touch,
    borderRadius: radius.r,
    alignItems: "center",
    justifyContent: "center",
  },
  topBar: {
    minHeight: size.topBar,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s1,
    paddingVertical: space.s1,
    paddingLeft: space.s4,
    paddingRight: space.s1,
    borderBottomWidth: size.hairline,
  },
  subBar: { paddingLeft: space.s1 },
  topBarTitle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s2,
    minWidth: 0,
  },
  topTitle: {
    flexShrink: 1,
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  empty: {
    alignItems: "center",
    gap: space.s3,
    paddingVertical: space.s8,
    paddingHorizontal: space.s4,
  },
  emptyTitle: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "700",
    textAlign: "center",
  },
  body: { fontSize: type.m, lineHeight: lineHeight(type.m) },
  small: { fontSize: type.s, lineHeight: lineHeight(type.s) },
  centre: { textAlign: "center" },
  /** An amount: tabular figures, weight 600, right-aligned. */
  amount: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    textAlign: "right",
  },
  /** A bold title or label in body text. */
  strong: { fontWeight: "600" },
  /** A problem line, with its "! " prefix, in `bad`. */
  problem: { fontWeight: "700" },
  button: {
    minHeight: size.touch,
    borderRadius: radius.r,
    borderWidth: size.hairline,
    paddingHorizontal: space.s4,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
    textAlign: "center",
  },
  scrim: { flex: 1, justifyContent: "flex-end" },
  scrimTap: { flex: 1 },
  sheet: {
    borderTopLeftRadius: radius.rL,
    borderTopRightRadius: radius.rL,
    padding: space.s4,
    maxHeight: "90%",
  },
  sheetBody: { gap: space.s4 },
  sheetTitle: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "700",
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s1,
    marginVertical: -space.s2,
  },
  sheetHeadTitle: { flex: 1 },
  toast: {
    position: "absolute",
    left: space.s4,
    right: space.s4,
    bottom: space.s4,
    borderRadius: radius.r,
    paddingLeft: space.s4,
    paddingRight: space.s1,
    paddingVertical: space.s1,
    minHeight: size.touch + space.s2,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s2,
  },
  toastText: { flex: 1, paddingVertical: space.s2 },
  toastAction: {
    minHeight: size.touch,
    minWidth: size.touch,
    paddingHorizontal: space.s3,
    borderRadius: radius.r,
    alignItems: "center",
    justifyContent: "center",
  },
});
