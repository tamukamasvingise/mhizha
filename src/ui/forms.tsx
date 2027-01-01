import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ReturnKeyTypeOptions,
  type StyleProp,
  type SubmitBehavior,
  TextInput,
  type ViewStyle,
} from "react-native";
import { firstProblem, keepInView, nextField } from "./focusOrder";
import { dateOf, longDate, plainDate } from "../dates";
import { Icon, type IconName } from "./Icon";
import { motionReduced } from "./motion";
import { Tappable, Toast, styles as parts } from "./parts";
import { useColours } from "./theme";
import { lineHeight, radius, size, space, type } from "./tokens";

export type ViewNode = ComponentRef<typeof View>;
export type InputNode = ComponentRef<typeof TextInput>;

// More shared parts: list sections and rows, a small button, a date field, and
// a toast that goes by itself. Text fields and choices are in fields.tsx. Screens use these, never their own copies.

/** A group on a screen: a 14/600 `label` heading, an optional small action at the right, then its content. */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const c = useColours();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text
          accessibilityRole="header"
          style={[styles.sectionTitle, { color: c.label }]}
        >
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/** A list card: `surface`, hairline border, radius 8. Its rows are `Row`s. */
export function List({ children }: { children: ReactNode }) {
  const c = useColours();
  return (
    <View
      style={[styles.list, { borderColor: c.line, backgroundColor: c.surface }]}
    >
      {children}
    </View>
  );
}

/**
 * A list row: title, optional subtitle and something at the right. With
 * `onPress` it opens something and ends in a chevron. `first` drops the divider above it.
 */
export function Row({
  title,
  subtitle,
  right,
  onPress,
  first,
  label,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  first?: boolean;
  /** What a screen reader says, if more than the title and subtitle. */
  label?: string;
}) {
  const c = useColours();
  const body = (
    <>
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={[styles.rowTitle, { color: c.fg }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[parts.small, { color: c.label }]}>{subtitle}</Text>
        ) : null}
      </View>
      {right}
      {onPress ? <Icon name="next" colour={c.label} px={size.iconS} /> : null}
    </>
  );
  const divider = first
    ? null
    : { borderTopWidth: size.hairline, borderTopColor: c.line };
  const name = label ?? [title, subtitle].filter(Boolean).join(", ");
  if (!onPress)
    return (
      <View accessible accessibilityLabel={name} style={[styles.row, divider]}>
        {body}
      </View>
    );
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider,
        pressed && { backgroundColor: c.tint },
      ]}
    >
      {body}
    </Tappable>
  );
}

/** A small grey button with an optional icon, for actions beside a heading or a figure. */
export function SmallButton({
  label,
  icon,
  onPress,
  a11yLabel,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  a11yLabel?: string;
}) {
  const c = useColours();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.small,
        { borderColor: c.input, backgroundColor: pressed ? c.tint : c.surface },
      ]}
    >
      {icon ? <Icon name={icon} colour={c.fg} px={size.iconS} /> : null}
      <Text numberOfLines={1} style={[styles.smallText, { color: c.fg }]}>
        {label}
      </Text>
    </Tappable>
  );
}

/**
 * A plain date (YYYY-MM-DD) picked from the phone's calendar. Shows "Not set"
 * when empty. `min` and `max` bound the calendar.
 */
