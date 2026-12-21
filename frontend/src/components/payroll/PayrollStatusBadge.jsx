import './PayrollStatusBadge.css';

const STATUS_TONES = {
  active: 'success',
  approved: 'success',
  finalized: 'success',
  published: 'info',
  pendingapproval: 'warning',
  pending: 'warning',
  returned: 'warning',
  onnotice: 'warning',
  draft: 'neutral',
  inactive: 'neutral',
  withdrawn: 'neutral',
  resigned: 'neutral',
  cancelled: 'danger',
  canceled: 'danger',
  rejected: 'danger',
  negative: 'danger',
};

export function PayrollStatusBadge({ status = 'Pending', tone = null, className = '' }) {
  const key = String(status || 'Pending').toLowerCase().replace(/[^a-z]/g, '');
  const resolved = tone || STATUS_TONES[key] || 'neutral';

  return (
    <span className={`ui-pay-status ui-pay-status--${resolved} ${className}`.trim()}>
      <span className="ui-pay-status__dot" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export default PayrollStatusBadge;
