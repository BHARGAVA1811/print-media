/**
 * Centralized Role-Based Access Control (RBAC) & Permission Evaluation Service.
 *
 * Reads dynamic role permission definitions from persistent storage (`db.roles`)
 * with safe fallback to `DEFAULT_ROLES` so changes made on the Roles & Permissions
 * screen take effect immediately across the entire application.
 *
 * SECURITY NOTICE: Frontend route guards, hidden menus, and disabled buttons are
 * UX conveniences only. In production, ASP.NET Core Web API MUST independently
 * enforce authentication, authorization, and company/branch data isolation.
 */

import {
  DEFAULT_ROLES,
  ROLE_IDS,
  getUserAssignedCompanyIds,
  getUserBranchScopeForCompany,
} from '../models/userModel.js';
import { STORAGE_KEYS } from '../storage/storageKeys.js';
import { storageService } from '../storage/storageService.js';

export const MODULE_ACTIONS = [
  'view',
  'create',
  'edit',
  'delete',
  'cancel',
  'approve',
  'finalize',
  'post',
  'reverse',
  'print',
  'download',
  'export',
  'manageSettings',
  'manageCompanies',
  'viewCompany',
  'createCompany',
  'editCompany',
  'activateCompany',
  'deactivateCompany',
  'deleteCompany',
  'manageBranches',
  'managePlaces',
  'manageUsers',
  'viewUsers',
  'createUser',
  'editUser',
  'deleteUser',
  'manageAccess',
  'resetPasswords',
  'manageRoles',
  'viewDashboard',
  'viewBilling',
  'viewAccounts',
  'viewPayroll',
  'viewDocuments',
  'viewReports',
  'viewInternalCommercials',
  'manageBranding',
  'manageSignatures',
];

function getStoredRolesList() {
  const db = storageService.get(STORAGE_KEYS.MOCK_DB, null);
  if (db && Array.isArray(db.roles) && db.roles.length > 0) {
    return db.roles;
  }
  return DEFAULT_ROLES;
}

export function resolveRoleDefinition(userOrRole = null) {
  const roles = getStoredRolesList();
  if (!userOrRole) return null;

  if (typeof userOrRole === 'string') {
    const token = userOrRole.trim();
    const byId = roles.find((r) => r.id === token);
    if (byId) return byId;
    const lower = token.toLowerCase();
    const byName = roles.find(
      (r) => r.name.toLowerCase() === lower || r.code.toLowerCase() === lower
    );
    if (byName) return byName;
    if (lower.includes('super admin') || lower === 'billing administrator') {
      return roles.find((r) => r.id === ROLE_IDS.SUPER_ADMIN) || null;
    }
    if (lower.includes('company admin')) {
      return roles.find((r) => r.id === ROLE_IDS.COMPANY_ADMIN) || null;
    }
    if (lower.includes('branch admin')) {
      return roles.find((r) => r.id === ROLE_IDS.BRANCH_ADMIN) || null;
    }
    if (lower.includes('payroll') || lower.includes('hr')) {
      return roles.find((r) => r.id === ROLE_IDS.HR_PAYROLL_ADMIN) || null;
    }
    if (lower.includes('account')) {
      return roles.find((r) => r.id === ROLE_IDS.ACCOUNTANT) || null;
    }
    if (lower.includes('billing')) {
      return roles.find((r) => r.id === ROLE_IDS.BILLING_EXECUTIVE) || null;
    }
    if (lower.includes('viewer') || lower.includes('readonly') || lower.includes('guest')) {
      return roles.find((r) => r.id === ROLE_IDS.VIEWER) || null;
    }
    return null;
  }

  if (userOrRole.roleId) {
    const byId = roles.find((r) => r.id === userOrRole.roleId);
    if (byId) return byId;
  }
  return resolveRoleDefinition(userOrRole.role || '');
}

