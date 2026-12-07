import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { voucherAdapter } from '../adapters/voucherAdapter';
import { reportAdapter } from '../adapters/reportAdapter';

export const accountsService = {
  async getVouchers(voucherType, params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: async () => {
        const res = await apiClient.get(`${API_ENDPOINTS.accounts.vouchers}/${voucherType}`, {
          params: buildQueryParams(params),
        });
        return Array.isArray(res) ? res.map((v) => voucherAdapter.fromDto(v)) : res;
      },
    });
  },

  async getBankBook(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.accounts.bankBook, {
          params: reportAdapter.toReportQuery(params),
        }),
    });
  },

  async getLedger(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.accounts.ledgerByAccount(params.accountId || 'all'), {
          params: reportAdapter.toReportQuery(params),
        }),
    });
  },

  async getGstRegister(mediaType, params = {}) {
    const endpoint =
      String(mediaType || '').toLowerCase() === 'electronic'
        ? API_ENDPOINTS.reports.gstElectronic
        : API_ENDPOINTS.reports.gstPrint;
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: () =>
        apiClient.get(endpoint, {
          params: reportAdapter.toReportQuery(params),
        }),
    });
  },

  async getAccountGroups(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.accountMasters.groups, {
          params: buildQueryParams(params),
        }),
    });
  },
};
