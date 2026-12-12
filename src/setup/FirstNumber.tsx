import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { useDb } from '../shell/Records';
import { TextField } from '../ui/fields';
import { SmallButton } from '../ui/forms';
import { Button, styles as parts } from '../ui/parts';
import { useColours } from '../ui/theme';
import { space } from '../ui/tokens';
import { SetupError } from './store';
import { numbers, DOCUMENT_TYPES, type DocumentType } from '../numbers';

// "Number: INV-0001 · Change" on the confirm step of the first Document of a
// type, so a User with old numbering can carry on from it. Gone once one is
// Issued; Settings › Document numbers says the same.

export function FirstNumber({ type, onChanged }: { type: DocumentType; onChanged: () => void }) {
  const c = useColours();
  const db = useDb();
  const [changing, setChanging] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  const number = numbers(db).firstIssued(type);
  if (!number) return null;

  const save = () => {
    const n = /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN;
    try {
      numbers(db).setStart(type, n);
      setChanging(false);
      setText('');
      setError(undefined);
      onChanged();
      AccessibilityInfo.announceForAccessibility(`Number changed to ${numbers(db).firstIssued(type)}.`);
    } catch (e) {
      if (!(e instanceof SetupError)) throw e;
      setError(e.message);
    }
  };

  if (changing)
    return (
      <View style={local.group}>
        <TextField
          label={`First ${DOCUMENT_TYPES[type].name} number`}
          hint="Carry on from your old numbers"
          keyboardType="number-pad"
          value={text}
          onChange={(t) => {
            setText(t);
            setError(undefined);
          }}
          error={error}
          autoFocus
        />
        <Button label="Use this number" onPress={save} />
      </View>
    );
  return (
    <View style={local.row}>
      <Text style={[parts.body, local.grow, { color: c.fg }]}>{`Number: ${number}`}</Text>
      <SmallButton label="Change" a11yLabel={`Change the number ${number}`} onPress={() => setChanging(true)} />
    </View>
  );
}

const local = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s2 },
  grow: { flex: 1 },
  group: { gap: space.s2 },
});
