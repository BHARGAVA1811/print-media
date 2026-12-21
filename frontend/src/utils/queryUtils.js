import { toApiDateOnly } from './dateUtils.js';
import { normalizePaginationParams } from './paginationUtils.js';

/**
 * Standardized Query Parameter Serialization Utilities (Phase 13).
 * Produces stable query objects for ASP.NET Core [FromQuery] DTO binding.
 */

export function buildStandardListQuery({
  search = '',
  status = '',
  fromDate = '',
  toDate = '',
  branch = '',
  companyId = '',
  fyId = '',
  page,
  pageSize,
  sortBy = '',
  sortOrder = 'asc',
  extra = {},
} = {}) {
  const query = {};

  if (search && String(search).trim()) query.search = String(search).trim();
  if (status && status !== 'All') query.status = String(status).trim();
  if (fromDate) {
    const normalized = toApiDateOnly(fromDate);
    if (normalized) query.fromDate = normalized;
  }
  if (toDate) {
    const normalized = toApiDateOnly(toDate);
    if (normalized) query.toDate = normalized;
  }
  if (branch && branch !== 'All') query.branch = String(branch).trim();
  if (companyId) query.companyId = companyId;
  if (fyId) query.fyId = fyId;

  if (page !== undefined || pageSize !== undefined || sortBy) {
    const paged = normalizePaginationParams({ page, pageSize, sortBy, sortOrder });
    query.page = paged.page;
    query.pageSize = paged.pageSize;
    if (paged.sortBy) {
      query.sortBy = paged.sortBy;
      query.sortOrder = paged.sortOrder;
    }
  }

  Object.entries(extra || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'All') {
      query[k] = v;
    }
  });

  return query;
}

export function serializeQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null && item !== '') {
          searchParams.append(key, String(item));
        }
      });
    } else {
      searchParams.set(key, String(value));
    }
  });
  return searchParams.toString();
}
