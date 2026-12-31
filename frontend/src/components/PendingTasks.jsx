import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ChevronRight, ClipboardList } from 'lucide-react';
import Card from './Card';
import EmptyState from './EmptyState';
import DashboardErrorState from './DashboardErrorState';
import './PendingTasks.css';

export function PendingTasks({
  tasks = [],
  loading = false,
  error = '',
  onRetry,
}) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  return (
    <Card
      title="Pending Tasks"
      subtitle="Operational action items across billing, recovery, and payroll"
      className="ui-pending-tasks"
    >
      {loading ? (
        <div className="ui-pending-tasks__loading">Loading pending tasks...</div>
      ) : error ? (
        <DashboardErrorState
          title="Unable to load pending tasks"
          message={error}
          onRetry={onRetry}
        />
      ) : safeTasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No pending tasks"
          description="There are no operational action items for the selected scope."
        />
      ) : (
        <ul className="ui-pending-tasks__list">
          {safeTasks.map((task) => {
            const count = Number(task.count || 0);
            const hasPending = count > 0;
            const tone = hasPending ? task.tone || 'warning' : 'success';
            const content = (
              <>
                <span className={`ui-pending-tasks__icon ui-pending-tasks__icon--${tone}`}>
                  {hasPending ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                </span>
                <div className="ui-pending-tasks__text">
                  <strong>{task.label}</strong>
                  {task.rule && <span>{task.rule}</span>}
                </div>
                <span className={`ui-pending-tasks__count tabular-nums ui-pending-tasks__count--${tone}`}>
                  {count}
                </span>
                {task.to && <ChevronRight size={15} className="ui-pending-tasks__chevron" />}
              </>
            );
            return (
              <li key={task.id}>
                {task.to ? (
                  <Link to={task.to} className="ui-pending-tasks__item">
                    {content}
                  </Link>
                ) : (
                  <div className="ui-pending-tasks__item">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default PendingTasks;
