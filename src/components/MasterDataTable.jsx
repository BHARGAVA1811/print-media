import { AlertTriangle, CheckCircle2, Edit3, Eye, PowerOff, RotateCw, Trash2 } from 'lucide-react';
import Button from './Button';
import DataTable from './DataTable';
import Pagination from './Pagination';
import { usePagination } from '../hooks/usePagination';
import './MasterDataTable.css';

export function MasterDataTable({
  columns = [],
  data = [],
  rowKey = 'id',
  loading = false,
  error = '',
  onRetry,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
  emptyTitle = 'No master records found',
  emptyDescription = 'Add a new record or adjust your search and filter criteria.',
  initialPageSize = 10,
}) {
  const {
    currentPage,
    pageSize,
    totalItems,
    pagedItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(data, initialPageSize);

  const hasActions = Boolean(onView || onEdit || onToggleStatus || onDelete);

  const fullColumns = hasActions
    ? [
        ...columns,
        {
          key: '__actions',
          header: 'Actions',
          align: 'right',
          width: '148px',
          render: (_, row) => {
            const isActive = row.status !== 'Inactive';
            return (
              <div className="ui-master-table__actions" onClick={(e) => e.stopPropagation()}>
                {onView && (
                  <button
                    type="button"
                    className="ui-master-table__icon-btn"
                    title="View"
                    aria-label={`View ${row.name || row.code || 'record'}`}
                    onClick={() => onView(row)}
                  >
                    <Eye size={15} />
                  </button>
                )}
                {onEdit && (
                  <button
                    type="button"
                    className="ui-master-table__icon-btn"
                    title="Edit"
                    aria-label={`Edit ${row.name || row.code || 'record'}`}
                    onClick={() => onEdit(row)}
                  >
                    <Edit3 size={15} />
                  </button>
                )}
                {onToggleStatus && (
                  <button
                    type="button"
                    className={`ui-master-table__icon-btn ${
                      isActive
                        ? 'ui-master-table__icon-btn--warn'
                        : 'ui-master-table__icon-btn--ok'
                    }`}
                    title={isActive ? 'Deactivate' : 'Activate'}
                    aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${
                      row.name || row.code || 'record'
                    }`}
                    onClick={() => onToggleStatus(row)}
                  >
                    {isActive ? <PowerOff size={15} /> : <CheckCircle2 size={15} />}
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    className="ui-master-table__icon-btn ui-master-table__icon-btn--danger"
                    title="Delete"
                    aria-label={`Delete ${row.name || row.code || 'record'}`}
                    onClick={() => onDelete(row)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            );
          },
        },
      ]
    : columns;

  return (
    <div className="pm-card ui-master-table">
      {error && (
        <div className="ui-master-table__error" role="alert">
          <span className="ui-master-table__error-msg">
            <AlertTriangle size={16} />
            {error}
          </span>
          {onRetry && (
            <Button variant="outline" size="sm" icon={RotateCw} onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      )}

      {loading ? (
        <div className="ui-master-table__loading">Loading master records...</div>
      ) : (
        <>
          <div className="ui-master-table__body">
            <DataTable
              columns={fullColumns}
              data={pagedItems}
              rowKey={rowKey}
              emptyTitle={emptyTitle}
              emptyDescription={emptyDescription}
              compact
            />
          </div>
          {totalItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </>
      )}
    </div>
  );
}

export default MasterDataTable;