function buildPermissionMapFromArray(roleLabel, permissionsArray = [], roleMeta = null) {
  const permsSet = new Set(permissionsArray.map((p) => String(p).toLowerCase()));
  const has = (k) => permsSet.has(String(k).toLowerCase()) || permsSet.has('*');

  const hasManageCompanies =
    has('manageCompanies') || has('createCompany') || has('manageSettings');
  const hasManageUsers = has('manageUsers');

  return {
    role: roleLabel || roleMeta?.name || 'User',
    roleId: roleMeta?.id || '',
    rank: Number(roleMeta?.rank || 0),
    isAdminRole: Boolean(roleMeta?.isAdminRole),
    allowMultiCompany: Boolean(roleMeta?.allowMultiCompany),
    allowMultiBranch: roleMeta?.allowMultiBranch !== false,
    view: has('view'),
    create: has('create'),
    edit: has('edit'),
    delete: has('delete'),
    cancel: has('cancel'),
    approve: has('approve'),
    finalize: has('finalize'),
    post: has('post'),
    reverse: has('reverse'),
    print: has('print'),
    download: has('download'),
    export: has('export'),
    manageSettings: has('manageSettings'),
    manageCompanies: hasManageCompanies,
    viewCompany: has('viewCompany') || hasManageCompanies || has('view'),
    createCompany: has('createCompany') || has('manageCompanies'),
    editCompany: has('editCompany') || has('manageCompanies'),
    activateCompany: has('activateCompany') || has('manageCompanies'),
    deactivateCompany: has('deactivateCompany') || has('manageCompanies'),
    deleteCompany: has('deleteCompany') || has('manageCompanies'),
    manageBranches: has('manageBranches') || (has('manageSettings') && has('manageCompanies')),
    managePlaces: has('managePlaces') || has('manageSettings'),
    manageUsers: hasManageUsers,
    viewUsers: has('viewUsers') || hasManageUsers,
    createUser: has('createUser') || hasManageUsers,
    editUser: has('editUser') || hasManageUsers,
    deleteUser: has('deleteUser') || (hasManageUsers && has('delete')),
    manageAccess: has('manageAccess') || hasManageUsers,
    resetPasswords: has('resetPasswords'),
    manageRoles: has('manageRoles'),
    viewDashboard: has('viewDashboard') || has('view'),
    viewBilling: has('viewBilling'),
    viewAccounts: has('viewAccounts'),
    viewPayroll: has('viewPayroll'),
    viewDocuments: has('viewDocuments') || has('view'),
    viewReports: has('viewReports') || has('view'),
    viewInternalCommercials: has('viewInternalCommercials'),
    manageBranding: has('manageBranding') || has('manageSettings'),
    manageSignatures: has('manageSignatures') || has('manageSettings'),
    viewAdministration:
      has('manageBranches') ||
      has('managePlaces') ||
      has('manageUsers') ||
      has('manageRoles') ||
      has('manageSettings'),
  };
}

export function createEmptyPermissionSet() {
  return Object.freeze({
    role: 'Anonymous',
    roleId: '',
    rank: 0,
    isAdminRole: false,
    allowMultiCompany: false,
    allowMultiBranch: false,
    view: false,
    create: false,
    edit: false,
    delete: false,
    cancel: false,
    approve: false,
    finalize: false,
    post: false,
    reverse: false,
    print: false,
    download: false,
    export: false,
    manageSettings: false,
    manageCompanies: false,
    viewCompany: false,
    createCompany: false,
    editCompany: false,
    activateCompany: false,
    deactivateCompany: false,
    deleteCompany: false,
    manageBranches: false,
    managePlaces: false,
    manageUsers: false,
    viewUsers: false,
    createUser: false,
    editUser: false,
    deleteUser: false,
    manageAccess: false,
    resetPasswords: false,
    manageRoles: false,
    viewDashboard: false,
    viewBilling: false,
    viewAccounts: false,
    viewPayroll: false,
    viewDocuments: false,
    viewReports: false,
    viewInternalCommercials: false,
    manageBranding: false,
    manageSignatures: false,
    viewAdministration: false,
  });
}

