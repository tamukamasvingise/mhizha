import Constants from "expo-constants";
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import {
  AccessibilityInfo,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, Mark } from "../ui/Icon";
import { CustomersTab } from "../people/screens/CustomersTab";
import { documents } from "../documents";
import { DocumentsTab, HomeTab } from "../documents/screens/Tabs";
import { SubScreen } from "../people/screens/SubScreen";
import { priceItemCount } from "../prices/priceList";
import { PriceListScreen } from "../prices/screens/PriceListScreen";
import { payments } from "../payments";
import { PaymentMethodsScreen } from "../payments/screens/PaymentMethodsScreen";
import { MoneyTab } from "../money/screens/MoneyTab";
import {
  Covered,
  IconButton,
  Sheet,
  SubTopBar,
  Tappable,
  TopBar,
  TopBarTitle,
  tabName,
  styles as parts,
} from "../ui/parts";
import { Row } from "../ui/forms";
import { useColours } from "../ui/theme";
import { elevation, lineHeight, radius, size, space, type } from "../ui/tokens";
import {
  BackupRows,
  BackupScreen,
  useKeepBackupsCopied,
} from "../backup/screens/BackupScreen";
import { RestoreScreen } from "../backup/screens/RestoreScreen";
import {
  SettingsGroups,
  SettingsPageScreen,
} from "../setup/screens/SettingsPages";
import { openLink } from "../people/screens/common";
import { ProblemReportBody } from "./ProblemReport";
import { HelpScreen } from "../help/HelpScreen";
import { OpenHowItWorks } from "../help/HowThisWorks";
import { LeaveGuard, Visit, type BackGuard } from "../ui/leave";
import type { HowTopicId } from "../help/help";
import { UpdateSettings } from "../updates/screens/UpdateParts";
import { shortVersion } from "../updates/site";
import { changesIn } from "../release/changes";
import { useCheckFailed, useDb } from "./Records";
import { useKeepRemindersSet } from "../reminders/screens/Reminders";
import { onReminderTapped } from "../reminders/expo";
import { expoPictures } from "../setup/expoPictures";
import { shrinkLargeLogo } from "../setup/files";
import { todayAt } from "../dates";
import { placeForReminder } from "../reminders";
import {
  back,
  current,
  layers,
  leaveDraft,
  newChoices,
  newLabel,
  open,
  openDrafts,
  openPage,
  openSettingsPage,
  replace,
  selectTab,
  start,
  tabs,
  type NewChoice,
  type Place,
  type SettingsPage,
  type Sub,
  type TabId,
} from "../navigation";

// The app shell: top bar with the Mhizha mark and Settings, the current tab,
// its New button (none on Money) and the four bottom tabs.

export function Shell() {
  const [place, setPlace] = useState<Place>(start);
  // Behind the App lock: the phone's back button is left to the phone.
  const covered = useContext(Covered);
  useKeepRemindersSet();
  useKeepBackupsCopied();
  const db = useDb();

  // A logo kept large before logos were shrunk is shrunk once, a little after opening.
  useEffect(() => {
    const soon = setTimeout(
      () =>
        void shrinkLargeLogo(db, expoPictures, todayAt(Date.now())).catch(
          (e: unknown) => db.logError("logo: shrink", e),
        ),
      3000,
    );
    return () => clearTimeout(soon);
  }, [db]);

  // The phone's back button asks the screen on top first (a changed form asks
  // before it is discarded), then goes back.
  const topGuard = useRef<BackGuard | null>(null);

  // A tapped reminder opens what it is about (a follow-up opens its Customer),
  // after a changed form on top has asked "Discard your changes?".
  useEffect(
    () =>
      onReminderTapped((data) => {
        const to = placeForReminder(db, data);
        if (!to) return;
        const go = () => setPlace(to);
        if (!topGuard.current?.current?.(go)) go();
      }),
    [db],
  );

  const now = useRef({ place, covered });
  now.current = { place, covered };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (now.current.covered) return false;
      if (topGuard.current?.current?.()) return true;
      const next = back(now.current.place);
      if (next === "exit") return false;
      setPlace(next);
      return true;
    });
    return () => sub.remove();
  }, []);

  // A Draft whose steps have all closed goes if nothing was put in it.
  const drafts = useRef<string[]>([]);
  useEffect(() => {
    const left = drafts.current.filter((id) => !openDrafts(place).includes(id));
    drafts.current = openDrafts(place);
    for (const id of left) documents(db, Date.now).deleteIfEmpty(id);
  }, [db, place]);

  // Every screen Back returns to stays open underneath, as it was (typing and
  // scroll included), hidden and its sheets closed, until it is on top again.
  const kept = layers(place);
  const openTopic = useCallback(
    (id: HowTopicId) => setPlace((p) => open(p, { screen: "help-topic", id })),
    [],
  );
  return (
    <OpenHowItWorks.Provider value={openTopic}>
      {kept.map((layer, i) => (
        <Layer
          key={JSON.stringify(layer)}
          place={layer}
          top={i === kept.length - 1}
          covered={covered}
          topGuard={topGuard}
          setPlace={setPlace}
        />
      ))}
    </OpenHowItWorks.Provider>
  );
}

