import './StatusBadge.css';

const TONE_MAP = {
  published: 'success',
  approved: 'success',
  paid: 'success',
  active: 'success',
  implemented: 'success',
  telecast: 'info',
  billtoclient: 'info',
  billed: 'info',
  scaffolded: 'info',
  pending: 'warning',
  notdecided: 'warning',
  nottelecast: 'warning',
  partiallypaid: 'warning',
  draft: 'neutral',
  unpaid: 'danger',
  canceled: 'danger',
  cancelled: 'danger',
  rejected: 'danger',
  overdue: 'danger',
  clarification: 'warning',
};

export function StatusBadge({ status = 'Pending', tone = null, className = '' }) {
  const key = String(status).toLowerCase().replace(/[^a-z]/g, '');
  const resolvedTone = tone || TONE_MAP[key] || 'neutral';

  return (
    <span className={`ui-badge ui-badge--${resolvedTone} ${className}`}>
      <span className="ui-badge__dot" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export default StatusBadge;
