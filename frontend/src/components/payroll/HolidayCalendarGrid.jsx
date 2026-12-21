import { Calendar, Edit3 } from 'lucide-react';
import Button from '../Button';
import { PayrollStatusBadge } from './PayrollStatusBadge';
import './HolidayCalendarGrid.css';

export function HolidayCalendarGrid({
  holidays = [],
  branches = [],
  onEdit,
  onToggleActive,
}) {
  const branchMap = Object.fromEntries(branches.map((b) => [b.id, b.name]));

  if (!holidays.length) {
    return (
      <div className="ui-pay-holiday-empty">
        No holidays configured for the selected filters.
      </div>
    );
  }

  return (
    <div className="ui-pay-holiday-grid">
      {holidays.map((holiday) => {
        const appBranches = holiday.applicableBranches || ['ALL'];
        const scopeLabel = appBranches.includes('ALL')
          ? 'All Branches'
          : appBranches.map((id) => branchMap[id] || id).join(', ');
        const isActive = holiday.status !== 'Inactive';
        const isOpt = holiday.holidayType === 'Optional Holiday';

        return (
          <div key={holiday.id} className="ui-pay-holiday-card">
            <div className="ui-pay-holiday-card__top">
              <span className="ui-pay-holiday-card__date">
                <Calendar size={14} />
                {holiday.date}
              </span>
              <PayrollStatusBadge
                status={holiday.holidayType}
                tone={isOpt ? 'warning' : 'info'}
              />
            </div>
            <h4 className="ui-pay-holiday-card__name">{holiday.name}</h4>
            <p className="ui-pay-holiday-card__scope">
              Scope: {scopeLabel}
              {isOpt ? ' • Optional Holiday Quota' : ''}
            </p>
            <div className="ui-pay-holiday-card__footer">
              <PayrollStatusBadge status={isActive ? 'Active' : 'Inactive'} />
              <div className="ui-pay-holiday-card__actions">
                {onEdit && (
                  <Button size="sm" variant="ghost" icon={Edit3} onClick={() => onEdit(holiday)}>
                    Edit
                  </Button>
                )}
                {onToggleActive && (
                  <Button size="sm" variant="outline" onClick={() => onToggleActive(holiday)}>
                    {isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default HolidayCalendarGrid;
