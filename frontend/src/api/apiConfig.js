/**
 * Centralized API Environment Configuration (Phase 13).
 * Defaults safely to frontend `mock` mode so existing demo workflows never break.
 * Note: All VITE_ environment variables are public to the browser bundle.
 */

const rawEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

const resolvedMode = (() => {
  if (rawEnv.VITE_API_MODE) {
    return String(rawEnv.VITE_API_MODE).trim().toLowerCase() === 'api' ? 'api' : 'mock';
  }
  if (rawEnv.VITE_USE_MOCK_API === 'false') return 'api';
  return 'mock';
})();

/**
 * Normalizes a configured API base URL so trailing slashes and duplicate `/api/v1`
 * segments never occur, and appends `/api/v1` if only an origin host is provided.
 */
export function normalizeApiBaseUrl(rawUrl = '', fallback = 'http://localhost:5000/api/v1') {
  const input = String(rawUrl || fallback).trim();
  if (!input) return fallback;
  let cleaned = input.replace(/\/+$/, '');
  // Collapse accidentally duplicated trailing `/api/v1` segments
  while (/\/api\/v1\/api\/v1$/i.test(cleaned)) {
    cleaned = cleaned.replace(/\/api\/v1$/i, '');
  }
  if (!/\/api\/v\d+$/i.test(cleaned)) {
    cleaned = `${cleaned}/api/v1`;
  }
  return cleaned;
}

export const API_CONFIG = Object.freeze({
  mode: resolvedMode,
  baseURL: normalizeApiBaseUrl(rawEnv.VITE_API_BASE_URL, 'http://localhost:5000/api/v1'),
  timeout: Math.max(5000, Number(rawEnv.VITE_API_TIMEOUT || 30000)),
  appName: rawEnv.VITE_APP_NAME || 'Billing Software for Print Media',
  appEnv: rawEnv.VITE_APP_ENV || (rawEnv.MODE === 'production' ? 'production' : 'development'),
  enableApiLogging:
    rawEnv.VITE_ENABLE_API_LOGGING === 'true' && rawEnv.MODE !== 'production',
});

export function isMockApiMode() {
  return API_CONFIG.mode !== 'api';
}

export function isRealApiMode() {
  return API_CONFIG.mode === 'api';
}

/**
 * Verifies a request target matches our configured trusted API origin before attaching tokens.
 * Prevents bearer token leakage to arbitrary external URLs.
 */
export function isTrustedApiUrl(targetUrl = '') {
  if (!targetUrl) return true;
  const s = String(targetUrl).trim();
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  try {
    const base = new URL(API_CONFIG.baseURL, 'http://localhost');
    const dest = new URL(s, base);
    return dest.origin === base.origin;
  } catch {
    return false;
  }
}
