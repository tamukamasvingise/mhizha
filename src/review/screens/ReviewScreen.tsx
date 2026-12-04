import { useMemo, useReducer, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { today } from '../../dates';
import { useDocuments } from '../../documents/screens/common';
import { WriteOffSheet } from '../../corrections/screens/CorrectionParts';
import { InputError } from '../../people';
import { callLink } from '../../people/contact';
import { openLink, useProblems, type Nav } from '../../people/screens/common';
import { longDate } from '../../setup/dates';
import { useDb } from '../../shell/Records';
import { reentry } from '../../reentry';
import { TextField } from '../../ui/fields';
import { DateField, List, Row, Section, SmallButton, useToast } from '../../ui/forms';
import { Button, EmptyState, Sheet, SubTopBar, styles as parts } from '../../ui/parts';
import { useColours } from '../../ui/theme';
import { radius, size, space } from '../../ui/tokens';
import { review, type Review, type ReviewAction, type ReviewCard as Card, type ReviewItem } from '..';

type EnterAgain = Extract<ReviewAction, { kind: 'enter-again' }>;
type MarkLost = Extract<ReviewAction, { kind: 'mark-lost' }>;

// The Review (spec section 9): plain sentences with buttons that use only the
// app's own actions. It is opened from the card on Home or from the Money
// tab, can be done in parts and never blocks work.

/** The Review over the open records, with the phone's clock. */
export function useReview(): Review {
  const db = useDb();
  return useMemo(() => review(db, Date.now), [db]);
}

/** Home's "Open review" card: a grey notice, never a pop-up. */
export function ReviewCard({ card, onOpen }: { card: Card; onOpen: () => void }) {
  const c = useColours();
  const body = 'A few questions about your records. Answer them when it suits you; nothing waits for them.';
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
      <View accessible accessibilityRole="summary" accessibilityLabel={`${card.title}. ${body}`} style={styles.text}>
        <Text style={[parts.body, styles.strong, { color: c.fg }]}>{card.title}</Text>
        <Text style={[parts.body, { color: c.fg }]}>{body}</Text>
      </View>
      <Button label="Open review" onPress={onOpen} />
    </View>
  );
}

