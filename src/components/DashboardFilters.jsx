import { CalendarRange, MapPin } from 'lucide-react';
import { DATE_RANGE_OPTIONS } from '../utils/financialUtils';
import DatePicker from './DatePicker';
import './DashboardFilters.css';

export function DashboardFilters({
  datePreset = 'this_fy',
  customStart = '',
  customEnd = '',
  customError = '',
  activeBranch = '',
  selectedFY = null,
  onPresetChange,
  onCustomStartChange,
  onCustomEndChange,
}) {
  return (
    <section className="pm-card ui-dash-filters" aria-label="Dashboard Date Filters">
      <div className="ui-dash-filters__row">
        <div className="ui-dash-filters__context">
          <span className="ui-dash-filters__badge">
            <MapPin size={13} />
            Branch: <strong>{activeBranch}</strong>
          </span>
          <span className="ui-dash-filters__badge">
            <CalendarRange size={13} />
            FY: <strong>{selectedFY?.label || '01 Apr 2026 – 31 Mar 2027'}</strong>
          </span>
        </div>

        <div className="ui-dash-filters__controls">
          <label className="ui-dash-filters__select-wrap">
            <span className="ui-dash-filters__label">Date Range</span>
            <select
              className="ui-dash-filters__select"
              value={datePreset}
              onChange={(e) => onPresetChange?.(e.target.value)}
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {datePreset === 'custom' && (
            <div className="ui-dash-filters__custom">
              <DatePicker
                label="From Date"
                value={customStart}
                onChange={(e) => onCustomStartChange?.(e.target.value)}
                helperText=""
              />
              <DatePicker
                label="To Date"
                value={customEnd}
                onChange={(e) => onCustomEndChange?.(e.target.value)}
                helperText=""
              />
            </div>
          )}
        </div>
      </div>

      {customError && (
        <p className="ui-dash-filters__error" role="alert">
          {customError}
        </p>
      )}
    </section>
  );
}

export default DashboardFilters;
