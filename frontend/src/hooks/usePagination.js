import { useMemo, useState } from 'react';

export function usePagination(items = [], initialPageSize = 25) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const pagedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, currentPage, pageSize]);

  const handlePageSizeChange = (nextSize) => {
    setPageSize(nextSize);
    setCurrentPage(1);
  };

  return {
    currentPage,
    pageSize,
    totalItems: items.length,
    pagedItems,
    setCurrentPage,
    setPageSize: handlePageSizeChange,
  };
}
