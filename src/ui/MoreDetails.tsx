import { useState, type ReactNode } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { Icon } from "./Icon";
import { Sheet, Tappable, styles as parts } from "./parts";
import { useColours } from "./theme";
import { lineHeight, radius, size, space, type } from "./tokens";
import {
  addedLine,
  emptyLine,
  rowProblem,
  sheetProblems,
  summaryLines,
  type DetailGroup,
} from "./detailsSummary";

// The More details pattern (spec: The more-details pattern), used by every form:
// its optional fields sit behind one row above the main button, which opens a
// sheet of them (or, on a form that is already a sheet, a second page of it).
// Nothing is stored until the form's own Save; Done, ✕ and back keep the typing.
//
//   const more = useMoreDetails({ groups, check });
//   <MoreDetailsRow more={more} />  just above the main button
//   <MoreDetailsSheet more={more}>…fields…</MoreDetailsSheet>  on a full screen, or
//   <Sheet {...(more.open ? moreDetailsPage(more) : firstPage)}>  on a form that is a sheet
//
// Each field shows `more.problems[key]` as its error and takes
// `autoFocus={more.focus === key}`; the form's Save starts with `if (!more.ready()) return;`.

export type MoreDetails = ReturnType<typeof useMoreDetails>;

export function useMoreDetails({
  groups,
  check,
}: {
  /** The form's optional fields, in sheet order, with their summaries. */
  groups: DetailGroup[];
  /** The form's problems as they stand; only those for fields in the sheet are used. */
  check: () => Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<string | null>(null);
  const [folded, setFolded] = useState(false);
  const own = () => {
    const p = sheetProblems(groups, check());
    setProblems(p);
    return rowProblem(groups, p);
  };
  return {
    groups,
    open,
    problems,
    focus,
    folded,
    fold: () => setFolded(true),
    show: () => setOpen(true),
    /** Done: checks the fields and stays open, marking what is wrong, until they are right. */
    done: () => {
      const wrong = own();
      if (wrong) {
        setFocus(wrong.key);
        AccessibilityInfo.announceForAccessibility(`! ${wrong.text}`);
        return;
      }
      setOpen(false);
      setFocus(null);
    },
    /** ✕, back, or a tap on the scrim: closes, keeping the typing; a wrong field marks the row. */
    close: () => {
      own();
      setOpen(false);
      setFocus(null);
    },
    /** Before the form saves: false, with the sheet opened at the field, if a field in it is wrong. */
    ready: (): boolean => {
      const wrong = own();
      if (!wrong) return true;
      setFocus(wrong.key);
      setOpen(true);
      return false;
    },
  };
}

/** The row above the form's main button: what is inside while empty, else a short summary. */
export function MoreDetailsRow({ more }: { more: MoreDetails }) {
  const c = useColours();
  const lines = summaryLines(more.groups);
  const wrong = rowProblem(more.groups, more.problems);
  const folded = more.folded && lines.length > 0;
  const grey =
    lines.length === 0
      ? emptyLine(more.groups)
      : folded
        ? addedLine(more.groups)
        : null;
  const said = [
    "More details",
    wrong ? `! ${wrong.text}` : null,
    ...(grey ? [grey] : lines),
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <View style={local.wrap}>
      <Tappable
        accessibilityRole="button"
        accessibilityLabel={said}
        onPress={more.show}
        style={({ pressed }) => [
          local.row,
          {
            backgroundColor: pressed ? c.tint : c.surface,
            borderColor: wrong ? c.bad : c.line,
          },
        ]}
      >
        <View style={local.text}>
          <Text style={[local.title, { color: c.fg }]}>More details</Text>
          {wrong ? (
            <Text
              style={[parts.small, parts.problem, { color: c.bad }]}
            >{`! ${wrong.text}`}</Text>
          ) : null}
          {grey ? (
            <Text style={[parts.small, { color: c.label }]}>{grey}</Text>
          ) : (
            lines.map((l, i) => (
              <Text
                key={i}
                numberOfLines={1}
                style={[parts.small, { color: c.fg }]}
              >
                {l}
              </Text>
            ))
          )}
        </View>
        <Icon name="next" colour={c.label} px={size.iconS} />
      </Tappable>
      {lines.length > 0 && !folded ? (
        <Tappable
          accessibilityRole="button"
          onPress={more.fold}
          style={local.fewer}
        >
          <Text
            style={[parts.small, parts.strong, local.link, { color: c.fg }]}
          >
            Fewer details
          </Text>
        </Tappable>
      ) : null}
    </View>
  );
}

/** The sheet of optional fields on a full-screen form, with Done at the bottom. */
export function MoreDetailsSheet({
  more,
  children,
}: {
  more: MoreDetails;
  children: ReactNode;
}) {
  return (
    <Sheet
      visible={more.open}
      title="More details"
      onClose={more.close}
      action={{ label: "Done", onPress: more.done }}
    >
      {children}
    </Sheet>
  );
}

/** On a form that is already a sheet: the props that turn it into its More details page, never a sheet on a sheet. */
export function moreDetailsPage(more: MoreDetails) {
  return {
    title: "More details",
    onBack: more.close,
    onClose: more.close,
    action: { label: "Done", onPress: more.done },
  };
}

const local = StyleSheet.create({
  wrap: { gap: space.s1 },
  row: {
    minHeight: size.topBar,
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s3,
  },
  text: { flex: 1, gap: space.s05 },
  title: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  fewer: {
    minHeight: size.touch,
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  link: { textDecorationLine: "underline" },
});
