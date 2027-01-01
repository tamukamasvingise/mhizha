import { useContext, useState, type ReactNode } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { formatUsd, refusal } from "../../core";
import { homeView, type NeedsYouAction } from "../../home";
import { useMoney, VatNotice } from "../../money/screens/MoneyTab";
import { ReviewCard } from "../../review/screens/ReviewScreen";
import { usePeople, type Nav } from "../../people/screens/common";
import { markFollowUpDone } from "../../people/screens/CustomerScreen";
import { syncRemindersIfChanged } from "../../reminders/expo";
import { useDb } from "../../shell/Records";
import { tabs, type SettingsPage } from "../../navigation";
import { SetupCard } from "../../setup/screens/SetupCard";
import { Choice } from "../../ui/fields";
import { Row, Section, SmallButton, useToast } from "../../ui/forms";
import { EmptyState, styles as parts } from "../../ui/parts";
import { Visit } from "../../ui/leave";
import { TabList } from "../../ui/TabList";
import { appVersion, UpdateBanner } from "../../updates/screens/UpdateParts";
import { useColours } from "../../ui/theme";
import { lineHeight, size, space, type } from "../../ui/tokens";
import type { ListFilter } from "..";
import { filterItems } from "../list";
import { DocumentRow, useDocuments } from "./common";
import { sharePdf } from "./DocumentScreen";
import { openRevision } from "./QuotationScreen";

// Home's big figure and the Documents tab.

/**
 * Home: the update banner while a newer version waits, the Finish setting up
 * card until it goes, then "Customers owe you", the one big figure, with the
 * VAT threshold notice (until Got it), the Open review card while a Review
 * waits, and the "Needs you" section under it (its list, each row with its one
 * main action under it, or a line saying what goes there). Until there is any Document, it says what to do first. Coming
 * back to Home reads nothing again until the records change.
 */
export function HomeTab({
  nav,
  top,
  onMoney,
  onBackup,
  onSetup,
}: {
  nav: Nav;
  /** The banners every tab shows first. */
  top?: ReactNode;
  onMoney: () => void;
  onBackup: () => void;
  onSetup: (page: SettingsPage) => void;
}) {
  const c = useColours();
  const db = useDb();
  const m = useMoney();
  const p = usePeople();
  const d = useDocuments();
  const toast = useToast();
  const [, setSeen] = useState(0);
  // Home stays open under the screens opened from it, so each return to it is a
  // visit: it draws again, and reads again only if the records changed meanwhile.
  useContext(Visit);
  const view = homeView(db, Date.now, appVersion);
  const home = tabs.find((t) => t.id === "home")!;
  const gotIt = () => {
    m.gotIt();
    AccessibilityInfo.announceForAccessibility(
      "The VAT notice is now only on the Money tab.",
    );
    setSeen((n) => n + 1);
  };
  const items = view.needsYou;
  // Each Needs you row's main action does what the same action does on the record's own screen.
  const act = (a: NeedsYouAction) => {
    if (a.kind === "follow-up-done")
      markFollowUpDone(p, a.customerId, toast, () => {
        syncRemindersIfChanged(db);
        setSeen((n) => n + 1);
      });
    else if (a.kind === "record-payment")
      nav.open({
        screen: "payment",
        customerId: a.customerId,
        startsOn: { kind: "invoice", id: a.invoiceId },
      });
    else if (a.kind === "share-pdf")
      sharePdf(db, d, a.id, (text) => toast.show(text));
    else if (a.kind === "revise") {
      const refused = refusal(() => openRevision(d, nav, a.id));
      if (refused) toast.show(refused.message);
    } else onBackup();
  };
  return (
    <View style={styles.screen}>
      <TabList
        top={
          <>
            {top}
            <UpdateBanner version={view.update} />
          </>
        }
        header={
          <>
            <SetupCard card={view.setupCard} onOpen={onSetup} />
            <View
              accessible
              accessibilityLabel={`Customers owe you ${formatUsd(view.owed)}`}
              style={styles.figure}
            >
              <Text
                style={[parts.body, styles.figureLabel, { color: c.label }]}
              >
                Customers owe you
              </Text>
              <Text style={[styles.big, { color: c.fg }]}>
                {formatUsd(view.owed)}
              </Text>
            </View>
            {view.vat.onHome ? (
              <VatNotice vat={view.vat} onGotIt={gotIt} onSeeSales={onMoney} />
            ) : null}
            {view.review ? (
              <ReviewCard
                card={view.review}
                onOpen={() => nav.open({ screen: "review" })}
              />
            ) : null}
            {items.length > 0 || view.anyDocument ? (
              <Section title="Needs you">
                {items.length === 0 ? (
                  <Text style={[parts.body, { color: c.label }]}>
                    Nothing needs you now. Follow-ups, overdue Invoices and
                    unanswered Quotations show here.
                  </Text>
                ) : null}
              </Section>
            ) : null}
          </>
        }
        gap={space.s2}
        items={items}
        keyOf={(x) => x.key}
        row={(x, first) => (
          <View
            style={
              first
                ? null
                : { borderTopWidth: size.hairline, borderTopColor: c.line }
            }
          >
            <Row
              first
              title={x.title}
              subtitle={x.detail}
              right={
                x.overdue ? (
                  <Text style={[parts.small, parts.strong, { color: c.bad }]}>
                    ! Overdue
                  </Text>
                ) : undefined
              }
              onPress={() =>
                x.opens.screen === "backup" ? onBackup() : nav.open(x.opens)
              }
            />
            <View style={styles.action}>
              <SmallButton
                label={x.action.label}
                a11yLabel={`${x.action.label}: ${x.title}`}
                onPress={() => act(x.action)}
              />
            </View>
          </View>
        )}
        footer={
          view.anyDocument ? null : (
            <EmptyState title={home.empty.title} body={home.empty.body} />
          )
        }
      />
      {toast.view}
    </View>
  );
}

