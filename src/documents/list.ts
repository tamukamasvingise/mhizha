// The lists of Documents: Drafts first, then Issued, newest first.
import { invoiceStatus } from "../core";
import { writtenOffSql } from "../ledger/corrections";
import { appliedToSql } from "../ledger/allocations";
import { todayAt } from "../dates";
import { DOCUMENT_TYPES, type DocumentType } from "../numbers";
import { lostRecords } from "../reentry/records";
import {
  discountOf,
  LAST_EVENT_KIND_SQL,
  lineOf,
  quotationStatusFrom,
  SUPERSEDED_SQL,
  totalsOf,
  type Rows,
} from "./rows";
import type { Line, ListFilter, ListItem } from "./types";

const FILTER_TYPES: Record<
  Exclude<ListFilter, "all" | "drafts">,
  DocumentType[]
> = {
  quotations: ["QUO"],
  invoices: ["INV"],
  receipts: ["REC"],
};

/**
 * The items of a list made with the 'all' filter that a list with `filter`
 * gives, in the same order, so a screen that has the full list need not list again.
 */
export function filterItems(items: ListItem[], filter: ListFilter): ListItem[] {
  if (filter === "all") return items;
  if (filter === "drafts") return items.filter((x) => x.draft);
  const types: readonly DocumentType[] = FILTER_TYPES[filter];
  return items.filter((x) => types.includes(x.type));
}

