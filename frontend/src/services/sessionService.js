/**
 * Frontend Session State Helper.
 * Never persists production passwords, password verifiers, salts, or refresh tokens
 * in LocalStorage; short-lived API access tokens are held in memory in HTTP API mode.
 *
 * In demonstration mode, tracks active session metadata in a separate LocalStorage key
 * (`pm_billing_demo_sessions_v1`) so deactivating a user or resetting a password can
 * invalidate affected demonstration sessions cleanly.
 */

import { storageService } from '../storage/storageService.js';
import { STORAGE_KEYS } from '../storage/storageKeys.js';
import {
  bumpSessionEpoch,
  getInMemoryAccessToken,
  setInMemoryAccessToken,
} from '../api/apiInterceptors.js';
import { apiCache } from '../utils/apiCache.js';
import { isMockApiMode } from '../api/apiConfig.js';
import { FORBIDDEN_USER_FIELDS } from '../models/userModel.js';
import { clearRegisteredFinancialYears } from '../models/financialYearModel.js';

export function sanitizeSessionUserProfile(user) {
  if (!user || typeof user !== 'object') return null;
  const clean = { ...user };
  for (const key of FORBIDDEN_USER_FIELDS) {
    delete clean[key];
  }
  return clean;
}

function generateSessionId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return `ses_${globalThis.crypto.randomUUID()}`;
  }
  return `ses_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readSessionRegistry() {
  const reg = storageService.get(STORAGE_KEYS.SESSION_REGISTRY, null);
  return reg && typeof reg === 'object' && !Array.isArray(reg) ? reg : {};
}

function writeSessionRegistry(reg) {
  storageService.set(STORAGE_KEYS.SESSION_REGISTRY, reg);
}

export const sessionService = {
  getStoredSession() {
    return storageService.get(STORAGE_KEYS.AUTH_USER, null);
  },

  saveSession(user, accessToken = '', { registerDemoSession = false } = {}) {
    const clean = sanitizeSessionUserProfile(user);
    if (!clean) return null;
    if (accessToken) {
      setInMemoryAccessToken(accessToken);
      delete clean.token;
    }
    if (registerDemoSession && clean.id) {
      const sessionId = clean.sessionId || generateSessionId();
      clean.sessionId = sessionId;
      const reg = readSessionRegistry();
      reg[sessionId] = {
        sessionId,
        userId: clean.id,
        username: clean.username || '',
        createdAt: new Date().toISOString(),
        lastValidatedAt: new Date().toISOString(),
        revoked: false,
      };
      writeSessionRegistry(reg);
    }
    storageService.set(STORAGE_KEYS.AUTH_USER, clean);
    return clean;
  },

  isDemoSessionValid(sessionUser) {
    if (!sessionUser) return false;
    if (!sessionUser.sessionId) return true; // backward compat for legacy/test session objects
    const reg = readSessionRegistry();
    const entry = reg[sessionUser.sessionId];
    if (!entry) return false;
    if (entry.revoked) return false;
    if (entry.userId && sessionUser.id && entry.userId !== sessionUser.id) return false;
    return true;
  },

  revokeDemoSessionById(sessionId) {
    if (!sessionId) return;
    const reg = readSessionRegistry();
    if (reg[sessionId]) {
      reg[sessionId] = { ...reg[sessionId], revoked: true, revokedAt: new Date().toISOString() };
      writeSessionRegistry(reg);
    }
  },

  revokeAllSessionsForUser(userId, { exceptSessionId = '' } = {}) {
    if (!userId) return 0;
    const reg = readSessionRegistry();
    let count = 0;
    const nowIso = new Date().toISOString();
    for (const [sid, entry] of Object.entries(reg)) {
      if (entry && entry.userId === userId && sid !== exceptSessionId && !entry.revoked) {
        reg[sid] = { ...entry, revoked: true, revokedAt: nowIso };
        count += 1;
      }
    }
    if (count > 0) writeSessionRegistry(reg);
    return count;
  },

  clearSession() {
    const current = this.getStoredSession();
    if (current?.sessionId) {
      this.revokeDemoSessionById(current.sessionId);
    }
    bumpSessionEpoch();
    apiCache.clearAll();
    clearRegisteredFinancialYears();
    setInMemoryAccessToken('');
    storageService.remove(STORAGE_KEYS.AUTH_USER);
  },

  getAccessToken() {
    return getInMemoryAccessToken() || (isMockApiMode() ? this.getStoredSession()?.token || '' : '');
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
