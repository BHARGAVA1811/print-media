/**
 * Storage Serialization, Integrity & Quota Validation Helpers (Phase 13).
 */

export function safeJsonParse(raw, fallback = null) {
  if (raw === null || raw === undefined || raw === '') {
    return { ok: true, value: fallback };
  }
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    return { ok: false, value: fallback, error: err };
  }
}

export function isQuotaExceededError(err) {
  return (
    err?.name === 'QuotaExceededError' ||
    err?.code === 22 ||
    err?.code === 1014
  );
}

export function validateMockDatabaseSnapshot(db) {
  if (!db || typeof db !== 'object' || Array.isArray(db)) {
    return { valid: false, reason: 'Mock database snapshot must be a non-null object.' };
  }
  const requiredArrays = ['clients', 'releaseOrders', 'clientBills', 'accounts', 'accountGroups'];
  for (const key of requiredArrays) {
    if (key in db && !Array.isArray(db[key])) {
      return { valid: false, reason: `Collection "${key}" is corrupted (expected array).` };
    }
  }
  return { valid: true, reason: '' };
}
