/**
 * Dashboard API Service
 * Integrates all 11 real ASP.NET Core Dashboard GET endpoints via the centralized apiClient.
 * Contains zero mock data, zero fake delays, and zero LocalStorage fallbacks.
 */

import apiClient from '../api/apiClient.js';
import { API_ENDPOINTS } from '../api/apiEndpoints.js';
import { dashboardAdapter } from '../adapters/dashboardAdapter.js';

function buildRequestConfig(params = {}, options = {}) {
  const config = { params };
  if (options?.signal) {
    config.signal = options.signal;
  }
  return config;
}

export const dashboardService = {
  /**
   * 1. GET /api/v1/dashboard/overview
   */
  async getOverview(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.overview,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromOverviewDto(data);
  },

  /**
   * 2. GET /api/v1/dashboard/kpis
   */
  async getKpis(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.kpis,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromKpisDto(data);
  },

  /**
   * 3. GET /api/v1/dashboard/billing-vs-collections
   */
  async getBillingVsCollections(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.billingVsCollections,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromBillingVsCollectionsDto(data);
  },

  /**
   * 4. GET /api/v1/dashboard/media-distribution
   */
  async getMediaDistribution(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.mediaDistribution,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromMediaDistributionDto(data);
  },

  /**
   * 5. GET /api/v1/dashboard/outstanding-aging
   */
  async getOutstandingAging(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.outstandingAging,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromOutstandingAgingDto(data);
  },

  /**
   * 6. GET /api/v1/dashboard/publisher-expenses
   */
  async getPublisherExpenses(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.publisherExpenses,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromPublisherExpensesDto(data);
  },

  /**
   * 7. GET /api/v1/dashboard/recent-release-orders
   * Supports optional mediaType ('All' | 'Print' | 'Electronic') and limit (1..50).
   */
  async getRecentReleaseOrders(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const mediaType = filters.mediaType || options.mediaType || 'All';
    const limit = Math.min(50, Math.max(1, Number(filters.limit ?? options.limit ?? 8)));
    params.mediaType = mediaType;
    params.limit = limit;

    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.recentReleaseOrders,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromRecentReleaseOrdersDto(data);
  },

  /**
   * 8. GET /api/v1/dashboard/recent-client-bills
   * Supports optional limit (1..50).
   */
  async getRecentClientBills(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const limit = Math.min(50, Math.max(1, Number(filters.limit ?? options.limit ?? 5)));
    params.limit = limit;

    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.recentClientBills,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromRecentClientBillsDto(data);
  },

  /**
   * 9. GET /api/v1/dashboard/upcoming-schedule
   * Supports optional mediaType ('All' | 'Print' | 'Electronic') and limit (1..50).
   */
  async getUpcomingSchedule(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const mediaType = filters.mediaType || options.mediaType || 'All';
    const limit = Math.min(50, Math.max(1, Number(filters.limit ?? options.limit ?? 6)));
    params.mediaType = mediaType;
    params.limit = limit;

    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.upcomingSchedule,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromUpcomingScheduleDto(data);
  },

  /**
   * 10. GET /api/v1/dashboard/pending-tasks
   */
  async getPendingTasks(filters = {}, options = {}) {
    const params = dashboardAdapter.toDashboardQueryParams(filters);
    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.pendingTasks,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromPendingTasksDto(data);
  },

  /**
   * 11. GET /api/v1/dashboard/filters
   */
  async getFilters(companyId = '', options = {}) {
    const params = {};
    const trimmed = String(companyId || '').trim();
    if (trimmed) params.companyId = trimmed;

    const data = await apiClient.get(
      API_ENDPOINTS.dashboard.filters,
      buildRequestConfig(params, options)
    );
    return dashboardAdapter.fromFiltersDto(data);
  },

  /**
   * Convenience alias pointing strictly to GET /api/v1/dashboard/overview (no mock fallback).
   */
  async getDashboardData(filters = {}, options = {}) {
    return this.getOverview(filters, options);
  },
};