export function getRolePermissionSet(user = null) {
  if (!user) {
    return createEmptyPermissionSet();
  }

  // Inactive users receive zero effective permissions
  if (user.status === 'Inactive' || user.isActive === false) {
    return createEmptyPermissionSet();
  }

  // If caller passed a server-verified permissions matrix object directly, honor it verbatim
  if (user.isServerVerified === true) {
    return user;
  }

  const resolvedRole = resolveRoleDefinition(user);

  // Explicit granular permission array (including EMPTY array = zero permissions, deny-by-default!)
  if (Array.isArray(user.permissions)) {
    if (user.permissions.length === 0) {
      return Object.freeze({
        ...createEmptyPermissionSet(),
        role: user.role || resolvedRole?.name || 'User',
      });
    }
    return buildPermissionMapFromArray(user.role || resolvedRole?.name, user.permissions, resolvedRole);
  }

  // Dynamic role definition from persistent `db.roles`
  if (resolvedRole && Array.isArray(resolvedRole.permissions)) {
    const map = buildPermissionMapFromArray(
      resolvedRole.name || user.role,
      resolvedRole.permissions,
      resolvedRole
    );
    // Preserve strict Company Admin limitation: cannot create/activate/deactivate/delete companies
    if (resolvedRole.id === ROLE_IDS.COMPANY_ADMIN) {
      map.manageCompanies = false;
      map.createCompany = false;
      map.activateCompany = false;
      map.deactivateCompany = false;
      map.deleteCompany = false;
    }
    return map;
  }

  // Backward-compatible fallback for unrecognized custom role strings in legacy/test sessions
  const roleStr = String(user.role || '').toLowerCase();
  const isAdmin = roleStr.includes('admin') || roleStr.includes('manager');
  const isBilling = roleStr.includes('billing') || roleStr.includes('operator');
  const isAccounts = roleStr.includes('account');
  const isReadOnly = roleStr === 'guest' || roleStr === 'readonly' || roleStr === 'viewer';

  return {
    role: user.role || 'Viewer',
    roleId: '',
    rank: isAdmin ? 80 : isBilling || isAccounts ? 40 : 10,
    isAdminRole: isAdmin,
    allowMultiCompany: isAdmin,
    allowMultiBranch: true,
    view: true,
    create: !isReadOnly,
    edit: !isReadOnly,
    delete: isAdmin,
    cancel: isAdmin || isBilling || isAccounts,
    approve: isAdmin,
    finalize: isAdmin || isBilling || isAccounts,
    post: isAdmin || isAccounts,
    reverse: isAdmin || isAccounts,
    print: !isReadOnly,
    download: !isReadOnly,
    export: !isReadOnly,
    manageSettings: isAdmin,
    manageCompanies: isAdmin,
    viewCompany: true,
    createCompany: isAdmin,
    editCompany: isAdmin,
    activateCompany: isAdmin,
    deactivateCompany: isAdmin,
    deleteCompany: isAdmin,
    manageBranches: isAdmin,
    managePlaces: isAdmin,
    manageUsers: isAdmin,
    viewUsers: isAdmin,
    createUser: isAdmin,
    editUser: isAdmin,
    deleteUser: isAdmin,
    manageAccess: isAdmin,
    resetPasswords: isAdmin,
    manageRoles: roleStr.includes('super') || roleStr === 'billing administrator',
    viewDashboard: true,
    viewBilling: isAdmin || isBilling || isReadOnly,
    viewAccounts: isAdmin || isAccounts || isReadOnly,
    viewPayroll: isAdmin,
    viewDocuments: true,
    viewReports: true,
    viewInternalCommercials: isAdmin || isBilling || isAccounts,
    manageBranding: isAdmin,
    manageSignatures: isAdmin,
    viewAdministration: isAdmin,
  };
}

export function canPerformAction(userOrPermissions, action) {
  if (!userOrPermissions || !action) return false;
  if (userOrPermissions.isServerVerified === true) {
    return Boolean(userOrPermissions[action]);
  }
  const perms = getRolePermissionSet(userOrPermissions);
  return Boolean(perms[action]);
}

export function isSuperAdminUser(user) {
  if (!user || user.status === 'Inactive') return false;
  const roleDef = resolveRoleDefinition(user);
  if (roleDef?.id === ROLE_IDS.SUPER_ADMIN) return true;
  const roleStr = String(user.role || '').toLowerCase();
  return roleStr === 'super admin' || roleStr === 'billing administrator';
}

