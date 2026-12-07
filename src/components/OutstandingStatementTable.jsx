import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, FileText, MessageSquarePlus } from 'lucide-react';
import RecoveryStatusBadge from './RecoveryStatusBadge';
import EmptyState from './EmptyState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './OutstandingStatementTable.css';

export function OutstandingStatementTable({
  reportMode = 'client',
  clientRows = [],
  invoiceRows = [],
  summary = {},
  onViewClient,
  onViewInvoice,
  onAddFollowUp,
}) {
  const [expandedClientIds, setExpandedClientIds] = useState([]);

  const toggleExpand = (clientId) => {
    setExpandedClientIds((prev) =>
      prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId]
    );
  };

  if (reportMode === 'invoice') {
    if (!invoiceRows || invoiceRows.length === 0) {
      return (
        <div className="ui-rec-stmt-table__empty">
          <EmptyState
            icon={FileText}
            title="No matching invoices"
            description="No active issued Client Bills match the selected filters and As On Date."
          />
        </div>
      );
    }

    return (
      <div className="ui-rec-stmt-table__wrap">
        <table className="ui-rec-stmt-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Client Name</th>
              <th>Invoice Number</th>
              <th>Invoice Date</th>
              <th>Due Date</th>
              <th>Media</th>
              <th>Branch</th>
              <th className="is-num">Invoice Amt</th>
              <th className="is-num">Received Amt</th>
              <th className="is-num">Credit Adj.</th>
              <th className="is-num">Outstanding Amt</th>
              <th className="is-num">Overdue Days</th>
              <th>Payment Status</th>
              <th className="is-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoiceRows.map((inv, idx) => (
              <tr key={inv.id}>
                <td>{idx + 1}</td>
                <td>
                  <button
                    type="button"
                    className="ui-rec-stmt-table__link"
                    onClick={() => onViewClient?.(inv.clientId)}
                  >
                    {inv.clientName}
                  </button>
                  <div className="ui-rec-stmt-table__sub">{inv.clientCode}</div>
                </td>
                <td>
                  <button
                    type="button"
                    className="ui-rec-stmt-table__link is-mono"
                    onClick={() => onViewInvoice?.(inv)}
                  >
                    {inv.billNumber}
                  </button>
                </td>
                <td>{formatDateDDMMYYYY(inv.billDate)}</td>
                <td>{inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available'}</td>
                <td>{inv.mediaType}</td>
                <td>{inv.branchId}</td>
                <td className="is-num tabular-nums">{formatCurrencyINR(inv.invoiceAmount)}</td>
                <td className="is-num tabular-nums">{formatCurrencyINR(inv.receivedAmount)}</td>
                <td className="is-num tabular-nums">{formatCurrencyINR(inv.creditAdjustments)}</td>
                <td className="is-num tabular-nums">
                  <strong>{formatCurrencyINR(inv.outstandingAmount)}</strong>
                </td>
                <td className="is-num tabular-nums">
                  {inv.dueDate ? (inv.isOverdue ? `${inv.overdueDays} d` : 'Not Due') : 'No Due Date'}
                </td>
                <td>
                  <RecoveryStatusBadge
                    status={inv.paymentStatus}
                    isOverdue={inv.isOverdue}
                    overdueDays={inv.overdueDays}
                  />
                </td>
                <td className="is-actions">
                  <div className="ui-rec-stmt-table__acts">
                    <button
                      type="button"
                      className="ui-rec-stmt-table__ibtn"
                      title="View Invoice"
                      onClick={() => onViewInvoice?.(inv)}
                    >
                      <Eye size={14} />
                    </button>
                    {inv.outstandingAmount > 0 ? (
                      <button
                        type="button"
                        className="ui-rec-stmt-table__ibtn"
                        title="Add Follow-up"
                        onClick={() => onAddFollowUp?.(inv.clientId, [inv.id])}
                      >
                        <MessageSquarePlus size={14} />
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={7}>
                <strong>Grand Total ({invoiceRows.length} invoice(s))</strong>
              </td>
              <td className="is-num tabular-nums">
                <strong>{formatCurrencyINR(summary.totalBilled)}</strong>
              </td>
              <td className="is-num tabular-nums">
                <strong>{formatCurrencyINR(summary.totalReceived)}</strong>
              </td>
              <td className="is-num tabular-nums">
                <strong>{formatCurrencyINR(summary.totalCreditAdjustments)}</strong>
              </td>
              <td className="is-num tabular-nums">
                <strong>{formatCurrencyINR(summary.totalOutstanding)}</strong>
              </td>
              <td colSpan={3} className="is-num tabular-nums">
                Overdue Total: <strong>{formatCurrencyINR(summary.totalOverdue)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  if (!clientRows || clientRows.length === 0) {
    return (
      <div className="ui-rec-stmt-table__empty">
        <EmptyState
          icon={FileText}
          title="No outstanding clients found"
          description="No clients hold positive receivable balances under the selected Branch, As On Date, and filter criteria."
        />
      </div>
    );
  }

  const bucketSum = (key) =>
    clientRows.reduce((s, r) => s + Number(r.buckets?.[key] || 0), 0);

  return (
    <div className="ui-rec-stmt-table__wrap">
      <table className="ui-rec-stmt-table">
        <thead>
          <tr>
            <th />
            <th>#</th>
            <th>Client Code</th>
            <th>Client Name</th>
            <th>Branch</th>
            <th className="is-num">Total Invoice</th>
            <th className="is-num">Received</th>
            <th className="is-num">Credit Adj.</th>
            <th className="is-num">Outstanding</th>
            <th className="is-num">Not Due</th>
            <th className="is-num">1–30d</th>
            <th className="is-num">31–60d</th>
            <th className="is-num">61–90d</th>
            <th className="is-num">90+d</th>
            <th className="is-num">No Due Date</th>
            <th className="is-num">Total Overdue</th>
            <th className="is-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {clientRows.map((row, idx) => {
            const isOpen = expandedClientIds.includes(row.clientId);
            return (
              <Fragment key={row.clientId}>
                <tr>
                  <td>
                    <button
                      type="button"
                      className="ui-rec-stmt-table__exp"
                      aria-label={isOpen ? 'Collapse invoices' : 'Expand invoices'}
                      onClick={() => toggleExpand(row.clientId)}
                    >
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                  </td>
                  <td>{idx + 1}</td>
                  <td className="is-mono">{row.clientCode}</td>
                  <td>
                    <button
                      type="button"
                      className="ui-rec-stmt-table__link"
                      onClick={() => onViewClient?.(row.clientId)}
                    >
                      {row.clientName}
                    </button>
                    <div className="ui-rec-stmt-table__sub">
                      {row.outstandingInvoiceCount} open invoice(s)
                    </div>
                  </td>
                  <td>{row.branchId}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.totalBilled)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.totalReceived)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.totalCreditAdjustments)}</td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(row.outstandingAmount)}</strong>
                  </td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.buckets?.not_due)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.buckets?.['1_30'])}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.buckets?.['31_60'])}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.buckets?.['61_90'])}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.buckets?.above_90)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(row.buckets?.unknown)}</td>
                  <td className="is-num tabular-nums is-danger-text">
                    <strong>{formatCurrencyINR(row.overdueAmount)}</strong>
                  </td>
                  <td className="is-actions">
                    <div className="ui-rec-stmt-table__acts">
                      <button
                        type="button"
                        className="ui-rec-stmt-table__ibtn"
                        title="View Client Outstanding"
                        onClick={() => onViewClient?.(row.clientId)}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        className="ui-rec-stmt-table__ibtn"
                        title="Add Follow-up"
                        onClick={() => onAddFollowUp?.(row.clientId, [])}
                      >
                        <MessageSquarePlus size={14} />
                      </button>
                    </div>
                  </td>
                </tr>

                {isOpen && row.invoices?.length > 0 ? (
                  <tr className="ui-rec-stmt-table__subrow">
                    <td colSpan={17}>
                      <div className="ui-rec-stmt-table__nested">
                        <table>
                          <thead>
                            <tr>
                              <th>Invoice No.</th>
                              <th>Invoice Date</th>
                              <th>Due Date</th>
                              <th>Media</th>
                              <th>Branch</th>
                              <th className="is-num">Invoice Amt</th>
                              <th className="is-num">Received</th>
                              <th className="is-num">Outstanding</th>
                              <th className="is-num">Overdue Days</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {row.invoices.map((inv) => (
                              <tr key={inv.id}>
                                <td>
                                  <button
                                    type="button"
                                    className="ui-rec-stmt-table__link is-mono"
                                    onClick={() => onViewInvoice?.(inv)}
                                  >
                                    {inv.billNumber}
                                  </button>
                                </td>
                                <td>{formatDateDDMMYYYY(inv.billDate)}</td>
                                <td>{inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available'}</td>
                                <td>{inv.mediaType}</td>
                                <td>{inv.branchId}</td>
                                <td className="is-num tabular-nums">{formatCurrencyINR(inv.invoiceAmount)}</td>
                                <td className="is-num tabular-nums">{formatCurrencyINR(inv.receivedAmount)}</td>
                                <td className="is-num tabular-nums">
                                  <strong>{formatCurrencyINR(inv.outstandingAmount)}</strong>
                                </td>
                                <td className="is-num tabular-nums">
                                  {inv.dueDate ? (inv.isOverdue ? `${inv.overdueDays} d` : 'Current') : 'N/A'}
                                </td>
                                <td>
                                  <RecoveryStatusBadge
                                    status={inv.paymentStatus}
                                    isOverdue={inv.isOverdue}
                                    overdueDays={inv.overdueDays}
                                  />
                                </td>
                              </tr>
                            ))}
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
            <td colSpan={5}>
              <strong>Grand Total ({clientRows.length} client(s))</strong>
            </td>
            <td className="is-num tabular-nums">
              <strong>{formatCurrencyINR(summary.totalBilled)}</strong>
            </td>
            <td className="is-num tabular-nums">
              <strong>{formatCurrencyINR(summary.totalReceived)}</strong>
            </td>
            <td className="is-num tabular-nums">
              <strong>{formatCurrencyINR(summary.totalCreditAdjustments)}</strong>
            </td>
            <td className="is-num tabular-nums">
              <strong>{formatCurrencyINR(summary.totalOutstanding)}</strong>
            </td>
            <td className="is-num tabular-nums">{formatCurrencyINR(bucketSum('not_due'))}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(bucketSum('1_30'))}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(bucketSum('31_60'))}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(bucketSum('61_90'))}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(bucketSum('above_90'))}</td>
            <td className="is-num tabular-nums">{formatCurrencyINR(bucketSum('unknown'))}</td>
            <td className="is-num tabular-nums is-danger-text">
              <strong>{formatCurrencyINR(summary.totalOverdue)}</strong>
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default OutstandingStatementTable;
