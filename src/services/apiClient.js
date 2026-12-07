/**
 * Backward-Compatible API Client Facade (Phase 13).
 * Re-exports the standardized `src/api/apiClient.js` client so all existing module services
 * automatically gain AbortController, Context headers, ProblemDetails error handling, and mock switching.
 */

export {
  default,
  USE_MOCK_API,
  mockDelay,
  createAbortController,
  createIdempotencyKey,
  withIdempotencyConfig,
  withConcurrencyConfig,
} from '../api/apiClient';
export { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
export { API_CONFIG, isMockApiMode, isRealApiMode } from '../api/apiConfig';
