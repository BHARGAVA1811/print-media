/**
 * Centralized Browser Storage Service (Phase 13).
 * Isolates LocalStorage access, handles malformed JSON & quota exceptions safely,
 * provides company/branch scoped record helpers, and never wipes existing data.
 */

import { STORAGE_PREFIX } from './storageKeys.js';
import { isQuotaExceededError, safeJsonParse } from './storageValidation.js';
import { ensureStorageSchemaMeta } from './storageMigration.js';

function hasLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export const storageService = {
  get(key, fallback = null) {
    if (!hasLocalStorage()) return fallback;
    try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
      const parsed = safeJsonParse(raw, fallback);
      return parsed.ok ? parsed.value : fallback;
    } catch {
      return fallback;
    }
  },

  set(key, value, { throwOnQuota = false } = {}) {
    if (!hasLocalStorage()) return false;
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
      return true;
    } catch (err) {
      if (throwOnQuota || isQuotaExceededError(err)) {
        const quotaErr = new Error(
          'Browser storage capacity exceeded. Archive or remove large uploaded assets cleanly.'
        );
        quotaErr.code = 'STORAGE_QUOTA_EXCEEDED';
        if (throwOnQuota) throw quotaErr;
      }
      return false;
    }
  },

  update(key, updaterFn, fallback = null) {
    const current = this.get(key, fallback);
    const next = typeof updaterFn === 'function' ? updaterFn(current) : current;
    this.set(key, next);
    return next;
  },

  remove(key) {
    if (!hasLocalStorage()) return;
    try {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    } catch {
      // Ignore restricted storage removal errors
    }
  },

  getScoped(key, { companyId = '', branchId = '' } = {}, fallback = null) {
    const scopeSuffix = [companyId, branchId].filter(Boolean).join('_');
    return this.get(scopeSuffix ? `${key}_${scopeSuffix}` : key, fallback);
  },

  setScoped(key, { companyId = '', branchId = '' } = {}, value) {
    const scopeSuffix = [companyId, branchId].filter(Boolean).join('_');
    return this.set(scopeSuffix ? `${key}_${scopeSuffix}` : key, value);
  },

  initAndVerifySchema() {
    return ensureStorageSchemaMeta(this);
  },
};

export default storageService;
