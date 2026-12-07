import './LeaveActivityTimeline.css';

export function LeaveActivityTimeline({ items = [] }) {
  if (!items.length) {
    return (
      <div className="ui-pay-timeline-empty">
        No approval actions recorded yet.
      </div>
    );
  }

  return (
    <ol className="ui-pay-timeline">
      {items.map((item) => (
        <li key={item.id} className="ui-pay-timeline__item">
          <div className="ui-pay-timeline__marker" aria-hidden="true" />
          <div className="ui-pay-timeline__content">
            <div className="ui-pay-timeline__top">
              <strong>{item.action}</strong>
              <span>{item.actionDate || item.createdAt?.slice(0, 10)}</span>
            </div>
            <div className="ui-pay-timeline__actor">
              By {item.actorName || 'System'}
            </div>
            {item.remarks && <p className="ui-pay-timeline__remarks">{item.remarks}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default LeaveActivityTimeline;
