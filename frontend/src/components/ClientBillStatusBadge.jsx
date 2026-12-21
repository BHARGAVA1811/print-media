import './ClientBillStatusBadge.css';

const TONE_MAP = {
  Draft: 'neutral',
  Issued: 'info',
  Cancelled: 'danger',
  Unpaid: 'warning',
  'Partially Paid': 'info',
  Paid: 'success',
  Overdue: 'danger',
  'Not Billed': 'neutral',
  'Partially Billed': 'info',
  'Billed to Client': 'success',
};

export function ClientBillStatusBadge({ status, isOverdue = false, overdueDays = 0 }) {
  const safe = status || 'Draft';
  const tone = TONE_MAP[safe] || 'neutral';

  return (
    <span className="ui-cb-badge-group">
      <span className={`ui-cb-badge is-${tone}`}>{safe}</span>
      {isOverdue && safe !== 'Paid' && safe !== 'Cancelled' ? (
        <span className="ui-cb-badge is-danger">
          Overdue{overdueDays > 0 ? ` (${overdueDays}d)` : ''}
        </span>
      ) : null}
    </span>
  );
}

export default ClientBillStatusBadge;
