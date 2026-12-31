/**
 * Centralized Request & Response Interceptors (Phase 13 + Auth Integration).
 * - Attaches auth tokens strictly to trusted configured API origins
 * - Injects Company / Branch / Financial Year / Correlation headers
 * - Preserves multipart FormData headers automatically
 * - Implements single-flight refresh protection with session-epoch guarding so
 *   in-flight refreshes can NEVER restore a logged-out session
 * - Never triggers refresh on login/logout/forgot/reset/refresh auth endpoints
 * - Never blindly replays unsafe financial mutations after token refresh
 * - Redacts sensitive payloads in optional development-only logging
 */

import { API_CONFIG, isTrustedApiUrl } from './apiConfig.js';
import { API_ENDPOINTS } from './apiEndpoints.js';
import { createNormalizedError } from './apiErrorHandler.js';

let inMemoryAccessToken = '';
let refreshPromise = null;
let sessionEpoch = 0;

export function setInMemoryAccessToken(token = '') {
  inMemoryAccessToken = String(token || '');
}

export function getInMemoryAccessToken() {
  return inMemoryAccessToken;
}

export function getSessionEpoch() {
  return sessionEpoch;
}

/**
 * Increments the session epoch and drops any in-flight refresh reference so
 * pending refresh responses cannot restore a logged-out or superseded session.
 */
export function bumpSessionEpoch() {
  sessionEpoch += 1;
  refreshPromise = null;
  return sessionEpoch;
}

export function clearInFlightRefresh() {
  refreshPromise = null;
}

function generateCorrelationId() {
  return `pm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function logSafeMetadata(phase, info = {}) {
  if (!API_CONFIG.enableApiLogging) return;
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

function isNonRefreshableAuthEndpoint(url = '') {
  const path = String(url || '').split('?')[0].toLowerCase();
  return (
    path.includes(API_ENDPOINTS.auth.login.toLowerCase()) ||
    path.includes(API_ENDPOINTS.auth.refresh.toLowerCase()) ||
    path.includes(API_ENDPOINTS.auth.logout.toLowerCase()) ||
    path.includes(API_ENDPOINTS.auth.forgotPassword.toLowerCase()) ||
    path.includes(API_ENDPOINTS.auth.resetPassword.toLowerCase())
  );
}

export function attachInterceptors(
  axiosInstance,
  {
    getContextHeaders = () => ({}),
    getFallbackToken = () => '',
    onSessionExpired = null,
    onTokenRefreshed = null,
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
        sessionEpoch,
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
      } else {
        // Never leak cookies or credentials to untrusted external origins
        next.withCredentials = false;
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

      // If session changed (e.g. user logged out) while request was in flight, never trigger refresh or session-expired side effects
      if (meta.sessionEpoch !== undefined && meta.sessionEpoch !== sessionEpoch) {
        return Promise.reject(
          createNormalizedError({
            name: 'CanceledError',
            code: 'ERR_CANCELED',
          })
        );
      }

      const isAuthActionCall = isNonRefreshableAuthEndpoint(url);
      const isRefreshCall = url.toLowerCase().includes(API_ENDPOINTS.auth.refresh.toLowerCase());
      const canAttemptRefresh =
        status === 401 &&
        !originalConfig._retried &&
        !isAuthActionCall &&
        typeof refreshFn === 'function' &&
        isTrustedApiUrl(url);

      if (canAttemptRefresh) {
        // NEVER blindly replay unsafe financial mutations (POST/PUT/PATCH/DELETE) after refresh
        const isSafeRead = method === 'GET' || method === 'HEAD';
        const epochAtStart = sessionEpoch;

        try {
          if (!refreshPromise) {
            refreshPromise = Promise.resolve(refreshFn()).finally(() => {
              refreshPromise = null;
            });
          }
          const refreshResult = await refreshPromise;

          // Discard refreshed token if user logged out while refresh was pending
          if (epochAtStart !== sessionEpoch) {
            return Promise.reject(
              createNormalizedError({
                name: 'CanceledError',
                code: 'ERR_CANCELED',
              })
            );
          }

          const newToken =
            typeof refreshResult === 'string'
              ? refreshResult
              : refreshResult?.accessToken || refreshResult?.token || '';

          if (newToken) {
            setInMemoryAccessToken(newToken);
            if (typeof onTokenRefreshed === 'function') {
              onTokenRefreshed(
                typeof refreshResult === 'string' ? { accessToken: newToken } : refreshResult
              );
            }
            if (isSafeRead) {
              originalConfig._retried = true;
              originalConfig.headers = {
                ...(originalConfig.headers || {}),
                Authorization: `Bearer ${newToken}`,
              };
              return axiosInstance.request(originalConfig);
            }
          } else {
            throw new Error('Refresh response did not include an access token.');
          }
        } catch {
          if (epochAtStart === sessionEpoch) {
            refreshPromise = null;
            setInMemoryAccessToken('');
            onSessionExpired?.();
          }
          // Decode JSON ProblemDetails payloads wrapped inside a Blob (e.g., export endpoints)
      if (
        typeof Blob !== 'undefined' &&
        error?.response?.data instanceof Blob &&
        String(
          error.response.data.type ||
            error.response.headers?.['content-type'] ||
            error.response.headers?.get?.('content-type') ||
            ''
        )
          .toLowerCase()
          .includes('json')
      ) {
        try {
          const parsed = JSON.parse(await error.response.data.text());
          return Promise.reject(
            createNormalizedError({
              ...error,
              response: {
                ...error.response,
                data: parsed,
              },
            })
          );
        } catch {
          // Fall through to standard error normalization
        }
      }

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
                  detail:
                    'Your session expired while submitting a transaction. Refresh the record to verify state before saving again.',
                  code: 'MUTATION_NOT_REPLAYED',
                },
              },
            })
          );
        }
      }

      if (
        status === 401 &&
        isRefreshCall &&
        !isNonRefreshableAuthEndpoint(url.replace(API_ENDPOINTS.auth.refresh, ''))
      ) {
        setInMemoryAccessToken('');
        onSessionExpired?.();
      } else if (status === 401 && !canAttemptRefresh && !isAuthActionCall) {
        setInMemoryAccessToken('');
        onSessionExpired?.();
      }

      // Decode JSON ProblemDetails payloads wrapped inside a Blob (e.g., export endpoints)
      if (
        typeof Blob !== 'undefined' &&
        error?.response?.data instanceof Blob &&
        String(
          error.response.data.type ||
            error.response.headers?.['content-type'] ||
            error.response.headers?.get?.('content-type') ||
            ''
        )
          .toLowerCase()
          .includes('json')
      ) {
        try {
          const parsed = JSON.parse(await error.response.data.text());
          return Promise.reject(
            createNormalizedError({
              ...error,
              response: {
                ...error.response,
                data: parsed,
              },
            })
          );
        } catch {
          // Fall through to standard error normalization
        }
      }

      return Promise.reject(createNormalizedError(error));
    }
  );
}
