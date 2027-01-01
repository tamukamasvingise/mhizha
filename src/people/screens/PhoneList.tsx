import { useState } from "react";
import { StyleSheet, Text, View, type TextInputProps } from "react-native";
import {
  PHONE_TAGS,
  tagChoice,
  tagFrom,
  untagged,
  type Phone,
  type TagChoice,
} from "../phones";
import { Choice, TextField } from "../../ui/fields";
import { SmallButton, type FieldFocus } from "../../ui/forms";
import { IconButton, Sheet, Tappable } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, radius, size, space, type } from "../../ui/tokens";

// The one phone-list control (spec: Phones), on Customer, Business and You: a
// Phone field with a Tag chip at its right edge, "+ Add another number", and
// an ✕ on each added number. A tag is optional and never filled in for the User.

const CHOICES: { value: TagChoice; label: string }[] = [
  { value: "", label: "No tag" },
  ...PHONE_TAGS.map((t) => ({ value: t, label: t })),
  { value: "Other", label: "Other" },
];

/** The keys of a phone list's fields in keyboard order: "phones.0", "phones.1"… (an empty list still shows one). */
export function phoneKeys(phones: readonly Phone[]): string[] {
  return Array.from(
    { length: Math.max(1, phones.length) },
    (_, i) => `phones.${i}`,
  );
}

/** `errors` are keyed "phones.0", "phones.1"…; `error` is about the list as a whole and shows under the first number. */
export function PhoneList({
  phones,
  onChange,
  errors = {},
  error,
  autoComplete,
  focus,
}: {
  phones: Phone[];
  onChange: (phones: Phone[]) => void;
  errors?: Record<string, string>;
  error?: string;
  autoComplete?: TextInputProps["autoComplete"];
  /** Each number's place in the form's keyboard order (`useFormFocus`), keyed "phones.0" and so on. */
  focus?: (key: string) => FieldFocus;
}) {
  const list = phones.length > 0 ? phones : [untagged("")];
  const [tagging, setTagging] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const change = (i: number, p: Partial<Phone>) =>
    onChange(list.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const label = (i: number) => (i === 0 ? "Phone" : `Phone ${i + 1}`);
  return (
    <View style={local.list}>
      {list.map((ph, i) => (
        <TextField
          {...focus?.(`phones.${i}`)}
          key={i}
          label={label(i)}
          hint={i === 0 ? "For example 077 123 4567" : undefined}
          keyboardType="phone-pad"
          autoComplete={autoComplete}
          autoFocus={added && i === list.length - 1}
          value={ph.number}
          onChange={(number) => change(i, { number })}
          error={errors[`phones.${i}`] ?? (i === 0 ? error : undefined)}
          right={
            <>
              <TagChip
                tag={ph.tag}
                of={label(i)}
                onPress={() => setTagging(i)}
              />
              {i > 0 ? (
                <IconButton
                  icon="close"
                  label={`Remove ${label(i)}`}
                  onPress={() => onChange(list.filter((_, j) => j !== i))}
                />
              ) : null}
            </>
          }
        />
      ))}
      <View style={local.add}>
        <SmallButton
          icon="plus"
          label="Add another number"
          onPress={() => {
            setAdded(true);
            onChange([...list, untagged("")]);
          }}
        />
      </View>
      {tagging !== null && list[tagging] ? (
        <TagSheet
          number={list[tagging]!.number}
          tag={list[tagging]!.tag}
          onDone={(tag) => {
            change(tagging, { tag });
            setTagging(null);
          }}
          onClose={() => setTagging(null)}
        />
      ) : null}
    </View>
  );
}

/** The chip inside the field: "Tag" in grey until a tag is chosen, then the tag. */
function TagChip({
  tag,
  of,
  onPress,
}: {
  tag: string;
  of: string;
  onPress: () => void;
}) {
  const c = useColours();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={tag ? `${tag}, change the tag of ${of}` : `Tag ${of}`}
      onPress={onPress}
      // The chip inside shows the press.
      style={() => local.chipTarget}
    >
      {({ pressed }) => (
        <View
          style={[local.chip, { backgroundColor: pressed ? c.line : c.tint }]}
        >
          <Text
            numberOfLines={1}
            style={[local.chipText, { color: tag ? c.fg : c.label }]}
          >
            {tag || "Tag"}
          </Text>
        </View>
      )}
    </Tappable>
  );
}

function TagSheet({
  number,
  tag,
  onDone,
  onClose,
}: {
  number: string;
  tag: string;
  onDone: (tag: string) => void;
  onClose: () => void;
}) {
  const start = tagChoice(tag);
  const [choice, setChoice] = useState<TagChoice>(start.choice);
  const [other, setOther] = useState(start.other);
  return (
    <Sheet
      visible
      title="Tag this number"
      onClose={onClose}
      action={{ label: "Done", onPress: () => onDone(tagFrom(choice, other)) }}
    >
      <Choice<TagChoice>
        label={number.trim() || "What kind of number is it?"}
        options={CHOICES}
        value={choice}
        onChange={setChoice}
      />
      {choice === "Other" ? (
        <TextField
          label="Your own tag"
          hint='For example "Gate office"'
          value={other}
          onChange={setOther}
          autoFocus
          autoCapitalize="sentences"
        />
      ) : null}
    </Sheet>
  );
}

const local = StyleSheet.create({
  list: { gap: space.s3 },
  add: { flexDirection: "row" },
  chipTarget: {
    flexShrink: 1,
    minHeight: size.touch,
    minWidth: size.touch,
    justifyContent: "center",
    alignItems: "flex-end",
  },
  chip: {
    borderRadius: radius.pill,
    paddingHorizontal: space.s3,
    paddingVertical: space.s1,
  },
  chipText: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
});
