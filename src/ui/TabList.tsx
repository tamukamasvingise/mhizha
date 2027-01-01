import type { ReactNode } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useColours } from "./theme";
import { radius, size, space } from "./tokens";

// A tab's own scrolling list. Only the rows near the screen are drawn, so a
// tab with hundreds of records opens and scrolls as quickly as one with ten.
// The rows are drawn one by one inside the look of a list card (`List`).

export function TabList<T>({
  top,
  header,
  items = [],
  keyOf = (_, i) => String(i),
  row = () => null,
  footer,
  gap = space.s4,
  clearOfNew = true,
}: {
  /** The banners every tab shows first. */
  top?: ReactNode;
  /** What comes above the rows. */
  header?: ReactNode;
  /** The rows; none for a tab that is all header. */
  items?: readonly T[];
  keyOf?: (item: T, index: number) => string;
  /** One row; `first` drops its divider. */
  row?: (item: T, first: boolean) => ReactNode;
  /** What comes under the rows. */
  footer?: ReactNode;
  /** The space between the header and the rows. */
  gap?: number;
  /** Room at the end for the New button; false on a tab without one. */
  clearOfNew?: boolean;
}) {
  const c = useColours();
  const last = items.length - 1;
  return (
    <FlatList
      data={items}
      keyExtractor={keyOf}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.main, clearOfNew && styles.clearOfNew]}
      ListHeaderComponent={
        <View
          style={[styles.group, items.length > 0 && { paddingBottom: gap }]}
        >
          {top}
          {header}
        </View>
      }
      renderItem={({ item, index }) => (
        <View
          style={[
            styles.piece,
            { borderColor: c.line, backgroundColor: c.surface },
            index === 0 && styles.first,
            index === last && styles.last,
          ]}
        >
          {row(item, index === 0)}
        </View>
      )}
      ListFooterComponent={
        footer ? (
          <View style={[styles.group, styles.footer]}>{footer}</View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  main: { padding: space.s4 },
  clearOfNew: { paddingBottom: size.fab + space.s8 + space.s4 },
  group: { gap: space.s4 },
  footer: { paddingTop: space.s4 },
  piece: {
    borderLeftWidth: size.hairline,
    borderRightWidth: size.hairline,
    overflow: "hidden",
  },
  first: {
    borderTopWidth: size.hairline,
    borderTopLeftRadius: radius.r,
    borderTopRightRadius: radius.r,
  },
  last: {
    borderBottomWidth: size.hairline,
    borderBottomLeftRadius: radius.r,
    borderBottomRightRadius: radius.r,
  },
});
