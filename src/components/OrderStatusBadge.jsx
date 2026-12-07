import './OrderStatusBadge.css';

const STATUS_CLASS_MAP = {
  Draft: 'is-draft',
  Confirmed: 'is-confirmed',
  'Partially Released': 'is-partial',
  Released: 'is-released',
  Cancelled: 'is-cancelled',
};

export function OrderStatusBadge({ status = 'Draft' }) {
  const toneClass = STATUS_CLASS_MAP[status] || 'is-draft';
  return <span className={`ui-order-status ${toneClass}`}>{status}</span>;
}

export default OrderStatusBadge;
