import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { canPerformAction, getRolePermissionSet } from '../services/permissionService';

/**
 * UI Permission Evaluation Hook (Phase 13).
 * Mirrors permissionService cleanly for button/action disabling.
 * Backend controllers independently enforce authorization on every API route.
 */
export function usePermissions(overrideUser = null) {
  const auth = useAuth();
  const effectiveUser = overrideUser || auth?.user || null;

  const permissions = useMemo(() => getRolePermissionSet(effectiveUser), [effectiveUser]);

  const can = useMemo(
    () => (action) => canPerformAction(effectiveUser, action),
    [effectiveUser]
  );

  return {
    user: effectiveUser,
    permissions,
    can,
  };
}
