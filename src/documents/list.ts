// The lists of Documents: Drafts first, then Issued, newest first.
import { invoiceStatus } from '../core';
import { writtenOff } from '../ledger/corrections';
import { appliedTo } from '../ledger/allocations';
import type { FrozenCopy } from '../pdf/frozen';
import { todayAt } from '../dates';
import { DOCUMENT_TYPES, type DocumentType } from '../numbers';
import { lostRecords } from '../reentry/records';
import { discountOf, totalsOf, type Rows } from './rows';
import type { ListFilter, ListItem } from './types';

const FILTER_TYPES: Record<Exclude<ListFilter, 'all' | 'drafts'>, DocumentType[]> = {
  quotations: ['QUO'],
  invoices: ['INV'],
  receipts: ['REC'],
};

export function list(k: Rows) {
  const { db, clock, lines, statusOf } = k;

  const self = {
    /**
     * Drafts first, newest changed first; then Issued, newest first, same day
     * higher number first. `withLost` (the Documents tab) also lists each
     * number marked Lost after a Restore on the day it was marked, like a
     * Cancelled number but carrying no money (id "lost:INV:45").
     */
    list(options: { filter?: ListFilter; customerId?: string; jobId?: string; quotationId?: string; withLost?: boolean } = {}): ListItem[] {
      const items = self.listDocuments(options);
      const { filter = 'all', customerId, jobId, quotationId, withLost = false } = options;
      if (!withLost || filter === 'drafts' || customerId !== undefined || jobId !== undefined || quotationId !== undefined) return items;
      const types: readonly DocumentType[] | null = filter === 'all' ? null : FILTER_TYPES[filter];
      for (const x of lostRecords(db)) {
        if (types && !types.includes(x.type)) continue;
        const item: ListItem = {
          id: `lost:${x.type}:${x.number}`,
          type: x.type,
          draft: false,
          title: x.printed,
          customerName: '',
          jobTitle: `Lost: ${x.reason}`,
          date: x.lostOn,
          total: 0,
          status: 'lost',
        };
        const at = items.findIndex((y) => !y.draft && y.date <= x.lostOn);
        items.splice(at === -1 ? items.length : at, 0, item);
      }
      return items;
    },

    listDocuments({
      filter = 'all',
      customerId,
      jobId,
      quotationId,
    }: { filter?: ListFilter; customerId?: string; jobId?: string; quotationId?: string } = {}): ListItem[] {
      const where = ['d.deleted_at IS NULL'];
      const params: string[] = [];
      if (filter === 'drafts') where.push('d.number IS NULL');
      else if (filter !== 'all') {
        where.push(`d.type IN (${FILTER_TYPES[filter].map(() => '?').join(', ')})`);
        params.push(...FILTER_TYPES[filter]);
      }
      if (customerId !== undefined) (where.push('d.customer_id = ?'), params.push(customerId));
      if (jobId !== undefined) (where.push('d.job_id = ?'), params.push(jobId));
      if (quotationId !== undefined) (where.push('d.quotation_id = ?'), params.push(quotationId));
      const today = todayAt(clock());
      return db
        .all(
          `SELECT d.*, c.name AS customer_name, j.title AS job_title,
             EXISTS (SELECT 1 FROM cancellation x WHERE x.document_id = d.id) AS cancelled FROM document d
           JOIN customer c ON c.id = d.customer_id LEFT JOIN job j ON j.id = d.job_id
           WHERE ${where.join(' AND ')}
           ORDER BY d.number IS NOT NULL, CASE WHEN d.number IS NULL THEN d.changed_at END DESC,
             d.issue_date DESC, d.issued_at DESC, d.number DESC`,
          params,
        )
        .map((r): ListItem => {
          const type = r.type as DocumentType;
          if (r.number == null) {
            const ls = lines(String(r.id));
            return {
              id: String(r.id),
              type,
              draft: true,
              title: `Draft ${DOCUMENT_TYPES[type].name}`,
              customerName: String(r.customer_name),
              jobTitle: r.job_title == null ? '' : String(r.job_title),
              date: todayAt(Date.parse(String(r.changed_at))),
              total: totalsOf(ls, discountOf(r)).total,
              status: 'draft',
            };
          }
          const frozen = JSON.parse(String(r.frozen)) as FrozenCopy;
          const total = Number(r.total);
          const cancelled = type !== 'QUO' && r.cancelled === 1;
          const applied = type === 'INV' ? appliedTo(db, String(r.id)) : undefined;
          return {
            id: String(r.id),
            type,
            draft: false,
            title: String(r.printed_number),
            customerName: frozen.customer.name,
            jobTitle: frozen.job.title,
            date: String(r.issue_date),
            total,
            status: cancelled
              ? 'cancelled'
              : type === 'QUO'
                ? statusOf(r, today)
                : type === 'REF'
                  ? 'refunded'
                  : type === 'REC'
                  ? db.get('SELECT 1 AS x FROM payment WHERE receipt_id = ?', [String(r.id)])
                    ? 'received'
                    : 'applied'
                  : invoiceStatus({ total, applied: applied ?? 0, writtenOff: writtenOff(db, String(r.id)), dueDate: String(r.due_date) }, today),
            ...(applied === undefined ? {} : { applied }),
          };
        });
    },
  };
  return self;
}

export type List = ReturnType<typeof list>;
