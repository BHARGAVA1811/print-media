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

function parseFilenameFromContentDisposition(headerValue = '', fallback = 'electronic-media-orders.csv') {
  if (!headerValue) return fallback;
  const utf8Match = String(headerValue).match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
    } catch {
      // fall through to standard match
    }
  }
  const match = String(headerValue).match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
  return match?.[1]?.trim() || fallback;
}

function buildFilterQuery(filters = {}) {
  return buildQueryParams({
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
  });
}

/**
 * Standardized Electronic Media Order Service Gateway.
 * Integrates all 13 ASP.NET Core endpoints under `/api/v1/orders/electronic-media`:
 *   1. GET    /api/v1/orders/electronic-media/eligible-for-release
 *   2. GET    /api/v1/orders/electronic-media
 *   3. POST   /api/v1/orders/electronic-media
 *   4. GET    /api/v1/orders/electronic-media/summary
 *   5. GET    /api/v1/orders/electronic-media/export
 *   6. GET    /api/v1/orders/electronic-media/next-number
 *   7. PUT    /api/v1/orders/electronic-media/{id}
 *   8. GET    /api/v1/orders/electronic-media/{id}
 *   9. DELETE /api/v1/orders/electronic-media/{id}
 *  10. PUT    /api/v1/orders/electronic-media/{id}/confirm
 *  11. GET    /api/v1/orders/electronic-media/{id}/release-dependencies
 *  12. POST   /api/v1/orders/electronic-media/{id}/duplicate
 *  13. POST   /api/v1/orders/electronic-media/{id}/cancel
 *
 * Zero mock fallback in API mode.
 */
export const electronicMediaOrderService = {
  async list(scope = {}, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.getOrders(scope),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.electronic, {
          params: buildFilterQuery(scope),
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        return items.map((o) => orderAdapter.fromDto(o));
      },
    });
  },

  async listPaged(filters = {}, options = {}) {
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
          params: {
            ...buildFilterQuery(filters),
            page,
            pageSize,
          },
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        const dto = response?.data || {};
        const rawItems = Array.isArray(dto.items)
          ? dto.items
          : Array.isArray(dto)
            ? dto
            : [];
        const items = rawItems.map((o) => orderAdapter.fromDto(o));
        return {
          items,
          allFiltered: items,
          totalCount: Number(dto.totalCount ?? items.length),
          page: Number(dto.page ?? page),
          pageSize: Number(dto.pageSize ?? pageSize),
          summary: dto.summary ? orderAdapter.fromSummaryDto(dto.summary) : null,
        };
      },
    });
  },

  async getSummary(filters = {}, options = {}) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const all = await electronicOrderService.getOrders({
          companyId: filters.companyId,
          financialYearId: filters.financialYearId,
        });
        return computeSummaryFromOrders(filterMockOrders(all, filters));
      },
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.orders.electronicSummary, {
          params: buildFilterQuery(filters),
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return orderAdapter.fromSummaryDto(dto);
      },
    });
  },

  async exportCsv(filters = {}, columns = [], fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const rows =
          fallbackRows.length > 0
            ? fallbackRows
            : filterMockOrders(
                await electronicOrderService.getOrders({
                  companyId: filters.companyId,
                  financialYearId: filters.financialYearId,
                }),
                filters
              );
        exportRowsToCsv('electronic-media-orders.csv', columns, rows);
        return { filename: 'electronic-media-orders.csv' };
      },
      httpHandler: async () => {
        const response = await apiClient.raw.get(API_ENDPOINTS.orders.electronicExport, {
          params: buildFilterQuery(filters),
          responseType: 'blob',
        });

        const contentDisposition =
          response?.headers?.['content-disposition'] ||
          response?.headers?.get?.('content-disposition') ||
          '';
        const filename = parseFilenameFromContentDisposition(
          contentDisposition,
          'electronic-media-orders.csv'
        );
        const contentType = String(
          response?.headers?.['content-type'] ||
            response?.headers?.get?.('content-type') ||
            'text/csv;charset=utf-8'
        );
        const blob =
          response.data instanceof Blob
            ? response.data
            : new Blob([response.data], { type: contentType });

        const url = window.URL.createObjectURL(blob);
        try {
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
        } finally {
          window.URL.revokeObjectURL(url);
        }
        return { filename };
      },
    });
  },

  async getNextOrderNumber({ companyId = '', branchId = '', financialYearId = '' } = {}, options = {}) {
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
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return orderAdapter.fromNextNumberDto(res).orderNumber;
      },
    });
  },

  async getById(id, companyId = '', options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.getOrderById(id, companyId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.orders.electronicById(id), {
          params: buildQueryParams({ companyId }),
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async getReleaseDependencies(orderId, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.checkReleaseOrderDependencies(orderId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.orders.electronicReleaseDependencies(orderId), {
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return orderAdapter.fromReleaseDependenciesDto(dto);
      },
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.saveDraft(payload, existingId),
      httpHandler: async () => {
        const body = orderAdapter.toRequest({
          ...payload,
          mediaCategory: 'Electronic',
          status: 'Draft',
        });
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
      httpHandler: async () => {
        const dto = await apiClient.post(
          API_ENDPOINTS.orders.cancelElectronic(orderId),
          { reason: String(reason || '').trim() || undefined },
          withIdempotencyConfig({}, 'eo_cancel')
        );
        return orderAdapter.fromDto(dto);
      },
    });
  },

  async deleteDraft(orderId) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.deleteDraft(orderId),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.orders.electronicById(orderId)),
    });
  },

  async getEligibleForRelease(scope = {}, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicOrderService.getEligibleEntries(scope),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.electronicEligibleForRelease, {
          params: buildQueryParams({
            companyId: scope.companyId,
            branchId: scope.branchId,
            financialYearId: scope.financialYearId,
          }),
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return Array.isArray(res)
          ? res.map((item) => orderAdapter.fromEligibleElectronicOrderDto(item)).filter(Boolean)
          : [];
      },
    });
  },
};
