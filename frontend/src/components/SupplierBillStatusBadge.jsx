import './SupplierBillStatusBadge.css';

const TONE_MAP = {
  Draft: 'neutral',
  Recorded: 'info',
  Cancelled: 'danger',
  Unpaid: 'warning',
  'Partially Paid': 'info',
  Paid: 'success',
  Overdue: 'danger',
  'Not Billed': 'neutral',
  'Partially Billed': 'info',
  'Fully Billed': 'success',
  Billed: 'success',
};

export function SupplierBillStatusBadge({ status, isOverdue = false, overdueDays = 0 }) {
  const safe = status || 'Draft';
  const tone = TONE_MAP[safe] || 'neutral';

  return (
    <span className="ui-sb-badge-group">
      <span className={`ui-sb-badge is-${tone}`}>{safe}</span>
      {isOverdue && safe !== 'Paid' && safe !== 'Cancelled' ? (
        <span className="ui-sb-badge is-danger">
          Overdue{overdueDays > 0 ? ` (${overdueDays}d)` : ''}
        </span>
      ) : null}
    </span>
  );
}

export default SupplierBillStatusBadge;
