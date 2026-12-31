import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye } from 'lucide-react';
import Button from './Button';
import Card from './Card';
import DataTable from './DataTable';
import StatusBadge from './StatusBadge';
import DashboardErrorState from './DashboardErrorState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatShortINR } from '../utils/financialUtils';
import './RecentReleaseOrders.css';

export function RecentReleaseOrders({
  orders = [],
  mediaFilter = undefined,
  onMediaFilterChange = null,
  loading = false,
  error = '',
  onRetry,
}) {
  const [internalFilter, setInternalFilter] = useState('All');
  const navigate = useNavigate();

  const activeFilter = mediaFilter !== undefined ? mediaFilter : internalFilter;

  const handleFilterClick = (type) => {
    if (onMediaFilterChange) {
      onMediaFilterChange(type);
    } else {
      setInternalFilter(type);
    }
  };

  const filtered = useMemo(() => {
    const safeOrders = Array.isArray(orders) ? orders : [];
    if (onMediaFilterChange || activeFilter === 'All') return safeOrders;
    return safeOrders.filter((ro) => ro.mediaType === activeFilter);
  }, [orders, activeFilter, onMediaFilterChange]);

  const handleViewRo = (ro) => {
    const basePath =
      ro.mediaType === 'Electronic'
        ? '/billing/release-orders/electronic'
        : '/billing/release-orders/print';
    if (ro.id) {
      navigate(`${basePath}/${encodeURIComponent(ro.id)}`);
    } else {
      navigate(basePath);
    }
  };

  const columns = [
    { key: 'roNumber', header: 'RO Number', sortable: true },
    {
      key: 'transactionDate',
      header: 'RO Date',
      sortable: true,
      render: (v) => (v ? formatDateDDMMYYYY(v) : '—'),
    },
    { key: 'clientName', header: 'Client Name', sortable: true },
    { key: 'mediaType', header: 'Media Type', sortable: true },
    { key: 'publicationOrChannel', header: 'Publisher / Channel', sortable: true },
    {
      key: 'scheduleDate',
      header: 'Publication / Telecast Date',
      sortable: true,
      render: (v, row) => {
        if (!v) return '—';
        const formatted = formatDateDDMMYYYY(v);
        return row.telecastTime ? `${formatted} (${row.telecastTime})` : formatted;
      },
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      numeric: true,
      sortable: true,
      render: (v) => formatShortINR(v),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v || 'Pending'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (_, row) => (
        <Button
          variant="ghost"
          size="sm"
          icon={Eye}
          onClick={(e) => {
            e.stopPropagation();
            handleViewRo(row);
          }}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <Card
      title="Recent Release Orders"
      subtitle="Latest Print & Electronic Release Orders in selected scope"
      padding="none"
      headerActions={
        <div className="ui-recent-ro__header-controls">
          <div className="ui-recent-ro__tabs" role="tablist" aria-label="Filter ROs by Media">
            {['All', 'Print', 'Electronic'].map((type) => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={activeFilter === type}
                className={`ui-recent-ro__tab ${
                  activeFilter === type ? 'ui-recent-ro__tab--active' : ''
                }`}
                onClick={() => handleFilterClick(type)}
              >
                {type}
              </button>
            ))}
          </div>
          <Link to="/billing/release-orders">
            <Button variant="outline" size="sm" icon={ArrowRight} iconPosition="right">
              View All Release Orders
            </Button>
          </Link>
        </div>
      }
      className="ui-recent-ro"
    >
      {loading ? (
        <div className="ui-recent-ro__loading">Loading release orders...</div>
      ) : error ? (
        <div style={{ padding: 'var(--space-4)' }}>
          <DashboardErrorState
            title="Unable to load recent release orders"
            message={error}
            onRetry={onRetry}
          />
        </div>
      ) : (
        <div className="ui-recent-ro__table-wrap">
          <DataTable
            columns={columns}
            data={filtered}
            rowKey="id"
            compact
            emptyTitle="No release orders in selected range"
            emptyDescription="Switch date range, branch, or company to inspect other Release Orders."
          />
        </div>
      )}
    </Card>
  );
}

export default RecentReleaseOrders;
