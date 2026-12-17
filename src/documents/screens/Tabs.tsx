import { useContext, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { formatUsd } from '../../core';
import { needsYou } from '../../home';
import { totalOwed } from '../../ledger';
import { useMoney, VatNotice } from '../../money/screens/MoneyTab';
import { ReviewCard, useReview } from '../../review/screens/ReviewScreen';
import type { Nav } from '../../people/screens/common';
import { useDb } from '../../shell/Records';
import { tabs, type SettingsPage } from '../../navigation';
import { SetupCard } from '../../setup/screens/SetupCard';
import { Choice } from '../../ui/fields';
import { List, Row, Section } from '../../ui/forms';
import { EmptyState, styles as parts } from '../../ui/parts';
import { Visit } from '../../ui/leave';
import { useColours } from '../../ui/theme';
import { lineHeight, space, type } from '../../ui/tokens';
import type { ListFilter } from '..';
import { filterItems } from '../list';
import { DocumentList, useDocuments } from './common';

// Home's big figure and the Documents tab.

/**
 * Home: the Finish setting up card until it goes, then "Customers owe you", the one big figure, with the VAT threshold
 * notice (until Got it), the Open review card while a Review waits, and the
 * "Needs you" section under it (its list, or a line saying what goes there).
 * Until there is any Document, it says what to do first.
 */
export function HomeTab({
  nav,
  onMoney,
  onBackup,
  onSetup,
}: {
  nav: Nav;
  onMoney: () => void;
  onBackup: () => void;
  onSetup: (page: SettingsPage) => void;
}) {
  const c = useColours();
  const db = useDb();
  const d = useDocuments();
  const m = useMoney();
  const [, setSeen] = useState(0);
  const owed = totalOwed(db);
  const home = tabs.find((t) => t.id === 'home')!;
  const vat = m.vat();
  const items = needsYou(db, Date.now);
  // Finishes the Review once nothing is left and posts the hidden adjustments due; once per visit to Home.
  // Home stays open under the screens opened from it, so each return to it is a visit.
  const r = useReview();
  const visit = useContext(Visit);
  const card = useMemo(() => r.sweep(), [r, visit]);
  const gotIt = () => {
    m.gotIt();
    AccessibilityInfo.announceForAccessibility('The VAT notice is now only on the Money tab.');
    setSeen((n) => n + 1);
  };
  return (
    <>
      <SetupCard onOpen={onSetup} />
      <View accessible accessibilityLabel={`Customers owe you ${formatUsd(owed)}`} style={styles.figure}>
        <Text style={[parts.body, styles.figureLabel, { color: c.label }]}>Customers owe you</Text>
        <Text style={[styles.big, { color: c.fg }]}>{formatUsd(owed)}</Text>
      </View>
      {vat.onHome ? <VatNotice vat={vat} onGotIt={gotIt} onSeeSales={onMoney} /> : null}
      {card ? <ReviewCard card={card} onOpen={() => nav.open({ screen: 'review' })} /> : null}
      {items.length > 0 || d.list().length > 0 ? (
        <Section title="Needs you">
          {items.length > 0 ? (
            <List>
              {items.map((x, i) => (
                <Row
                  key={x.key}
                  first={i === 0}
                  title={x.title}
                  subtitle={x.detail}
                  right={x.overdue ? <Text style={[parts.small, parts.strong, { color: c.bad }]}>! Overdue</Text> : undefined}
                  onPress={() => (x.opens.screen === 'backup' ? onBackup() : nav.open(x.opens))}
                />
              ))}
            </List>
          ) : (
            <Text style={[parts.body, { color: c.label }]}>
              Nothing needs you now. Follow-ups, overdue Invoices and unanswered Quotations show here.
            </Text>
          )}
        </Section>
      ) : null}
      {d.list().length === 0 ? <EmptyState title={home.empty.title} body={home.empty.body} /> : null}
    </>
  );
}

const FILTERS: { value: ListFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'drafts', label: 'Drafts' },
  { value: 'quotations', label: 'Quotations' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'receipts', label: 'Receipts' },
];

const EMPTY: Record<Exclude<ListFilter, 'all'>, string> = {
  drafts: 'No Drafts. A Document you start and have not issued waits here.',
  quotations: 'No Quotations yet.',
  invoices: 'No Invoices yet. Tap New, then Invoice.',
  receipts: 'No Receipts yet. A Receipt is made when you record a Payment.',
};

/** Drafts first, then the newest Issued, with filters. */
export function DocumentsTab({ nav }: { nav: Nav }) {
  const c = useColours();
  const d = useDocuments();
  const [filter, setFilter] = useState<ListFilter>('all');
  const all = d.list({ withLost: true });
  if (all.length === 0) {
    const t = tabs.find((x) => x.id === 'documents')!;
    return <EmptyState title={t.empty.title} body={t.empty.body} />;
  }
  const items = filterItems(all, filter);
  return (
    <View style={styles.group}>
      <Choice label="Show" options={FILTERS} value={filter} onChange={setFilter} />
      {items.length > 0 ? (
        <DocumentList items={items} nav={nav} />
      ) : (
        <Text style={[parts.body, { color: c.label }]}>{EMPTY[filter as Exclude<ListFilter, 'all'>]}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { gap: space.s1 },
  figureLabel: { fontWeight: '600' },
  big: { fontSize: type.xl, lineHeight: lineHeight(type.xl), fontWeight: '700', fontVariant: ['tabular-nums'] },
  group: { gap: space.s4 },
});
