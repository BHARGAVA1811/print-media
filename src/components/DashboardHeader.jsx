import { Building2, RefreshCw } from 'lucide-react';
import Button from './Button';
import './DashboardHeader.css';

export function DashboardHeader({
  userName = 'Administrator',
  company = null,
  lastUpdated = '',
  loading = false,
  onRefresh,
}) {
  const formattedTime = lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

  return (
    <header className="ui-dash-header">
      <div className="ui-dash-header__left">
        <div className="ui-dash-header__title-row">
          <h1 className="ui-dash-header__title">Executive Dashboard</h1>
        </div>
        <p className="ui-dash-header__welcome">
          Welcome back, <strong>{userName}</strong>  
        </p>
      </div>

      <div className="ui-dash-header__right">
        <span className="ui-dash-header__updated">
          Last updated: <strong className="tabular-nums">{formattedTime}</strong>
        </span>
        <Button
          variant="outline"
          size="sm"
          icon={RefreshCw}
          loading={loading}
          onClick={onRefresh}
        >
          Refresh
        </Button>
      </div>
    </header>
  );
}

export default DashboardHeader;
