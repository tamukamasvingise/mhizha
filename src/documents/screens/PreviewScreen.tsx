import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import type { Nav } from "../../people/screens/common";
import { printAssets } from "../../pdf/files";
import { invoiceHtml, screenHtml } from "../../pdf/invoice";
import { useDb } from "../../shell/Records";
import { SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { size, space } from "../../ui/tokens";
import { DOCUMENT_TYPES } from "../../numbers";
import { useDocuments } from "./common";

// A Draft's pages as they would print, marked DRAFT. Rebuilt each time it is
// opened, from the Draft as it stands. There is no Share or Print here: a
// Draft is never sent; issuing it makes the PDF.

export function PreviewScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColours();
  const spinner = (
    <ActivityIndicator
      color={c.label}
      accessibilityLabel="Making the preview"
    />
  );
  const db = useDb();
  const d = useDocuments();
  const { width } = useWindowDimensions();
  const name = DOCUMENT_TYPES[d.draft(id).type].name;
  // undefined while it is being made; null when it could not be made.
  const [page, setPage] = useState<
    { html: string; pages: number } | null | undefined
  >(undefined);
  useEffect(() => {
    let live = true;
    setPage(undefined);
    (async () => {
      const printed = d.printable(id);
      const { html, pages } = invoiceHtml(
        printed,
        await printAssets(db, printed),
      );
      return { html: screenHtml(html, width, space.s4, c.page), pages };
    })().then(
      (made) => live && setPage(made),
      () => live && setPage(null),
    );
    return () => {
      live = false;
    };
  }, [d, db, id, width, c.page]);

  return (
    <View style={styles.screen}>
      <SubTopBar title={`Draft ${name} preview`} onBack={nav.back} />
      <View
        style={[
          styles.note,
          { backgroundColor: c.surface, borderBottomColor: c.line },
        ]}
      >
        <Text style={[parts.small, { color: c.label }]}>
          {page
            ? `${page.pages === 1 ? "One page" : `${page.pages} pages`}, marked DRAFT. Issue it to share the PDF.`
            : page === null
              ? "Could not make the preview. Try again, or send a problem report."
              : "Making the preview."}
        </Text>
      </View>
      {page ? (
        <WebView
          style={[styles.screen, { backgroundColor: c.page }]}
          source={{ html: page.html }}
          javaScriptEnabled={false}
          setSupportMultipleWindows={false}
          textZoom={100}
          startInLoadingState
          renderLoading={() => (
            <View style={[styles.loading, { backgroundColor: c.page }]}>
              {spinner}
            </View>
          )}
          accessibilityLabel={`The Draft ${name}'s pages`}
        />
      ) : page === undefined ? (
        <View
          style={[styles.screen, styles.making, { backgroundColor: c.page }]}
        >
          {spinner}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  note: {
    paddingHorizontal: space.s4,
    paddingVertical: space.s3,
    borderBottomWidth: size.hairline,
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  making: { alignItems: "center", justifyContent: "center" },
});