/** One kept screen: shown and asked about Back while on top, otherwise hidden but still open. */
function Layer({
  place,
  top,
  covered,
  topGuard,
  setPlace,
}: {
  place: Place;
  top: boolean;
  covered: boolean;
  topGuard: MutableRefObject<BackGuard | null>;
  setPlace: Dispatch<SetStateAction<Place>>;
}) {
  const [guard] = useState<BackGuard>(() => ({ current: null }));
  const [visit, setVisit] = useState(0);
  const wasTop = useRef(top);
  useEffect(() => {
    if (!top) {
      wasTop.current = false;
      return;
    }
    topGuard.current = guard;
    if (!wasTop.current) {
      wasTop.current = true;
      setVisit((n) => n + 1);
    }
  }, [top, guard, topGuard]);
  return (
    <View
      style={top ? local.layer : [local.layer, local.under]}
      pointerEvents={top ? "auto" : "none"}
      importantForAccessibility={top ? "auto" : "no-hide-descendants"}
    >
      <Covered.Provider value={covered || !top}>
        <LeaveGuard.Provider value={guard}>
          <Visit.Provider value={visit}>
            <PlaceView place={place} setPlace={setPlace} />
          </Visit.Provider>
        </LeaveGuard.Provider>
      </Covered.Provider>
    </View>
  );
}

