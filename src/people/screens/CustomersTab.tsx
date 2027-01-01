import {
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, Text, View } from "react-native";
import { TextField } from "../../ui/fields";
import { Row, SmallButton } from "../../ui/forms";
import { Button, EmptyState, styles as parts } from "../../ui/parts";
import { Visit } from "../../ui/leave";
import { TabList } from "../../ui/TabList";
import { useColours } from "../../ui/theme";
import { space } from "../../ui/tokens";
import { usePeople, type Nav } from "./common";

// The Customers tab: search, then every Customer by name with their first Site
// and "Follow up due". Archived Customers are behind "Show archived". The
// search runs once typing pauses, as one query.

/** How long typing must pause before the search runs. */
const SEARCH_PAUSE_MS = 250;

export function CustomersTab({
  nav,
  top,
}: {
  nav: Pick<Nav, "open">;
  top?: ReactNode;
}) {
  const c = useColours();
  const p = usePeople();
  const [search, setSearch] = useState("");
  const [searched, setSearched] = useState("");
  const [archived, setArchived] = useState(false);
  useEffect(() => {
    if (search.trim() === "") {
      setSearched("");
      return;
    }
    const t = setTimeout(() => setSearched(search), SEARCH_PAUSE_MS);
    return () => clearTimeout(t);
  }, [search]);
  // The tab stays open under the screens opened from it, so it reads again on each return.
  const visit = useContext(Visit);
  const {
    found: shown,
    current,
    archived: archivedCount,
  } = useMemo(
    () => p.findCustomers({ search: searched, archived }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `visit` is there to read again on each return.
    [p, searched, archived, visit],
  );
  const anyArchived = archived || archivedCount > 0;

  if (!archived && current === 0 && archivedCount === 0)
    return (
      <TabList
        top={top}
        header={
          <>
            <EmptyState
              title="No Customers yet"
              body="Add the people and organisations you send Quotations and Invoices."
            />
            <Button
              primary
              label="Add a Customer"
              onPress={() => nav.open({ screen: "customer-form" })}
            />
          </>
        }
      />
    );

  return (
    <TabList
      top={top}
      header={
        <>
          <TextField
            label={archived ? "Search archived Customers" : "Search Customers"}
            placeholder="Name or phone number"
            value={search}
            onChange={setSearch}
            autoCorrect={false}
          />
          <View style={local.head}>
            <Text
              accessibilityRole="header"
              style={[parts.small, local.headText, { color: c.label }]}
            >
              {archived ? "Archived Customers" : "By name"}
            </Text>
            {anyArchived ? (
              <SmallButton
                label={archived ? "Show current" : "Show archived"}
                onPress={() => setArchived(!archived)}
              />
            ) : null}
          </View>
          {shown.length === 0 ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[parts.body, { color: c.label }]}
            >
              {searched.trim() !== ""
                ? `No Customer matches "${searched.trim()}". Check the spelling, or search by phone number.`
                : archived
                  ? "No archived Customers."
                  : "Every Customer is archived. Tap Show archived to see them."}
            </Text>
          ) : null}
        </>
      }
      items={shown}
      keyOf={(x) => x.id}
      row={(x, first) => (
        <Row
          first={first}
          title={x.name}
          subtitle={
            [x.firstSite, x.followUpDue ? "Follow up due" : ""]
              .filter(Boolean)
              .join(" · ") || undefined
          }
          onPress={() => nav.open({ screen: "customer", id: x.id })}
        />
      )}
    />
  );
}

const local = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.s2,
  },
  headText: { fontWeight: "600", flexShrink: 1 },
});
