import { Building2, CalendarRange, MapPin, RotateCcw, RotateCw } from 'lucide-react';
import { getFinancialYearStatus } from '../models/financialYearModel';
import Button from './Button';
import DatePicker from './DatePicker';
import './DashboardFilters.css';

export function DashboardFilters({
  companyId = '',
  branchId = '',
  financialYearId = '',
  datePreset = 'this_fy',
  customStart = '',
  customEnd = '',
  customError = '',
  activeBranch = '',
  selectedFY = null,
  fallbackFinancialYears = [],
  filterOptions = null,
  filtersLoading = false,
  filtersError = '',
  canReset = false,
  onCompanyChange,
  onBranchChange,
  onFinancialYearChange,
  onPresetChange,
  onCustomStartChange,
  onCustomEndChange,
  onReset,
  onRetryFilters,
}) {
  const companies = Array.isArray(filterOptions?.companies) ? filterOptions.companies : [];
  const branches = Array.isArray(filterOptions?.branches) ? filterOptions.branches : [];
  const financialYears =
    Array.isArray(filterOptions?.financialYears) && filterOptions.financialYears.length > 0
      ? filterOptions.financialYears
      : Array.isArray(fallbackFinancialYears)
        ? fallbackFinancialYears
        : [];
  const dateRangePresets = Array.isArray(filterOptions?.dateRangePresets)
    ? filterOptions.dateRangePresets
    : [];

  const matchedBranch = branches.find((b) => b.id === branchId);
  const matchedFY = financialYears.find((f) => f.id === financialYearId);
  const branchDisplay = matchedBranch?.name || activeBranch || 'All Branches';
  const fyDisplay = matchedFY?.label || selectedFY?.label || financialYearId || '—';

  return (
    <section className="pm-card ui-dash-filters" aria-label="Dashboard Filters">
      <div className="ui-dash-filters__row">
        <div className="ui-dash-filters__context">
          {companies.length > 1 ? (
            <label className="ui-dash-filters__select-wrap">
              <span className="ui-dash-filters__label">
                <Building2 size={12} /> Company
              </span>
              <select
                className="ui-dash-filters__select ui-dash-filters__select--compact"
                value={companyId}
                disabled={filtersLoading}
                onChange={(e) => onCompanyChange?.(e.target.value)}
              >
                <option value="">All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortName || c.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {branches.length > 0 ? (
            <label className="ui-dash-filters__select-wrap">
              <span className="ui-dash-filters__label">
                <MapPin size={12} /> Branch
              </span>
              <select
                className="ui-dash-filters__select ui-dash-filters__select--compact"
                value={branchId}
                disabled={filtersLoading}
                onChange={(e) => onBranchChange?.(e.target.value)}
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="ui-dash-filters__badge">
              <MapPin size={13} />
              Branch: <strong>{branchDisplay}</strong>
            </span>
          )}

          {financialYears.length > 0 ? (
            <label className="ui-dash-filters__select-wrap">
              <span className="ui-dash-filters__label">
                <CalendarRange size={12} /> Financial Year
              </span>
              <select
                className="ui-dash-filters__select ui-dash-filters__select--compact"
                value={financialYearId}
                disabled={filtersLoading}
                onChange={(e) => onFinancialYearChange?.(e.target.value)}
              >
                {financialYears.map((fy) => {
                  const status = getFinancialYearStatus(fy);
                  const suffix =
                    status === 'Closed' || status === 'Inactive' ? ` · ${status}` : '';
                  return (
                    <option key={fy.id} value={fy.id}>
                      {fy.label || fy.yearRange || fy.id}{suffix}
                    </option>
                  );
                })}
              </select>
            </label>
          ) : (
            <span className="ui-dash-filters__badge">
              <CalendarRange size={13} />
              FY: <strong>{fyDisplay}</strong>
            </span>
          )}
        </div>

        <div className="ui-dash-filters__controls">
          <label className="ui-dash-filters__select-wrap">
            <span className="ui-dash-filters__label">Date Range</span>
            <select
              className="ui-dash-filters__select"
              value={datePreset}
              disabled={filtersLoading || dateRangePresets.length === 0}
              onChange={(e) => onPresetChange?.(e.target.value)}
            >
              {dateRangePresets.length === 0 ? (
                <option value={datePreset}>
                  {filtersLoading ? 'Loading ranges...' : 'No options available'}
                </option>
              ) : (
                dateRangePresets.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))
              )}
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

          {canReset && (
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={onReset}
              className="ui-dash-filters__reset"
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {filtersError && (
        <div className="ui-dash-filters__api-error" role="alert">
          <span>Unable to load filter options: {filtersError}</span>
          {onRetryFilters && (
            <Button variant="outline" size="sm" icon={RotateCw} onClick={onRetryFilters}>
              Retry
            </Button>
          )}
        </div>
      )}

      {customError && (
        <p className="ui-dash-filters__error" role="alert">
          {customError}
        </p>
      )}
    </section>
  );
}

export default DashboardFilters;
