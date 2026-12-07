import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { orderAdapter } from '../adapters/orderAdapter';
import { electronicOrderService } from './electronicOrderService';
import { orderService } from './orderService';

/**
 * Standardized Electronic Media Order Service Gateway (Phase 13).
 * Delegates mock logic cleanly to electronicOrderService & orderService.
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
              `${API_ENDPOINTS.orders.electronicById(existingId)}/confirm`,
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
