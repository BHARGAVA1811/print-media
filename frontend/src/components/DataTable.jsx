import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import EmptyState from './EmptyState';
import './DataTable.css';

export function DataTable({
  columns = [],
  data = [],
  rowKey = 'id',
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  onRowClick,
  emptyTitle = 'No records are available',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  compact = false,
  className = '',
  sortBy,
  sortDir,
  onSortChange,
}) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const isServerSorted = typeof onSortChange === 'function';
  const activeSortKey = isServerSorted ? sortBy || null : sortConfig.key;
  const activeSortDir = isServerSorted ? sortDir || 'asc' : sortConfig.direction;

  const sortedData = useMemo(() => {
    if (isServerSorted || !sortConfig.key) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const av = a[sortConfig.key];
      const bv = b[sortConfig.key];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortConfig.direction === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [data, isServerSorted, sortConfig]);

  const toggleSort = (key) => {
    if (isServerSorted) {
      if (activeSortKey !== key) {
        onSortChange(key, 'asc');
      } else if (activeSortDir === 'asc') {
        onSortChange(key, 'desc');
      } else {
        onSortChange('', 'asc');
      }
      return;
    }
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: 'asc' };
      if (prev.direction === 'asc') return { key, direction: 'desc' };
      return { key: null, direction: 'asc' };
    });
  };

  const allSelected =
    data.length > 0 &&
    data.every((row, idx) => selectedKeys.includes(row[rowKey] ?? idx));

  const toggleAll = () => {
    if (!onSelectionChange) return;
    if (allSelected) {
      onSelectionChange([]);
    } else {
      onSelectionChange(data.map((row, idx) => row[rowKey] ?? idx));
    }
  };

  const toggleRow = (key) => {
    if (!onSelectionChange) return;
    if (selectedKeys.includes(key)) {
      onSelectionChange(selectedKeys.filter((k) => k !== key));
    } else {
      onSelectionChange([...selectedKeys, key]);
    }
  };

  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className={`ui-table-wrap ${compact ? 'ui-table-wrap--compact' : ''} ${className}`}>
      <table className="ui-table">
        <thead>
          <tr>
            {selectable && (
              <th className="ui-table__check-col">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all rows"
                />
              </th>
            )}
            {columns.map((col) => (
              <th
                key={col.key}
                style={{ width: col.width, textAlign: col.align || 'left' }}
                className={col.sortable ? 'ui-table__th--sortable' : ''}
                onClick={() => col.sortable && toggleSort(col.key)}
              >
                <span className="ui-table__th-inner">
                  <span>{col.header}</span>
                  {col.sortable && (
                    <span className="ui-table__sort-icon">
                      {activeSortKey !== col.key ? (
                        <ArrowUpDown size={13} />
                      ) : activeSortDir === 'asc' ? (
                        <ArrowUp size={13} />
                      ) : (
                        <ArrowDown size={13} />
                      )}
                    </span>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedData.map((row, idx) => {
            const key = row[rowKey] ?? idx;
            const isSelected = selectedKeys.includes(key);
            return (
              <tr
                key={key}
                className={`${isSelected ? 'ui-table__row--selected' : ''} ${
                  onRowClick ? 'ui-table__row--clickable' : ''
                }`}
                onClick={() => onRowClick?.(row)}
              >
                {selectable && (
                  <td
                    className="ui-table__check-col"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleRow(key)}
                      aria-label={`Select row ${key}`}
                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td
                    key={col.key}
                    style={{ textAlign: col.align || 'left' }}
                    className={col.numeric ? 'tabular-nums' : ''}
                  >
                    {col.render ? col.render(row[col.key], row) : row[col.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
