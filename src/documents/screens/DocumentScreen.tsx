import { useCallback, useEffect, useReducer, useState } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { discountLabel, formatQuantity, formatUsd } from "../../core";
import { customerOwes } from "../../ledger";
import { appliedTo } from "../../ledger/allocations";
import { depositsAppliedTo } from "../deposits";
import { CreditOffer } from "../../payments/screens/CreditParts";
import { ReceiptScreen } from "../../payments/screens/ReceiptScreen";
import { RefundDocumentScreen } from "../../payments/screens/RefundScreen";
import { addressLine } from "../../people";
import {
  CancelledNotice,
  CancelSheet,
  WriteOffNotice,
  WriteOffSheet,
} from "../../corrections/screens/CorrectionParts";
import { cancelledPdf, documentPdf, shareDocumentPdf } from "./pdfFiles";
import type { Nav } from "../../people/screens/common";
import { useDb } from "../../shell/Records";
import { longDate, longDateTime } from "../../dates";
import { List, Row, Section } from "../../ui/forms";
import { Button, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, size, space, type } from "../../ui/tokens";
import { openDraftAt, type Documents, type Issued } from "..";
import type { Db } from "../../db";
import { appliedWords, isBad, STATUS_WORDS, useDocuments } from "./common";
import { QuotationScreen } from "./QuotationScreen";

// One Issued Invoice: its number and status, what it printed (from its frozen
// copy), its lines and totals, what has been paid, what the Customer owes now,
// and Record Payment while money is owing, with any Credit the Customer has
// suggested (applied only when the User agrees). Rare actions sit at the foot:
// Write-off (and its Undo), Cancel and replace, and Cancel, each asking first.
// A Cancelled one says when and why, and shares its CANCELLED copy. A
// Quotation, a Receipt and a Refund have their own screens.

export function DocumentScreen({ id, nav }: { id: string; nav: Nav }) {
  const d = useDocuments();
  const type = d.issued(id).type;
  if (type === "QUO") return <QuotationScreen id={id} nav={nav} />;
  if (type === "REF") return <RefundDocumentScreen id={id} nav={nav} />;
  return type === "REC" ? (
    <ReceiptScreen id={id} nav={nav} />
  ) : (
    <InvoiceScreen id={id} nav={nav} />
  );
}

type SheetKind = "write-off" | "cancel" | "replace" | null;

function InvoiceScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColours();
  const db = useDb();
  const d = useDocuments();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const inv = d.issued(id);
  const from = inv.quotationId ? d.issued(inv.quotationId) : null;
  const f = inv.frozen;
  const owes = customerOwes(db, inv.customerId);
  const paid = appliedTo(db, id);
  const left = inv.cancelled ? 0 : inv.total - paid - inv.writtenOff;
  const deposits = depositsAppliedTo(db, id);
  const paidMoney = paid - deposits.reduce((n, x) => n + x.amount, 0);
  const facts: [string, string][] = [
    ["Issued", longDateTime(inv.issuedAt)],
    ["Due", longDate(inv.dueDate)],
  ];
  if (inv.orderNo) facts.push(["Order No.", inv.orderNo]);
  facts.push([
    "Site",
    [f.site.name, addressLine(f.site.address)].filter(Boolean).join(" · "),
  ]);

  return (
    <View style={styles.screen}>
      <SubTopBar title={inv.number} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <View style={styles.head}>
          <Text style={[parts.small, { color: c.label }]}>Invoice</Text>
          <Text
            accessibilityRole="header"
            style={[styles.number, { color: c.fg }]}
          >
            {inv.number}
          </Text>
          <Text
            style={[
              parts.body,
              parts.strong,
              { color: isBad(inv.status) ? c.bad : c.fg },
            ]}
          >
            {[
              STATUS_WORDS[inv.status],
              formatUsd(inv.total),
              appliedWords(inv.status, inv.applied),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text
            style={[parts.body, { color: c.label }]}
          >{`${f.customer.name} · ${f.job.title}`}</Text>
        </View>

        {inv.cancelled ? (
          <CancelledNotice cancelled={inv.cancelled} nav={nav} />
        ) : null}
        {left > 0 ? (
          <Button
            primary
            label="Record Payment"
            onPress={() =>
              nav.open({
                screen: "payment",
                customerId: inv.customerId,
                startsOn: { kind: "invoice", id },
              })
            }
          />
        ) : null}
        {left > 0 ? (
          <CreditOffer
            invoiceId={id}
            customerName={f.customer.name}
            nav={nav}
          />
        ) : null}
        {!inv.cancelled ? (
          <WriteOffNotice toId={id} onChanged={refresh} />
        ) : null}
        <PdfPart id={id} number={inv.number} primary={left <= 0} />

        <List>
          {facts.map(([k, v], i) => (
            <Row
              key={k}
              first={i === 0}
              title={v}
              subtitle={k}
              label={`${k}: ${v}`}
            />
          ))}
          {from ? (
            <Row
              title={from.number}
              subtitle="From the Quotation"
              label={`From the Quotation ${from.number}. Opens it.`}
              onPress={() => nav.open({ screen: "document", id: from.id })}
            />
          ) : null}
        </List>

        <LinesAndTotals doc={inv} />
        {paid > 0 || inv.writtenOff > 0 ? (
          <View style={styles.totals}>
            {deposits.map((x) => (
              <Line key={x.label} k={x.label} v={`−${formatUsd(x.amount)}`} />
            ))}
            {paidMoney > 0 ? (
              <Line k="Paid" v={`−${formatUsd(paidMoney)}`} />
            ) : null}
            {inv.writtenOff > 0 ? (
              <Line k="Written off" v={`−${formatUsd(inv.writtenOff)}`} />
            ) : null}
            <View
              style={[
                styles.totalRow,
                styles.totalLine,
                { borderTopColor: c.line },
              ]}
            >
              <Text style={[styles.totalText, styles.grow, { color: c.fg }]}>
                Left to pay
              </Text>
              <Text style={[styles.totalText, parts.amount, { color: c.fg }]}>
                {formatUsd(left)}
              </Text>
            </View>
          </View>
        ) : null}

        <Section title={f.customer.name}>
          <Text style={[parts.body, { color: c.fg }]}>
            {owes > 0
              ? `Owes you ${formatUsd(owes)} in all.`
              : "Owes you nothing now."}
          </Text>
        </Section>

        {!inv.cancelled ? (
          <View style={styles.pdf}>
            {left > 0 ? (
              <Button
                label="Never going to be paid (Write-off)"
                onPress={() => setSheet("write-off")}
              />
            ) : null}
            <Button
              label="Cancel and replace"
              onPress={() => setSheet("replace")}
            />
            <Button
              danger
              label={`Cancel ${inv.number}`}
              onPress={() => setSheet("cancel")}
            />
          </View>
        ) : null}
      </ScrollView>

      <WriteOffSheet
        toId={id}
        name={inv.number}
        visible={sheet === "write-off"}
        onClose={() => setSheet(null)}
        onDone={() => {
          setSheet(null);
          refresh();
        }}
      />
      <CancelSheet
        id={id}
        visible={sheet === "cancel" || sheet === "replace"}
        replace={sheet === "replace"}
        nav={nav}
        onClose={() => setSheet(null)}
        onDone={(draftId) => {
          setSheet(null);
          refresh();
          // The replacement opens at its lines, with the steps before behind it.
          if (draftId) openDraftAt(nav, draftId, "lines");
        }}
      />
    </View>
  );
}

/** An Issued Document's lines, then Subtotal, Discount, Total and the sum in words. */
export function LinesAndTotals({
  doc,
}: {
  doc: Pick<
    Issued,
    "lines" | "subtotal" | "discount" | "discountKind" | "total" | "sumInWords"
  >;
}) {
  const c = useColours();
  return (
    <>
      <Section title="Lines">
        <List>
          {doc.lines.map((l, i) => (
            <Row
              key={l.id}
              first={i === 0}
              title={l.description}
              subtitle={`${formatQuantity(l.quantity)}${l.unit ? ` ${l.unit}` : ""} × ${formatUsd(l.unitPrice)}`}
              right={
                <Text style={[parts.amount, { color: c.fg }]}>
                  {formatUsd(l.amount)}
                </Text>
              }
            />
          ))}
        </List>
      </Section>

      <View style={styles.totals}>
        <Line k="Subtotal" v={formatUsd(doc.subtotal)} />
        {doc.discount > 0 && doc.discountKind ? (
          <Line
            k={discountLabel(doc.discountKind)}
            v={`−${formatUsd(doc.discount)}`}
          />
        ) : null}
        <View
          style={[
            styles.totalRow,
            styles.totalLine,
            { borderTopColor: c.line },
          ]}
        >
          <Text style={[styles.totalText, styles.grow, { color: c.fg }]}>
            Total
          </Text>
          <Text style={[styles.totalText, parts.amount, { color: c.fg }]}>
            {formatUsd(doc.total)}
          </Text>
        </View>
        <Text style={[parts.small, { color: c.label }]}>{doc.sumInWords}</Text>
      </View>
    </>
  );
}

/** Opens the Share menu with the Document's PDF; if that fails, `onProblem` gets what to show, also announced. */
export function sharePdf(
  db: Db,
  d: Documents,
  id: string,
  onProblem: (text: string) => void,
) {
  shareDocumentPdf(db, d, id).catch((e: unknown) => {
    db.logError("share pdf", e);
    const text =
      "The PDF could not be shared. Try again, or send a problem report.";
    onProblem(text);
    AccessibilityInfo.announceForAccessibility(text);
  });
}

type PdfState = "making" | "ready" | "failed";

/**
 * The PDF, made once at issue: Share once it is ready; what went wrong if it could not be made or sent.
 * Share is the primary button unless the screen already shows another (`primary={false}`).
 */
export function PdfPart({
  id,
  number,
  primary = true,
}: {
  id: string;
  number: string;
  primary?: boolean;
}) {
  const c = useColours();
  const db = useDb();
  const d = useDocuments();
  // A Cancelled one shares its CANCELLED copy; the original PDF is kept as it was.
  const cancelled = d.cancelMark(id) !== null;
  const [state, setState] = useState<PdfState>(() =>
    !cancelled && d.issued(id).pdfFileId ? "ready" : "making",
  );
  const [problem, setProblem] = useState<string | null>(null);

  const make = useCallback(() => {
    setState(!cancelled && d.issued(id).pdfFileId ? "ready" : "making");
    setProblem(null);
    let live = true;
    (cancelled ? cancelledPdf(db, d, id) : documentPdf(db, d, id)).then(
      () => live && setState("ready"),
      (e: unknown) => {
        db.logError("invoice pdf", e);
        console.warn(
          "MHIZHA_PDF_ERROR " + (e instanceof Error ? e.message : String(e)),
        );
        if (!live) return;
        setState("failed");
        const text = `The ${cancelled ? "CANCELLED copy of the " : ""}PDF of ${number} could not be made. Try again, or send a problem report.`;
        setProblem(text);
        AccessibilityInfo.announceForAccessibility(text);
      },
    );
    return () => {
      live = false;
    };
  }, [cancelled, d, db, id, number]);
  useEffect(make, [make]);

  const share = () => {
    setProblem(null);
    sharePdf(db, d, id, setProblem);
  };

  return (
    <View style={styles.pdf}>
      {state === "ready" ? (
        <Button
          primary={primary && !cancelled}
          label={cancelled ? "Share the CANCELLED PDF" : "Share PDF"}
          onPress={share}
        />
      ) : null}
      {state === "making" ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[parts.body, { color: c.label }]}
        >
          {cancelled
            ? "Making the CANCELLED copy of the PDF…"
            : "Making the PDF…"}
        </Text>
      ) : null}
      {problem ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[parts.small, parts.strong, { color: c.bad }]}
        >
          {`! ${problem}`}
        </Text>
      ) : null}
      {state === "failed" ? <Button label="Try again" onPress={make} /> : null}
    </View>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  const c = useColours();
  return (
    <View style={styles.totalRow}>
      <Text style={[parts.body, styles.grow, { color: c.label }]}>{k}</Text>
      <Text style={[parts.amount, { color: c.fg }]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { padding: space.s4, paddingBottom: space.s8, gap: space.s4 },
  head: { gap: space.s1 },
  pdf: { gap: space.s2 },
  number: {
    fontSize: type.l,
    lineHeight: lineHeight(type.l),
    fontWeight: "700",
  },
  totals: { gap: space.s1 },
  totalRow: { flexDirection: "row", alignItems: "baseline", gap: space.s3 },
  totalLine: {
    borderTopWidth: size.hairline,
    paddingTop: space.s2,
    marginTop: space.s1,
  },
  totalText: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "700",
  },
  grow: { flex: 1 },
});
