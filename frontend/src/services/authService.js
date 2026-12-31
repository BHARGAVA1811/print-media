/**
 * Authentication & Scoped Workspace Access Service.
 *
 * In API mode (`VITE_API_MODE=api`), integrates all 10 ASP.NET Core auth endpoints:
 *   1. POST /api/v1/auth/login
 *   2. POST /api/v1/auth/refresh
 *   3. POST /api/v1/auth/logout
 *   4. GET  /api/v1/auth/me
 *   5. GET  /api/v1/auth/validate
 *   6. GET  /api/v1/auth/permissions
 *   7. POST /api/v1/auth/select-company
 *   8. POST /api/v1/auth/change-password
 *   9. POST /api/v1/auth/forgot-password
 *  10. POST /api/v1/auth/reset-password
 *
 * Contains ZERO mock fallbacks in API mode.
 */

import apiClient from '../api/apiClient.js';
import { dataProvider } from '../providers/dataProvider.js';
import { API_ENDPOINTS } from '../api/apiEndpoints.js';
import { setInMemoryAccessToken } from '../api/apiInterceptors.js';
import { authAdapter } from '../adapters/authAdapter.js';
import { companyAdapter } from '../adapters/companyAdapter.js';
import { userAdapter } from '../adapters/userAdapter.js';
import { sessionService, sanitizeSessionUserProfile } from './sessionService.js';
import { userService } from './userService.js';
import { mockDataService } from './mockDataService.js';
import { STORAGE_KEYS } from '../storage/storageKeys.js';
import { storage } from '../utils/storage.js';
import {
  getRolePermissionSet,
  isUserAuthorizedForCompanyScope,
  resolveRoleDefinition,
} from './permissionService.js';
import {
  getUserBranchScopeForCompany,
  validatePasswordPolicy,
} from '../models/userModel.js';

function filterBranchesByUserScope(user, companyId, branches = []) {
  const active = branches.filter((b) => b.status === 'Active');
  if (!user) return [];
  const scope = getUserBranchScopeForCompany(user, companyId);
  if (scope.allBranches) return active;
  if (!scope.branchIds || scope.branchIds.length === 0) return [];
  const allowedSet = new Set(scope.branchIds.map((b) => String(b).trim().toUpperCase()));
  return active.filter(
    (b) =>
      allowedSet.has(String(b.id || '').toUpperCase()) ||
      allowedSet.has(String(b.legacyBranchKey || '').toUpperCase()) ||
      allowedSet.has(String(b.code || '').toUpperCase()) ||
      allowedSet.has(String(b.name || '').toUpperCase())
  );
}

function buildSessionSnapshot(userRecord) {
  const clean = sanitizeSessionUserProfile(userRecord);
  if (!clean) return null;
  const roleDef = resolveRoleDefinition(clean);
  const compIds = Array.isArray(clean.companyAssignments)
    ? clean.companyAssignments.map((a) => (typeof a === 'string' ? a : a?.companyId)).filter(Boolean)
    : [];
  return {
    ...clean,
    roleId: roleDef?.id || clean.roleId || '',
    role: roleDef?.name || clean.role || 'Viewer',
    defaultBranch: clean.defaultBranchId || clean.defaultBranch || '',
    allowedCompanies:
      clean.hasAllCompanies
        ? undefined
        : Array.isArray(clean.allowedCompanies) && clean.allowedCompanies.length > 0
          ? clean.allowedCompanies
          : compIds.length > 0
            ? compIds
            : undefined,
    allowedBranches:
      Array.isArray(clean.allowedBranches) && clean.allowedBranches.length > 0
        ? clean.allowedBranches
        : Array.isArray(clean.branchAssignments) && clean.branchAssignments.length > 0
          ? clean.branchAssignments.map((b) => b.branchId).filter(Boolean)
          : undefined,
    lastLogin: clean.lastLoginAt || clean.lastLogin || '',
  };
}

