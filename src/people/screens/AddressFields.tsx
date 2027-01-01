import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  editAddress,
  pickPlace,
  suggestPlaces,
  type Address,
  type Place,
} from "../address";
import { TextField } from "../../ui/fields";
import { List, Row, type FieldFocus } from "../../ui/forms";
import { space } from "../../ui/tokens";

// The address fields (spec: Addresses), in this order: Street address,
// Building or complex, Suburb, Town or city. Province and Country are never
// asked. Typing a Suburb suggests places from the built-in list and from the
// pairs typed before (`learned`), until one is picked; a pick fills Town or city.

export type AddressPart = "lines" | "building" | "suburb" | "city";
const ALL: readonly AddressPart[] = ["lines", "building", "suburb", "city"];

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

export function AddressFields({
  value,
  onChange,
  learned,
  parts = ALL,
  errors = {},
  focus,
  order,
}: {
  value: Address;
  onChange: (a: Address) => void;
  /** The Suburb and Town pairs typed before. */
  learned: readonly Place[];
  /** Which fields this form shows here, in the usual order. */
  parts?: readonly AddressPart[];
  /** Problems keyed "address.suburb" and so on. */
  errors?: Record<string, string>;
  /** The key of a field to focus, such as "address.city". */
  focus?: string | null;
  /** Each field's place in the form's keyboard order (`useFormFocus`), keyed "address.city" and so on. */
  order?: (key: string) => FieldFocus;
}) {
  const [typingSuburb, setTypingSuburb] = useState(false);
  const set = (k: AddressPart) => (v: string) => {
    if (k === "suburb") setTypingSuburb(true);
    onChange(editAddress(value, { [k]: v }));
  };
  const suggestions = typingSuburb
    ? suggestPlaces(value.suburb, learned).filter(
        (p) => !(same(p.suburb, value.suburb) && same(p.city, value.city)),
      )
    : [];
  const field = (k: AddressPart) => {
    const common = {
      ...order?.(`address.${k}`),
      value: value[k],
      onChange: set(k),
      error: errors[`address.${k}`],
      autoFocus: focus === `address.${k}`,
    };
    if (k === "lines")
      return (
        <TextField
          key={k}
          label="Street address"
          hint="Such as 8 Cambridge Close, or Stand 4521"
          {...common}
        />
      );
    if (k === "building")
      return (
        <TextField
          key={k}
          label="Building or complex"
          hint="Such as Eastgate, or Unit 4"
          {...common}
        />
      );
    if (k === "city")
      return (
        <TextField
          key={k}
          label="Town or city"
          autoCapitalize="words"
          {...common}
        />
      );
    return (
      <View key={k} style={local.suburb}>
        <TextField
          label="Suburb"
          hint="Or township or growth point"
          autoCapitalize="words"
          autoCorrect={false}
          {...common}
        />
        {suggestions.length > 0 ? (
          <List>
            {suggestions.map((p, i) => (
              <Row
                key={`${p.suburb}|${p.city}`}
                first={i === 0}
                title={`${p.suburb}, ${p.city}`}
                label={`${p.suburb}, ${p.city}. Fills in the Town or city.`}
                onPress={() => {
                  onChange(pickPlace(value, p));
                  setTypingSuburb(false);
                }}
              />
            ))}
          </List>
        ) : null}
      </View>
    );
  };
  return (
    <View style={local.group}>
      {ALL.filter((k) => parts.includes(k)).map(field)}
    </View>
  );
}

const local = StyleSheet.create({
  group: { gap: space.s3 },
  suburb: { gap: space.s2 },
});
