import './VoucherStatusBadge.css';

const TONE_MAP = {
  posted: 'success',
  matched: 'success',
  active: 'success',
  draft: 'warning',
  pending: 'warning',
  unmatched: 'warning',
  cancelled: 'danger',
  canceled: 'danger',
  reversed: 'danger',
};

export function VoucherStatusBadge({ status = 'Draft', tone = null, className = '' }) {
  const key = String(status || 'Draft').toLowerCase().replace(/[^a-z]/g, '');
  const resolved = tone || TONE_MAP[key] || 'neutral';

  return (
    <span className={`ui-acc-status ui-acc-status--${resolved} ${className}`.trim()}>
      <span className="ui-acc-status__dot" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export default VoucherStatusBadge;
