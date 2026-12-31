import { Building2, RefreshCw } from 'lucide-react';
import Button from './Button';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import './DashboardHeader.css';

function formatLastUpdated(isoValue) {
  if (!isoValue) return '—';
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function DashboardHeader({
  userName = 'Administrator',
  company = null,
  range = null,
  lastUpdated = '',
  loading = false,
  onRefresh,
}) {
  const formattedTime = formatLastUpdated(lastUpdated);
  const rangeLabel =
    range?.startDate && range?.endDate
      ? `${formatDateDDMMYYYY(range.startDate)} – ${formatDateDDMMYYYY(range.endDate)}`
      : '';

  return (
    <header className="ui-dash-header">
      <div className="ui-dash-header__left">
        <div className="ui-dash-header__title-row">
          <h1 className="ui-dash-header__title">Executive Dashboard</h1>
          {company?.name && (
            <span className="ui-dash-header__company-pill">
              <Building2 size={13} />
              <span>{company.shortName || company.name}</span>
              {company.code && <span className="ui-dash-header__code">{company.code}</span>}
            </span>
          )}
        </div>
        <p className="ui-dash-header__welcome">
          Welcome back, <strong>{userName}</strong>
          {rangeLabel && (
            <span className="ui-dash-header__range">
              {' '}
              &middot; Showing <strong className="tabular-nums">{rangeLabel}</strong>
            </span>
          )}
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
