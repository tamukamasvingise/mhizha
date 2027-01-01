import { invoiceSteps, type InvoiceStep, type Sub } from "../navigation";

/**
 * Opens a Draft at a step, with the steps before it behind, so Back goes
 * through them. They start at `first`: a Draft started on a Customer's or a
 * Job's own screen leaves out what that screen has already answered.
 */
export function openDraftAt(
  nav: { open(sub: Sub): void },
  id: string,
  at: InvoiceStep,
  first: InvoiceStep = "who",
) {
  for (const step of invoiceSteps.slice(
    invoiceSteps.indexOf(first),
    invoiceSteps.indexOf(at) + 1,
  ))
    nav.open({ screen: "invoice-step", step, id });
}
