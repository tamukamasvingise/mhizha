import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatUsd } from '../../core';
import { shortDate } from '../../dates';
import { lastRecordedAt } from '../../ledger';
import { longDate, todayAt } from '../../setup/dates';
import { useReview } from '../../review/screens/ReviewScreen';
import { useDb } from '../../shell/Records';
import { tabs } from '../../shell/navigation';
import { Choice } from '../../ui/fields';
import { DateField, List, Row, Section } from '../../ui/forms';
import { Button, EmptyState, styles as parts } from '../../ui/parts';
import { useColours } from '../../ui/theme';
import { lineHeight, radius, size, space, type } from '../../ui/tokens';
import { money, rangeFor, rangeProblem, type Money, type RangeChoice, type VatThreshold } from '..';

// The Money tab (spec section 3): money received, invoiced sales, money owed,
// and Deposits and Credit held, for any dates. It never shows profit or cash
// in hand. The VAT limit is always shown here; its warning stays here after
// Got it on Home.

/** The Money figures over the open records, with the phone's clock. */
export function useMoney(): Money {
  const db = useDb();
  return useMemo(() => money(db, Date.now), [db]);
}

type Pick = RangeChoice | 'choose';

const CHOICES: { value: Pick; label: string }[] = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'this-year', label: 'This year' },
  { value: 'choose', label: 'Choose dates' },
];

/** `onReview` opens the Review, which can be opened here at any time. */
export function MoneyTab({ onReview }: { onReview: () => void }) {
  const c = useColours();
  const db = useDb();
  const m = useMoney();
  const today = todayAt(Date.now());
  const [pick, setPick] = useState<Pick>('this-month');
  const [chosen, setChosen] = useState(() => rangeFor('this-month', today));

  if (lastRecordedAt(db) === null) {
    const t = tabs.find((x) => x.id === 'money')!;
    return (
      <View style={styles.group}>
        <EmptyState title={t.empty.title} body={t.empty.body} />
        <VatLimit vat={m.vat()} />
        <ReviewLink onOpen={onReview} />
      </View>
    );
  }

  const range = pick === 'choose' ? chosen : rangeFor(pick, today);
  const problem = pick === 'choose' ? rangeProblem(chosen) : null;
  const f = problem ? null : m.figures(range);
  const dates = `${shortDate(range.from)} to ${shortDate(range.to)}`;
  const takenOff = f
    ? [
        f.refunds !== 0 ? `Refunds ${formatUsd(-f.refunds)}` : '',
        f.cancelled !== 0 ? `Cancelled ${formatUsd(-f.cancelled)}` : '',
      ].filter(Boolean)
    : [];

  return (
    <View style={styles.group}>
      <Choice label="Dates" options={CHOICES} value={pick} onChange={setPick} />
      {pick === 'choose' ? (
        <View style={styles.group}>
          <DateField label="From" value={chosen.from} max={today} onChange={(from) => setChosen((r) => ({ ...r, from }))} />
          <DateField
            label="To"
            value={chosen.to}
            max={today}
            error={problem ?? undefined}
            onChange={(to) => setChosen((r) => ({ ...r, to }))}
          />
        </View>
      ) : null}
      {f ? (
        <>
          <View
            accessible
            accessibilityLabel={`Money received, ${dates}, ${formatUsd(f.received)}`}
            style={[styles.panel, { backgroundColor: c.surface, borderColor: c.line }]}
          >
            <Text style={[parts.body, styles.strong, { color: c.label }]}>{`Money received, ${dates}`}</Text>
            <Text style={[styles.big, { color: c.fg }]}>{formatUsd(f.received)}</Text>
            <Text style={[parts.small, { color: c.label }]}>
              {f.byMethod.length > 0 ? f.byMethod.map((x) => `${x.name} ${formatUsd(x.amount)}`).join(' · ') : 'No Payments in these dates.'}
            </Text>
            {takenOff.length > 0 ? (
              <Text style={[parts.small, { color: c.label }]}>{[`Payments ${formatUsd(f.payments)}`, ...takenOff].join(' · ')}</Text>
            ) : null}
            <Text style={[parts.small, { color: c.label }]}>
              After Refunds. “Deposit applied” and “Credit applied” Receipts are not new money and are left out.
            </Text>
          </View>
          <List>
            <Row
              first
              title="Invoiced sales in these dates"
              subtitle={
                f.sales.cancelled > 0
                  ? `${formatUsd(f.sales.issued)} issued, less ${formatUsd(f.sales.cancelled)} Cancelled in these dates`
                  : undefined
              }
              right={<Amount cents={f.sales.net} />}
            />
          </List>
          <Section title={`On ${shortDate(f.on.date)}`}>
            <List>
              <Row first title="Customers owe you" right={<Amount cents={f.on.owed} />} />
              <Row title="Deposits you hold" right={<Amount cents={f.on.deposits} />} />
              <Row title="Credit you hold" right={<Amount cents={f.on.credit} />} />
            </List>
            <Text style={[parts.small, { color: c.label }]}>
              Deposits and Credit are your Customers' money until used. They are not counted as earned.
            </Text>
          </Section>
        </>
      ) : null}
      <VatLimit vat={m.vat()} />
      <ReviewLink onOpen={onReview} />
    </View>
  );
}

