import { HelpTopicScreen } from "../../help/HowThisWorks";
import { DocumentScreen } from "../../documents/screens/DocumentScreen";
import { InvoiceStepScreen } from "../../documents/screens/InvoiceSteps";
import { PreviewScreen } from "../../documents/screens/PreviewScreen";
import { PaymentScreen } from "../../payments/screens/PaymentScreen";
import { RefundScreen } from "../../payments/screens/RefundScreen";
import { ReviewScreen } from "../../review/screens/ReviewScreen";
import { SettingsPageScreen } from "../../setup/screens/SettingsPages";
import type { Sub } from "../../navigation";
import type { Nav } from "./common";
import { CustomerForm } from "./CustomerForm";
import { CustomerScreen } from "./CustomerScreen";
import { JobForm } from "./JobForm";
import { JobScreen } from "./JobScreen";
import { SiteForm } from "./SiteForm";

/** The Customer, Site, Job, Document, Payment and Refund screens opened over a tab, and Settings pages opened from Home or a Document. */
export function SubScreen({ sub, nav }: { sub: Sub; nav: Nav }) {
  switch (sub.screen) {
    case "customer":
      return <CustomerScreen id={sub.id} nav={nav} />;
    case "customer-form":
      return <CustomerForm id={sub.id} nav={nav} />;
    case "site-form":
      return <SiteForm customerId={sub.customerId} id={sub.id} nav={nav} />;
    case "job-form":
      return <JobForm customerId={sub.customerId} id={sub.id} nav={nav} />;
    case "job":
      return <JobScreen id={sub.id} nav={nav} />;
    case "invoice-step":
      return (
        <InvoiceStepScreen
          step={sub.step}
          id={sub.id}
          type={sub.type}
          reentry={sub.reentry}
          nav={nav}
        />
      );
    case "document":
      return <DocumentScreen id={sub.id} nav={nav} />;
    case "preview":
      return <PreviewScreen id={sub.id} nav={nav} />;
    case "payment":
      return (
        <PaymentScreen
          customerId={sub.customerId}
          startsOn={sub.startsOn}
          reentry={sub.reentry}
          nav={nav}
        />
      );
    case "refund":
      return (
        <RefundScreen
          customerId={sub.customerId}
          quotationId={sub.quotationId}
          reentry={sub.reentry}
          nav={nav}
        />
      );
    case "review":
      return <ReviewScreen nav={nav} />;
    case "settings-page":
      return (
        <SettingsPageScreen
          page={sub.page}
          onBack={nav.back}
          onOpen={(page) => nav.replace({ screen: "settings-page", page })}
        />
      );
    case "help-topic":
      return <HelpTopicScreen id={sub.id} onBack={nav.back} />;
  }
}
