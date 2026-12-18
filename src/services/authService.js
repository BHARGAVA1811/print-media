import { dataProvider } from '../providers/dataProvider';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { authAdapter } from '../adapters/authAdapter';
import { sessionService } from './sessionService';
import { mockDataService } from './mockDataService';
import { STORAGE_KEYS } from '../storage/storageKeys';
import { storage } from '../utils/storage';
import { getRolePermissionSet } from './permissionService';

export const authService = {
  getStoredSession() {
    return sessionService.getStoredSession();
  },

  saveSession(user) {
    return sessionService.saveSession(user);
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

  async login({ username, password, rememberUsername = false }) {
    if (!dataProvider.isMock()) {
      const payload = authAdapter.toLoginRequest({ username, password });
      const res = await dataProvider.dispatch({
        httpHandler: (http) => http.post(API_ENDPOINTS.auth.login, payload, { idempotencyPrefix: 'login' }),
      });
      const adapted = authAdapter.fromLoginResponse(res);
      sessionService.saveRememberedUsername(rememberUsername ? payload.username : '');
      const savedUser = sessionService.saveSession(adapted.user, adapted.accessToken);
      return { user: savedUser };
    }

    return dataProvider.dispatch({
      mockOptions: { delayMs: 320 },
      mockHandler: () => {
        const cleanUser = (username || '').trim();
        const valid = cleanUser === 'admin' && password === 'Admin@123';
        if (!valid) {
          throw new Error('Invalid username or password. Use demo credentials (admin / Admin@123).');
        }
        sessionService.saveRememberedUsername(rememberUsername ? cleanUser : '');
        const user = {
          id: 'USR-001',
          username: 'admin',
          fullName: 'Swetha Kamatham',
          role: 'Billing Administrator',
          email: 'admin@kalyaniads.demo',
          department: 'Media Billing & Accounts',
          avatarInitials: 'SK',
          defaultBranch: 'BHIMAVARAM',
          token: 'mock-demo-session-marker',
          lastLogin: new Date().toISOString(),
        };
        sessionService.saveSession(user);
        return { user };
      },
    });
  },

  async getCurrentUser() {
    return dataProvider.dispatch({
      mockHandler: () => sessionService.getStoredSession(),
      httpHandler: async (http) => authAdapter.fromLoginResponse(await http.get(API_ENDPOINTS.auth.me)).user,
    });
  },

  async refreshSession() {
    return dataProvider.dispatch({
      mockHandler: () => ({ refreshed: true, user: sessionService.getStoredSession() }),
      httpHandler: async (http) => {
        const res = await http.post(API_ENDPOINTS.auth.refresh, {});
        const adapted = authAdapter.fromLoginResponse(res);
        sessionService.saveSession(adapted.user, adapted.accessToken);
        return adapted.user;
      },
    });
  },

  async getUserPermissions(user = null) {
    return dataProvider.dispatch({
      mockHandler: () => getRolePermissionSet(user || sessionService.getStoredSession()),
      httpHandler: (http) => http.get(API_ENDPOINTS.auth.permissions),
    });
  },

  async getAccessibleCompanies() {
    return dataProvider.dispatch({
      mockHandler: () => mockDataService.getCompanies(),
      httpHandler: (http) => http.get(API_ENDPOINTS.auth.companies),
    });
  },

  async getAccessibleBranches(companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => {
        const targetCompanyId = companyId || storage.get(STORAGE_KEYS.SELECTED_COMPANY, null)?.id || '';
        if (!targetCompanyId) return [];
        const activeBranches = mockDataService.getBranches(targetCompanyId, { activeOnly: true });
        const user = sessionService.getStoredSession();
        if (user && Array.isArray(user.allowedBranches) && user.allowedBranches.length > 0) {
          const allowedSet = new Set(user.allowedBranches.map((b) => String(b).toUpperCase()));
          return activeBranches.filter(
            (b) =>
              allowedSet.has(String(b.id || '').toUpperCase()) ||
              allowedSet.has(String(b.legacyBranchKey || '').toUpperCase()) ||
              allowedSet.has(String(b.code || '').toUpperCase()) ||
              allowedSet.has(String(b.name || '').toUpperCase())
          );
        }
        return activeBranches;
      },
      httpHandler: (http) => http.get(API_ENDPOINTS.auth.branches, { params: { companyId } }),
    });
  },

  async validateSession() {
    return dataProvider.dispatch({
      mockHandler: () => ({ valid: Boolean(sessionService.getStoredSession()) }),
      httpHandler: async (http) => {
        const user = await http.get(API_ENDPOINTS.auth.me);
        return { valid: Boolean(user) };
      },
    });
  },

  async changePassword({ currentPassword, newPassword }) {
    return dataProvider.dispatch({
      mockOptions: { delayMs: 200 },
      mockHandler: () => ({ status: 'password_updated_demo' }),
      httpHandler: (http) =>
        http.post(API_ENDPOINTS.auth.changePassword, { currentPassword, newPassword }),
    });
  },

  async logout() {
    try {
      if (!dataProvider.isMock()) {
        await dataProvider.dispatch({
          httpHandler: (http) => http.post(API_ENDPOINTS.auth.logout, {}),
        });
      }
    } finally {
      this.clearSession();
    }
    return { status: 'logged_out' };
  },
};