/** What shows at a place: a sub screen, a Settings screen, or a tab. */
function PlaceView({
  place,
  setPlace,
}: {
  place: Place;
  setPlace: Dispatch<SetStateAction<Place>>;
}) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const [newOpen, setNewOpen] = useState(false);

  const nav = {
    open: (sub: Sub) => setPlace((p) => open(p, sub)),
    replace: (sub: Sub) => setPlace((p) => replace(p, sub)),
    back: () => setPlace((p) => back(p) as Place),
    leave: (draftId: string, then?: Sub) =>
      setPlace((p) => leaveDraft(p, draftId, then)),
  };
  const sub = current(place);
  if (sub) {
    return (
      <View
        style={[
          local.root,
          { backgroundColor: c.page, paddingBottom: insets.bottom },
        ]}
      >
        <View style={{ height: insets.top, backgroundColor: c.surface }} />
        <SubScreen sub={sub} nav={nav} />
      </View>
    );
  }

  if (place.screen !== "tab") {
    const goBack = () => setPlace(back(place) as Place);
    return (
      <View
        style={[
          local.root,
          { backgroundColor: c.page, paddingBottom: insets.bottom },
        ]}
      >
        <View style={{ height: insets.top, backgroundColor: c.surface }} />
        {place.screen === "prices" ? (
          <PriceListScreen onBack={goBack} />
        ) : place.screen === "methods" ? (
          <PaymentMethodsScreen onBack={goBack} />
        ) : place.screen === "help" ? (
          <HelpScreen
            onBack={goBack}
            onReport={() => setPlace(openPage(place, "report"))}
          />
        ) : place.screen === "backup" ? (
          <BackupScreen onBack={goBack} />
        ) : place.screen === "restore" ? (
          <RestoreScreen replacing onBack={goBack} />
        ) : place.screen === "report" ? (
          <Report onBack={goBack} />
        ) : place.page ? (
          <SettingsPageScreen
            key={place.page}
            page={place.page}
            onBack={goBack}
            onOpen={(page) => setPlace(openSettingsPage(place, page))}
          />
        ) : (
          <Settings
            onBack={goBack}
            onPriceList={() => setPlace(openPage(place, "prices"))}
            onMethods={() => setPlace(openPage(place, "methods"))}
            onOpen={(page) => setPlace(openSettingsPage(place, page))}
            onReport={() => setPlace(openPage(place, "report"))}
            onHelp={() => setPlace(openPage(place, "help"))}
            onBackup={() => setPlace(openPage(place, "backup"))}
            onRestore={() => setPlace(openPage(place, "restore"))}
          />
        )}
      </View>
    );
  }

  const tab = tabs.find((t) => t.id === place.tab) ?? tabs[0]!;
  const choices = newChoices[tab.id];
  const banner = (
    <CheckBanner onPress={() => setPlace(openPage(place, "report"))} />
  );

  return (
    <View style={[local.root, { backgroundColor: c.page }]}>
      <View style={{ height: insets.top, backgroundColor: c.surface }} />
      <TopBar
        actions={
          <IconButton
            icon="gear"
            label="Settings"
            onPress={() => setPlace(openPage(place, "settings"))}
          />
        }
      >
        {tab.id === "home" ? (
          <View
            style={local.mark}
            accessible
            accessibilityRole="header"
            accessibilityLabel="Mhizha"
          >
            <Mark colour={c.brand} />
            <Text style={[local.markText, { color: c.fg }]}>Mhizha</Text>
          </View>
        ) : (
          <TopBarTitle>{tab.label}</TopBarTitle>
        )}
      </TopBar>
      <View style={local.content}>
        {/* Each tab is its own list, so only the rows near the screen are drawn. */}
        {tab.id === "customers" ? (
          <CustomersTab nav={nav} top={banner} />
        ) : tab.id === "home" ? (
          <HomeTab
            nav={nav}
            top={banner}
            onMoney={() => setPlace(selectTab(place, "money"))}
            onBackup={() => setPlace(openPage(place, "backup"))}
            onSetup={(page) => nav.open({ screen: "settings-page", page })}
          />
        ) : tab.id === "documents" ? (
          <DocumentsTab nav={nav} top={banner} />
        ) : (
          <MoneyTab
            top={banner}
            onReview={() => nav.open({ screen: "review" })}
          />
        )}
        {choices.length > 0 ? (
          <NewButton
            label={newLabel(choices)}
            onPress={() =>
              choices.length === 1
                ? nav.open(choices[0]!.opens)
                : setNewOpen(true)
            }
          />
        ) : null}
      </View>
      <TabBar
        current={place.tab}
        onSelect={(id) => setPlace(selectTab(place, id))}
        bottom={insets.bottom}
      />
      <NewSheet
        visible={newOpen}
        choices={choices}
        onClose={() => setNewOpen(false)}
        onChoose={(choice) => {
          setNewOpen(false);
          nav.open(choice.opens);
        }}
      />
    </View>
  );
}

function TabBar({
  current,
  onSelect,
  bottom,
}: {
  current: TabId;
  onSelect: (id: TabId) => void;
  bottom: number;
}) {
  const c = useColours();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        local.tabs,
        {
          backgroundColor: c.surface,
          borderTopColor: c.line,
          paddingBottom: bottom,
        },
      ]}
    >
      {tabs.map((t) => {
        const on = t.id === current;
        const fg = on ? c.selFg : c.label;
        return (
          <Tappable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
            onPress={() => onSelect(t.id)}
            // The pill inside shows the press.
            style={() => local.tab}
          >
            {({ pressed }) => (
              <>
                <View
                  style={[
                    local.pill,
                    on
                      ? { backgroundColor: c.sel }
                      : pressed && { backgroundColor: c.tint },
                  ]}
                >
                  <Icon name={t.icon} colour={fg} px={size.tabIcon} />
                </View>
                <Text
                  {...tabName}
                  style={[
                    parts.small,
                    local.tabText,
                    { color: fg, fontWeight: on ? "700" : "400" },
                  ]}
                >
                  {t.label}
                </Text>
              </>
            )}
          </Tappable>
        );
      })}
    </View>
  );
}

function NewButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        local.fab,
        { backgroundColor: pressed ? c.primaryPressed : c.primary },
      ]}
    >
      <Icon name="plus" colour={c.primaryFg} px={size.iconS} />
      <Text style={[local.fabText, { color: c.primaryFg }]}>New</Text>
    </Tappable>
  );
}

function NewSheet({
  visible,
  choices,
  onClose,
  onChoose,
}: {
  visible: boolean;
  choices: readonly NewChoice[];
  onClose: () => void;
  onChoose: (choice: NewChoice) => void;
}) {
  const c = useColours();
  return (
    <Sheet visible={visible} title="Make something new" onClose={onClose}>
      <View style={[local.list, { borderColor: c.line }]}>
        {choices.map((x, i) => (
          <Row
            key={x.title}
            first={i === 0}
            title={x.title}
            subtitle={x.subtitle}
            onPress={() => onChoose(x)}
          />
        ))}
      </View>
    </Sheet>
  );
}

function Settings({
  onBack,
  onPriceList,
  onMethods,
  onOpen,
  onReport,
  onHelp,
  onBackup,
  onRestore,
}: {
  onBack: () => void;
  onPriceList: () => void;
  onMethods: () => void;
  onOpen: (page: SettingsPage) => void;
  onReport: () => void;
  onHelp: () => void;
  onBackup: () => void;
  onRestore: () => void;
}) {
  const c = useColours();
  const db = useDb();
  // Read on each showing: Settings stays open under the Price list and Payment methods.
  const itemCount = priceItemCount(db);
  const methodsText = payments(db, Date.now)
    .methods()
    .filter((m) => !m.hidden)
    .map((m) => m.name)
    .join(", ");
  const version = Constants.expoConfig?.version ?? "";
  const build = String(Constants.expoConfig?.extra?.build ?? "");
  const countText =
    itemCount === 0
      ? "No items yet"
      : itemCount === 1
        ? "1 item"
        : `${itemCount} items`;
  return (
    <>
      <SubTopBar title="Settings" onBack={onBack} />
      <ScrollView contentContainerStyle={local.main}>
        <SettingsGroups
          onOpen={onOpen}
          documentRows={
            <>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Price list, ${countText}`}
                onPress={onPriceList}
                style={({ pressed }) => [
                  local.item,
                  local.linkItem,
                  pressed && { backgroundColor: c.tint },
                ]}
              >
                <View style={local.itemText}>
                  <Text style={[local.itemTitle, { color: c.fg }]}>
                    Price list
                  </Text>
                  <Text style={[parts.small, { color: c.label }]}>
                    {countText}
                  </Text>
                </View>
                <Icon name="next" colour={c.label} px={size.iconS} />
              </Tappable>
              <Row
                title="Payment methods"
                subtitle={methodsText}
                onPress={onMethods}
              />
            </>
          }
          phoneRows={<BackupRows onOpen={onBackup} onRestore={onRestore} />}
        />
        <UpdateSettings />
        <View style={local.section}>
          <Text
            accessibilityRole="header"
            style={[local.sectionTitle, { color: c.label }]}
          >
            Help
          </Text>
          <View
            style={[
              local.list,
              { borderColor: c.line, backgroundColor: c.surface },
            ]}
          >
            <Row
              first
              title="Help and guides"
              subtitle="Quotations, Invoices, Payments, Backup and Restore"
              onPress={onHelp}
            />
            <Tappable
              accessibilityRole="button"
              onPress={onReport}
              style={({ pressed }) => [
                local.item,
                { borderTopWidth: size.hairline, borderTopColor: c.line },
                pressed && { backgroundColor: c.tint },
              ]}
            >
              <Text style={[local.itemTitle, { color: c.fg }]}>
                Send a problem report
              </Text>
              <Text style={[parts.small, { color: c.label }]}>
                Logs and checks, no Customer details. You read it first.
              </Text>
            </Tappable>
          </View>
        </View>
        <AboutMhizha version={version} build={build} />
      </ScrollView>
    </>
  );
}

/** About Mhizha: the version, what changed, the licence and the credits for the suburb list's data. */
function AboutMhizha({ version, build }: { version: string; build: string }) {
  const c = useColours();
  const [note, setNote] = useState("");
  const failed = (text: string) => {
    setNote(text);
    AccessibilityInfo.announceForAccessibility(text);
  };
  return (
    <View style={local.section}>
      <Text
        accessibilityRole="header"
        style={[local.sectionTitle, { color: c.label }]}
      >
        About Mhizha
      </Text>
      <View
        style={[
          local.list,
          { borderColor: c.line, backgroundColor: c.surface },
        ]}
      >
        <View accessible style={local.item}>
          <Text style={[local.itemTitle, { color: c.fg }]}>
            Mhizha {version} (build {build})
          </Text>
          <Text style={[parts.small, { color: c.label }]}>
            {Constants.expoConfig?.extra?.release === true
              ? ""
              : "Test build. "}
            Light and dark follow your phone.
          </Text>
        </View>
        {changesIn(version).length > 0 && (
          <View
            accessible
            style={[
              local.item,
              { borderTopWidth: size.hairline, borderTopColor: c.line },
            ]}
          >
            <Text style={[local.itemTitle, { color: c.fg }]}>
              What changed in {shortVersion(version)}
            </Text>
            {changesIn(version).map((note) => (
              <Text key={note} style={[parts.small, { color: c.label }]}>
                {note}
              </Text>
            ))}
          </View>
        )}
        <Row title="Licence" subtitle="Free software under the GNU GPL-3.0" />
        <Row
          title="© OpenStreetMap contributors"
          subtitle="Suburb names, under the ODbL"
          onPress={() =>
            openLink(
              "https://www.openstreetmap.org/copyright",
              failed,
              "the OpenStreetMap page",
            )
          }
        />
        <Row
          title="GeoNames"
          subtitle="Place names, under CC BY 4.0"
          onPress={() =>
            openLink("https://www.geonames.org", failed, "the GeoNames page")
          }
        />
      </View>
      {note ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[parts.small, { color: c.bad }]}
        >
          {`! ${note}`}
        </Text>
      ) : null}
    </View>
  );
}

/** The problem report, read in full before it goes to the Share menu. */
function Report({ onBack }: { onBack: () => void }) {
  const db = useDb();
  return (
    <>
      <SubTopBar title="Problem report" onBack={onBack} />
      <ScrollView contentContainerStyle={local.sub}>
        <ProblemReportBody db={db} />
      </ScrollView>
    </>
  );
}

/** Shown on every tab while a check on open has failed. Work goes on. */
function CheckBanner({ onPress }: { onPress: () => void }) {
  const c = useColours();
  if (!useCheckFailed()) return null;
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityHint="Opens the problem report"
      onPress={onPress}
      style={({ pressed }) => [
        local.banner,
        { backgroundColor: pressed ? c.tint : c.surface, borderColor: c.bad },
      ]}
    >
      <Text style={[local.itemTitle, { color: c.bad }]}>
        ! A check failed. Please send a problem report.
      </Text>
      <Text style={[parts.small, { color: c.label }]}>
        Your records are still there and you can keep working.
      </Text>
    </Tappable>
  );
}

const local = StyleSheet.create({
  root: { flex: 1 },
  layer: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  under: { opacity: 0 },
  content: { flex: 1 },
  main: {
    padding: space.s4,
    paddingBottom: size.fab + space.s8 + space.s4,
    gap: space.s4,
  },
  sub: { padding: space.s4, gap: space.s4 },
  banner: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s05,
  },
  mark: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  markText: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "700",
  },
  tabs: { flexDirection: "row", borderTopWidth: size.hairline },
  tabText: { textAlign: "center" },
  tab: {
    flex: 1,
    minHeight: size.tab,
    alignItems: "center",
    justifyContent: "center",
    gap: space.s1,
    paddingVertical: space.s2,
  },
  pill: {
    width: size.tabPillW,
    height: size.tabPillH,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  fab: {
    position: "absolute",
    right: space.s4,
    bottom: space.s4,
    minHeight: size.fab,
    borderRadius: radius.rL,
    paddingLeft: space.s3,
    paddingRight: space.s4,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s2,
    elevation: elevation.fab,
  },
  fabText: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "700",
  },
  section: { gap: space.s2 },
  sectionTitle: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
  list: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    overflow: "hidden",
  },
  item: {
    minHeight: size.topBar,
    padding: space.s3,
    justifyContent: "center",
    gap: space.s05,
  },
  linkItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: space.s3,
  },
  itemText: { flex: 1, gap: space.s05 },
  itemTitle: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
});
