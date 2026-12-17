import { useState } from 'react';
import { todayAt, type PlainDate } from '../dates';

/** Today's date, read once when the screen opens, so it stays the same while the User fills the screen in. */
export function useToday(): PlainDate {
  const [today] = useState(() => todayAt(Date.now()));
  return today;
}