const FILTERS: { value: ListFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "drafts", label: "Drafts" },
  { value: "quotations", label: "Quotations" },
  { value: "invoices", label: "Invoices" },
  { value: "receipts", label: "Receipts" },
];

const EMPTY: Record<Exclude<ListFilter, "all">, string> = {
  drafts: "No Drafts. A Document you start and have not issued waits here.",
  quotations: "No Quotations yet.",
  invoices: "No Invoices yet. Tap New, then Invoice.",
  receipts: "No Receipts yet. A Receipt is made when you record a Payment.",
};

/** Drafts first, then the newest Issued, with filters. */
export function DocumentsTab({ nav, top }: { nav: Nav; top?: ReactNode }) {
  const c = useColours();
  const d = useDocuments();
  const [filter, setFilter] = useState<ListFilter>("all");
  const all = d.list({ withLost: true });
  if (all.length === 0) {
    const t = tabs.find((x) => x.id === "documents")!;
    return (
      <TabList
        top={top}
        header={<EmptyState title={t.empty.title} body={t.empty.body} />}
      />
    );
  }
  const items = filterItems(all, filter);
  return (
    <TabList
      top={top}
      header={
        <>
          <Choice
            label="Show"
            options={FILTERS}
            value={filter}
            onChange={setFilter}
          />
          {items.length === 0 ? (
            <Text style={[parts.body, { color: c.label }]}>
              {EMPTY[filter as Exclude<ListFilter, "all">]}
            </Text>
          ) : null}
        </>
      }
      items={items}
      keyOf={(x) => x.id}
      row={(x, first) => <DocumentRow item={x} nav={nav} first={first} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  action: {
    flexDirection: "row",
    paddingHorizontal: space.s3,
    paddingBottom: space.s3,
  },
  figure: { gap: space.s1 },
  figureLabel: { fontWeight: "600" },
  big: {
    fontSize: type.xl,
    lineHeight: lineHeight(type.xl),
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
