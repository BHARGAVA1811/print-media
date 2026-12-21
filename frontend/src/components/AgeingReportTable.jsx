import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, Clock, Eye } from 'lucide-react';
import RecoveryStatusBadge from './RecoveryStatusBadge';
import EmptyState from './EmptyState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './AgeingReportTable.css';

export function AgeingReportTable({
  viewMode = 'client',
  ageingBasis = 'Due Date',
  bucketMeta = [],
  clientRows = [],
  invoiceRows = [],
  totals = {},
  onViewClient,
  onViewInvoice,
}) {
  const [expandedIds, setExpandedIds] = useState([]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  if (viewMode === 'invoice') {
    if (!invoiceRows || invoiceRows.length === 0) {
      return (
        <div className="ui-rec-age-table__empty">
          <EmptyState
            icon={Clock}
            title="No outstanding invoices in ageing report"
            description="Adjust filters or choose an As On Date with active unpaid receivables."
          />
        </div>
      );
    }

    return (
      <div className="ui-rec-age-table__wrap">
        <table className="ui-rec-age-table">
          <thead>
            <tr>
              <th>Client Name</th>
              <th>Invoice Number</th>
              <th>Invoice Date</th>
              <th>Due Date</th>
              <th>Branch</th>
              <th>Media</th>
              <th className="is-num">Outstanding Balance</th>
              <th className="is-num">
                {ageingBasis === 'Invoice Date' ? 'Invoice Age (Days)' : 'Overdue Days'}
              </th>
              <th>Ageing Bucket</th>
              <th className="is-actions">Action</th>
            </tr>
          </thead>
          <tbody>
            {invoiceRows.map((inv) => {
              const bucketObj = bucketMeta.find((b) => b.key === inv.ageingBucket);
              return (
                <tr key={inv.id}>
                  <td>
                    <button
                      type="button"
                      className="ui-rec-age-table__link"
                      onClick={() => onViewClient?.(inv.clientId)}
                    >
                      {inv.clientName}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="ui-rec-age-table__link is-mono"
                      onClick={() => onViewInvoice?.(inv)}
                    >
                      {inv.billNumber}
                    </button>
                  </td>
                  <td>{formatDateDDMMYYYY(inv.billDate)}</td>
                  <td>{inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available'}</td>
                  <td>{inv.branchId}</td>
                  <td>{inv.mediaType}</td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(inv.outstandingAmount)}</strong>
                  </td>
                  <td className="is-num tabular-nums">
                    {ageingBasis === 'Due Date' && !inv.hasDueDate
                      ? 'N/A'
                      : `${inv.overdueDays} d`}
                  </td>
                  <td>
                    <RecoveryStatusBadge status={bucketObj?.label || inv.ageingBucket} />
                  </td>
                  <td className="is-actions">
                    <button
                      type="button"
                      className="ui-rec-age-table__ibtn"
                      title="View Invoice"
                      onClick={() => onViewInvoice?.(inv)}
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={6}>
                <strong>Grand Total ({invoiceRows.length} invoice(s))</strong>
              </td>
              <td className="is-num tabular-nums">
                <strong>{formatCurrencyINR(totals.totalOutstanding)}</strong>
              </td>
              <td colSpan={3} className="is-num tabular-nums">
                Overdue Total: <strong>{formatCurrencyINR(totals.totalOverdue)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  if (!clientRows || clientRows.length === 0) {
    return (
      <div className="ui-rec-age-table__empty">
        <EmptyState
          icon={Clock}
          title="No clients with outstanding balances"
          description="No open client invoices exist under the current As On Date and filters."
        />
      </div>
    );
  }

  const labelFor = (key, fallback) => bucketMeta.find((b) => b.key === key)?.shortLabel || fallback;

  return (
    <div className="ui-rec-age-table__wrap">
      <table className="ui-rec-age-table">
        <thead>
          <tr>
            <th />
            <th>Client Name</th>
            <th>Branch</th>
            <th className="is-num is-dot-green">{labelFor('not_due', 'Not Due')}</th>
            <th className="is-num is-dot-blue">{labelFor('1_30', '1–30d')}</th>
            <th className="is-num is-dot-amber">{labelFor('31_60', '31–60d')}</th>
            <th className="is-num is-dot-orange">{labelFor('61_90', '61–90d')}</th>
            <th className="is-num is-dot-red">{labelFor('above_90', '90+d')}</th>
            <th className="is-num">Unknown Due</th>
            <th className="is-num">Total Outstanding</th>
            <th className="is-num">Total Overdue</th>
            <th className="is-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {clientRows.map((c) => {
            const isOpen = expandedIds.includes(c.clientId);
            return (
              <Fragment key={c.clientId}>
                <tr>
                  <td>
                    <button
                      type="button"
                      className="ui-rec-age-table__exp"
                      aria-label={isOpen ? 'Collapse invoices' : 'Expand invoices'}
                      onClick={() => toggleExpand(c.clientId)}
                    >
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="ui-rec-age-table__link"
                      onClick={() => onViewClient?.(c.clientId)}
                    >
                      {c.clientName}
                    </button>
                    <div className="ui-rec-age-table__sub">
                      {c.clientCode} · {c.outstandingInvoiceCount} invoice(s)
                    </div>
                  </td>
                  <td>{c.branchId}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(c.buckets?.not_due)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(c.buckets?.['1_30'])}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(c.buckets?.['31_60'])}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(c.buckets?.['61_90'])}</td>
                  <td className="is-num tabular-nums is-red-text">
                    {formatCurrencyINR(c.buckets?.above_90)}
                  </td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(c.buckets?.unknown)}</td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(c.outstandingAmount)}</strong>
                  </td>
                  <td className="is-num tabular-nums is-red-text">
                    <strong>{formatCurrencyINR(c.overdueAmount)}</strong>
                  </td>
                  <td className="is-actions">
                    <button
                      type="button"
                      className="ui-rec-age-table__ibtn"
                      title="View Client Outstanding"
                      onClick={() => onViewClient?.(c.clientId)}
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                </tr>

                {isOpen && c.invoices?.length > 0 ? (
                  <tr className="ui-rec-age-table__subrow">
                    <td colSpan={12}>
                      <div className="ui-rec-age-table__nested">
                        <table>
                          <thead>
                            <tr>
                              <th>Invoice Number</th>
                              <th>Invoice Date</th>
                              <th>Due Date</th>
                              <th>Media</th>
                              <th className="is-num">Outstanding</th>
                              <th className="is-num">
                                {ageingBasis === 'Invoice Date' ? 'Age (Days)' : 'Overdue Days'}
                              </th>
                              <th>Bucket</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.invoices.map((inv) => {
                              const bucketObj = bucketMeta.find((b) => b.key === inv.ageingBucket);
                              return (
                                <tr key={inv.id}>
                                  <td>
                                    <button
                                      type="button"
                                      className="ui-rec-age-table__link is-mono"
                                      onClick={() => onViewInvoice?.(inv)}
                                    >
                                      {inv.billNumber}
                                    </button>
                                  </td>
                                  <td>{formatDateDDMMYYYY(inv.billDate)}</td>
                                  <td>{inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available'}</td>
                                  <td>{inv.mediaType}</td>
                                  <td className="is-num tabular-nums">
                                    <strong>{formatCurrencyINR(inv.outstandingAmount)}</strong>
                                  </td>
                                  <td className="is-num tabular-nums">
                                    {ageingBasis === 'Due Date' && !inv.hasDueDate
                                      ? 'N/A'
                                      : `${inv.overdueDays} d`}
                                  </td>
                                  <td>
                                    <RecoveryStatusBadge status={bucketObj?.label || inv.ageingBucket} />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>
              <strong>Grand Total ({clientRows.length} client(s))</strong>
            </td>
            <td className="is-num tabular-nums">{formatCurrencyINR(totals.buckets?.not_due)}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(totals.buckets?.['1_30'])}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(totals.buckets?.['31_60'])}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(totals.buckets?.['61_90'])}</td>
            <td className="is-num tabular-nums is-red-text">
              {formatCurrencyINR(totals.buckets?.above_90)}
            </td>
            <td className="is-num tabular-nums">{formatCurrencyINR(totals.buckets?.unknown)}</td>
            <td className="is-num tabular-nums">
              <strong>{formatCurrencyINR(totals.totalOutstanding)}</strong>
            </td>
            <td className="is-num tabular-nums is-red-text">
              <strong>{formatCurrencyINR(totals.totalOverdue)}</strong>
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default AgeingReportTable;
