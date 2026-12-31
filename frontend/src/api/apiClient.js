/**
 * Centralized Axios HTTP Client (Phase 13 + Auth Integration).
 * Supports HttpOnly refresh cookies (`withCredentials: true` for trusted origins),
 * AbortController cancellation, idempotency headers, concurrency ETags,
 * single-flight refresh with session-epoch guards, and normalized responses.
 */

import axios from 'axios';
import { API_CONFIG, isMockApiMode } from './apiConfig.js';
import {
  attachInterceptors,
  bumpSessionEpoch,
  setInMemoryAccessToken,
} from './apiInterceptors.js';
import { API_ENDPOINTS } from './apiEndpoints.js';
import { normalizeHttpResponse } from './apiResponseHandler.js';
import { apiCache } from '../utils/apiCache.js';
import { storage } from '../utils/storage.js';

export const USE_MOCK_API = isMockApiMode();

const axiosInstance = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

attachInterceptors(axiosInstance, {
  getContextHeaders: () => {
    const comp = storage.get('selected_company', null);
    const fy = storage.get('selected_fy', null);
    const branch = storage.get('active_branch', '') || storage.get('selected_branch', '');
    return {
      companyId: comp?.id || '',
      financialYearId: fy?.id || '',
      branchId: branch || '',
    };
  },
  getFallbackToken: () => (isMockApiMode() ? storage.get('auth_user', null)?.token || '' : ''),
  onTokenRefreshed: (payload) => {
    if (typeof window !== 'undefined' && payload) {
      window.dispatchEvent(new CustomEvent('auth-token-refreshed', { detail: payload }));
    }
  },
  onSessionExpired: () => {
    bumpSessionEpoch();
    apiCache.clearAll();
    storage.remove('auth_user');
    setInMemoryAccessToken('');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth-session-expired'));
    }
  },
  refreshFn: async () => {
    const res = await axios.post(
      `${API_CONFIG.baseURL}${API_ENDPOINTS.auth.refresh}`,
      {},
      { withCredentials: true, timeout: 10000 }
    );
    const raw = res?.data;
    if (raw && typeof raw === 'object' && raw.data && (raw.data.accessToken || raw.data.token)) {
      return raw.data;
    }
    return raw || {};
  },
});

export function createIdempotencyKey(prefix = 'op') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function withIdempotencyConfig(config = {}, prefix = 'tx') {
  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      'Idempotency-Key': config.idempotencyKey || createIdempotencyKey(prefix),
    },
  };
}

export function withConcurrencyConfig(config = {}, etagOrVersion = '') {
  if (!etagOrVersion) return config;
  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      'If-Match': String(etagOrVersion),
    },
  };
}

export function createAbortController() {
  return typeof AbortController !== 'undefined' ? new AbortController() : null;
}

export function mockDelay(payload, ms = 120) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(payload), ms);
  });
}

const apiClient = {
  raw: axiosInstance,

  async requestNormalized(config) {
    const response = await axiosInstance.request(config);
    return normalizeHttpResponse(response);
  },

  async get(url, config = {}) {
    const response = await axiosInstance.get(url, config);
    return normalizeHttpResponse(response).data;
  },

  async post(url, data, config = {}) {
    const response = await axiosInstance.post(url, data, config);
    return normalizeHttpResponse(response).data;
  },

  async put(url, data, config = {}) {
    const response = await axiosInstance.put(url, data, config);
    return normalizeHttpResponse(response).data;
  },

  async patch(url, data, config = {}) {
    const response = await axiosInstance.patch(url, data, config);
    return normalizeHttpResponse(response).data;
  },

  async delete(url, config = {}) {
    const response = await axiosInstance.delete(url, config);
    return normalizeHttpResponse(response).data;
  },

  async upload(url, formData, config = {}) {
    const response = await axiosInstance.post(url, formData, {
      ...config,
      headers: { ...(config.headers || {}) },
    });
    return normalizeHttpResponse(response).data;
  },

  async downloadBlob(url, config = {}) {
    const response = await axiosInstance.get(url, {
      ...config,
      responseType: 'blob',
    });
    return response.data;
  },
};

export default apiClient;
