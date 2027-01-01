// The print snapshot: what an Issued Document printed, kept inside its own
// record, so its PDF can be made again exactly as it was.
import type { Db } from "../db";
import type { Address, CustomerKind, Phone } from "../people";
import type { BusinessDetails } from "../setup/store";
import { signer, type Signer } from "../setup/user";

/** What an Issued Document printed, kept inside its own record. */
export type FrozenCopy = {
  business: BusinessDetails;
  customer: {
    kind: CustomerKind;
    name: string;
    phones: Phone[];
    whatsapp: string;
    email: string;
    address: Address;
    taxNumber: string;
  };
  site: {
    name: string;
    address: Address;
    contactName: string;
    contactPhone: string;
  };
  job: { title: string };
  /** Who signed it, as they were at issue. Missing on Documents issued before signers were kept. */
  signer?: Signer | null;
};

/** A frozen copy with who signs it: its own signer; one issued before signers were kept prints the User as they are now. */
export function signerFor(db: Db, f: FrozenCopy): FrozenCopy {
  return f.signer === undefined ? { ...f, signer: signer(db) } : f;
}