export function list(k: Rows) {
  const { db, clock } = k;

  /** The lines of every Draft, by Document, in one read. */
  function linesOfDrafts(): Map<string, Line[]> {
    const byDocument = new Map<string, Line[]>();
    for (const r of db.all(
      `SELECT l.* FROM document_line l JOIN document d ON d.id = l.document_id
       WHERE l.deleted_at IS NULL AND d.number IS NULL AND d.deleted_at IS NULL ORDER BY l.document_id, l.position`,
    )) {
      const id = String(r.document_id);
      const ls = byDocument.get(id) ?? [];
      ls.push(lineOf(r));
      byDocument.set(id, ls);
    }
    return byDocument;
  }

  const self = {
    /**
     * Drafts first, newest changed first; then Issued, newest first, same day
     * higher number first. `withLost` (the Documents tab) also lists each
     * number marked Lost after a Restore on the day it was marked, like a
     * Cancelled number but carrying no money (id "lost:INV:45").
     */
    list(
      options: {
        filter?: ListFilter;
        customerId?: string;
        jobId?: string;
        quotationId?: string;
        withLost?: boolean;
      } = {},
    ): ListItem[] {
      const items = self.listDocuments(options);
      const {
        filter = "all",
        customerId,
        jobId,
        quotationId,
        withLost = false,
      } = options;
      if (
        !withLost ||
        filter === "drafts" ||
        customerId !== undefined ||
        jobId !== undefined ||
        quotationId !== undefined
      )
        return items;
      const types: readonly DocumentType[] | null =
        filter === "all" ? null : FILTER_TYPES[filter];
      for (const x of lostRecords(db)) {
        if (types && !types.includes(x.type)) continue;
        const item: ListItem = {
          id: `lost:${x.type}:${x.number}`,
          type: x.type,
          draft: false,
          title: x.printed,
          customerName: "",
          jobTitle: `Lost: ${x.reason}`,
          date: x.lostOn,
          total: 0,
          status: "lost",
        };
        const at = items.findIndex((y) => !y.draft && y.date <= x.lostOn);
        items.splice(at === -1 ? items.length : at, 0, item);
      }
      return items;
    },

    listDocuments({
      filter = "all",
      customerId,
      jobId,
      quotationId,
    }: {
      filter?: ListFilter;
      customerId?: string;
      jobId?: string;
      quotationId?: string;
    } = {}): ListItem[] {
      const where = ["d.deleted_at IS NULL"];
      const params: string[] = [];
      if (filter === "drafts") where.push("d.number IS NULL");
      else if (filter !== "all") {
        where.push(
          `d.type IN (${FILTER_TYPES[filter].map(() => "?").join(", ")})`,
        );
        params.push(...FILTER_TYPES[filter]);
      }
      if (customerId !== undefined) {
        where.push("d.customer_id = ?");
        params.push(customerId);
      }
      if (jobId !== undefined) {
        where.push("d.job_id = ?");
        params.push(jobId);
      }
      if (quotationId !== undefined) {
        where.push("d.quotation_id = ?");
        params.push(quotationId);
      }
      const today = todayAt(clock());
      // Every status comes from this one query; only the Drafts' lines take a
      // second, so the reads stay the same however many Documents there are.
      const found = db.all(
        `SELECT d.id, d.type, d.number, d.printed_number, d.changed_at, d.issue_date, d.valid_until, d.due_date, d.total,
           d.discount_kind, d.discount_value, c.name AS customer_name, j.title AS job_title,
           json_extract(d.frozen, '$.customer.name') AS frozen_customer, json_extract(d.frozen, '$.job.title') AS frozen_job,
           EXISTS (SELECT 1 FROM cancellation x WHERE x.document_id = d.id) AS cancelled,
           CASE WHEN d.type = 'INV' AND d.number IS NOT NULL THEN ${appliedToSql("d.id")} END AS applied,
           CASE WHEN d.type = 'INV' AND d.number IS NOT NULL THEN ${writtenOffSql("d.id")} END AS written_off,
           CASE WHEN d.type = 'QUO' AND d.number IS NOT NULL THEN ${LAST_EVENT_KIND_SQL} END AS last_event,
           CASE WHEN d.type = 'QUO' AND d.number IS NOT NULL THEN ${SUPERSEDED_SQL} END AS superseded,
           CASE WHEN d.type = 'REC' THEN EXISTS (SELECT 1 FROM payment p WHERE p.receipt_id = d.id) END AS money_receipt
         FROM document d
         JOIN customer c ON c.id = d.customer_id LEFT JOIN job j ON j.id = d.job_id
         WHERE ${where.join(" AND ")}
         ORDER BY d.number IS NOT NULL, CASE WHEN d.number IS NULL THEN d.changed_at END DESC,
           d.issue_date DESC, d.issued_at DESC, d.number DESC`,
        params,
      );
      const draftLines = found.some((r) => r.number == null)
        ? linesOfDrafts()
        : new Map<string, Line[]>();
      return found.map((r): ListItem => {
        const type = r.type as DocumentType;
        if (r.number == null) {
          return {
            id: String(r.id),
            type,
            draft: true,
            title: `Draft ${DOCUMENT_TYPES[type].name}`,
            customerName: String(r.customer_name),
            jobTitle: r.job_title == null ? "" : String(r.job_title),
            date: todayAt(Date.parse(String(r.changed_at))),
            total: totalsOf(draftLines.get(String(r.id)) ?? [], discountOf(r))
              .total,
            status: "draft",
          };
        }
        const total = Number(r.total);
        const cancelled = type !== "QUO" && r.cancelled === 1;
        return {
          id: String(r.id),
          type,
          draft: false,
          title: String(r.printed_number),
          customerName: String(r.frozen_customer),
          jobTitle: r.frozen_job == null ? "" : String(r.frozen_job),
          date: String(r.issue_date),
          total,
          status: cancelled
            ? "cancelled"
            : type === "QUO"
              ? quotationStatusFrom(
                  r.last_event == null ? null : String(r.last_event),
                  r.superseded === 1,
                  String(r.valid_until),
                  today,
                )
              : type === "REF"
                ? "refunded"
                : type === "REC"
                  ? r.money_receipt === 1
                    ? "received"
                    : "applied"
                  : invoiceStatus(
                      {
                        total,
                        applied: Number(r.applied),
                        writtenOff: Number(r.written_off),
                        dueDate: String(r.due_date),
                      },
                      today,
                    ),
          ...(type === "INV" ? { applied: Number(r.applied) } : {}),
        };
      });
    },
  };
  return self;
}

export type List = ReturnType<typeof list>;
