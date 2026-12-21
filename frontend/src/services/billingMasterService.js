import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { accountService } from './accountService';
import { publicationService } from './publicationService';
import { editionService } from './editionService';
import { positionService } from './positionService';
import { languageService } from './languageService';
import { orderService } from './orderService';

/**
 * Standardized Billing Master Lookup Gateway.
 * Uses existing mock services in `mock` mode and `/api/v1/masters/*` in `api` mode.
 */
export const billingMasterService = {
  async getClients({ companyId = '', branchId = '', status = 'all' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => accountService.getAll({ companyId, accountCategory: 'Client', branchId, status }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.clients, {
          params: buildQueryParams({ companyId, branchId, status }),
        }),
    });
  },

  async getPublishers({ companyId = '', mediaType = 'Print Media', includeInactive = true } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => accountService.getSupplierAccounts({ companyId, mediaType, includeInactive }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.publishers, {
          params: buildQueryParams({ companyId, mediaType, includeInactive }),
        }),
    });
  },

  async getPublications({ companyId = '', supplierId = '', mediaType = 'Print Media' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => publicationService.getAll({ companyId, supplierId, mediaType }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.publications, {
          params: buildQueryParams({ companyId, supplierId, mediaType }),
        }),
    });
  },

  async getEditions({ companyId = '', publicationId = '', mediaType = 'Print Media', status = 'all' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => editionService.getAll({ companyId, publicationId, mediaType, status }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.editions, {
          params: buildQueryParams({ companyId, publicationId, mediaType, status }),
        }),
    });
  },

  async getPositions({ companyId = '', publicationId = '', mediaType = 'Print Media', status = 'all' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => positionService.getAll({ companyId, publicationId, mediaType, status }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.positions, {
          params: buildQueryParams({ companyId, publicationId, mediaType, status }),
        }),
    });
  },

  async getLanguages({ status = 'all' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => languageService.getAll({ status }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.languages, {
          params: buildQueryParams({ status }),
        }),
    });
  },

  async getExecutives({ companyId = '', branchId = '', includeInactive = true } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => orderService.getExecutives({ companyId, branchId, includeInactive }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.executives, {
          params: buildQueryParams({ companyId, branchId, includeInactive }),
        }),
    });
  },
};
