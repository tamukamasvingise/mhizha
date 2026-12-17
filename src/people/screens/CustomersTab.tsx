import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextField } from '../../ui/fields';
import { Row, SmallButton } from '../../ui/forms';
import { Button, EmptyState, styles as parts } from '../../ui/parts';
import { TabList } from '../../ui/TabList';
import { useColours } from '../../ui/theme';
import { space } from '../../ui/tokens';
import { usePeople, type Nav } from './common';

// The Customers tab: search, then every Customer by name with their first Site
// and "Follow up due". Archived Customers are behind "Show archived".

export function CustomersTab({ nav, top }: { nav: Pick<Nav, 'open'>; top?: ReactNode }) {
  const c = useColours();
  const p = usePeople();
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const all = p.customers({ archived });
  const shown = search.trim() === '' ? all : p.customers({ search, archived });
  const anyArchived = archived || p.customers({ archived: true }).length > 0;

  if (!archived && all.length === 0 && !anyArchived)
    return (
      <TabList
        top={top}
        header={
          <>
            <EmptyState
              title="No Customers yet"
              body="Add the people and organisations you send Quotations and Invoices."
            />
            <Button primary label="Add a Customer" onPress={() => nav.open({ screen: 'customer-form' })} />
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
          {shown.length === 0 ? (
            <Text accessibilityLiveRegion="polite" style={[parts.body, { color: c.label }]}>
              {search.trim() !== ''
                ? `No Customer matches "${search.trim()}". Check the spelling, or search by phone number.`
                : archived
                  ? 'No archived Customers.'
                  : 'Every Customer is archived. Tap Show archived to see them.'}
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
          subtitle={[x.firstSite, x.followUpDue ? 'Follow up due' : ''].filter(Boolean).join(' · ') || undefined}
          onPress={() => nav.open({ screen: 'customer', id: x.id })}
        />
      )}
    />
  );
}

const local = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s2 },
  headText: { fontWeight: '600', flexShrink: 1 },
});