/** The Review of the latest Accounting period, open at any time: what is left, or that it is finished. */
function ReviewLink({ onOpen }: { onOpen: () => void }) {
  const r = useReview();
  const open = r.current();
  const first = open ? null : r.firstReady();
  const title = open ? `${open.name} review` : 'Review';
  const subtitle = !open
    ? first
      ? `Your first review is ready on ${longDate(first)}`
      : 'Ready when your first Accounting period ends'
    : open.items.length > 0
      ? `${open.items.length === 1 ? '1 item' : `${open.items.length} items`} to answer`
      : open.finishedOn
        ? `✓ Finished on ${longDate(open.finishedOn)}`
        : '✓ Nothing to answer';
  return (
    <Section title="Review">
      <List>
        <Row first title={title} subtitle={subtitle} onPress={onOpen} />
      </List>
    </Section>
  );
}

function Amount({ cents }: { cents: number }) {
  const c = useColours();
  return <Text style={[styles.amount, { color: c.fg }]}>{formatUsd(cents)}</Text>;
}

/** The VAT limit section: the 12-month total, and the warning once a level is reached. */
function VatLimit({ vat }: { vat: VatThreshold }) {
  const c = useColours();
  return (
    <Section title="VAT limit">
      {vat.level ? <VatNotice vat={vat} /> : null}
      <List>
        <Row
          first
          title="Sales in the last 12 months"
          subtitle={`${shortDate(vat.from)} to ${shortDate(vat.to)}`}
          right={<Amount cents={vat.total} />}
        />
      </List>
      <Text style={[parts.small, { color: c.label }]}>
        {`A Business may have to register for VAT once its sales pass US$25,000 in 12 months. Mhizha warns you at US$20,000 and above US$25,000. It cannot see sales you expect, so ask ZIMRA or an accountant.${
          vat.beforeStartBlank ? ' ' + BLANK : ''
        }`}
      </Text>
    </Section>
  );
}

const BLANK =
  'This total leaves out your sales before your Start date, which were left blank. Enter them in Settings, Sales before your Start date.';

/** The VAT threshold warning: a grey card with a bold title. On Home it carries Got it and See sales. */
export function VatNotice({ vat, onGotIt, onSeeSales }: { vat: VatThreshold; onGotIt?: () => void; onSeeSales?: () => void }) {
  const c = useColours();
  const title = vat.level === 'over' ? 'Sales passed US$25,000 in 12 months' : 'Sales reached US$20,000 in 12 months';
  const body = `Your sales in the last 12 months are ${formatUsd(vat.total)}. A Business may have to register for VAT. Speak to ZIMRA or an accountant.${
    vat.beforeStartBlank ? ' ' + BLANK : ''
  }`;
  return (
    <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.line }]}>
      <View accessible accessibilityRole="summary" accessibilityLabel={`${title}. ${body}`} style={styles.noticeText}>
        <Text style={[parts.body, styles.strong, { color: c.fg }]}>{title}</Text>
        <Text style={[parts.body, { color: c.fg }]}>{body}</Text>
      </View>
      {onGotIt ? <Button label="Got it" onPress={onGotIt} /> : null}
      {onSeeSales ? <Button label="See sales on Money" onPress={onSeeSales} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s4 },
  panel: { borderWidth: size.hairline, borderRadius: radius.r, padding: space.s3, gap: space.s2 },
  noticeText: { gap: space.s1 },
  strong: { fontWeight: '600' },
  big: { fontSize: type.xl, lineHeight: lineHeight(type.xl), fontWeight: '700', fontVariant: ['tabular-nums'] },
  amount: { fontSize: type.m, lineHeight: lineHeight(type.m), fontWeight: '600', fontVariant: ['tabular-nums'] },
});
