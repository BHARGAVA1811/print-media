/**
 * Centralized Financial Years API Service.
 * Integrates the single global ASP.NET Core endpoint: GET /api/v1/financial-years.
 *
 * - Reuses the centralized apiClient (auth headers, token refresh, ProblemDetails errors).
 * - Deduplicates concurrent in-flight requests.
 * - Caches verified backend responses in memory for the current authenticated session.
 * - Contains zero mock data, zero fake delays, and zero LocalStorage fallbacks.
 */

import apiClient from '../api/apiClient.js';
import { API_ENDPOINTS } from '../api/apiEndpoints.js';
import {
  clearRegisteredFinancialYears,
  getRegisteredFinancialYears,
  normalizeFinancialYear,
  resolveDefaultFinancialYear,
  setRegisteredFinancialYears,
} from '../models/financialYearModel.js';

const CACHE_TTL_MS = 5 * 60 * 1000;

let cachedYears = null;
let cacheExpiresAt = 0;
let inFlightPromise = null;
let cacheEpoch = 0;

function resetMemoryCache() {
  cacheEpoch += 1;
  cachedYears = null;
  cacheExpiresAt = 0;
  inFlightPromise = null;
  clearRegisteredFinancialYears();
}

function isCacheFresh() {
  return Array.isArray(cachedYears) && Date.now() < cacheExpiresAt;
}

if (typeof window !== 'undefined') {
  window.addEventListener('auth-session-expired', resetMemoryCache);
}

export const financialYearService = {
  /**
   * GET /api/v1/financial-years
   * Returns normalized FinancialYear records from the backend.
   * Rejects with a normalized error on API failure — never returns mock fallback records.
   */
  async getFinancialYears({ forceRefresh = false, signal = null } = {}) {
    if (!forceRefresh && isCacheFresh()) {
      return cachedYears;
    }

    if (signal?.aborted) {
      const abortErr = new Error('Request cancelled.');
      abortErr.name = 'AbortError';
      abortErr.isCanceled = true;
      throw abortErr;
    }

    if (!forceRefresh && inFlightPromise) {
      return inFlightPromise;
    }

    const requestEpoch = cacheEpoch;
    const promise = (async () => {
      try {
        const res = await apiClient.get(API_ENDPOINTS.context.financialYears);
        const list = Array.isArray(res) ? res : [];
        const normalized = list
          .map((item) => normalizeFinancialYear(item))
          .filter((item) => Boolean(item && item.id));

        if (requestEpoch === cacheEpoch) {
          cachedYears = normalized;
          cacheExpiresAt = Date.now() + CACHE_TTL_MS;
          setRegisteredFinancialYears(normalized);
        }

        return normalized;
      } finally {
        if (requestEpoch === cacheEpoch) {
          inFlightPromise = null;
        }
      }
    })();

    inFlightPromise = promise;
    return promise;
  },

  getCachedFinancialYears() {
    return Array.isArray(cachedYears) ? cachedYears : getRegisteredFinancialYears();
  },

  getDefaultFinancialYear(list = null) {
    const source = Array.isArray(list) ? list : this.getCachedFinancialYears();
    return resolveDefaultFinancialYear(source);
  },

  clearCache() {
    resetMemoryCache();
  },
};

export default financialYearService;
