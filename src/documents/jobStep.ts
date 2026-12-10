// The Job step of a new Quotation or Invoice (spec: Fields per form). Plain
// TypeScript, free of React.
import type { JobStatus } from '../people';

export type JobStepChoice =
  /** No Jobs yet: the step opens on "What is the work?". */
  | { kind: 'new' }
  /** Exactly one open Job: it is chosen and the step is skipped. */
  | { kind: 'one'; jobId: string }
  /** Otherwise the Customer's Jobs are listed. */
  | { kind: 'list' };

/** What the Job step does with a Customer's Jobs. */
export function jobStepChoice(jobs: readonly { id: string; status: JobStatus }[]): JobStepChoice {
  if (jobs.length === 0) return { kind: 'new' };
  const open = jobs.filter((j) => j.status === 'open');
  return open.length === 1 ? { kind: 'one', jobId: open[0]!.id } : { kind: 'list' };
}
