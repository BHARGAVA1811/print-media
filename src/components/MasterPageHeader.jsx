import { Download, Plus, RefreshCw } from 'lucide-react';
import Button from './Button';
import './MasterPageHeader.css';

export function MasterPageHeader({
  title,
  description = '',
  docRef = '',
  addLabel = 'Add New',
  onAddNew,
  onRefresh,
  onExportCsv,
  loading = false,
  exportDisabled = false,
  extraActions = null,
  summaryCards = null,
}) {
  return (
    <header className="ui-master-header">
      <div className="ui-master-header__top">
        <div>
          <div className="ui-master-header__title-row">
            <h1 className="ui-master-header__title">{title}</h1>
            {docRef && <span className="ui-master-header__doc">{docRef}</span>}
          </div>
          {description && <p className="ui-master-header__desc">{description}</p>}
        </div>

        <div className="ui-master-header__actions">
          {extraActions}
          {onRefresh && (
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              loading={loading}
              onClick={onRefresh}
            >
              Refresh
            </Button>
          )}
          {onExportCsv && (
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              disabled={exportDisabled}
              onClick={onExportCsv}
            >
              Export CSV
            </Button>
          )}
          {onAddNew && (
            <Button variant="primary" size="sm" icon={Plus} onClick={onAddNew}>
              {addLabel}
            </Button>
          )}
        </div>
      </div>

      {summaryCards && <div className="ui-master-header__summary">{summaryCards}</div>}
    </header>
  );
}

export default MasterPageHeader;