export function ReviewScreen({ nav }: { nav: Nav }) {
  const c = useColours();
  const r = useReview();
  const d = useDocuments();
  const toast = useToast();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [finishing, setFinishing] = useState<{ item: ReviewItem; action: Extract<ReviewAction, { kind: 'finished' }> } | null>(null);
  const [writingOff, setWritingOff] = useState<{ item: ReviewItem; action: Extract<ReviewAction, { kind: 'write-off' }> } | null>(null);
  const [losing, setLosing] = useState<MarkLost | null>(null);
  const db = useDb();
  const again = useMemo(() => reentry(db, Date.now), [db]);
  const open = r.current();
  const lost = r.lost();

  /** Enter again: the Draft started, or a new one (or the Payment or Refund) under the number. Lost is undone first. */
  const enterAgain = (a: EnterAgain) => {
    if (a.draftId) return nav.open({ screen: 'invoice-step', step: 'check', id: a.draftId });
    if (a.lost) again.undoLost(a.type, a.number);
    if (a.type === 'REC') nav.open({ screen: 'payment', reentry: a.number });
    else if (a.type === 'REF') nav.open({ screen: 'refund', reentry: a.number });
    else nav.open({ screen: 'invoice-step', step: 'who', type: a.type, reentry: a.number });
  };

  const lostSection =
    lost.length > 0 ? (
      <Section title="Lost numbers">
        <List>
          {lost.map((x, i) => (
            <Row
              key={`${x.type}:${x.number}`}
              first={i === 0}
              title={x.printed}
              subtitle={`Lost on ${longDate(x.lostOn)}: ${x.reason}`}
              right={<SmallButton label="Enter again" a11yLabel={`Enter again ${x.printed}`} onPress={() => enterAgain({ kind: 'enter-again', label: 'Enter again', type: x.type, number: x.number, printed: x.printed, draftId: null, lost: true })} />}
            />
          ))}
        </List>
        <Text style={[parts.small, { color: c.label }]}>A Lost number stays used and carries no money. If a copy turns up, enter it again.</Text>
      </Section>
    ) : null;

  if (!open) {
    const first = r.firstReady();
    return (
      <View style={styles.root}>
        <SubTopBar title="Review" onBack={nav.back} />
        <ScrollView contentContainerStyle={styles.main}>
          <EmptyState
            title="No review yet"
            body={
              first
                ? `Your first review is ready on ${longDate(first)}, when your first Accounting period ends.`
                : 'Your first review is ready when your first Accounting period ends.'
            }
          />
          {lostSection}
        </ScrollView>
      </View>
    );
  }

  const kept = (message: string) => {
    refresh();
    toast.show(message);
  };

  const press = (item: ReviewItem, action: ReviewAction) => {
    switch (action.kind) {
      case 'open':
        nav.open(action.sub);
        return;
      case 'make-invoice': {
        const draftId = d.newInvoice(action.customerId);
        d.setJob(draftId, action.jobId);
        nav.open({ screen: 'invoice-step', step: 'lines', id: draftId });
        return;
      }
      case 'call':
        void openLink(callLink(action.phone), (m) => toast.show(m), 'the phone app');
        return;
      case 'finished':
        setFinishing({ item, action });
        return;
      case 'write-off':
        setWritingOff({ item, action });
        return;
      case 'enter-again':
        enterAgain(action);
        return;
      case 'mark-lost':
        setLosing(action);
        return;
      default:
        try {
          r.act(item, action);
        } catch (e) {
          if (!(e instanceof InputError)) throw e;
          toast.show(`Not done. ${e.message}`);
          return;
        }
        kept(action.kind === 'answer' ? `Kept: ${action.label}.` : `Done: ${action.label}.`);
    }
  };

  return (
    <View style={styles.root}>
      <SubTopBar title={open.name ? `${open.name} review` : 'Review'} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <Text style={[parts.body, { color: c.label }]}>
          {open.name
            ? `${longDate(open.start)} to ${longDate(open.end)}. Answer what you can now; the rest waits, and nothing is locked.`
            : 'Account for every number issued after your last Backup: enter each again from the copy the Customer has, or mark it lost.'}
        </Text>
        {open.items.length === 0 ? (
          <View accessible style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Text style={[parts.body, styles.strong, { color: c.fg }]}>
              {open.finishedOn ? `✓ Review finished on ${longDate(open.finishedOn)}` : '✓ Nothing to answer'}
            </Text>
            <Text style={[parts.body, { color: c.fg }]}>
              {`Nothing is left to answer for ${open.name}. New questions show here if your records change.`}
            </Text>
          </View>
        ) : (
          open.items.map((item) => (
            <View key={item.key} style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Text accessible style={[parts.body, { color: c.fg }]}>
                {item.sentence}
              </Text>
              {item.numbers ? (
                <>
                  <Text style={[parts.small, { color: c.label }]}>
                    Enter each again on the day it was first issued, from the copy the Customer has. Invoices first, then Receipts.
                  </Text>
                  {item.numbers.map((n) => (
                    <View key={n.label} style={styles.number}>
                      <View accessible style={styles.numberText}>
                        <Text style={[parts.body, styles.strong, { color: c.fg }]}>{n.label}</Text>
                        <Text style={[parts.small, { color: c.label }]}>{n.note}</Text>
                      </View>
                      <View style={styles.actions}>
                        {n.actions.map((a) => (
                          <SmallButton key={a.label} label={a.label} onPress={() => press(item, a)} a11yLabel={`${a.label}: ${n.label}`} />
                        ))}
                      </View>
                    </View>
                  ))}
                </>
              ) : null}
              <View style={styles.actions}>
                {item.actions.map((a) => (
                  <SmallButton key={a.label} label={a.label} onPress={() => press(item, a)} a11yLabel={`${a.label}: ${item.sentence}`} />
                ))}
              </View>
            </View>
          ))
        )}
        {lostSection}
      </ScrollView>
      {finishing ? (
        <FinishedSheet
          jobTitle={finishing.action.jobTitle}
          onClose={() => setFinishing(null)}
          onSave={(date) => {
            r.act(finishing.item, finishing.action, { finishedOn: date });
            setFinishing(null);
            kept(`Marked Done. Work finished ${longDate(date)}.`);
          }}
        />
      ) : null}
      {writingOff ? (
        <WriteOffSheet
          toId={writingOff.action.invoiceId}
          name={writingOff.action.name}
          visible
          onClose={() => setWritingOff(null)}
          onDone={() => {
            r.answer(writingOff.item.key, writingOff.action.label);
            setWritingOff(null);
            kept(`${writingOff.action.name} written off.`);
          }}
        />
      ) : null}
      {losing ? (
        <LostSheet
          printed={losing.printed}
          onClose={() => setLosing(null)}
          onSave={(reason) => {
            again.markLost(losing.type, losing.number, reason);
            setLosing(null);
            kept(`${losing.printed} marked as lost.`);
          }}
        />
      ) : null}
      {toast.view}
    </View>
  );
}

/** Mark as lost: asks why the number can't be entered again. */
function LostSheet({ printed, onClose, onSave }: { printed: string; onClose: () => void; onSave: (reason: string) => void }) {
  const c = useColours();
  const { problems, attempt } = useProblems();
  const [reason, setReason] = useState('');
  return (
    <Sheet visible title={`Mark ${printed} as lost?`} onClose={onClose}>
      <Text style={[parts.body, { color: c.fg }]}>
        {`The number stays used and shows as Lost. It carries no money. If a copy turns up, you can still enter it again.`}
      </Text>
      <TextField label="Why it can't be entered again" hint='For example "No copy survives"' value={reason} onChange={setReason} error={problems.reason ?? problems.number} />
      <Button primary label="Mark as lost" onPress={() => attempt(() => onSave(reason))} />
    </Sheet>
  );
}

/** Asks for the date work finished: today by default, no later day. */
function FinishedSheet({ jobTitle, onClose, onSave }: { jobTitle: string; onClose: () => void; onSave: (date: string) => void }) {
  const { problems, attempt } = useProblems();
  const [date, setDate] = useState(today);
  return (
    <Sheet visible title={`Mark ${jobTitle} Done`} onClose={onClose}>
      <DateField label="Date the work finished" hint="Today, or an earlier day" value={date} onChange={setDate} max={today()} error={problems.finishedOn} />
      <Button
        primary
        label="Mark Done"
        onPress={() => attempt(() => onSave(date))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  main: { padding: space.s4, gap: space.s4 },
  card: { borderWidth: size.hairline, borderRadius: radius.r, padding: space.s3, gap: space.s2 },
  text: { gap: space.s1 },
  strong: { fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 },
  number: { gap: space.s1, paddingTop: space.s2 },
  numberText: { gap: space.s05 },
});
