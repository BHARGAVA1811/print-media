import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { invoiceAdapter } from '../adapters/invoiceAdapter';
import { clientBillService } from './clientBillService';

/**
 * Standardized Client Invoice Service Gateway (Phase 13).
 * Preserves Phase 7 mock invoicing, sequential numbering, GST snapshots and
 * ledger safety while exposing standardized HTTP DTO contracts.
 */
export const clientInvoiceService = {
  async list(scope = {}) {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.getClientBills(scope),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.clientBills.base, {
          params: buildQueryParams(scope),
        });
        return Array.isArray(res) ? res.map((b) => invoiceAdapter.fromClientBillDto(b)) : res;
      },
    });
  },

  async getById(id, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.getClientBillById(id, companyId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.clientBills.byId(id), {
          params: buildQueryParams({ companyId }),
        });
        return invoiceAdapter.fromClientBillDto(dto);
      },
    });
  },

  async getEligibleReleaseOrders(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.getEligibleROEntries(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.clientBills.eligibleROs, {
          params: buildQueryParams(params),
        }),
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.saveDraft(payload, existingId),
      httpHandler: async () => {
        const body = invoiceAdapter.toClientBillRequest(payload);
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.clientBills.byId(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : await apiClient.post(
              API_ENDPOINTS.clientBills.base,
              body,
              withIdempotencyConfig({}, 'cb_draft')
            );
        return invoiceAdapter.fromClientBillDto(dto);
      },
    });
  },

  async issueInvoice(payload, existingId = null, mediaValidatorFn = null) {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.issueClientBill(payload, existingId, mediaValidatorFn),
      httpHandler: async () => {
        const body = invoiceAdapter.toClientBillRequest(payload);
        const dto = existingId
          ? await apiClient.post(
              API_ENDPOINTS.clientBills.finalize(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'cb_issue')
            )
          : await apiClient.post(
              `${API_ENDPOINTS.clientBills.base}/finalize`,
              body,
              withIdempotencyConfig({}, 'cb_issue')
            );
        return invoiceAdapter.fromClientBillDto(dto);
      },
    });
  },

  async cancelInvoice(billId, reason = '', options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.cancelClientBill(billId, reason, options),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.clientBills.cancel(billId),
          { reason, ...options },
          withIdempotencyConfig({}, 'cb_cancel')
        ),
    });
  },
};
