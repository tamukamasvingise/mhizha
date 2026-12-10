import { useReducer, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatUsd, parseUsd, type PaymentMethod } from '../../core';
import { CancelledNotice, CancelSheet } from '../../corrections/screens/CorrectionParts';
import { PdfPart } from '../../documents/screens/DocumentScreen';
import { InputError } from '../../people';
import { usePeople, type Nav } from '../../people/screens/common';
import { longDate, longDateTime, todayAt } from '../../dates';
import { Choice, TextField } from '../../ui/fields';
import { DateField, List, Row } from '../../ui/forms';
import { Button, SubTopBar, styles as parts } from '../../ui/parts';
import { StepFoot } from '../../ui/steps';
import { useColours } from '../../ui/theme';
import { lineHeight, space, type } from '../../ui/tokens';
import type { RefundInput, RefundSource } from '..';
import { FirstNumber } from '../../setup/FirstNumber';
import { useSignatureFirst } from '../../setup/SignatureAsk';
import { refundStart } from '../shortcuts';
import { usePayments, useReentry } from './PaymentScreen';

// Paying back money held for a Customer (spec section 6): an unused Deposit
// on one of their Quotations, or their Credit, up to what is held, with the
// date, how it was paid back and why. Issuing makes Refund REF-0001, locked.
// Then one Refund: what it paid back, from where, and its PDF.

const keyOf = (s: RefundSource) => (s.kind === 'credit' ? 'credit' : s.quotationId);

/** A Refund; entering one again after a Restore (`reentry`) asks who it was paid back to first. */
export function RefundScreen({ customerId, quotationId, reentry, nav }: { customerId?: string; quotationId?: string; reentry?: number; nav: Nav }) {
  return customerId ? <RefundForm customerId={customerId} quotationId={quotationId} reentry={reentry} nav={nav} /> : <RefundTo reentry={reentry} nav={nav} />;
}

