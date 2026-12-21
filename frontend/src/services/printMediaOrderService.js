import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { orderAdapter } from '../adapters/orderAdapter';
import { printOrderService } from './printOrderService';
import { orderService } from './orderService';
import { exportRowsToCsv } from '../utils/exportCsv';

function computeSummaryFromOrders(orders = []) {
  const drafts = orders.filter((o) => o.status === 'Draft').length;
  const confirmed = orders.filter(
    (o) => o.status === 'Confirmed' || o.status === 'Partially Released' || o.status === 'Released'
  ).length;
  const totalBookingValue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((acc, o) => acc + Number(o.totalClientValue || 0), 0);

  return {
    total: orders.length,
    drafts,
    confirmed,
    totalBookingValue,
  };
}

function filterMockOrders(orders = [], filters = {}) {
  const q = String(filters.search || '').trim().toLowerCase();
  return orders.filter((o) => {
    if (filters.branchId && filters.branchId !== 'ALL' && o.branchId !== filters.branchId) return false;
    if (filters.clientId && o.clientId !== filters.clientId) return false;
    if (filters.supplierAccountId && o.supplierAccountId !== filters.supplierAccountId) return false;
    if (filters.publicationId && o.publicationId !== filters.publicationId) return false;
    if (filters.executiveId && o.executiveId !== filters.executiveId) return false;
    if (filters.status && filters.status !== 'all' && o.status !== filters.status) return false;
    if (filters.startDate && o.orderDate < filters.startDate) return false;
    if (filters.endDate && o.orderDate > filters.endDate) return false;
    if (!q) return true;
    return (
      String(o.orderNumber || '').toLowerCase().includes(q) ||
      String(o.clientName || '').toLowerCase().includes(q) ||
      String(o.supplierName || '').toLowerCase().includes(q) ||
      String(o.publicationName || '').toLowerCase().includes(q) ||
      String(o.caption || '').toLowerCase().includes(q)
    );
  });
}

/**
 * Standardized Print Media Order Service Gateway (Phase 13).
 * Preserves existing mock behavior via printOrderService & orderService
 * while exposing clean REST DTO contracts for ASP.NET Core integration.
 */
export const printMediaOrderService = {
  async list(scope = {}) {
    return dataProvider.dispatch({
      mockHandler: () => printOrderService.getOrders(scope),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.print, {
          params: buildQueryParams(scope),
        });
        return Array.isArray(res) ? res.map((o) => orderAdapter.fromDto(o)) : res;
      },
    });
  },

  async listPaged(filters = {}) {
    const page = Math.max(1, Number(filters.page || 1));
    const pageSize = Math.max(1, Number(filters.pageSize || 10));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const all = await printOrderService.getOrders({
          companyId: filters.companyId,
          financialYearId: filters.financialYearId,
        });
        const filtered = filterMockOrders(all, filters);
        const start = (page - 1) * pageSize;
        return {
          items: filtered.slice(start, start + pageSize),
          allFiltered: filtered,
          totalCount: filtered.length,
          page,
          pageSize,
          summary: computeSummaryFromOrders(filtered),
        };
      },
      httpHandler: async () => {
        const response = await apiClient.raw.get(API_ENDPOINTS.orders.print, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executiveId: filters.executiveId,
            status: filters.status,
            startDate: filters.startDate,
            endDate: filters.endDate,
            sortBy: filters.sortBy,
            sortDir: filters.sortDir,
            page,
            pageSize,
          }),
        });
        const dto = response?.data || {};
        const items = Array.isArray(dto.items)
          ? dto.items.map((o) => orderAdapter.fromDto(o))
          : Array.isArray(dto)
            ? dto.map((o) => orderAdapter.fromDto(o))
            : [];
        return {
          items,
          allFiltered: items,
          totalCount: Number(dto.totalCount ?? items.length),
          page: Number(dto.page ?? page),
          pageSize: Number(dto.pageSize ?? pageSize),
          summary: dto.summary || computeSummaryFromOrders(items),
        };
      },
    });
  },

  async getSummary(filters = {}) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const all = await printOrderService.getOrders({
          companyId: filters.companyId,
          financialYearId: filters.financialYearId,
        });
        return computeSummaryFromOrders(filterMockOrders(all, filters));
      },
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.printSummary, {
          params: buildQueryParams(filters),
        }),
    });
  },

  async exportCsv(filters = {}, columns = [], fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const rows = fallbackRows.length > 0
          ? fallbackRows
          : filterMockOrders(
              await printOrderService.getOrders({
                companyId: filters.companyId,
                financialYearId: filters.financialYearId,
              }),
              filters
            );
        exportRowsToCsv('print-media-orders.csv', columns, rows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.orders.printExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executiveId: filters.executiveId,
            status: filters.status,
            startDate: filters.startDate,
            endDate: filters.endDate,
            sortBy: filters.sortBy,
            sortDir: filters.sortDir,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'print-media-orders.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
      },
    });
  },

  async getById(id, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => printOrderService.getOrderById(id, companyId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.orders.printById(id), {
          params: buildQueryParams({ companyId }),
        });
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async getNextOrderNumber({ companyId = '', branchId = '', financialYearId = '' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () =>
        orderService.generateOrderNumber({
          companyId,
          branchId,
          financialYearId,
          mediaType: 'Print',
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.printNextNumber, {
          params: buildQueryParams({ companyId, branchId, financialYearId }),
        });
        return typeof res === 'string' ? res : res?.orderNumber || '';
      },
    });
  },

  async getReleaseDependencies(orderId) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.checkReleaseOrderDependencies(orderId),
      httpHandler: () => apiClient.get(API_ENDPOINTS.orders.printReleaseDependencies(orderId)),
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => printOrderService.saveDraft(payload, existingId),
      httpHandler: async () => {
        const body = orderAdapter.toRequest({ ...payload, mediaCategory: 'Print', status: 'Draft' });
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.orders.printById(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : await apiClient.post(
              API_ENDPOINTS.orders.print,
              body,
              withIdempotencyConfig({}, 'po_draft')
            );
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async confirmOrder(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => printOrderService.confirmOrder(payload, existingId),
      httpHandler: async () => {
        const body = orderAdapter.toRequest({ ...payload, mediaCategory: 'Print', status: 'Confirmed' });
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.orders.printConfirm(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'po_confirm')
            )
          : await apiClient.post(
              API_ENDPOINTS.orders.print,
              body,
              withIdempotencyConfig({}, 'po_confirm')
            );
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async duplicateOrder(orderId, payload = {}) {
    return dataProvider.dispatch({
      mockHandler: () => printOrderService.duplicateOrder(orderId, payload),
      httpHandler: async () => {
        const dto = await apiClient.post(
          API_ENDPOINTS.orders.duplicatePrint(orderId),
          {
            companyId: payload.companyId || undefined,
            branchId: payload.branchId || undefined,
            financialYearId: payload.financialYearId || undefined,
          },
          withIdempotencyConfig({}, 'po_dup')
        );
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async cancelOrder(orderId, reason = '') {
    return dataProvider.dispatch({
      mockHandler: () => orderService.cancelOrder(orderId, reason),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.orders.cancelPrint(orderId),
          { reason },
          withIdempotencyConfig({}, 'po_cancel')
        ),
    });
  },

  async deleteDraft(orderId) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.deleteDraft(orderId),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.orders.printById(orderId)),
    });
  },

  async getEligibleForRelease(scope = {}) {
    return dataProvider.dispatch({
      mockHandler: () => printOrderService.getEligibleEntries(scope),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.print, {
          params: buildQueryParams({ ...scope, eligibleForRelease: true }),
        }),
    });
  },
};
