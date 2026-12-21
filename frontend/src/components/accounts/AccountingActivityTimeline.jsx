import './AccountingActivityTimeline.css';

export function AccountingActivityTimeline({ items = [] }) {
  if (!items.length) {
    return (
      <div className="ui-acc-timeline-empty">
        No accounting audit events recorded yet.
      </div>
    );
  }

  return (
    <ol className="ui-acc-timeline">
      {items.map((item) => (
        <li key={item.id} className="ui-acc-timeline__item">
          <div className="ui-acc-timeline__marker" aria-hidden="true" />
          <div className="ui-acc-timeline__top">
            <strong>{item.action}</strong>
            <span>{String(item.performedAt || '').slice(0, 10)}</span>
          </div>
          <div className="ui-acc-timeline__actor">By {item.performedBy || 'admin'}</div>
          {item.remarks && <p className="ui-acc-timeline__remarks">{item.remarks}</p>}
        </li>
      ))}
    </ol>
  );
}

export default AccountingActivityTimeline;