export const authService = {
  getStoredSession() {
    const stored = sessionService.getStoredSession();
    if (!stored) return null;
    if (!sessionService.isDemoSessionValid(stored)) {
      sessionService.clearSession();
      return null;
    }
    return stored;
  },

  saveSession(user, accessToken = '', options = {}) {
    return sessionService.saveSession(user, accessToken, options);
  },

  clearSession() {
    sessionService.clearSession();
  },

  getRememberedUsername() {
    return sessionService.getRememberedUsername();
  },

  saveRememberedUsername(username) {
    sessionService.saveRememberedUsername(username);
  },

  filterBranchesForUser(user, companyId, branches = []) {
    return filterBranchesByUserScope(user, companyId, branches);
  },

  /**
   * 1. POST /api/v1/auth/login
   */
  async login({ username, password, rememberUsername = false }) {
    if (!dataProvider.isMock()) {
      const payload = authAdapter.toLoginRequest({ username, password });
      const res = await dataProvider.dispatch({
        httpHandler: (http) =>
          http.post(API_ENDPOINTS.auth.login, payload, { withCredentials: true }),
      });
      const adapted = authAdapter.fromLoginResponse(res);
      if (!adapted.accessToken) {
        const err = new Error('Login response did not include a valid access token.');
        err.code = 'INVALID_RESPONSE';
        err.status = 502;
        throw err;
      }
      sessionService.saveRememberedUsername(rememberUsername ? payload.username : '');
      const savedUser = sessionService.saveSession(adapted.user, adapted.accessToken);
      return {
        user: savedUser,
        expiresAt: adapted.expiresAt,
        expiresInSeconds: adapted.expiresInSeconds,
        mustChangePassword: Boolean(savedUser?.mustChangePassword),
      };
    }

    return dataProvider.dispatch({
      mockOptions: { delayMs: 180 },
      mockHandler: async () => {
        const verifiedUser = await userService.verifyUserCredentials(username, password);
        const cleanUser = String(username || '').trim();
        sessionService.saveRememberedUsername(rememberUsername ? cleanUser : '');
        const sessionUser = buildSessionSnapshot({
          ...verifiedUser,
          token: 'mock-demo-session-marker',
        });
        const saved = sessionService.saveSession(sessionUser, '', { registerDemoSession: true });
        return {
          user: saved,
          mustChangePassword: Boolean(saved?.mustChangePassword),
        };
      },
    });
  },

  /**
   * 2. POST /api/v1/auth/refresh
   */
  async refreshSession() {
    if (!dataProvider.isMock()) {
      return dataProvider.dispatch({
        httpHandler: async (http) => {
          const res = await http.post(
            API_ENDPOINTS.auth.refresh,
            {},
            { withCredentials: true }
          );
          const adapted = authAdapter.fromLoginResponse(res);
          if (!adapted.accessToken) {
            const err = new Error('Refresh response did not include a valid access token.');
            err.code = 'INVALID_RESPONSE';
            err.status = 401;
            throw err;
          }
          const savedUser = sessionService.saveSession(adapted.user, adapted.accessToken);
          return {
            refreshed: true,
            user: savedUser,
            expiresAt: adapted.expiresAt,
            expiresInSeconds: adapted.expiresInSeconds,
          };
        },
      });
    }

    return dataProvider.dispatch({
      mockHandler: () => {
        const user = this.getStoredSession();
        if (!user) return { refreshed: false, user: null };
        const latest = user.id ? userService.getUserRecordSync(user.id) : null;
        if (latest && latest.status === 'Inactive') {
          this.clearSession();
          return { refreshed: false, user: null };
        }
        const nextUser = latest
          ? buildSessionSnapshot({ ...latest, sessionId: user.sessionId, token: user.token })
          : user;
        if (latest) sessionService.saveSession(nextUser);
        return { refreshed: true, user: nextUser };
      },
    });
  },

  /**
   * 3. POST /api/v1/auth/logout
   * Always terminates local session even if server-side revocation fails, and reports status.
   */
  async logout() {
    let serverRevoked = true;
    let warning = '';

    try {
      if (!dataProvider.isMock()) {
        await dataProvider.dispatch({
          httpHandler: (http) =>
            http.post(API_ENDPOINTS.auth.logout, {}, { withCredentials: true }),
        });
      }
    } catch (err) {
      serverRevoked = false;
      warning =
        err?.message ||
        'Signed out locally, but server-side session revocation could not be confirmed.';
    } finally {
      this.clearSession();
    }

    return {
      status: 'logged_out',
      serverRevoked,
      warning,
    };
  },

  /**
   * 4. GET /api/v1/auth/me
   */
  async getCurrentUser(options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const session = this.getStoredSession();
        if (!session) return null;
        if (!session.id) return session;
        const latest = userService.getUserRecordSync(session.id);
        if (!latest || latest.status === 'Inactive') {
          this.clearSession();
          return null;
        }
        const snapshot = buildSessionSnapshot({
          ...latest,
          sessionId: session.sessionId,
          token: session.token,
        });
        sessionService.saveSession(snapshot);
        return snapshot;
      },
      httpHandler: async (http) => {
        const res = await http.get(
          API_ENDPOINTS.auth.me,
          options?.signal ? { signal: options.signal } : {}
        );
        const profile = authAdapter.fromUserProfileDto(res);
        sessionService.saveSession(profile);
        return profile;
      },
    });
  },

  /**
   * 5. GET /api/v1/auth/validate
   * Distinguishes confirmed 401/403 invalid sessions from temporary network/server failures.
   */
  async validateSession(options = {}) {
    if (!dataProvider.isMock()) {
      try {
        const res = await dataProvider.dispatch({
          httpHandler: (http) =>
            http.get(
              API_ENDPOINTS.auth.validate,
              options?.signal ? { signal: options.signal } : {}
            ),
        });
        const validated = authAdapter.fromValidateSessionDto(res);
        return {
          valid: validated.valid,
          reason: validated.valid ? '' : 'invalid_session',
          userId: validated.userId,
          username: validated.username,
          expiresAt: validated.expiresAt,
          transientError: false,
        };
      } catch (err) {
        if (err?.isCanceled) throw err;
        const isConfirmedInvalid = err?.status === 401 || err?.status === 403;
        return {
          valid: false,
          reason: isConfirmedInvalid ? 'session_invalid' : 'network_error',
          transientError: !isConfirmedInvalid,
          errorMessage: err?.message || 'Unable to validate session.',
          status: err?.status || 0,
        };
      }
    }

    return dataProvider.dispatch({
      mockHandler: () => {
        const session = sessionService.getStoredSession();
        if (!session) return { valid: false, reason: 'no_session', user: null };
        if (!sessionService.isDemoSessionValid(session)) {
          this.clearSession();
          return { valid: false, reason: 'session_revoked', user: null };
        }
        if (session.id) {
          const record = userService.getUserRecordSync(session.id);
          if (record && record.status === 'Inactive') {
            this.clearSession();
            return { valid: false, reason: 'user_inactive', user: null };
          }
          if (!record && session.sessionId) {
            this.clearSession();
            return { valid: false, reason: 'user_deleted', user: null };
          }
          if (record) {
            const refreshed = buildSessionSnapshot({
              ...record,
              sessionId: session.sessionId,
              token: session.token,
            });
            sessionService.saveSession(refreshed);
            return {
              valid: true,
              reason: '',
              user: refreshed,
              mustChangePassword: Boolean(refreshed.mustChangePassword),
            };
          }
        }
        return {
          valid: true,
          reason: '',
          user: session,
          mustChangePassword: Boolean(session.mustChangePassword),
        };
      },
    });
  },

  /**
   * 6. GET /api/v1/auth/permissions
   */
  async getUserPermissions(user = null, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => getRolePermissionSet(user || this.getStoredSession()),
      httpHandler: async (http) => {
        const res = await http.get(
          API_ENDPOINTS.auth.permissions,
          options?.signal ? { signal: options.signal } : {}
        );
        return authAdapter.fromPermissionsDto(res);
      },
    });
  },

  /**
   * 7. POST /api/v1/auth/select-company
   */
  async selectCompany({ companyId, fyId, branchId = '' }) {
    if (!dataProvider.isMock()) {
      const payload = authAdapter.toSelectCompanyRequest({ companyId, fyId, branchId });
      const res = await dataProvider.dispatch({
        httpHandler: (http) => http.post(API_ENDPOINTS.auth.selectCompany, payload),
      });
      const maybeToken = res?.accessToken || res?.token || '';
      if (maybeToken) {
        setInMemoryAccessToken(maybeToken);
      }
      return {
        company: res?.company ? companyAdapter.fromCompanyDto(res.company) : null,
        fy: res?.fy ? companyAdapter.fromFinancialYearDto(res.fy) : null,
        branchKey: String(res?.branchKey ?? ''),
        branches: Array.isArray(res?.branches)
          ? res.branches.map((b) => ({
              ...b,
              id: b.id,
              companyId: b.companyId,
              code: b.code,
              name: b.name,
              shortName: b.shortName || b.name,
              status: b.status || (b.isActive === false ? 'Inactive' : 'Active'),
            }))
          : [],
        accessToken: maybeToken || '',
      };
    }

    throw new Error('Use companyService.selectCompanyAndYear in mock mode.');
  },

  async getAccessibleCompanies(userOverride = null) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const user = userOverride || this.getStoredSession();
        if (!user) return [];
        const allActive = mockDataService
          .getCompanies()
          .filter((c) => c.status !== 'Inactive' && c.isActive !== false);
        return allActive.filter((c) => isUserAuthorizedForCompanyScope(user, c.id));
      },
      httpHandler: async (http) => {
        const res = await http.get(API_ENDPOINTS.context.companies, {
          params: { status: 'Active' },
        });
        const list = Array.isArray(res) ? res.map((c) => companyAdapter.fromCompanyDto(c)) : [];
        return list.filter((c) => c.status !== 'Inactive' && c.isActive !== false);
      },
    });
  },

  async getAccessibleBranches(companyId = '', userOverride = null) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const targetCompanyId =
          companyId || storage.get(STORAGE_KEYS.SELECTED_COMPANY, null)?.id || '';
        if (!targetCompanyId) return [];
        const user = userOverride || this.getStoredSession();
        if (!user) return [];
        if (!isUserAuthorizedForCompanyScope(user, targetCompanyId)) return [];
        const activeBranches = mockDataService.getBranches(targetCompanyId, { activeOnly: true });
        return filterBranchesByUserScope(user, targetCompanyId, activeBranches);
      },
      httpHandler: (http) =>
        http.get(API_ENDPOINTS.context.companyBranches(companyId)),
    });
  },

  async updateMyProfile(patch = {}) {
    if (!dataProvider.isMock()) {
      return dataProvider.dispatch({
        httpHandler: async () => {
          const dto = userAdapter.toProfileUpdateRequest(patch);
          const res = await apiClientPut(dto);
          const adapted = userAdapter.fromDto(res);
          const session = sessionService.getStoredSession();
          const merged = buildSessionSnapshot({ ...session, ...adapted });
          sessionService.saveSession(merged);
          return merged;
        },
      });
    }

    const session = this.getStoredSession();
    if (!session || !session.id) {
      throw new Error('You must be signed in to update your profile.');
    }
    const updated = await userService.updateSelfProfile(session.id, patch);
    const snapshot = buildSessionSnapshot({
      ...updated,
      sessionId: session.sessionId,
      token: session.token,
    });
    sessionService.saveSession(snapshot);
    return snapshot;
  },

  /**
   * 8. POST /api/v1/auth/change-password
   * Backend revokes all refresh tokens & clears the refresh cookie on success (`requiresReauth: true`).
   */
  async changePassword({ currentPassword, newPassword, confirmPassword }) {
    if (!dataProvider.isMock()) {
      const payload = authAdapter.toChangePasswordRequest({ currentPassword, newPassword });
      const res = await dataProvider.dispatch({
        httpHandler: (http) =>
          http.post(API_ENDPOINTS.auth.changePassword, payload, { withCredentials: true }),
      });
      return {
        status: res?.status || 'password_changed',
        requiresReauth: true,
        message: 'Password changed successfully. Please sign in again with your new password.',
      };
    }

    return dataProvider.dispatch({
      mockOptions: { delayMs: 120 },
      mockHandler: async () => {
        const session = this.getStoredSession();
        if (!session || !session.id) {
          throw new Error('You must be signed in to change your password.');
        }
        if (!currentPassword) {
          throw new Error('Current password is required.');
        }
        if (!newPassword) {
          throw new Error('New password is required.');
        }
        if (confirmPassword !== undefined && newPassword !== confirmPassword) {
          throw new Error('New password and confirmation do not match.');
        }
        if (currentPassword === newPassword) {
          throw new Error('New password must be different from your current password.');
        }

        const isCurrentValid = await userService.verifyCurrentPasswordForUser(
          session.id,
          currentPassword
        );
        if (!isCurrentValid) {
          throw new Error('Current password is incorrect.');
        }

        const policy = validatePasswordPolicy(newPassword, { username: session.username });
        if (!policy.valid) {
          throw new Error(policy.error);
        }

        const updatedUser = await userService.updateUserCredential(session.id, newPassword, {
          mustChangePassword: false,
          actor: session,
          auditAction: 'PASSWORD_CHANGED',
        });

        sessionService.revokeAllSessionsForUser(session.id, {
          exceptSessionId: session.sessionId,
        });
        const refreshed = buildSessionSnapshot({
          ...updatedUser,
          sessionId: session.sessionId,
          token: session.token,
        });
        sessionService.saveSession(refreshed);
        return { status: 'password_updated', user: refreshed, requiresReauth: false };
      },
    });
  },

  /**
   * 9. POST /api/v1/auth/forgot-password
   */
  async forgotPassword({ usernameOrEmail }) {
    if (dataProvider.isMock()) {
      throw new Error(
        'Forgot Password requires the connected backend API. Please configure VITE_API_MODE=api.'
      );
    }
    const payload = authAdapter.toForgotPasswordRequest({ usernameOrEmail });
    const res = await dataProvider.dispatch({
      httpHandler: () =>
        apiClient.requestNormalized({
          method: 'POST',
          url: API_ENDPOINTS.auth.forgotPassword,
          data: payload,
        }),
    });
    return authAdapter.fromForgotPasswordResponse(res);
  },

  /**
   * 10. POST /api/v1/auth/reset-password
   */
  async resetPassword({ usernameOrEmail, token, newPassword }) {
    if (dataProvider.isMock()) {
      throw new Error(
        'Reset Password requires the connected backend API. Please configure VITE_API_MODE=api.'
      );
    }
    const payload = authAdapter.toResetPasswordRequest({ usernameOrEmail, token, newPassword });
    const res = await dataProvider.dispatch({
      httpHandler: () =>
        apiClient.requestNormalized({
          method: 'POST',
          url: API_ENDPOINTS.auth.resetPassword,
          data: payload,
          withCredentials: true,
        }),
    });
    return authAdapter.fromResetPasswordResponse(res);
  },

  async completeFirstLoginPasswordChange({ newPassword, confirmPassword }) {
    if (!dataProvider.isMock()) {
      return dataProvider.dispatch({
        httpHandler: (http) =>
          http.post(API_ENDPOINTS.auth.firstLoginPasswordChange, { newPassword, confirmPassword }),
      });
    }

    return dataProvider.dispatch({
      mockOptions: { delayMs: 120 },
      mockHandler: async () => {
        const session = this.getStoredSession();
        if (!session || !session.id) {
          throw new Error('No active sign-in session found. Please log in again.');
        }
        if (!newPassword) {
          throw new Error('New password is required.');
        }
        if (newPassword !== confirmPassword) {
          throw new Error('New password and confirmation do not match.');
        }

        const isSameAsTemp = await userService.verifyCurrentPasswordForUser(
          session.id,
          newPassword
        );
        if (isSameAsTemp) {
          throw new Error('Please choose a new password different from your temporary password.');
        }

        const policy = validatePasswordPolicy(newPassword, { username: session.username });
        if (!policy.valid) {
          throw new Error(policy.error);
        }

        const updatedUser = await userService.updateUserCredential(session.id, newPassword, {
          mustChangePassword: false,
          actor: session,
          auditAction: 'FIRST_LOGIN_PASSWORD_CHANGED',
        });

        sessionService.revokeAllSessionsForUser(session.id, {
          exceptSessionId: session.sessionId,
        });
        const refreshed = buildSessionSnapshot({
          ...updatedUser,
          sessionId: session.sessionId,
          token: session.token,
        });
        sessionService.saveSession(refreshed);
        return { status: 'password_updated', user: refreshed };
      },
    });
  },
};

async function apiClientPut(dto) {
  const { httpDataProvider } = await import('../providers/httpDataProvider.js');
  return httpDataProvider.put(API_ENDPOINTS.users.me, dto);
}
