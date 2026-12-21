/**
 * Unified Data Provider Switch (Phase 13).
 * Routes module service requests to LocalStorage Mock Provider (`mock`) or HTTP REST Provider (`api`)
 * strictly based on `VITE_API_MODE` environment configuration. UI never branches on active mode.
 */

import { API_CONFIG, isMockApiMode } from '../api/apiConfig.js';
import { mockDataProvider } from './mockDataProvider.js';
import { httpDataProvider } from './httpDataProvider.js';

import { createNormalizedError } from '../api/apiErrorHandler.js';

export const dataProvider = {
  get mode() {
    return API_CONFIG.mode;
  },

  isMock() {
    return isMockApiMode();
  },

  /**
   * Standard unified dispatch:
   * - In `mock` mode: executes `mockHandler()` safely without hitting network.
   * - In `api` mode: executes `httpHandler(httpDataProvider)` cleanly without falling back to mock on error.
   */
  async dispatch({ mode = '', mockHandler, httpHandler, mockOptions = {} }) {
    const useMock = mode ? String(mode).toLowerCase() === 'mock' : isMockApiMode();
    if (useMock) {
      if (typeof mockHandler !== 'function') {
        throw new Error('Mock handler missing for this operation.');
      }
      return mockDataProvider.execute(mockHandler, mockOptions);
    }
    if (typeof httpHandler !== 'function') {
      throw new Error('HTTP handler not yet configured for real API mode.');
    }
    try {
      return await httpHandler(httpDataProvider);
    } catch (err) {
      throw createNormalizedError(err);
    }
  },
};

export { mockDataProvider, httpDataProvider };
