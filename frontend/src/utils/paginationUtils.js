/**
 * Pagination Normalization Utilities (Phase 13).
 * Aligns client-side mock slices with ASP.NET Core `PagedResult<T>` metadata.
 */

export function normalizePaginationParams({
  page = 1,
  pageSize = 25,
  sortBy = '',
  sortOrder = 'asc',
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(200, Math.max(1, Number(pageSize) || 25));
  const safeSortOrder = String(sortOrder || 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc';
  return {
    page: safePage,
    pageSize: safePageSize,
    sortBy: sortBy ? String(sortBy).trim() : '',
    sortOrder: safeSortOrder,
  };
}

export function paginateArray(records = [], { page = 1, pageSize = 25 } = {}) {
  const list = Array.isArray(records) ? records : [];
  const { page: safePage, pageSize: safeSize } = normalizePaginationParams({ page, pageSize });
  const totalRecords = list.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / safeSize));
  const boundedPage = Math.min(safePage, totalPages);
  const startIndex = (boundedPage - 1) * safeSize;
  const items = list.slice(startIndex, startIndex + safeSize);

  return {
    items,
    pagination: {
      page: boundedPage,
      pageSize: safeSize,
      totalRecords,
      totalPages,
      hasNext: boundedPage < totalPages,
      hasPrevious: boundedPage > 1,
    },
  };
}

export function buildPaginationMeta(raw = {}) {
  const page = Number(raw.page || raw.pageNumber || 1);
  const pageSize = Number(raw.pageSize || raw.limit || 25);
  const totalRecords = Number(raw.totalRecords ?? raw.totalCount ?? raw.total ?? 0);
  const totalPages = Number(raw.totalPages || Math.max(1, Math.ceil(totalRecords / Math.max(1, pageSize))));
  return {
    page,
    pageSize,
    totalRecords,
    totalPages,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
  };
}
