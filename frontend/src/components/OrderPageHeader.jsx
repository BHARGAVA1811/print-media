import { Download, Plus, RefreshCw } from 'lucide-react';
import Button from './Button';
import { formatCurrencyINR } from '../utils/formatters';
import './OrderPageHeader.css';

export function OrderPageHeader({
  title,
  description: _description,
  docRef = 'Doc p.3',
  createLabel = 'Create Order',
  onCreateNew,
  onRefresh,
  onExportCsv,
  loading = false,
  exportDisabled = false,
  exportLoading = false,
  canCreate = true,
  canExport = true,
  summary = { total: 0, drafts: 0, confirmed: 0, totalBookingValue: 0 },
}) {
  return (
    <header className="ui-order-header">
      <div className="ui-order-header__top">
        <div>
          <div className="ui-order-header__title-row">
            <h1 className="ui-order-header__title">{title}</h1>
            {docRef && <span className="ui-order-header__doc">{docRef}</span>}
          </div>
        </div>

        <div className="ui-order-header__actions">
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
          {onExportCsv && canExport && (
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              loading={exportLoading}
              disabled={exportDisabled || exportLoading}
              onClick={onExportCsv}
            >
              Export CSV
            </Button>
          )}
          {onCreateNew && canCreate && (
            <Button variant="primary" size="sm" icon={Plus} onClick={onCreateNew}>
              {createLabel}
            </Button>
          )}
        </div>
      </div>

      <div className="ui-order-header__summary">
        <div className="ui-order-header__stat">
          <span className="ui-order-header__stat-label">Total Orders</span>
          <strong className="ui-order-header__stat-val">{summary.total}</strong>
        </div>
        <div className="ui-order-header__stat">
          <span className="ui-order-header__stat-label">Draft Orders</span>
          <strong className="ui-order-header__stat-val">{summary.drafts}</strong>
        </div>
        <div className="ui-order-header__stat">
          <span className="ui-order-header__stat-label">Confirmed Orders</span>
          <strong className="ui-order-header__stat-val">{summary.confirmed}</strong>
        </div>
        <div className="ui-order-header__stat ui-order-header__stat--booking">
          <span className="ui-order-header__stat-label">
            Total Booking Value (Est. Excl. Tax)
          </span>
          <strong className="ui-order-header__stat-val tabular-nums">
            {formatCurrencyINR(summary.totalBookingValue)}
          </strong>
        </div>
      </div>
    </header>
  );
}

export default OrderPageHeader;
