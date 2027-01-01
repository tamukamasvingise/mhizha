import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import type { InputNode, ViewNode } from "./forms";
import {
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SheetShown, Tappable, styles as parts } from "./parts";
import { useColours } from "./theme";
import { lineHeight, radius, size, space, type } from "./tokens";

// The form parts: text fields, choices and on/off switches. Screens use these,
// never their own copies. (Date fields are in forms.tsx.)

type FieldProps = Omit<
  TextInputProps,
  "style" | "value" | "onChangeText" | "onChange"
> & {
  label: string;
  value: string;
  onChange: (text: string) => void;
  /** Says what to type, under the label. */
  hint?: string;
  /** What is wrong, in plain words. Shown under the field with a "! " prefix. */
  error?: string;
  /** A small control inside the field's right edge, such as the phone's Tag chip. */
  right?: ReactNode;
  /** The text box itself, so the form can move focus to it (see `useFormFocus`). */
  inputRef?: Ref<InputNode>;
  /** The whole field with its label, so the form can scroll to it. */
  boxRef?: Ref<ViewNode>;
};

/** How long a field that focuses itself waits once it can: a few frames, too short to notice. */
const FOCUS_DELAY_MS = 150;

/** A labelled text field: a ring border while typing; an error turns the border red and shows the message under it. */
export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  onFocus,
  onBlur,
  right,
  inputRef,
  boxRef,
  autoFocus,
  ...rest
}: FieldProps) {
  const c = useColours();
  const [focused, setFocused] = useState(false);
  // autoFocus focuses the field once its sheet is on screen and the field before
  // it has let the keyboard go, never in the same instant it appears: on Android 16
  // the keyboard could then take the letters while the field stayed empty.
  const own = useRef<InputNode | null>(null);
  const setRef = (node: InputNode | null) => {
    own.current = node;
    if (typeof inputRef === "function") inputRef(node);
    else if (inputRef) inputRef.current = node;
  };
  const shown = useContext(SheetShown);
  const wantsFocus = useRef(autoFocus === true);
  useEffect(() => {
    if (!wantsFocus.current || !shown) return;
    const timer = setTimeout(() => {
      wantsFocus.current = false;
      own.current?.focus();
    }, FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  const border = {
    backgroundColor: c.surface,
    borderColor: error ? c.bad : focused ? c.ring : c.input,
    borderWidth: focused ? size.ring : error ? size.ring - 1 : size.hairline,
  };
  const input = (
    <TextInput
      {...rest}
      ref={setRef}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      value={value}
      onChangeText={onChange}
      accessibilityLabel={label}
      accessibilityHint={error ? `${error}${hint ? ` ${hint}` : ""}` : hint}
      placeholderTextColor={c.label}
      cursorColor={c.primary}
      selectionColor={c.sel}
      style={[
        local.input,
        rest.multiline && local.multiline,
        { color: c.fg },
        right ? local.inner : border,
      ]}
    />
  );
  return (
    <View ref={boxRef} style={local.field}>
      <Text style={[local.fieldLabel, { color: c.fg }]}>{label}</Text>
      {hint ? (
        <Text style={[parts.small, { color: c.label }]}>{hint}</Text>
      ) : null}
      {right ? (
        <View style={[local.withRight, border]}>
          {input}
          {right}
        </View>
      ) : (
        input
      )}
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[local.error, { color: c.bad }]}
        >
          {`! ${error}`}
        </Text>
      ) : null}
    </View>
  );
}

export type ChoiceOption<T> = { value: T; label: string };

/** Pick one of a few options, shown as pills. The chosen one is orange-tinted and ticked. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  error,
  boxRef,
}: {
  label: string;
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What is wrong, in plain words, shown under the pills with a "! " prefix. */
  error?: string;
  /** The whole field, so the form can scroll to it. */
  boxRef?: Ref<ViewNode>;
}) {
  const c = useColours();
  return (
    <View
      ref={boxRef}
      style={local.field}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      <Text style={[local.fieldLabel, { color: c.fg }]}>{label}</Text>
      <View style={local.pills}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Tappable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[
                local.pill,
                on
                  ? { backgroundColor: c.sel, borderColor: c.brand }
                  : { backgroundColor: c.surface, borderColor: c.input },
              ]}
            >
              <Text
                style={[
                  local.pillText,
                  {
                    color: on ? c.selFg : c.fg,
                    fontWeight: on ? "700" : "400",
                  },
                ]}
              >
                {on ? `✓ ${o.label}` : o.label}
              </Text>
            </Tappable>
          );
        })}
      </View>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[local.error, { color: c.bad }]}
        >
          {`! ${error}`}
        </Text>
      ) : null}
    </View>
  );
}

/** An on/off setting with a label and an optional line saying what it does. */
export function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (on: boolean) => void;
}) {
  const c = useColours();
  return (
    <Tappable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => onChange(!value)}
      style={local.toggle}
    >
      <View style={local.toggleText}>
        <Text style={[local.label, { color: c.fg }]}>{label}</Text>
        {hint ? (
          <Text style={[parts.small, { color: c.label }]}>{hint}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        importantForAccessibility="no"
        trackColor={{ true: c.primary, false: c.input }}
        thumbColor={c.surface}
      />
    </Tappable>
  );
}

/** A group of fields under a small heading. */
export function FieldGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const c = useColours();
  return (
    <View style={local.group}>
      {title ? (
        <Text
          accessibilityRole="header"
          style={[local.groupTitle, { color: c.label }]}
        >
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const local = StyleSheet.create({
  field: { gap: space.s1 },
  label: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  fieldLabel: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
  input: {
    minHeight: size.touch,
    borderRadius: radius.r,
    paddingHorizontal: space.s3,
    fontSize: type.m,
  },
  withRight: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.r,
    paddingRight: space.s1,
  },
  inner: { flex: 1 },
  multiline: { paddingVertical: space.s2, textAlignVertical: "top" },
  error: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "700",
  },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  pill: {
    minHeight: size.touch,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    paddingHorizontal: space.s4,
    justifyContent: "center",
  },
  pillText: { fontSize: type.m, lineHeight: lineHeight(type.m) },
  toggle: {
    minHeight: size.topBar,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s3,
  },
  toggleText: { flex: 1, gap: space.s05 },
  group: { gap: space.s3 },
  groupTitle: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
});
