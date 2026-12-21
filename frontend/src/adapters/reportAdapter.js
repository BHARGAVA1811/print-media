import { toApiDateOnly } from '../utils/dateUtils.js';
import { buildPaginationMeta } from '../utils/paginationUtils.js';

/**
 * Operational & Financial Report Filter / Result DTO Adapter (Phase 13).
 */
export const reportAdapter = {
  toReportQuery(filters = {}) {
    return {
      reportType: filters.reportType || undefined,
      fromDate: toApiDateOnly(filters.fromDate) || undefined,
      toDate: toApiDateOnly(filters.toDate) || undefined,
      branch: filters.branch && filters.branch !== 'All' ? filters.branch : undefined,
      clientId: filters.clientId || undefined,
      supplierId: filters.supplierId || undefined,
      accountId: filters.accountId || undefined,
      financialYear: filters.financialYear || undefined,
      page: filters.page ? Number(filters.page) : undefined,
      pageSize: filters.pageSize ? Number(filters.pageSize) : undefined,
    };
  },

  fromReportResponse(dto = {}) {
    const rows = Array.isArray(dto.rows)
      ? dto.rows
      : Array.isArray(dto.items)
        ? dto.items
        : Array.isArray(dto)
          ? dto
          : [];
    return {
      reportTitle: dto.reportTitle || '',
      generatedAt: dto.generatedAt || new Date().toISOString(),
      rows,
      summaryTotals: dto.summaryTotals || {},
      pagination: dto.pagination ? buildPaginationMeta(dto.pagination) : null,
    };
  },
};
