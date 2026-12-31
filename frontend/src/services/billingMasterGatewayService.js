import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { publicationService } from './publicationService';
import { positionService } from './positionService';
import { editionService } from './editionService';
import { languageService } from './languageService';
import { accountService } from './accountService';

/**
 * Standardized Billing Masters Gateway Service (Publications/Channels, Positions/Spots, Editions/Programmes, Languages).
 * Dispatches to existing mock services in `mock` mode and `/api/v1/masters/*` in `api` mode.
 */
export const billingMasterGatewayService = {
  async getSupplierAccounts({ companyId = '', includeInactive = true } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => accountService.getSupplierAccounts({ companyId, includeInactive }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.billingMasters.suppliers, {
          params: buildQueryParams({ companyId, includeInactive }),
        }),
    });
  },

  publications: {
    async getAll({ companyId = '', supplierId = '', mediaType = '', status = 'all', search = '' } = {}) {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.getAll({ companyId, supplierId, mediaType, status }),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.publications, {
            params: buildQueryParams({ companyId, supplierId, mediaType, status, search }),
          }),
      });
    },
    async getById(id, companyId = '') {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.getById(id, companyId),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.publicationById(id), {
            params: buildQueryParams({ companyId }),
          }),
      });
    },
    async getNextCode(companyId = '', mediaType = 'Print Media') {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.getNextCode(companyId, mediaType),
        httpHandler: async () => {
          const res = await apiClient.get(API_ENDPOINTS.billingMasters.publicationsNextCode, {
            params: buildQueryParams({ companyId, mediaType }),
          });
          return res?.code || '';
        },
      });
    },
    async create(payload) {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.create(payload),
        httpHandler: () => apiClient.post(API_ENDPOINTS.billingMasters.publications, payload),
      });
    },
    async update(id, payload) {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.update(id, payload),
        httpHandler: () => apiClient.put(API_ENDPOINTS.billingMasters.publicationById(id), payload),
      });
    },
    async toggleStatus(id, status = undefined) {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.toggleStatus(id),
        httpHandler: () => apiClient.patch(API_ENDPOINTS.billingMasters.publicationStatus(id), status ? { status } : {}),
      });
    },
    async remove(id) {
      return dataProvider.dispatch({
        mockHandler: () => publicationService.remove(id),
        httpHandler: () => apiClient.delete(API_ENDPOINTS.billingMasters.publicationById(id)),
      });
    },
  },

  positions: {
    async getAll({ companyId = '', mediaType = '', supplierId = '', publicationId = '', status = 'all', search = '' } = {}) {
      return dataProvider.dispatch({
        mockHandler: () => positionService.getAll({ companyId, mediaType, supplierId, publicationId, status }),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.positions, {
            params: buildQueryParams({ companyId, mediaType, supplierId, publicationId, status, search }),
          }),
      });
    },
    async getById(id, companyId = '') {
      return dataProvider.dispatch({
        mockHandler: () => positionService.getById(id, companyId),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.positionById(id), {
            params: buildQueryParams({ companyId }),
          }),
      });
    },
    async getNextCode(companyId = '', mediaType = 'Print Media') {
      return dataProvider.dispatch({
        mockHandler: () => positionService.getNextCode(companyId, mediaType),
        httpHandler: async () => {
          const res = await apiClient.get(API_ENDPOINTS.billingMasters.positionsNextCode, {
            params: buildQueryParams({ companyId, mediaType }),
          });
          return res?.code || '';
        },
      });
    },
    async create(payload) {
      return dataProvider.dispatch({
        mockHandler: () => positionService.create(payload),
        httpHandler: () => apiClient.post(API_ENDPOINTS.billingMasters.positions, payload),
      });
    },
    async update(id, payload) {
      return dataProvider.dispatch({
        mockHandler: () => positionService.update(id, payload),
        httpHandler: () => apiClient.put(API_ENDPOINTS.billingMasters.positionById(id), payload),
      });
    },
    async toggleStatus(id, status = undefined) {
      return dataProvider.dispatch({
        mockHandler: () => positionService.toggleStatus(id),
        httpHandler: () => apiClient.patch(API_ENDPOINTS.billingMasters.positionStatus(id), status ? { status } : {}),
      });
    },
    async remove(id) {
      return dataProvider.dispatch({
        mockHandler: () => positionService.remove(id),
        httpHandler: () => apiClient.delete(API_ENDPOINTS.billingMasters.positionById(id)),
      });
    },
  },

  editions: {
    async getAll({ companyId = '', mediaType = '', supplierId = '', publicationId = '', status = 'all', search = '' } = {}) {
      return dataProvider.dispatch({
        mockHandler: () => editionService.getAll({ companyId, mediaType, supplierId, publicationId, status }),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.editions, {
            params: buildQueryParams({ companyId, mediaType, supplierId, publicationId, status, search }),
          }),
      });
    },
    async getById(id, companyId = '') {
      return dataProvider.dispatch({
        mockHandler: () => editionService.getById(id, companyId),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.editionById(id), {
            params: buildQueryParams({ companyId }),
          }),
      });
    },
    async getNextCode(companyId = '', mediaType = 'Print Media') {
      return dataProvider.dispatch({
        mockHandler: () => editionService.getNextCode(companyId, mediaType),
        httpHandler: async () => {
          const res = await apiClient.get(API_ENDPOINTS.billingMasters.editionsNextCode, {
            params: buildQueryParams({ companyId, mediaType }),
          });
          return res?.code || '';
        },
      });
    },
    async create(payload) {
      return dataProvider.dispatch({
        mockHandler: () => editionService.create(payload),
        httpHandler: () => apiClient.post(API_ENDPOINTS.billingMasters.editions, payload),
      });
    },
    async update(id, payload) {
      return dataProvider.dispatch({
        mockHandler: () => editionService.update(id, payload),
        httpHandler: () => apiClient.put(API_ENDPOINTS.billingMasters.editionById(id), payload),
      });
    },
    async toggleStatus(id, status = undefined) {
      return dataProvider.dispatch({
        mockHandler: () => editionService.toggleStatus(id),
        httpHandler: () => apiClient.patch(API_ENDPOINTS.billingMasters.editionStatus(id), status ? { status } : {}),
      });
    },
    async remove(id) {
      return dataProvider.dispatch({
        mockHandler: () => editionService.remove(id),
        httpHandler: () => apiClient.delete(API_ENDPOINTS.billingMasters.editionById(id)),
      });
    },
  },

  languages: {
    async getAll({ status = 'all', search = '' } = {}) {
      return dataProvider.dispatch({
        mockHandler: () => languageService.getAll({ status }),
        httpHandler: () =>
          apiClient.get(API_ENDPOINTS.billingMasters.languages, {
            params: buildQueryParams({ status, search }),
          }),
      });
    },
    async getById(id) {
      return dataProvider.dispatch({
        mockHandler: () => languageService.getById(id),
        httpHandler: () => apiClient.get(API_ENDPOINTS.billingMasters.languageById(id)),
      });
    },
    async getNextCode() {
      return dataProvider.dispatch({
        mockHandler: () => languageService.getNextCode(),
        httpHandler: async () => {
          const res = await apiClient.get(API_ENDPOINTS.billingMasters.languagesNextCode);
          return res?.code || '';
        },
      });
    },
    async create(payload) {
      return dataProvider.dispatch({
        mockHandler: () => languageService.create(payload),
        httpHandler: () => apiClient.post(API_ENDPOINTS.billingMasters.languages, payload),
      });
    },
    async update(id, payload) {
      return dataProvider.dispatch({
        mockHandler: () => languageService.update(id, payload),
        httpHandler: () => apiClient.put(API_ENDPOINTS.billingMasters.languageById(id), payload),
      });
    },
    async toggleStatus(id, status = undefined) {
      return dataProvider.dispatch({
        mockHandler: () => languageService.toggleStatus(id),
        httpHandler: () => apiClient.patch(API_ENDPOINTS.billingMasters.languageStatus(id), status ? { status } : {}),
      });
    },
    async remove(id) {
      return dataProvider.dispatch({
        mockHandler: () => languageService.remove(id),
        httpHandler: () => apiClient.delete(API_ENDPOINTS.billingMasters.languageById(id)),
      });
    },
  },
};
