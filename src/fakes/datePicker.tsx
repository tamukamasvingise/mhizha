// Screen tests: a stand-in for @react-native-community/datetimepicker. Android
// opens the picker as a dialog; `pickDate` answers the open one. Not used by the app.
type Opened = {
  value: Date;
  onChange?: (event: { type: "set" | "dismissed" }, date?: Date) => void;
};

let open: Opened | null = null;

export const DateTimePickerAndroid = {
  open: (o: Opened) => void (open = o),
  dismiss: () => void (open = null),
};

/** Picks `date` in the open date picker, as the User would. */
export function pickDate(date: Date): void {
  if (!open) throw new Error("No date picker is open");
  const o = open;
  open = null;
  o.onChange?.({ type: "set" }, date);
}

export default function DateTimePicker(): null {
  return null;
}
