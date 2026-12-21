import { ArrowLeft, Download, Play, Printer, RotateCw } from 'lucide-react';
import Button from './Button';
import { useCompany } from '../hooks/useCompany';
import { getBranchOperationalKey } from '../models/branchModel';
import './ROReportFilters.css';

const DATE_PRESETS = [
  { value: 'this_fy', label: 'This Financial Year' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

export function ROReportFilters({
  title,
  description: _description,
  docRef = 'Doc p.6–8',
  dateBasisLabel = 'Publish Date',
  branchId = 'ALL',
  onBranchChange,
  datePreset = 'this_fy',
  onDatePresetChange,
  customStart = '',
  customEnd = '',
  onCustomStartChange,
  onCustomEndChange,
  onRun,
  onRefresh,
  onExportCsv,
  onPrint,
  onBack,
  loading = false,
  exportDisabled = false,
  extraFilters = null,
}) {
  const { companyBranches } = useCompany();
  return (
    <section className="ui-ro-report-filters">
      <header className="ui-ro-report-filters__top no-print">
        <div>
          <div className="ui-ro-report-filters__title-row">
            <h1>{title}</h1>
            <span className="ui-ro-report-filters__doc">{docRef}</span>
            <span className="ui-ro-report-filters__basis">Date Basis: {dateBasisLabel}</span>
          </div>
        </div>

        <div className="ui-ro-report-filters__actions">
          {onBack && (
            <Button type="button" variant="outline" size="sm" icon={ArrowLeft} onClick={onBack}>
              Back
            </Button>
          )}
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={RotateCw}
              loading={loading}
              onClick={onRefresh}
            >
              Refresh
            </Button>
          )}
          {onExportCsv && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Download}
              disabled={exportDisabled}
              onClick={onExportCsv}
            >
              Export CSV
            </Button>
          )}
          {onPrint && (
            <Button type="button" variant="outline" size="sm" icon={Printer} onClick={onPrint}>
              Print Report
            </Button>
          )}
          {onRun && (
            <Button type="button" variant="primary" size="sm" icon={Play} loading={loading} onClick={onRun}>
              Run Report
            </Button>
          )}
        </div>
      </header>

      <div className="ui-ro-report-filters__grid no-print">
        <label className="ui-ro-report-filters__field">
          <span>Branch</span>
          <select value={branchId} onChange={(e) => onBranchChange?.(e.target.value)}>
            <option value="ALL">-- All Authorized Branches --</option>
            {companyBranches.map((b) => {
              const val = getBranchOperationalKey(b);
              return (
                <option key={b.id || b.code} value={val}>
                  {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                </option>
              );
            })}
          </select>
        </label>

        <label className="ui-ro-report-filters__field">
          <span>Date Range ({dateBasisLabel})</span>
          <select value={datePreset} onChange={(e) => onDatePresetChange?.(e.target.value)}>
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        {datePreset === 'custom' ? (
          <>
            <label className="ui-ro-report-filters__field">
              <span>From Date</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => onCustomStartChange?.(e.target.value)}
              />
            </label>
            <label className="ui-ro-report-filters__field">
              <span>To Date</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => onCustomEndChange?.(e.target.value)}
              />
            </label>
          </>
        ) : null}

        {extraFilters}
      </div>
    </section>
  );
}

export default ROReportFilters;
