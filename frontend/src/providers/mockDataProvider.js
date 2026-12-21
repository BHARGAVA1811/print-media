/**
 * Mock Data Provider (Phase 13).
 * Executes frontend LocalStorage mock handlers safely as asynchronous Promises,
 * optionally wrapping responses in standard paginated or success envelopes.
 */

import { mockDelay } from '../api/apiClient.js';
import {
  buildPaginatedResponse,
  buildSuccessResponse,
} from '../api/apiResponseHandler.js';
import { createNormalizedError } from '../api/apiErrorHandler.js';

export const mockDataProvider = {
  async execute(handlerFn, { delayMs = 45, envelope = false, page, pageSize } = {}) {
    try {
      const result = await handlerFn();
      if (envelope && Array.isArray(result) && page && pageSize) {
        const p = Math.max(1, Number(page));
        const ps = Math.max(1, Number(pageSize));
        const slice = result.slice((p - 1) * ps, p * ps);
        return await mockDelay(
          buildPaginatedResponse(slice, { page: p, pageSize: ps, totalRecords: result.length }),
          delayMs
        );
      }
      return await mockDelay(
        envelope ? buildSuccessResponse(result) : result,
        delayMs
      );
    } catch (err) {
      throw createNormalizedError(err);
    }
  },
};
