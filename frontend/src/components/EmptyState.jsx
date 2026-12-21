import { Inbox } from 'lucide-react';
import './EmptyState.css';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'Adjust your filters or create a new entry to get started.',
  action = null,
  className = '',
}) {
  return (
    <div className={`ui-empty ${className}`}>
      <div className="ui-empty__icon-wrap">
        <Icon size={26} />
      </div>
      <h3 className="ui-empty__title">{title}</h3>
      {description && <p className="ui-empty__desc">{description}</p>}
      {action && <div className="ui-empty__action">{action}</div>}
    </div>
  );
}

export default EmptyState;
