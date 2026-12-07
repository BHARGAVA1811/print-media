import { ArrowLeft, Download, Play, Printer, RotateCcw } from 'lucide-react';
import Button from './Button';
import './ClientBillReportFilters.css';

export function ClientBillReportFilters({
  title,
  subtitle = '',
  docPage = '',
  onRun,
  onReset,
  onBack,
  onPrintReport,
  onExportCsv,
  loading = false,
  hasRows = false,
  extraActions = null,
  children,
}) {
  return (
    <section className="ui-cb-rep-filters">
      <div className="ui-cb-rep-filters__top">
        <div>
          <div className="ui-cb-rep-filters__title-row">
            <h1>{title}</h1>
            {docPage ? <span className="ui-cb-rep-filters__doc">{docPage}</span> : null}
          </div>
          {subtitle ? <p className="ui-cb-rep-filters__sub">{subtitle}</p> : null}
        </div>

        <div className="ui-cb-rep-filters__top-btns">
          {extraActions}
          {onPrintReport ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Printer}
              disabled={!hasRows}
              onClick={onPrintReport}
            >
              Print Report
            </Button>
          ) : null}
          {onExportCsv ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Download}
              disabled={!hasRows}
              onClick={onExportCsv}
            >
              Export CSV
            </Button>
          ) : null}
          {onBack ? (
            <Button type="button" variant="outline" size="sm" icon={ArrowLeft} onClick={onBack}>
              Back
            </Button>
          ) : null}
        </div>
      </div>

      <div className="ui-cb-rep-filters__grid">{children}</div>

      <div className="ui-cb-rep-filters__bar">
        <Button type="button" variant="outline" size="sm" icon={RotateCcw} onClick={onReset}>
          Reset Filters
        </Button>
        <Button type="button" variant="primary" size="sm" icon={Play} loading={loading} onClick={onRun}>
          Run
        </Button>
      </div>
    </section>
  );
}

export default ClientBillReportFilters;
