import { sessionService } from '../services/sessionService.js';

/**
 * Context-Scoped In-Memory API Query Cache (Phase 13).
 * Prevents cross-company/cross-branch/cross-FY data leakage and supports
 * targeted prefix invalidation after mutations.
 */

const cacheStore = new Map();

function buildScopedKey(key, explicitScope = null) {
  const ctx = explicitScope || sessionService.getActiveContext();
  const companyId = ctx?.companyId || 'default-company';
  const branchId = ctx?.branchId || 'default-branch';
  const fyId = ctx?.fyId || 'default-fy';
  return `${companyId}::${branchId}::${fyId}::${key}`;
}

export const apiCache = {
  get(key, ttlMs = 30000, scope = null) {
    const scopedKey = buildScopedKey(key, scope);
    const entry = cacheStore.get(scopedKey);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      cacheStore.delete(scopedKey);
      return null;
    }
    return entry.value;
  },

  set(key, value, ttlMs = 30000, scope = null) {
    const scopedKey = buildScopedKey(key, scope);
    cacheStore.set(scopedKey, {
      value,
      expiresAt: Date.now() + Math.max(0, Number(ttlMs) || 0),
    });
  },

  invalidate(key, scope = null) {
    cacheStore.delete(buildScopedKey(key, scope));
  },

  invalidateByPrefix(prefix = '') {
    if (!prefix) {
      cacheStore.clear();
      return;
    }
    for (const fullKey of cacheStore.keys()) {
      const parts = fullKey.split('::');
      const rawKey = parts.slice(3).join('::');
      if (rawKey.startsWith(prefix)) {
        cacheStore.delete(fullKey);
      }
    }
  },

  clearAll() {
    cacheStore.clear();
  },
};

if (typeof window !== 'undefined') {
  window.addEventListener('app-context-changed', () => {
    apiCache.clearAll();
  });
  window.addEventListener('auth-session-expired', () => {
    apiCache.clearAll();
  });
}
