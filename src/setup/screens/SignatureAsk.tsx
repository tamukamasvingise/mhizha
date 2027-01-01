import { useState, type ReactNode } from "react";
import { Text } from "react-native";
import { useDb } from "../../shell/Records";
import { Sheet, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { keepSignature } from "../files";
import { FormError } from "./forms";
import { SignaturePad } from "./SignaturePad";
import { setSignature, signer } from "../user";

// The first Issue of any Document with no signature drawn asks for it, once:
// "Draw your signature", then "Save and issue" keeps it and the Document is
// issued. Nothing is issued without it.

export const SIGN_TITLE = "Draw your signature";

/** What a sheet shows to ask for the signature; `onSigned` runs once it is kept. */
export function SignatureAsk({ onSigned }: { onSigned: () => void }) {
  const c = useColours();
  const db = useDb();
  const [error, setError] = useState("");
  return (
    <>
      <Text style={[parts.body, { color: c.label }]}>
        It goes on every Document you issue.
      </Text>
      <SignaturePad
        keepLabel="Save and issue"
        onKeep={async (svg) => {
          try {
            setSignature(db, await keepSignature(db, svg));
          } catch (e) {
            console.warn(
              "MHIZHA_SIGNATURE_ERROR " +
                (e instanceof Error ? e.message : String(e)),
            );
            setError(
              "Mhizha could not keep the signature. Try again, or send a problem report.",
            );
            return;
          }
          setError("");
          onSigned();
        }}
      />
      <FormError text={error} />
    </>
  );
}

/**
 * For a screen whose Issue button issues at once: `issue(fn)` runs `fn` when
 * the signature is drawn, else opens the sheet that asks for it and runs `fn`
 * once it is kept. Put `sheet` on the screen.
 */
export function useSignatureFirst(): {
  issue: (fn: () => void) => void;
  sheet: ReactNode;
} {
  const db = useDb();
  const [then, setThen] = useState<{ fn: () => void } | null>(null);
  const issue = (fn: () => void) => (signer(db) ? fn() : setThen({ fn }));
  const sheet = (
    <Sheet
      visible={then !== null}
      title={SIGN_TITLE}
      onClose={() => setThen(null)}
    >
      <SignatureAsk
        onSigned={() => {
          const next = then;
          setThen(null);
          next?.fn();
        }}
      />
    </Sheet>
  );
  return { issue, sheet };
}
