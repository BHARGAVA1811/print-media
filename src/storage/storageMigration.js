/**
 * Non-Destructive LocalStorage Schema Version Tracking & Migration Guard (Phase 13).
 * Never calls localStorage.clear() and never overwrites existing customer/invoice/accounting records.
 */

import { CURRENT_STORAGE_SCHEMA_VERSION, STORAGE_KEYS } from './storageKeys.js';
import { validateMockDatabaseSnapshot } from './storageValidation.js';

export function ensureStorageSchemaMeta(storageApi) {
  const meta = storageApi.get(STORAGE_KEYS.STORAGE_META, null);
  const existingDb = storageApi.get(STORAGE_KEYS.MOCK_DB, null);

  if (existingDb) {
    const check = validateMockDatabaseSnapshot(existingDb);
    if (!check.valid) {
      return { migrated: false, valid: false, reason: check.reason };
    }
  }

  if (!meta || Number(meta.version || 0) < CURRENT_STORAGE_SCHEMA_VERSION) {
    storageApi.set(STORAGE_KEYS.STORAGE_META, {
      version: CURRENT_STORAGE_SCHEMA_VERSION,
      previousVersion: Number(meta?.version || 0),
      updatedAt: new Date().toISOString(),
      nonDestructive: true,
    });
    return { migrated: true, valid: true, reason: '' };
  }

  return { migrated: false, valid: true, reason: '' };
}
