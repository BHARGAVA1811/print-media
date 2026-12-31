import { useMemo } from 'react';
import { useAuth } from './useAuth';
import { canPerformAction, createEmptyPermissionSet } from '../services/permissionService';

/**
 * UI Permission Evaluation Hook.
 * Reads server-verified permissions from AuthContext (never grants unverified access).
 * Backend controllers independently enforce authorization on every API route.
 */
export function usePermissions(overrideUser = null) {
  const auth = useAuth();
  const effectiveUser = overrideUser || auth?.user || null;

  const permissions = useMemo(() => {
    if (!overrideUser && auth?.permissions) {
      return auth.permissions;
    }
    if (overrideUser) {
      return auth?.permissions?.isServerVerified && overrideUser.id === auth?.user?.id
        ? auth.permissions
        : createEmptyPermissionSet();
    }
    return createEmptyPermissionSet();
  }, [overrideUser, auth?.permissions, auth?.user?.id]);

  const can = useMemo(
    () => (action) => {
      if (!overrideUser && typeof auth?.hasPermission === 'function') {
        return auth.hasPermission(action);
      }
      return canPerformAction(permissions, action);
    },
    [overrideUser, auth, permissions]
  );

  return {
    user: effectiveUser,
    permissions,
    permissionsLoading: Boolean(auth?.permissionsLoading),
    permissionsError: auth?.permissionsError || '',
    can,
  };
}
