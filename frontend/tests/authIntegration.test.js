import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { API_ENDPOINTS } from '../src/api/apiEndpoints.js';
import {
  attachInterceptors,
  bumpSessionEpoch,
  getInMemoryAccessToken,
  setInMemoryAccessToken,
} from '../src/api/apiInterceptors.js';
import { normalizeApiError } from '../src/api/apiErrorHandler.js';
import { authAdapter } from '../src/adapters/authAdapter.js';
import {
  createEmptyPermissionSet,
  getRolePermissionSet,
} from '../src/services/permissionService.js';

describe('Authentication & Authorization API Integration', () => {
  it('registers all 10 required Authentication endpoints centrally', () => {
    assert.equal(API_ENDPOINTS.auth.login, '/auth/login');
    assert.equal(API_ENDPOINTS.auth.refresh, '/auth/refresh');
    assert.equal(API_ENDPOINTS.auth.logout, '/auth/logout');
    assert.equal(API_ENDPOINTS.auth.me, '/auth/me');
    assert.equal(API_ENDPOINTS.auth.validate, '/auth/validate');
    assert.equal(API_ENDPOINTS.auth.permissions, '/auth/permissions');
    assert.equal(API_ENDPOINTS.auth.selectCompany, '/auth/select-company');
    assert.equal(API_ENDPOINTS.auth.changePassword, '/auth/change-password');
    assert.equal(API_ENDPOINTS.auth.forgotPassword, '/auth/forgot-password');
    assert.equal(API_ENDPOINTS.auth.resetPassword, '/auth/reset-password');
  });

  it('maps LoginResponseDto, UserProfileDto (allowedCompanyIds), ValidateSessionDto, and PermissionsResponseDto accurately', () => {
    const loginMapped = authAdapter.fromLoginResponse({
      accessToken: 'jwt-sample',
      tokenType: 'Bearer',
      expiresAt: '2026-12-28T18:00:00Z',
      expiresInSeconds: 900,
      user: {
        id: 'USR-1',
        username: 'jdoe',
        fullName: 'Jane Doe',
        role: 'Accountant',
        email: 'jane@example.com',
        department: 'Accounts',
        avatarInitials: 'JD',
        defaultBranch: 'BR-1',
        allowedBranches: ['BR-1', 'BR-2'],
        allowedCompanyIds: ['KCPL', 'NPMP'],
        permissions: ['view', 'post'],
        lastLogin: '2026-12-28T12:00:00Z',
      },
    });
    assert.equal(loginMapped.accessToken, 'jwt-sample');
    assert.equal(loginMapped.expiresInSeconds, 900);
    assert.deepEqual(loginMapped.user.allowedCompanyIds, ['KCPL', 'NPMP']);
    assert.deepEqual(loginMapped.user.allowedCompanies, ['KCPL', 'NPMP']);
    assert.deepEqual(loginMapped.user.permissions, ['view', 'post']);

    const validated = authAdapter.fromValidateSessionDto({
      valid: true,
      userId: 'USR-1',
      username: 'jdoe',
      expiresAt: '2026-12-28T18:00:00Z',
    });
    assert.equal(validated.valid, true);
    assert.equal(validated.userId, 'USR-1');

    const perms = authAdapter.fromPermissionsDto({
      role: 'Viewer',
      view: true,
      create: false,
      edit: false,
      delete: false,
      cancel: false,
      approve: false,
      finalize: false,
      post: false,
      reverse: false,
      print: true,
      download: true,
      export: false,
      manageSettings: false,
      manageCompanies: false,
      manageBranches: false,
      viewInternalCommercials: false,
      viewPayroll: false,
      manageBranding: false,
      manageSignatures: false,
      permissions: ['view', 'print', 'download'],
    });
    assert.equal(perms.isServerVerified, true);
    assert.equal(perms.view, true);
    assert.equal(perms.create, false);
    assert.equal(perms.viewPayroll, false);
    assert.equal(perms.manageCompanies, false);
    assert.equal(perms.viewAdministration, false);

    // Empty permissions must deny ALL access (never fall back to mock roles!)
    const emptyUserPerms = getRolePermissionSet({
      id: 'USR-ZERO',
      username: 'limited',
      role: 'Admin',
      permissions: [],
    });
    assert.equal(emptyUserPerms.view, false);
    assert.equal(emptyUserPerms.create, false);
    assert.equal(emptyUserPerms.manageUsers, false);
    assert.equal(emptyUserPerms.viewDashboard, false);

    const blank = createEmptyPermissionSet();
    assert.equal(blank.view, false);
    assert.equal(blank.manageSettings, false);
  });

  it('builds exact ForgotPassword, ResetPassword, ChangePassword, and SelectCompany request payloads', () => {
    assert.deepEqual(authAdapter.toForgotPasswordRequest({ usernameOrEmail: ' jane@example.com ' }), {
      usernameOrEmail: 'jane@example.com',
    });
    const forgotRes = authAdapter.fromForgotPasswordResponse({
      success: true,
      message: 'If an active account matches...',
      data: { status: 'reset_requested' },
    });
    assert.equal(forgotRes.status, 'reset_requested');
    assert.equal(forgotRes.devResetToken, null);

    assert.deepEqual(
      authAdapter.toResetPasswordRequest({
        usernameOrEmail: ' jdoe ',
        token: ' tok-123 ',
        newPassword: 'NewPassword@123',
      }),
      { usernameOrEmail: 'jdoe', token: 'tok-123', newPassword: 'NewPassword@123' }
    );

    assert.deepEqual(
      authAdapter.toChangePasswordRequest({
        currentPassword: 'OldPassword@1',
        newPassword: 'NewPassword@2',
      }),
      { currentPassword: 'OldPassword@1', newPassword: 'NewPassword@2' }
    );

    assert.deepEqual(
      authAdapter.toSelectCompanyRequest({ companyId: 'KCPL', fyId: '2026-2027', branchId: 'ALL' }),
      { companyId: 'KCPL', fyId: '2026-2027' }
    );
    assert.deepEqual(
      authAdapter.toSelectCompanyRequest({ companyId: 'KCPL', fyId: '2026-2027', branchId: 'BR-1' }),
      { companyId: 'KCPL', fyId: '2026-2027', branchId: 'BR-1' }
    );
  });

  it('normalizes HTTP 423 account lockout cleanly', () => {
    const locked = normalizeApiError({
      response: {
        status: 423,
        data: { detail: 'Account is temporarily locked.' },
      },
    });
    assert.equal(locked.status, 423);
    assert.equal(locked.code, 'ACCOUNT_LOCKED');
    assert.match(locked.message, /locked/i);
  });

  it('does not refresh on 401 from login/forgot/reset, queues concurrent refreshes, and blocks post-logout token restoration', async () => {
    let refreshCount = 0;
    let expiredCount = 0;
    let refreshedEventPayload = null;
    let resolveDelayedRefresh = null;

    const client = axios.create({
      baseURL: 'http://localhost:5000/api/v1',
      withCredentials: true,
      adapter: async (config) => {
        if (String(config.url).includes('/auth/login')) {
          const err = new Error('Invalid credentials');
          err.config = config;
          err.response = { status: 401, data: { detail: 'Invalid username or password.' } };
          throw err;
        }
        if (String(config.url).includes('/dashboard/') && !config._retried) {
          const err = new Error('Expired');
          err.config = config;
          err.response = { status: 401, data: {} };
          throw err;
        }
        return {
          status: 200,
          headers: { 'content-type': 'application/json' },
          data: { ok: true, auth: config.headers.Authorization },
          config,
        };
      },
    });

    attachInterceptors(client, {
      onSessionExpired: () => {
        expiredCount += 1;
      },
      onTokenRefreshed: (payload) => {
        refreshedEventPayload = payload;
      },
      refreshFn: () => {
        refreshCount += 1;
        if (refreshCount === 1) {
          return new Promise((resolve) => {
            setTimeout(() => resolve({ accessToken: 'new-jwt-1', user: { id: 'USR-1' } }), 15);
          });
        }
        return new Promise((resolve) => {
          resolveDelayedRefresh = resolve;
        });
      },
    });

    // 1. Login 401 must NOT trigger refresh or session-expired event
    await assert.rejects(
      () => client.post('/auth/login', { username: 'bad', password: 'wrong' }),
      (err) => err.status === 401 && /Invalid username or password/i.test(err.message)
    );
    assert.equal(refreshCount, 0);
    assert.equal(expiredCount, 0);

    // 2. Concurrent Dashboard 401 GET requests share a SINGLE refresh call
    setInMemoryAccessToken('expired-jwt');
    const [r1, r2] = await Promise.all([
      client.get('/dashboard/kpis'),
      client.get('/dashboard/overview'),
    ]);
    assert.equal(refreshCount, 1);
    assert.equal(r1.data.auth, 'Bearer new-jwt-1');
    assert.equal(r2.data.auth, 'Bearer new-jwt-1');
    assert.equal(refreshedEventPayload.accessToken, 'new-jwt-1');

    // 3. Logout during an in-flight refresh prevents restoring the logged-out session
    const pendingReq = client.get('/dashboard/pending-tasks');
    await new Promise((r) => setTimeout(r, 10));
    bumpSessionEpoch();
    setInMemoryAccessToken('');
    resolveDelayedRefresh({ accessToken: 'stale-refreshed-jwt' });
    await assert.rejects(
      () => pendingReq,
      (err) => err.isCanceled === true
    );
    assert.equal(getInMemoryAccessToken(), '');
  });
});
