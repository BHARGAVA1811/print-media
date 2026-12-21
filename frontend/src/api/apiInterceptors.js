/**
 * Centralized Request & Response Interceptors (Phase 13).
 * - Attaches auth tokens strictly to trusted configured API origins
 * - Injects proposed Company / Branch / Financial Year / Correlation headers
 * - Preserves multipart FormData headers automatically
 * - Implements single-flight refresh protection without replaying unsafe financial mutations
 * - Redacts sensitive payloads in optional development-only logging
 */

import { API_CONFIG, isTrustedApiUrl } from './apiConfig.js';
import { API_ENDPOINTS } from './apiEndpoints.js';
import { createNormalizedError } from './apiErrorHandler.js';

let inMemoryAccessToken = '';
let refreshPromise = null;

export function setInMemoryAccessToken(token = '') {
  inMemoryAccessToken = String(token || '');
}

export function getInMemoryAccessToken() {
  return inMemoryAccessToken;
}

function generateCorrelationId() {
  return `pm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function logSafeMetadata(phase, info = {}) {
  if (!API_CONFIG.enableApiLogging) return;
  // Strictly log method, endpoint path, correlation ID, duration & status (no tokens, PII, or bodies)
  const payload = {
    phase,
    method: info.method,
    path: info.path,
    status: info.status,
    durationMs: info.durationMs,
    correlationId: info.correlationId,
  };
  if (typeof console !== 'undefined' && console.info) {
    console.info('[API]', payload);
  }
}

export function attachInterceptors(
  axiosInstance,
  {
    getContextHeaders = () => ({}),
    getFallbackToken = () => '',
    onSessionExpired = null,
    refreshFn = null,
  } = {}
) {
  axiosInstance.interceptors.request.use(
    (config) => {
      const next = { ...config };
      const headers = next.headers || {};
      next.metadata = {
        startTime: Date.now(),
        correlationId: generateCorrelationId(),
      };

      const targetUrl = next.url || '';
      const trusted = isTrustedApiUrl(targetUrl);

      const setHeader = (k, v) => {
        if (typeof headers.set === 'function') {
          headers.set(k, v);
        } else {
          headers[k] = v;
        }
      };

      if (trusted) {
        const token = inMemoryAccessToken || getFallbackToken();
        if (token) {
          setHeader('Authorization', `Bearer ${token}`);
        }
        const ctx = getContextHeaders() || {};
        if (ctx.companyId) setHeader('X-Company-Id', ctx.companyId);
        if (ctx.branchId && ctx.branchId !== 'ALL') setHeader('X-Branch-Id', ctx.branchId);
        if (ctx.financialYearId) setHeader('X-Financial-Year-Id', ctx.financialYearId);
      }

      setHeader('X-Correlation-Id', next.metadata.correlationId);

      // Never force JSON content-type on FormData multipart uploads
      if (typeof FormData !== 'undefined' && next.data instanceof FormData) {
        if (typeof headers.delete === 'function') {
          headers.delete('Content-Type');
        } else {
          delete headers['Content-Type'];
        }
      }

      next.headers = headers;

      logSafeMetadata('request', {
        method: String(next.method || 'GET').toUpperCase(),
        path: String(targetUrl).split('?')[0],
        correlationId: next.metadata.correlationId,
      });

      return next;
    },
    (error) => Promise.reject(createNormalizedError(error))
  );

  axiosInstance.interceptors.response.use(
    (response) => {
      const meta = response.config?.metadata || {};
      logSafeMetadata('response', {
        method: String(response.config?.method || 'GET').toUpperCase(),
        path: String(response.config?.url || '').split('?')[0],
        status: response.status,
        durationMs: meta.startTime ? Date.now() - meta.startTime : undefined,
        correlationId: meta.correlationId,
      });
      return response;
    },
    async (error) => {
      const originalConfig = error?.config || {};
      const meta = originalConfig.metadata || {};
      const status = error?.response?.status;
      const method = String(originalConfig.method || 'GET').toUpperCase();
      const url = String(originalConfig.url || '');

      logSafeMetadata('error', {
        method,
        path: url.split('?')[0],
        status: status || 0,
        durationMs: meta.startTime ? Date.now() - meta.startTime : undefined,
        correlationId: meta.correlationId,
      });

      const isRefreshCall = url.includes(API_ENDPOINTS.auth.refresh);
      const canAttemptRefresh =
        status === 401 &&
        !originalConfig._retried &&
        !isRefreshCall &&
        typeof refreshFn === 'function' &&
        isTrustedApiUrl(url);

      if (canAttemptRefresh) {
        // NEVER blindly replay unsafe financial mutations (POST/PUT/PATCH/DELETE) after refresh
        const isSafeRead = method === 'GET' || method === 'HEAD';

        try {
          if (!refreshPromise) {
            refreshPromise = Promise.resolve(refreshFn()).finally(() => {
              refreshPromise = null;
            });
          }
          const newToken = await refreshPromise;
          if (newToken) {
            setInMemoryAccessToken(newToken);
            if (isSafeRead) {
              originalConfig._retried = true;
              originalConfig.headers = {
                ...(originalConfig.headers || {}),
                Authorization: `Bearer ${newToken}`,
              };
              return axiosInstance.request(originalConfig);
            }
          }
        } catch {
          refreshPromise = null;
          setInMemoryAccessToken('');
          onSessionExpired?.();
          return Promise.reject(createNormalizedError(error));
        }

        if (!isSafeRead) {
          return Promise.reject(
            createNormalizedError({
              ...error,
              response: {
                ...error.response,
                data: {
                  title: 'Session refreshed — mutation not replayed automatically',
                  detail: 'Your session expired while submitting a transaction. Refresh the record to verify state before saving again.',
                  code: 'MUTATION_NOT_REPLAYED',
                },
              },
            })
          );
        }
      }

      if (status === 401 && (!canAttemptRefresh || isRefreshCall)) {
        setInMemoryAccessToken('');
        onSessionExpired?.();
      }

      return Promise.reject(createNormalizedError(error));
    }
  );
}
