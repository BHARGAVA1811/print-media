import { Download, Eye, MessageSquarePlus, Printer, Receipt } from 'lucide-react';
import RecoveryStatusBadge from './RecoveryStatusBadge';
import EmptyState from './EmptyState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './OutstandingInvoicesTable.css';

export function OutstandingInvoicesTable({
  invoices = [],
  emptyTitle = 'No invoices to display',
  emptyDescription = 'No matching client invoices exist under this filter.',
  onViewInvoice,
  onPrintInvoice,
  onDownloadInvoice,
  onViewAllocations,
  onAddFollowUp,
}) {
  if (!invoices || invoices.length === 0) {
    return (
      <div className="ui-rec-inv-table__empty">
        <EmptyState icon={Receipt} title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="ui-rec-inv-table__wrap">
      <table className="ui-rec-inv-table">
        <thead>
          <tr>
            <th>Invoice Number</th>
            <th>Invoice Date</th>
            <th>Due Date</th>
            <th>Media</th>
            <th className="is-num">Invoice Amount</th>
            <th className="is-num">Received Amount</th>
            <th className="is-num">Credit Adj.</th>
            <th className="is-num">Outstanding Balance</th>
            <th className="is-num">Overdue Days</th>
            <th>Payment Status</th>
            <th className="is-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id}>
              <td>
                <button
                  type="button"
                  className="ui-rec-inv-table__link"
                  onClick={() => onViewInvoice?.(inv)}
                >
                  {inv.billNumber}
                </button>
                {inv.isPriorFY ? <span className="ui-rec-inv-table__fy-pill">Prior FY</span> : null}
              </td>
              <td>{formatDateDDMMYYYY(inv.billDate)}</td>
              <td>{inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available'}</td>
              <td>{inv.mediaType}</td>
              <td className="is-num tabular-nums">{formatCurrencyINR(inv.invoiceAmount)}</td>
              <td className="is-num tabular-nums">{formatCurrencyINR(inv.receivedAmount)}</td>
              <td className="is-num tabular-nums">{formatCurrencyINR(inv.creditAdjustments)}</td>
              <td className="is-num tabular-nums">
                <strong>{formatCurrencyINR(inv.outstandingAmount)}</strong>
              </td>
              <td className="is-num tabular-nums">
                {inv.dueDate ? (inv.isOverdue ? `${inv.overdueDays} d` : '—') : 'No Due Date'}
              </td>
              <td>
                <RecoveryStatusBadge
                  status={inv.paymentStatus}
                  isOverdue={inv.isOverdue}
                  overdueDays={inv.overdueDays}
                />
              </td>
              <td className="is-actions">
                <div className="ui-rec-inv-table__acts">
                  <button
                    type="button"
                    className="ui-rec-inv-table__ibtn"
                    title="View Invoice"
                    onClick={() => onViewInvoice?.(inv)}
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    type="button"
                    className="ui-rec-inv-table__ibtn"
                    title="Print Invoice"
                    onClick={() => onPrintInvoice?.(inv)}
                  >
                    <Printer size={14} />
                  </button>
                  <button
                    type="button"
                    className="ui-rec-inv-table__ibtn"
                    title="Download Invoice PDF"
                    onClick={() => onDownloadInvoice?.(inv)}
                  >
                    <Download size={14} />
                  </button>
                  <button
                    type="button"
                    className="ui-rec-inv-table__ibtn"
                    title="View Receipt Allocations"
                    onClick={() => onViewAllocations?.(inv)}
                  >
                    <Receipt size={14} />
                  </button>
                  {inv.outstandingAmount > 0 ? (
                    <button
                      type="button"
                      className="ui-rec-inv-table__ibtn"
                      title="Add Collection Follow-up"
                      onClick={() => onAddFollowUp?.(inv)}
                    >
                      <MessageSquarePlus size={14} />
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default OutstandingInvoicesTable;
