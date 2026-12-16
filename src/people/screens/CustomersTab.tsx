import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextField } from '../../ui/fields';
import { List, Row, SmallButton } from '../../ui/forms';
import { Button, EmptyState, styles as parts } from '../../ui/parts';
import { useColours } from '../../ui/theme';
import { space } from '../../ui/tokens';
import { usePeople, type Nav } from './common';

// The Customers tab: search, then every Customer by name with their first Site
// and "Follow up due". Archived Customers are behind "Show archived". The
// search runs once typing pauses, as one query.

/** How long typing must pause before the search runs. */
const SEARCH_PAUSE_MS = 250;

export function CustomersTab({ nav }: { nav: Pick<Nav, 'open'> }) {
  const c = useColours();
  const p = usePeople();
  const [search, setSearch] = useState('');
  const [searched, setSearched] = useState('');
  const [archived, setArchived] = useState(false);
  useEffect(() => {
    if (search.trim() === '') {
      setSearched('');
      return;
    }
    const t = setTimeout(() => setSearched(search), SEARCH_PAUSE_MS);
    return () => clearTimeout(t);
  }, [search]);
  const { found: shown, current, archived: archivedCount } = useMemo(
    () => p.findCustomers({ search: searched, archived }),
    [p, searched, archived],
  );
  const anyArchived = archived || archivedCount > 0;

  if (!archived && current === 0 && archivedCount === 0)
    return (
      <View style={local.gap}>
        <EmptyState
          title="No Customers yet"
          body="Add the people and organisations you send Quotations and Invoices."
        />
        <Button primary label="Add a Customer" onPress={() => nav.open({ screen: 'customer-form' })} />
      </View>
    );

  return (
    <View style={local.gap}>
      <TextField
        label={archived ? 'Search archived Customers' : 'Search Customers'}
        placeholder="Name or phone number"
        value={search}
        onChange={setSearch}
        autoCorrect={false}
      />
      <View style={local.head}>
        <Text accessibilityRole="header" style={[parts.small, local.headText, { color: c.label }]}>
          {archived ? 'Archived Customers' : 'By name'}
        </Text>
        {anyArchived ? (
          <SmallButton label={archived ? 'Show current' : 'Show archived'} onPress={() => setArchived(!archived)} />
        ) : null}
      </View>
      {shown.length > 0 ? (
        <List>
          {shown.map((x, i) => (
            <Row
              key={x.id}
              first={i === 0}
              title={x.name}
              subtitle={[x.firstSite, x.followUpDue ? 'Follow up due' : ''].filter(Boolean).join(' · ') || undefined}
              onPress={() => nav.open({ screen: 'customer', id: x.id })}
            />
          ))}
        </List>
      ) : (
        <Text accessibilityLiveRegion="polite" style={[parts.body, { color: c.label }]}>
          {searched.trim() !== ''
            ? `No Customer matches "${searched.trim()}". Check the spelling, or search by phone number.`
            : archived
              ? 'No archived Customers.'
              : 'Every Customer is archived. Tap Show archived to see them.'}
        </Text>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  gap: { gap: space.s4 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s2 },
  headText: { fontWeight: '600', flexShrink: 1 },
});
