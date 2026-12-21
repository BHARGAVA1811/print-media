import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { orderAdapter } from '../adapters/orderAdapter';
import { printOrderService } from './printOrderService';
import { orderService } from './orderService';

/**
 * Standardized Print Media Order Service Gateway (Phase 13).
 * Preserves existing Phase 5 mock behavior via printOrderService & orderService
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
              `${API_ENDPOINTS.orders.printById(existingId)}/confirm`,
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
