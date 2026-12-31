/**
 * Canonical Registry of Existing Application LocalStorage Keys (Phase 13).
 * Preserves every existing `pm_billing_*` key to guarantee zero data loss across upgrades.
 */

export const STORAGE_PREFIX = 'pm_billing_';
export const CURRENT_STORAGE_SCHEMA_VERSION = 14;

export const STORAGE_KEYS = Object.freeze({
  AUTH_USER: 'auth_user',
  REMEMBERED_USERNAME: 'remembered_username',
  SELECTED_COMPANY: 'selected_company',
  SELECTED_FY: 'selected_fy',
  SELECTED_BRANCH: 'active_branch',
  COMPANY_BRANCH_PREFS: 'company_branch_prefs',
  SIDEBAR_COLLAPSED: 'sidebar_collapsed',
  FAVORITES_LEGACY: 'favorites',
  NOTIFICATIONS: 'notifications',
  MOCK_DB: 'agency_mock_db_v1',
  STORAGE_META: 'storage_schema_meta',
  // Demonstration-only separate credential verifiers & active session registry
  USER_CREDENTIALS: 'demo_credentials_v1',
  SESSION_REGISTRY: 'demo_sessions_v1',
});

export function getUserFavoritesStorageKey(username = 'admin') {
  const safeUser = String(username || 'admin').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return `favorites_${safeUser}`;
}
