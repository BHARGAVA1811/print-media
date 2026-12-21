/**
 * Frontend Session State Helper (Phase 13).
 * Never persists production passwords or refresh tokens in LocalStorage;
 * short-lived API access tokens are held in memory when operating in HTTP API mode.
 */

import { storageService } from '../storage/storageService.js';
import { STORAGE_KEYS } from '../storage/storageKeys.js';
import { getInMemoryAccessToken, setInMemoryAccessToken } from '../api/apiInterceptors.js';

const FORBIDDEN_FIELDS = ['password', 'refreshToken', 'secret', 'connectionString'];

export function sanitizeSessionUserProfile(user) {
  if (!user || typeof user !== 'object') return null;
  const clean = { ...user };
  for (const key of FORBIDDEN_FIELDS) {
    delete clean[key];
  }
  return clean;
}

export const sessionService = {
  getStoredSession() {
    return storageService.get(STORAGE_KEYS.AUTH_USER, null);
  },

  saveSession(user, accessToken = '') {
    const clean = sanitizeSessionUserProfile(user);
    if (!clean) return null;
    if (accessToken) {
      setInMemoryAccessToken(accessToken);
      // Do not persist real bearer tokens inside LocalStorage; store minimal session marker only
      delete clean.token;
    }
    storageService.set(STORAGE_KEYS.AUTH_USER, clean);
    return clean;
  },

  clearSession() {
    setInMemoryAccessToken('');
    storageService.remove(STORAGE_KEYS.AUTH_USER);
  },

  getAccessToken() {
    return getInMemoryAccessToken() || this.getStoredSession()?.token || '';
  },

  getRememberedUsername() {
    return storageService.get(STORAGE_KEYS.REMEMBERED_USERNAME, '');
  },

  saveRememberedUsername(username) {
    if (username) {
      storageService.set(STORAGE_KEYS.REMEMBERED_USERNAME, String(username).trim());
    } else {
      storageService.remove(STORAGE_KEYS.REMEMBERED_USERNAME);
    }
  },

  getActiveContext() {
    const company = storageService.get(STORAGE_KEYS.SELECTED_COMPANY, null);
    const fy = storageService.get(STORAGE_KEYS.SELECTED_FY, null);
    const branchId = storageService.get(STORAGE_KEYS.SELECTED_BRANCH, '');
    return {
      companyId: company?.id || '',
      fyId: fy?.id || '',
      branchId: branchId || '',
    };
  },
};
