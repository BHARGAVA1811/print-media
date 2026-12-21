/**
 * HTTP REST Data Provider (Phase 13).
 * Communicates strictly with configured ASP.NET Core endpoints via `src/api/apiClient.js`.
 * Never falls back silently to LocalStorage mock records and never persists failed mutations.
 */

import apiClient, {
  withConcurrencyConfig,
  withIdempotencyConfig,
} from '../api/apiClient.js';
import { buildQueryParams } from '../api/apiEndpoints.js';

export const httpDataProvider = {
  async get(endpoint, { params = {}, signal, normalized = false } = {}) {
    const cleanParams = buildQueryParams(params);
    if (normalized) {
      return apiClient.requestNormalized({ method: 'GET', url: endpoint, params: cleanParams, signal });
    }
    return apiClient.get(endpoint, { params: cleanParams, signal });
  },

  async post(endpoint, body = {}, { idempotencyPrefix = 'op', signal, params } = {}) {
    return apiClient.post(
      endpoint,
      body,
      withIdempotencyConfig({ signal, params: params ? buildQueryParams(params) : undefined }, idempotencyPrefix)
    );
  },

  async put(endpoint, body = {}, { concurrencyToken = '', signal } = {}) {
    return apiClient.put(endpoint, body, withConcurrencyConfig({ signal }, concurrencyToken));
  },

  async patch(endpoint, body = {}, { concurrencyToken = '', signal } = {}) {
    return apiClient.patch(endpoint, body, withConcurrencyConfig({ signal }, concurrencyToken));
  },

  async delete(endpoint, { concurrencyToken = '', data, signal } = {}) {
    return apiClient.delete(endpoint, {
      ...withConcurrencyConfig({ signal }, concurrencyToken),
      data,
    });
  },

  async upload(endpoint, formData, { signal, onUploadProgress } = {}) {
    return apiClient.upload(endpoint, formData, { signal, onUploadProgress });
  },

  async downloadBlob(endpoint, { params = {}, signal } = {}) {
    return apiClient.downloadBlob(endpoint, { params: buildQueryParams(params), signal });
  },
};
