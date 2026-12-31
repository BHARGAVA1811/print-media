import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './contextObjects';
import { isMockApiMode } from '../api/apiConfig';
import { authService } from '../services/authService';
import { companyService } from '../services/companyService';
import {
  canPerformAction,
  createEmptyPermissionSet,
  getRolePermissionSet,
} from '../services/permissionService';
import { storageService } from '../storage/storageService';
import { STORAGE_KEYS, STORAGE_PREFIX } from '../storage/storageKeys';
import { mockDataService } from '../services/mockDataService';
import { apiCache } from '../utils/apiCache';

const IS_MOCK_MODE = isMockApiMode();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    storageService.initAndVerifySchema();
    if (IS_MOCK_MODE) {
      mockDataService.getDatabase();
      return authService.getStoredSession();
    }
    // In API mode, never treat LocalStorage alone as authenticated before backend verification
    return null;
  });
  const [authInitialized, setAuthInitialized] = useState(() => IS_MOCK_MODE);
  const [authError, setAuthError] = useState('');

  const [rememberedUsername, setRememberedUsername] = useState(() =>
    authService.getRememberedUsername()
  );
  const [permissionRevision, setPermissionRevision] = useState(0);
  const [serverPermissions, setServerPermissions] = useState(null);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [permissionsError, setPermissionsError] = useState('');

  const [authorizedCompanies, setAuthorizedCompanies] = useState([]);
  const [authorizedBranches, setAuthorizedBranches] = useState([]);

  const initStartedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const permissions = useMemo(() => {
    void permissionRevision;
    if (!user) return createEmptyPermissionSet();
    if (!IS_MOCK_MODE) {
      // Fail closed: never grant unverified/mock permissions in API mode
      return serverPermissions || createEmptyPermissionSet();
    }
    return getRolePermissionSet(user);
  }, [user, permissionRevision, serverPermissions]);

  const hasPermission = useCallback(
    (action) => {
      if (!user || !action) return false;
      if (!IS_MOCK_MODE) {
        return Boolean(serverPermissions?.[action]);
      }
      return canPerformAction(user, action);
    },
    [user, serverPermissions]
  );

  const refreshPermissions = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setPermissionRevision((n) => n + 1);
      return getRolePermissionSet(authService.getStoredSession());
    }
    setPermissionsLoading(true);
    setPermissionsError('');
    try {
      const matrix = await authService.getUserPermissions();
      setServerPermissions(matrix);
      setPermissionRevision((n) => n + 1);
      return matrix;
    } catch (err) {
      if (err?.isCanceled) return null;
      // Fail closed on permission retrieval failure
      setServerPermissions(createEmptyPermissionSet());
      setPermissionsError(err?.message || 'Unable to load permissions from server.');
      return null;
    } finally {
      setPermissionsLoading(false);
    }
  }, []);

  const refreshAccessLists = useCallback(async (targetUser) => {
    if (!targetUser) {
      setAuthorizedCompanies([]);
      setAuthorizedBranches([]);
      return;
    }
    try {
      const comps = await authService.getAccessibleCompanies(targetUser);
      setAuthorizedCompanies(Array.isArray(comps) ? comps : []);
      const storedComp = companyService.getStoredCompany();
      const targetCompId =
        storedComp && (comps || []).some((c) => c.id === storedComp.id)
          ? storedComp.id
          : targetUser.defaultCompanyId || '';
      if (targetCompId) {
        const brs = await authService.getAccessibleBranches(targetCompId, targetUser);
        setAuthorizedBranches(Array.isArray(brs) ? brs : []);
      } else {
        setAuthorizedBranches([]);
      }
    } catch {
      // Preserve last known access list on transient API errors
    }
  }, []);

  const clearLocalAuthState = useCallback(() => {
    companyService.clearContext();
    apiCache.clearAll();
    setUser(null);
    setServerPermissions(null);
    setPermissionsError('');
    setAuthorizedCompanies([]);
    setAuthorizedBranches([]);
  }, []);

  const refreshAuthContext = useCallback(async () => {
    if (IS_MOCK_MODE) {
      try {
        const result = await authService.validateSession();
        if (!result?.valid || !result.user) {
          clearLocalAuthState();
          return null;
        }
        setUser(result.user);
        setPermissionRevision((n) => n + 1);
        await refreshAccessLists(result.user);
        return result.user;
      } catch {
        return null;
      }
    }

    try {
      const validation = await authService.validateSession();
      if (!validation?.valid) {
        if (!validation?.transientError) {
          authService.clearSession();
          clearLocalAuthState();
        }
        return null;
      }
      const [me, matrix] = await Promise.all([
        authService.getCurrentUser(),
        authService.getUserPermissions().catch(() => createEmptyPermissionSet()),
      ]);
      setUser(me);
      setServerPermissions(matrix);
      setPermissionRevision((n) => n + 1);
      await refreshAccessLists(me);
      return me;
    } catch {
      return null;
    }
  }, [clearLocalAuthState, refreshAccessLists]);

  // API mode session restoration on initial app mount (StrictMode-safe: runs once, never strands loader)
  useEffect(() => {
    if (IS_MOCK_MODE || initStartedRef.current) return undefined;
    initStartedRef.current = true;

    const bootstrapSession = async () => {
      try {
        // Attempt silent refresh using HttpOnly cookie to obtain a fresh in-memory JWT
        await authService.refreshSession();
        if (!mountedRef.current) return;

        // Verify active session via GET /api/v1/auth/validate
        const validation = await authService.validateSession();
        if (!mountedRef.current) return;

        if (!validation?.valid) {
          if (!validation?.transientError) {
            authService.clearSession();
            clearLocalAuthState();
          } else {
            setAuthError(validation.errorMessage || 'Unable to reach authentication server.');
          }
          return;
        }

        // Load dynamic profile & server permissions
        const me = await authService.getCurrentUser();
        if (!mountedRef.current) return;

        setUser(me);
        setAuthError('');
        await refreshPermissions();
        if (mountedRef.current) await refreshAccessLists(me);
      } catch (err) {
        if (!mountedRef.current || err?.isCanceled) return;
        const isConfirmedUnauth =
          err?.status === 401 || err?.status === 403 || err?.code === 'MISSING_REFRESH_TOKEN';
        if (isConfirmedUnauth) {
          authService.clearSession();
          clearLocalAuthState();
          setAuthError('');
        } else {
          // Temporary network/tunnel unavailability: do NOT fabricate authenticated state
          setUser(null);
          setServerPermissions(null);
          setAuthError(err?.message || 'Unable to reach authentication server.');
        }
      } finally {
        if (mountedRef.current) setAuthInitialized(true);
      }
    };

    bootstrapSession();
    return undefined;
  }, [clearLocalAuthState, refreshAccessLists, refreshPermissions]);

  useEffect(() => {
    if (!authInitialized || !user) return;
    refreshAccessLists(user);
  }, [authInitialized, user, permissionRevision, refreshAccessLists]);

  useEffect(() => {
    const onExpired = () => {
      clearLocalAuthState();
    };
    const onTokenRefreshed = (e) => {
      const nextUser = e?.detail?.user;
      if (nextUser) {
        setUser((prev) => (prev ? { ...prev, ...nextUser } : nextUser));
      }
    };
    const onSessionInvalidated = (e) => {
      const targetUserId = e?.detail?.userId;
      const current = authService.getStoredSession();
      if (!current || !targetUserId || current.id === targetUserId) {
        authService.clearSession();
        clearLocalAuthState();
      }
    };
    const onUsersChanged = (e) => {
      const targetUserId = e?.detail?.userId;
      const current = authService.getStoredSession();
      if (current && (!targetUserId || current.id === targetUserId)) {
        refreshAuthContext();
      }
    };
    const onRolesChanged = () => {
      setPermissionRevision((n) => n + 1);
      refreshAuthContext();
    };
    const onCompaniesOrBranchesChanged = () => {
      const current = authService.getStoredSession();
      if (current) refreshAccessLists(current);
    };
    const onContextChanged = () => {
      apiCache.clearAll();
      if (!IS_MOCK_MODE && user) {
        refreshPermissions();
        authService
          .getCurrentUser()
          .then((me) => {
            if (me) setUser(me);
          })
          .catch(() => {});
      }
    };
    // Cross-tab logout synchronization (never exposes tokens)
    const onStorageSync = (e) => {
      const authKey = `${STORAGE_PREFIX}${STORAGE_KEYS.AUTH_USER}`;
      if (e.key === authKey && e.newValue === null) {
        authService.clearSession();
        clearLocalAuthState();
      }
    };

    window.addEventListener('auth-session-expired', onExpired);
    window.addEventListener('auth-token-refreshed', onTokenRefreshed);
    window.addEventListener('app-session-invalidated', onSessionInvalidated);
    window.addEventListener('app-users-changed', onUsersChanged);
    window.addEventListener('app-roles-changed', onRolesChanged);
    window.addEventListener('app-companies-changed', onCompaniesOrBranchesChanged);
    window.addEventListener('app-branches-changed', onCompaniesOrBranchesChanged);
    window.addEventListener('app-context-changed', onContextChanged);
    window.addEventListener('storage', onStorageSync);

    return () => {
      window.removeEventListener('auth-session-expired', onExpired);
      window.removeEventListener('auth-token-refreshed', onTokenRefreshed);
      window.removeEventListener('app-session-invalidated', onSessionInvalidated);
      window.removeEventListener('app-users-changed', onUsersChanged);
      window.removeEventListener('app-roles-changed', onRolesChanged);
      window.removeEventListener('app-companies-changed', onCompaniesOrBranchesChanged);
      window.removeEventListener('app-branches-changed', onCompaniesOrBranchesChanged);
      window.removeEventListener('app-context-changed', onContextChanged);
      window.removeEventListener('storage', onStorageSync);
    };
  }, [user, clearLocalAuthState, refreshAuthContext, refreshAccessLists, refreshPermissions]);

  const login = async ({ username, password, rememberUsername }) => {
    const response = await authService.login({ username, password, rememberUsername });
    // Clear any stale company context & cached data from previous sessions
    companyService.clearContext();
    apiCache.clearAll();
    setAuthError('');
    setUser(response.user);
    setRememberedUsername(authService.getRememberedUsername());

    if (!IS_MOCK_MODE) {
      await refreshPermissions();
    } else {
      setPermissionRevision((n) => n + 1);
    }
    return response;
  };

  const logout = async () => {
    const result = await authService.logout();
    clearLocalAuthState();
    return result;
  };

  const updateUserProfile = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch };
      authService.saveSession(updated);
      return updated;
    });
  };

  const saveMyProfile = async (patch) => {
    const updated = await authService.updateMyProfile(patch);
    setUser(updated);
    return updated;
  };

  const changePassword = async (payload) => {
    const res = await authService.changePassword(payload);
    if (res?.requiresReauth) {
      authService.clearSession();
      clearLocalAuthState();
    } else if (res?.user) {
      setUser(res.user);
    }
    return res;
  };

  const forgotPassword = async (payload) => authService.forgotPassword(payload);

  const resetPassword = async (payload) => authService.resetPassword(payload);

  const completeFirstLoginPasswordChange = async (payload) => {
    const res = await authService.completeFirstLoginPasswordChange(payload);
    if (res?.user) setUser(res.user);
    return res;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || '',
        permissions,
        hasPermission,
        permissionsLoading,
        permissionsError,
        authInitialized,
        authError,
        authorizedCompanies,
        authorizedBranches,
        mustChangePassword: Boolean(user?.mustChangePassword),
        rememberedUsername,
        isAuthenticated: Boolean(user),
        login,
        logout,
        updateUserProfile,
        saveMyProfile,
        changePassword,
        forgotPassword,
        resetPassword,
        completeFirstLoginPasswordChange,
        refreshAuthContext,
        refreshPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
