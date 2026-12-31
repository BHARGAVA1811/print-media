import { AlertTriangle, RotateCw } from 'lucide-react';
import Button from './Button';
import './DashboardErrorState.css';

export function DashboardErrorState({
  title = 'Unable to load section data',
  message = 'Please try again.',
  onRetry,
  retrying = false,
}) {
  return (
    <div className="ui-dash-error" role="alert">
      <div className="ui-dash-error__icon-wrap">
        <AlertTriangle size={22} />
      </div>
      <h3 className="ui-dash-error__title">{title}</h3>
      {message && <p className="ui-dash-error__desc">{message}</p>}
      {onRetry && (
        <div className="ui-dash-error__action">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            loading={retrying}
            onClick={onRetry}
          >
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}

export default DashboardErrorState;
