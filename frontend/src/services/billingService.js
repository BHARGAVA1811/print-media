import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { MOCK_PUBLICATIONS, MOCK_RECENT_RELEASE_ORDERS } from '../mock/billingData';
import { DASHBOARD_KPIS, REVENUE_BY_MONTH, RECEIVABLES_AGEING } from '../mock/dashboardData';

export const billingService = {
  async getDashboardOverview(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () =>
        mockDelay({
          kpis: DASHBOARD_KPIS,
          revenueByMonth: REVENUE_BY_MONTH,
          receivablesAgeing: RECEIVABLES_AGEING,
          recentReleaseOrders: MOCK_RECENT_RELEASE_ORDERS,
        }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.dashboard.overview, { params: buildQueryParams(params) }),
    });
  },

  async getOrderFormsPrint(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.print, { params: buildQueryParams(params) }),
    });
  },

  async getOrderFormsElectronic(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay([]),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.electronic, { params: buildQueryParams(params) }),
    });
  },

  async getReleaseOrdersPrint(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_RECENT_RELEASE_ORDERS.filter((r) => r.mediaType === 'Print')),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.releaseOrders.print, { params: buildQueryParams(params) }),
    });
  },

  async getReleaseOrdersElectronic(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_RECENT_RELEASE_ORDERS.filter((r) => r.mediaType === 'Electronic')),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.releaseOrders.electronic, { params: buildQueryParams(params) }),
    });
  },

  async getPublications(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_PUBLICATIONS),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.publications, {
          params: buildQueryParams(params),
        }),
    });
  },
};
