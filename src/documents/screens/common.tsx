import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatUsd } from "../../core";
import { shortDate } from "../../dates";
import { styles as folk, type Nav } from "../../people/screens/common";
import { useDb } from "../../shell/Records";
import { List, Row, SmallButton } from "../../ui/forms";
import { styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, type } from "../../ui/tokens";
import { documents, openDraftAt, type Documents, type ListItem } from "..";

// What the Document screens share.

/** Documents over the open records, with the phone's clock. */
export function useDocuments(): Documents {
  const db = useDb();
  return useMemo(() => documents(db, Date.now), [db]);
}

/** A status in words. Red only for Overdue, Declined, Cancelled and Lost, and then with "! ". */
export const STATUS_WORDS: Record<ListItem["status"], string> = {
  draft: "Draft",
  unpaid: "Unpaid",
  "part-paid": "Part-paid",
  paid: "✓ Paid",
  overdue: "! Overdue",
  closed: "Closed",
  received: "Received",
  applied: "Applied",
  refunded: "Refunded",
  issued: "Issued",
  accepted: "Accepted",
  declined: "! Declined",
  expired: "Expired",
  superseded: "Superseded",
  cancelled: "! Cancelled",
  lost: "! Lost",
};

/** "US$40.00 Applied" for an Overdue Invoice part paid, so the part payment is not hidden; else ''. */
export const appliedWords = (
  status: ListItem["status"],
  applied: number | undefined,
): string =>
  status === "overdue" && applied ? `${formatUsd(applied)} Applied` : "";

/** Whether a status is shown in red. */
export const isBad = (status: ListItem["status"]) =>
  STATUS_WORDS[status].startsWith("! ");

/** Opens a Document: a Draft at its last step, with the earlier steps behind it; an Issued one on its own screen; a Lost number in the Review, where it can be entered again. */
export function openDocument(
  nav: Nav,
  item: Pick<ListItem, "id" | "draft"> & { status?: ListItem["status"] },
) {
  if (item.status === "lost") nav.open({ screen: "review" });
  else if (item.draft) openDraftAt(nav, item.id, "check");
  else nav.open({ screen: "document", id: item.id });
}

/**
 * New Quotation and New Invoice on a Customer or a Job, starting with what is
 * already known. From a Job, or a Customer with one open Job, they open at the
 * lines; otherwise at the Job step.
 */
export function NewDocumentButtons({
  customerId,
  jobId,
  nav,
}: {
  customerId: string;
  jobId?: string;
  nav: Nav;
}) {
  const d = useDocuments();
  const start = (type: "QUO" | "INV") => {
    const made = d.startDraft(type, { customerId, jobId });
    // From a Customer the Job step stays behind the lines, so Back can pick another Job.
    openDraftAt(
      nav,
      made.id,
      made.jobId ? "lines" : "job",
      jobId ? "lines" : "job",
    );
  };
  return (
    <View style={folk.buttons}>
      <SmallButton
        icon="plus"
        label="New Quotation"
        onPress={() => start("QUO")}
      />
      <SmallButton
        icon="plus"
        label="New Invoice"
        onPress={() => start("INV")}
      />
    </View>
  );
}

/** An amount at the right of a row: tabular figures, weight 600; the status in words under it, and the money Applied to an Overdue Invoice. */
export function AmountAndStatus({
  cents,
  status,
  applied,
}: {
  cents: number;
  status: ListItem["status"];
  applied?: number;
}) {
  const c = useColours();
  const note = appliedWords(status, applied);
  return (
    <View style={styles.right}>
      <Text style={[parts.amount, { color: c.fg }]}>{formatUsd(cents)}</Text>
      <Text
        style={[
          styles.status,
          {
            color: isBad(status) ? c.bad : c.label,
            fontWeight: isBad(status) ? "700" : "400",
          },
        ]}
      >
        {STATUS_WORDS[status]}
      </Text>
      {note ? (
        <Text style={[styles.status, { color: c.label }]}>{note}</Text>
      ) : null}
    </View>
  );
}

/** Documents as list rows: number (or "Draft Invoice"), Customer, Job and date, the amount and status at the right. */
export function DocumentList({
  items,
  nav,
  showCustomer = true,
}: {
  items: readonly ListItem[];
  nav: Nav;
  showCustomer?: boolean;
}) {
  return (
    <List>
      {items.map((d, i) => (
        <DocumentRow
          key={d.id}
          item={d}
          nav={nav}
          first={i === 0}
          showCustomer={showCustomer}
        />
      ))}
    </List>
  );
}

/** One Document's row, for `DocumentList` and the Documents tab. */
export function DocumentRow({
  item: d,
  nav,
  first,
  showCustomer = true,
}: {
  item: ListItem;
  nav: Nav;
  first: boolean;
  showCustomer?: boolean;
}) {
  const subtitle = [
    showCustomer ? d.customerName : "",
    d.jobTitle,
    shortDate(d.date),
  ]
    .filter(Boolean)
    .join(" · ");
  const note = appliedWords(d.status, d.applied);
  return (
    <Row
      first={first}
      title={d.title}
      subtitle={subtitle}
      label={[
        d.title,
        subtitle,
        formatUsd(d.total),
        STATUS_WORDS[d.status].replace(/^[!✓] /, ""),
        note,
      ]
        .filter(Boolean)
        .join(", ")}
      right={
        <AmountAndStatus
          cents={d.total}
          status={d.status}
          applied={d.applied}
        />
      }
      onPress={() => openDocument(nav, d)}
    />
  );
}

export const styles = StyleSheet.create({
  right: { alignItems: "flex-end", flexShrink: 0 },
  status: { fontSize: type.s, lineHeight: lineHeight(type.s) },
});