/** Who the Refund being entered again paid back: the Customers you hold a Deposit or Credit for. */
function RefundTo({ reentry, nav }: { reentry?: number; nav: Nav }) {
  const c = useColours();
  const p = usePeople();
  const pay = usePayments();
  const again = useReentry('REF', reentry);
  const holders = p
    .customers()
    .map((x) => ({ ...x, held: pay.refundSources(x.id).reduce((n, s) => n + s.held, 0) }))
    .filter((x) => x.held > 0);
  return (
    <View style={styles.screen}>
      <SubTopBar title={again ? `Enter again ${again.printed}` : 'Refund'} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <Text accessibilityRole="header" style={[styles.question, { color: c.fg }]}>
          Who was paid back?
        </Text>
        {holders.length > 0 ? (
          <List>
            {holders.map((x, i) => (
              <Row
                key={x.id}
                first={i === 0}
                title={x.name}
                subtitle={`You hold ${formatUsd(x.held)} for them`}
                onPress={() => nav.replace({ screen: 'refund', customerId: x.id, ...(reentry !== undefined ? { reentry } : {}) })}
              />
            ))}
          </List>
        ) : (
          <Text style={[parts.body, { color: c.label }]}>
            You hold no Deposit or Credit for anyone, so no Refund can be entered. Enter the Receipts it paid back first, or mark the number as lost.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

function RefundForm({ customerId, quotationId, reentry, nav }: { customerId: string; quotationId?: string; reentry?: number; nav: Nav }) {
  const c = useColours();
  const again = useReentry('REF', reentry);
  const [issueDate, setIssueDate] = useState('');
  const p = usePeople();
  const pay = usePayments();
  const today = todayAt(Date.now());
  const customer = p.customer(customerId);
  const [sources] = useState(() => pay.refundSources(customerId));
  const shownMethods = pay.methods().filter((m) => !m.hidden);
  // With one Deposit or Credit held, it is chosen and the Amount is all of it.
  const start = refundStart(sources, quotationId);
  const first = sources.find((s) => keyOf(s) === start?.from);
  const [from, setFrom] = useState<string>(start?.from ?? 'credit');
  const source = sources.find((s) => keyOf(s) === from);
  const [amountText, setAmountText] = useState(start ? (start.amount / 100).toFixed(2) : '');
  const [date, setDate] = useState(today);
  const startMethod = first?.method && shownMethods.some((m) => m.code === first.method) ? first.method : (shownMethods[0]?.code ?? 'cash');
  const [method, setMethod] = useState<PaymentMethod>(startMethod);
  const [other, setOther] = useState('');
  const [reason, setReason] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  const parsed = amountText.trim() === '' ? null : parseUsd(amountText);
  const input: RefundInput = {
    customerId,
    from: source?.kind === 'deposit' ? { kind: 'deposit', quotationId: source.quotationId } : { kind: 'credit' },
    amount: parsed?.ok ? parsed.cents : 0,
    date,
    method,
    otherDescription: other,
    reason,
    ...(reentry !== undefined ? { reentry: { number: reentry, issueDate } } : {}),
  };
  const number = pay.checkRefund(input).number;

  const pick = (key: string) => {
    setFrom(key);
    const s = sources.find((x) => keyOf(x) === key);
    if (s) {
      setAmountText((s.held / 100).toFixed(2));
      if (s.method && shownMethods.some((m) => m.code === s.method)) setMethod(s.method);
    }
    setProblems({});
  };

  // The first Refund with no signature drawn asks for it, then issues.
  const sign = useSignatureFirst();
  const save = () => {
    const found = { ...pay.checkRefund(input).problems };
    if (parsed && !parsed.ok) found.amount = parsed.message;
    if (Object.keys(found).length > 0) {
      setProblems(found);
      AccessibilityInfo.announceForAccessibility(`Not issued. ${Object.values(found).join(' ')}`);
      return;
    }
    sign.issue(issue);
  };
  const issue = () => {
    try {
      const id = pay.refund(input);
      nav.replace({ screen: 'document', id });
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      setProblems(e.problems);
      AccessibilityInfo.announceForAccessibility(`Not issued. ${e.message}`);
    }
  };

  return (
    <View style={styles.screen}>
      <SubTopBar title={again ? `Enter again ${again.printed}` : 'Refund'} onBack={nav.back} />
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.main}>
          <View style={styles.head}>
            <Text style={[parts.small, { color: c.label }]}>Pay back to</Text>
            <Text accessibilityRole="header" style={[styles.question, { color: c.fg }]}>
              {customer.name}
            </Text>
          </View>
          {sources.length === 0 ? (
            <Text style={[parts.body, { color: c.label }]}>
              {`You hold no Deposit or Credit for ${customer.name}, so there is nothing to pay back.`}
            </Text>
          ) : (
            <>
              {start?.only && source ? (
                <View style={styles.head}>
                  <Text style={[parts.small, parts.strong, { color: c.label }]}>What you pay back</Text>
                  <List>
                    <Row first title={`✓ ${source.title}`} subtitle={`${formatUsd(source.held)} held`} label={`${source.title}, ${formatUsd(source.held)} held, chosen`} />
                  </List>
                  {problems.from ? <ProblemText text={problems.from} /> : null}
                </View>
              ) : (
                <Choice<string>
                  label="What you pay back"
                  options={sources.map((s) => ({ value: keyOf(s), label: `${s.title} (${formatUsd(s.held)})` }))}
                  value={from}
                  onChange={pick}
                  error={problems.from}
                />
              )}
              <TextField
                label="Amount paid back (US$)"
                hint={source ? `Up to ${formatUsd(source.held)}, all of what is held.` : undefined}
                value={amountText}
                onChange={(t) => {
                  setAmountText(t);
                  setProblems({});
                }}
                error={problems.amount}
                keyboardType="decimal-pad"
              />
              {again ? (
                <DateField
                  label={`Date ${again.printed} was issued`}
                  hint={`The date on the Customer's copy, from ${longDate(again.from)} to ${longDate(again.to)}. Its PDF says it was re-entered after a restore.`}
                  value={issueDate}
                  empty="Pick the date"
                  min={again.from}
                  max={again.to}
                  onChange={(v) => {
                    setIssueDate(v);
                    if (date > v) setDate(v);
                  }}
                  error={problems.issueDate ?? problems.number}
                />
              ) : null}
              <DateField
                label="Date paid back"
                hint={again && issueDate ? 'The day it was issued, or an earlier day' : 'Today, or an earlier day'}
                value={date}
                max={again && issueDate ? issueDate : today}
                onChange={setDate}
                error={problems.date}
              />
              <Choice<PaymentMethod>
                label="How you paid it back"
                options={shownMethods.map((m) => ({ value: m.code, label: m.name }))}
                value={method}
                onChange={setMethod}
                error={problems.method}
              />
              {method === 'other' ? (
                <TextField label="Describe how you paid it back" hint='For example "Cheque"' value={other} onChange={setOther} error={problems.other} />
              ) : null}
              <TextField
                label="Reason"
                hint="Printed on the Refund, for example “Job dropped before work started”"
                value={reason}
                onChange={setReason}
                error={problems.reason}
              />
              {problems.clock ? <ProblemText text={problems.clock} /> : null}
              {problems.business ? <ProblemText text={problems.business} /> : null}
              <Text style={[parts.small, { color: c.label }]}>
                {`Issuing makes Refund ${number}. It can't be changed; a mistake is put right by cancelling it.`}
              </Text>
              {again ? null : <FirstNumber type="REF" onChanged={refresh} />}
            </>
          )}
        </ScrollView>
        {sources.length > 0 ? <StepFoot onBack={nav.back} next={{ label: `Issue Refund ${number}`, onPress: save }} /> : null}
      </KeyboardAvoidingView>
      {sign.sheet}
    </View>
  );
}

/** An Issued Refund: what was paid back, to whom, when, how and why, and its PDF. */
export function RefundDocumentScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColours();
  const pay = usePayments();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [cancelling, setCancelling] = useState(false);
  const r = pay.refundDoc(id);
  const facts: [string, string][] = [
    ['Issued', longDateTime(r.issuedAt)],
    ['Date paid back', longDate(r.date)],
    ['How it was paid back', r.method],
    ['Refund of', r.refundOf],
    ['Reason', r.reason],
  ];
  return (
    <View style={styles.screen}>
      <SubTopBar title={r.number} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <View style={styles.head}>
          <Text style={[parts.small, { color: c.label }]}>Refund</Text>
          <Text accessibilityRole="header" style={[styles.question, { color: c.fg }]}>
            {r.number}
          </Text>
          <Text style={[parts.body, parts.strong, { color: r.cancelled ? c.bad : c.fg }]}>
            {`${r.cancelled ? '! Cancelled' : 'Refunded'} · ${formatUsd(r.amount)}`}
          </Text>
          <Text style={[parts.body, { color: c.label }]}>{`Paid back to ${r.customerName}`}</Text>
        </View>
        {r.cancelled ? <CancelledNotice cancelled={r.cancelled} nav={nav} /> : null}
        <PdfPart id={id} number={r.number} />
        <List>
          {facts.map(([k, v], i) => (
            <Row key={k} first={i === 0} title={v} subtitle={k} label={`${k}: ${v}`} />
          ))}
        </List>
        <Text style={[parts.small, { color: c.label }]}>{r.sumInWords}</Text>
        {!r.cancelled ? <Button danger label={`Cancel ${r.number}`} onPress={() => setCancelling(true)} /> : null}
      </ScrollView>
      <CancelSheet
        id={id}
        visible={cancelling}
        nav={nav}
        onClose={() => setCancelling(false)}
        onDone={() => {
          setCancelling(false);
          refresh();
        }}
      />
    </View>
  );
}

function ProblemText({ text }: { text: string }) {
  const c = useColours();
  return (
    <Text accessibilityLiveRegion="polite" style={[parts.small, parts.problem, { color: c.bad }]}>
      {`! ${text}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { padding: space.s4, paddingBottom: space.s8, gap: space.s4 },
  head: { gap: space.s1 },
  question: { fontSize: type.l, lineHeight: lineHeight(type.l), fontWeight: '700' },
});
