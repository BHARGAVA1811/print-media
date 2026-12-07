import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import Card from './Card';
import './PendingTasks.css';

export function PendingTasks({ tasks = [], loading = false }) {
  return (
    <Card
      title="Pending Tasks"
      subtitle="Operational action items (demonstration eligibility rules)"
      className="ui-pending-tasks"
    >
      {loading ? (
        <div className="ui-pending-tasks__loading">Loading pending tasks...</div>
      ) : (
        <ul className="ui-pending-tasks__list">
          {tasks.map((task) => {
            const hasPending = task.count > 0;
            return (
              <li key={task.id}>
                <Link to={task.to} className="ui-pending-tasks__item">
                  <span
                    className={`ui-pending-tasks__icon ui-pending-tasks__icon--${
                      hasPending ? task.tone : 'success'
                    }`}
                  >
                    {hasPending ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                  </span>
                  <div className="ui-pending-tasks__text">
                    <strong>{task.label}</strong>
                    <span>{task.rule}</span>
                  </div>
                  <span
                    className={`ui-pending-tasks__count tabular-nums ui-pending-tasks__count--${
                      hasPending ? task.tone : 'success'
                    }`}
                  >
                    {task.count}
                  </span>
                  <ChevronRight size={15} className="ui-pending-tasks__chevron" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default PendingTasks;
