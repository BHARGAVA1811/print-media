import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { orderAdapter } from '../adapters/orderAdapter';
import { electronicOrderService } from './electronicOrderService';
import { orderService } from './orderService';
import { exportRowsToCsv } from '../utils/exportCsv';

function computeSummaryFromOrders(orders = []) {
  const drafts = orders.filter((o) => o.status === 'Draft').length;
  const confirmed = orders.filter(
    (o) =>
      o.status === 'Confirmed' ||
      o.status === 'Partially Released' ||
      o.status === 'Released'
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
    if (
      filters.channelId &&
      o.publicationId !== filters.channelId &&
      !(o.entries || []).some((e) => e.channelId === filters.channelId)
    ) {
      return false;
    }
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
      String(o.programmeName || '').toLowerCase().includes(q) ||
      String(o.product || '').toLowerCase().includes(q)
    );
  });
}

/**
 * Standardized Electronic Media Order Service Gateway (Phase 13).
 * Delegates mock logic cleanly to electronicOrderService & orderService
 * while exposing clean REST DTO contracts for ASP.NET Core integration.
 */
export const electronicMediaOrderService = {
  async list(scope = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.getOrders(scope),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.electronic, {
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
        const all = await electronicOrderService.getOrders({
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
        const response = await apiClient.raw.get(API_ENDPOINTS.orders.electronic, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            channelId: filters.channelId,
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
        const all = await electronicOrderService.getOrders({
          companyId: filters.companyId,
          financialYearId: filters.financialYearId,
        });
        return computeSummaryFromOrders(filterMockOrders(all, filters));
      },
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.electronicSummary, {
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
              await electronicOrderService.getOrders({
                companyId: filters.companyId,
                financialYearId: filters.financialYearId,
              }),
              filters
            );
        exportRowsToCsv('electronic-media-orders.csv', columns, rows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.orders.electronicExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            channelId: filters.channelId,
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
        link.download = 'electronic-media-orders.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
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
          mediaType: 'Electronic',
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.electronicNextNumber, {
          params: buildQueryParams({ companyId, branchId, financialYearId }),
        });
        return typeof res === 'string' ? res : res?.orderNumber || '';
      },
    });
  },

  async getById(id, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.getOrderById(id, companyId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.orders.electronicById(id), {
          params: buildQueryParams({ companyId }),
        });
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async getReleaseDependencies(orderId) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.checkReleaseOrderDependencies(orderId),
      httpHandler: () => apiClient.get(API_ENDPOINTS.orders.electronicReleaseDependencies(orderId)),
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.saveDraft(payload, existingId),
      httpHandler: async () => {
        const body = orderAdapter.toRequest({ ...payload, mediaCategory: 'Electronic', status: 'Draft' });
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.orders.electronicById(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : await apiClient.post(
              API_ENDPOINTS.orders.electronic,
              body,
              withIdempotencyConfig({}, 'eo_draft')
            );
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async confirmOrder(payload, existingId = null, programmesList = []) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.confirmOrder(payload, existingId, programmesList),
      httpHandler: async () => {
        const body = orderAdapter.toRequest({
          ...payload,
          mediaCategory: 'Electronic',
          status: 'Confirmed',
        });
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.orders.electronicConfirm(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'eo_confirm')
            )
          : await apiClient.post(
              API_ENDPOINTS.orders.electronic,
              body,
              withIdempotencyConfig({}, 'eo_confirm')
            );
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async duplicateOrder(orderId, payload = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.duplicateOrder(orderId, payload),
      httpHandler: async () => {
        const dto = await apiClient.post(
          API_ENDPOINTS.orders.duplicateElectronic(orderId),
          {
            companyId: payload.companyId || undefined,
            branchId: payload.branchId || undefined,
            financialYearId: payload.financialYearId || undefined,
          },
          withIdempotencyConfig({}, 'eo_dup')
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
          API_ENDPOINTS.orders.cancelElectronic(orderId),
          { reason },
          withIdempotencyConfig({}, 'eo_cancel')
        ),
    });
  },

  async deleteDraft(orderId) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.deleteDraft(orderId),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.orders.electronicById(orderId)),
    });
  },

  async getEligibleForRelease(scope = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.getEligibleEntries(scope),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.electronic, {
          params: buildQueryParams({ ...scope, eligibleForRelease: true }),
        }),
    });
  },
};
