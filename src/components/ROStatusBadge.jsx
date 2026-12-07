import './ROStatusBadge.css';

const TONE_MAP = {
  Draft: 'is-muted',
  Issued: 'is-info',
  Pending: 'is-warn',
  Published: 'is-success',
  Telecast: 'is-success',
  'Not Telecast': 'is-purple',
  Cancelled: 'is-danger',
  'Not Billed': 'is-muted',
  'Partially Billed': 'is-warn',
  'Billed to Client': 'is-success',
  ORDER_FORM: 'is-info',
  DIRECT: 'is-amber',
};

const LABEL_MAP = {
  ORDER_FORM: 'From Order Form',
  DIRECT: 'Direct RO',
};

export function ROStatusBadge({ status = 'Draft', title = '' }) {
  const tone = TONE_MAP[status] || 'is-muted';
  const label = LABEL_MAP[status] || status;
  return (
    <span className={`ui-ro-badge ${tone}`} title={title || label}>
      {label}
    </span>
  );
}

export default ROStatusBadge;
