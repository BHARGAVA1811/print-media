import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

export function Pagination({
  currentPage = 1,
  totalItems = 0,
  pageSize = 25,
  pageSizeOptions = [10, 25, 50, 100],
  onPageChange,
  onPageSizeChange,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(totalItems, currentPage * pageSize);

  const pages = [];
  const maxVisible = 5;
  let first = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  let last = Math.min(totalPages, first + maxVisible - 1);
  if (last - first + 1 < maxVisible) {
    first = Math.max(1, last - maxVisible + 1);
  }
  for (let p = first; p <= last; p += 1) {
    pages.push(p);
  }

  return (
    <div className="ui-pagination">
      <div className="ui-pagination__info">
        <span className="tabular-nums">
          Showing <strong>{start}</strong>–<strong>{end}</strong> of{' '}
          <strong>{totalItems}</strong> records
        </span>
        {onPageSizeChange && (
          <label className="ui-pagination__size">
            <span>Page Size:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="ui-pagination__select"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="ui-pagination__controls">
        <button
          type="button"
          className="ui-pagination__btn"
          disabled={currentPage <= 1}
          onClick={() => onPageChange?.(currentPage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            className={`ui-pagination__btn tabular-nums ${
              p === currentPage ? 'ui-pagination__btn--active' : ''
            }`}
            onClick={() => onPageChange?.(p)}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className="ui-pagination__btn"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange?.(currentPage + 1)}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