export function DateField({
  label,
  value,
  onChange,
  hint,
  error,
  min,
  max,
  empty = "Not set",
  boxRef,
}: {
  label: string;
  value: string;
  onChange: (plain: string) => void;
  hint?: string;
  error?: string;
  min?: string;
  max?: string;
  empty?: string;
  /** The whole field, so the form can scroll to it. */
  boxRef?: Ref<ViewNode>;
}) {
  const c = useColours();
  const [iosOpen, setIosOpen] = useState(false);
  const shown = value ? longDate(value) : empty;
  const start = value ? dateOf(value) : min ? dateOf(min) : new Date();
  const pick = () => {
    if (Platform.OS !== "android") return setIosOpen(true);
    DateTimePickerAndroid.open({
      value: start,
      mode: "date",
      minimumDate: min ? dateOf(min) : undefined,
      maximumDate: max ? dateOf(max) : undefined,
      onChange: (event, date) => {
        if (event.type === "set" && date) onChange(plainDate(date));
      },
    });
  };
  return (
    <View ref={boxRef} style={styles.field}>
      <Text style={[styles.fieldLabel, { color: c.fg }]}>{label}</Text>
      {hint ? (
        <Text style={[parts.small, { color: c.label }]}>{hint}</Text>
      ) : null}
      <Tappable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${shown}`}
        accessibilityHint={error ?? "Opens the calendar"}
        onPress={pick}
        style={({ pressed }) => [
          styles.dateInput,
          {
            borderColor: error ? c.bad : c.input,
            backgroundColor: pressed ? c.tint : c.surface,
          },
        ]}
      >
        <Text
          style={[
            parts.body,
            styles.dateText,
            { color: value ? c.fg : c.label },
          ]}
        >
          {shown}
        </Text>
        <Icon name="calendar" colour={c.label} px={size.iconS} />
      </Tappable>
      {error ? (
        <Text style={[parts.small, { color: c.bad }]}>{`! ${error}`}</Text>
      ) : null}
      {iosOpen ? (
        <DateTimePicker
          value={start}
          mode="date"
          minimumDate={min ? dateOf(min) : undefined}
          maximumDate={max ? dateOf(max) : undefined}
          onChange={(event, date) => {
            setIosOpen(false);
            if (event.type === "set" && date) onChange(plainDate(date));
          }}
        />
      ) : null}
    </View>
  );
}

/** What a text field takes from `useFormFocus`: spread it onto a `TextField`. */
export type FieldFocus = {
  inputRef: (input: InputNode | null) => void;
  boxRef: (box: ViewNode | null) => void;
  returnKeyType: ReturnKeyTypeOptions;
  submitBehavior: SubmitBehavior;
  onSubmitEditing: () => void;
  onFocus: () => void;
  onBlur: () => void;
};

export type FormFocus = ReturnType<typeof useFormFocus>;

/**
 * Moving through a form from the keyboard (spec: Quicker forms). `order` is the
 * form's fields as they sit on screen, keyed as its problems are. Next goes to
 * the field below; the last field's Done runs `done` (the form's Save).
 *
 *   const form = useFormFocus(['name', 'phones.0'], save);
 *   <FormScroll form={form}>…<TextField {...form.field('name')} …/>…</FormScroll>
 *   attempt(…, { refused: form.showFirst })  lands on the first field with a problem
 *
 * A Choice or date field is named in `untyped` too, and takes `boxRef={form.place(key)}`
 * so Save can scroll to it; Next passes over it. Leave multi-line fields out of
 * `order`: their Enter starts a new line.
 */
export function useFormFocus(
  order: readonly string[],
  done: () => void,
  untyped: readonly string[] = [],
) {
  const inputs = useRef(new Map<string, InputNode>());
  const boxes = useRef(new Map<string, ViewNode>());
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const view = useRef({ offset: 0, height: 0 });
  const focused = useRef<string | null>(null);
  const latest = useRef({ order, done, untyped });
  latest.current = { order, done, untyped };

  const keep =
    <T,>(map: Map<string, T>, key: string) =>
    (node: T | null) => {
      if (node) map.set(key, node);
      else map.delete(key);
    };

  /** Scrolls the field into the visible part of the form, if it sits in a `FormScroll`. */
  const reveal = (key: string) => {
    const box = boxes.current.get(key);
    const content = scroll.current?.getInnerViewRef();
    if (!box || !content || view.current.height === 0) return;
    box.measureLayout(content, (_x, y, _w, h) => {
      const to = keepInView({
        top: y,
        bottom: y + h,
        ...view.current,
        margin: space.s4,
      });
      if (to !== null)
        scroll.current?.scrollTo({ y: to, animated: !motionReduced() });
    });
  };

  const go = (key: string) => {
    reveal(key);
    inputs.current.get(key)?.focus();
  };

  const field = (key: string): FieldFocus => {
    const last = nextField(order, key, (k) => !untyped.includes(k)) === null;
    return {
      inputRef: keep(inputs.current, key),
      boxRef: keep(boxes.current, key),
      returnKeyType: last ? "done" : "next",
      // Next keeps the keyboard up while focus moves; Done puts it away.
      submitBehavior: last ? "blurAndSubmit" : "submit",
      onSubmitEditing: () => {
        const { order: now, untyped: not } = latest.current;
        const next = nextField(
          now,
          key,
          (k) => !not.includes(k) && inputs.current.has(k),
        );
        if (next) go(next);
        else latest.current.done();
      },
      onFocus: () => {
        focused.current = key;
      },
      onBlur: () => {
        if (focused.current === key) focused.current = null;
      },
    };
  };

  return {
    field,
    /** For a field that is not typed in (a Choice or a date): lets Save scroll to it. */
    place: (key: string) => keep(boxes.current, key),
    /** After a refused Save: scrolls to the highest field with a problem and focuses it if it is typed in. */
    showFirst: (problems: Record<string, string>) => {
      const key = firstProblem(latest.current.order, problems);
      if (key) go(key);
    },
    /** For `FormScroll`: keeps the focused field in view. */
    scroll,
    view,
    revealFocused: () => {
      if (focused.current) reveal(focused.current);
    },
  };
}

/**
 * A form's scrolling body. With `useFormFocus` it keeps the focused field above
 * the keyboard and lets Save scroll to a problem. Put it inside a
 * `KeyboardAvoidingView behavior="padding"` so the keyboard shortens it.
 */
export function FormScroll({
  form,
  contentContainerStyle,
  children,
}: {
  form: FormFocus;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const latest = useRef(form);
  latest.current = form;
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () =>
      latest.current.revealFocused(),
    );
    return () => shown.remove();
  }, []);
  return (
    <ScrollView
      ref={form.scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={contentContainerStyle}
      scrollEventThrottle={16}
      onScroll={(e) => {
        form.view.current.offset = e.nativeEvent.contentOffset.y;
      }}
      onLayout={(e) => {
        const height = e.nativeEvent.layout.height;
        const shorter = height < form.view.current.height;
        form.view.current.height = height;
        // The keyboard has just shortened the form: bring the field being typed in back into view.
        if (shorter) form.revealFocused();
      }}
    >
      {children}
    </ScrollView>
  );
}

/** A toast that goes by itself after 5 s. Call `show` with the message, and an optional action such as Undo. */
export function useToast() {
  const [toast, setToast] = useState<{
    message: string;
    action?: { label: string; onPress: () => void };
    n: number;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const show = (
    message: string,
    action?: { label: string; onPress: () => void },
  ) => {
    if (timer.current) clearTimeout(timer.current);
    setToast((t) => ({ message, action, n: (t?.n ?? 0) + 1 }));
    timer.current = setTimeout(() => setToast(null), 5000);
  };
  const view = toast ? (
    <Toast
      key={toast.n}
      message={toast.message}
      action={
        toast.action && {
          label: toast.action.label,
          onPress: () => {
            setToast(null);
            toast.action!.onPress();
          },
        }
      }
    />
  ) : null;
  return { show, view };
}

const styles = StyleSheet.create({
  section: { gap: space.s2 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.s2,
    minHeight: size.touch,
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
  list: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    overflow: "hidden",
  },
  row: {
    minHeight: size.topBar,
    padding: space.s3,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s3,
  },
  rowText: { flex: 1, gap: space.s05 },
  rowTitle: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  small: {
    flexShrink: 0,
    minHeight: size.touch,
    borderRadius: radius.r,
    borderWidth: size.hairline,
    paddingHorizontal: space.s3,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s2,
  },
  smallText: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  field: { gap: space.s1 },
  fieldLabel: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
  dateInput: {
    minHeight: size.touch,
    borderRadius: radius.r,
    borderWidth: size.hairline,
    paddingHorizontal: space.s3,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s2,
  },
  dateText: { flex: 1 },
});