/**
 * Returns whether `actor` may grant/toggle a specific permission key (anti-escalation).
 */
export function canGrantPermission(actor, permKey) {
  if (!actor || !permKey) return false;
  if (!canPerformAction(actor, 'manageRoles')) return false;
  if (isSuperAdminUser(actor)) return true;
  return canPerformAction(actor, permKey);
}

/**
 * Returns whether `actor` is allowed to assign `targetRoleId` to a user (anti-escalation).
 */
export function canAssignRole(actor, targetRoleId) {
  if (!actor || !targetRoleId) return false;
  if (!canPerformAction(actor, 'manageUsers')) return false;
  const actorRole = resolveRoleDefinition(actor);
  const targetRole = resolveRoleDefinition(targetRoleId);
  if (!targetRole) return false;
  if (isSuperAdminUser(actor)) return true;
  const actorRank = Number(actorRole?.rank || 0);
  const targetRank = Number(targetRole?.rank || 0);
  if (targetRole.id === ROLE_IDS.SUPER_ADMIN) return false;
  if (targetRank >= actorRank) return false;
  // Also prevent granting a role that holds permissions the actor does not possess
  const actorPerms = getRolePermissionSet(actor);
  for (const key of targetRole.permissions || []) {
    if (!actorPerms[key]) return false;
  }
  return true;
}

/**
 * Checks if `actor` can manage (view/edit/status/reset) `targetUser` based on
 * hierarchical role rank and company/branch scope overlap.
 */
export function canManageUserInScope(actor, targetUser) {
  if (!actor || !targetUser) return false;
  if (!canPerformAction(actor, 'manageUsers') && !canPerformAction(actor, 'viewUsers')) {
    return false;
  }
  if (isSuperAdminUser(actor)) return true;
  if (actor.id && targetUser.id && actor.id === targetUser.id) return true;

  // Non-super-admin can never manage a Super Admin or peer/higher ranked user
  const actorRole = resolveRoleDefinition(actor);
  const targetRole = resolveRoleDefinition(targetUser);
  const actorRank = Number(actorRole?.rank || 0);
  const targetRank = Number(targetRole?.rank || 0);
  if (targetRole?.id === ROLE_IDS.SUPER_ADMIN || targetRank > actorRank) return false;
  if (targetRank === actorRank && actor.id !== targetUser.id) return false;

  // Check company overlap
  const actorCompanies = getUserAssignedCompanyIds(actor);
  const targetCompanies = getUserAssignedCompanyIds(targetUser);
  if (actorCompanies === null) return true;
  if (targetCompanies === null) return false; // Target has all companies, actor doesn't

  const actorCompSet = new Set(actorCompanies.map((c) => c.toUpperCase()));
  if (targetCompanies.length === 0) return false;
  const hasCompanyOverlap = targetCompanies.some((c) => actorCompSet.has(c.toUpperCase()));
  if (!hasCompanyOverlap) return false;

  // Branch Admin may only manage users strictly within their authorized branches
  if (actorRole?.id === ROLE_IDS.BRANCH_ADMIN) {
    for (const compId of targetCompanies) {
      if (!actorCompSet.has(compId.toUpperCase())) continue;
      const actorScope = getUserBranchScopeForCompany(actor, compId);
      const targetScope = getUserBranchScopeForCompany(targetUser, compId);
      if (actorScope.allBranches) return true;
      if (targetScope.allBranches) return false;
      const actorBranchSet = new Set(actorScope.branchIds.map((b) => b.toUpperCase()));
      if (targetScope.branchIds.some((b) => actorBranchSet.has(b.toUpperCase()))) {
        return true;
      }
    }
    return false;
  }

  return true;
}

/**
 * Checks whether `user` is authorized to access `companyId`.
 */
export function isUserAuthorizedForCompanyScope(user, companyId) {
  if (!user || !companyId) return false;
  const assigned = getUserAssignedCompanyIds(user);
  if (assigned === null) return true;
  const target = String(companyId).trim().toUpperCase();
  return assigned.some((c) => c.toUpperCase() === target);
}
