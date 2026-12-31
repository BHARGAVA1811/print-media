/**
 * Authentication & Authorization Request / Response DTO Adapter.
 * Matches ASP.NET Core `AuthController` / `AuthDtos.cs` / `PermissionMatrixMapper.cs`.
 * Handles camelCase/PascalCase, omitted nulls, and never fabricates tokens or credentials.
 */

import {
  deriveAvatarInitials,
  normalizeUsername,
  sanitizeUserPublicProfile,
} from '../models/userModel.js';

function normalizeStringArray(val) {
  if (!Array.isArray(val)) return [];
  return val.map((item) => String(item ?? '').trim()).filter(Boolean);
}

export function fromUserProfileDto(raw = {}) {
  const srcUser = sanitizeUserPublicProfile(raw?.user || raw?.User || raw?.profile || raw) || {};
  const username = normalizeUsername(srcUser.username ?? srcUser.Username ?? srcUser.userName ?? '');
  const fullName = String(
    srcUser.fullName ?? srcUser.FullName ?? srcUser.displayName ?? srcUser.DisplayName ?? username
  ).trim();
  const allowedCompanyIds = normalizeStringArray(
    srcUser.allowedCompanyIds ??
      srcUser.AllowedCompanyIds ??
      srcUser.allowedCompanies ??
      srcUser.AllowedCompanies
  );
  const allowedBranches = normalizeStringArray(
    srcUser.allowedBranches ?? srcUser.AllowedBranches
  );
  const permissions = Array.isArray(srcUser.permissions ?? srcUser.Permissions)
    ? normalizeStringArray(srcUser.permissions ?? srcUser.Permissions)
    : undefined;

  const hasExplicitCompanies =
    Array.isArray(srcUser.allowedCompanyIds ?? srcUser.AllowedCompanyIds) ||
    Array.isArray(srcUser.allowedCompanies ?? srcUser.AllowedCompanies);
  const hasExplicitBranches = Array.isArray(srcUser.allowedBranches ?? srcUser.AllowedBranches);

  return {
    id: String(srcUser.id ?? srcUser.Id ?? srcUser.userId ?? srcUser.UserId ?? ''),
    username,
    fullName,
    displayName: String(srcUser.displayName ?? srcUser.DisplayName ?? fullName),
    roleId: String(srcUser.roleId ?? srcUser.RoleId ?? ''),
    role: String(srcUser.role ?? srcUser.Role ?? srcUser.roleName ?? srcUser.RoleName ?? ''),
    email: String(srcUser.email ?? srcUser.Email ?? ''),
    mobile: String(srcUser.mobile ?? srcUser.Mobile ?? ''),
    alternateMobile: String(srcUser.alternateMobile ?? srcUser.AlternateMobile ?? ''),
    profilePhoto: String(srcUser.profilePhoto ?? srcUser.ProfilePhoto ?? ''),
    employeeId: String(srcUser.employeeId ?? srcUser.EmployeeId ?? ''),
    designation: String(srcUser.designation ?? srcUser.Designation ?? ''),
    department: String(srcUser.department ?? srcUser.Department ?? ''),
    status:
      srcUser.status === 'Inactive' || srcUser.isActive === false ? 'Inactive' : 'Active',
    avatarInitials:
      String(srcUser.avatarInitials ?? srcUser.AvatarInitials ?? '').trim() ||
      deriveAvatarInitials(fullName, username),
    hasAllCompanies: Boolean(srcUser.hasAllCompanies ?? srcUser.HasAllCompanies),
    companyAssignments: Array.isArray(srcUser.companyAssignments)
      ? srcUser.companyAssignments
      : [],
    branchAssignments: Array.isArray(srcUser.branchAssignments)
      ? srcUser.branchAssignments
      : [],
    allowedCompanyIds: hasExplicitCompanies ? allowedCompanyIds : undefined,
    allowedCompanies: hasExplicitCompanies ? allowedCompanyIds : undefined,
    allowedBranches: hasExplicitBranches ? allowedBranches : undefined,
    defaultCompanyId: String(srcUser.defaultCompanyId ?? srcUser.DefaultCompanyId ?? ''),
    defaultBranchId: String(
      srcUser.defaultBranchId ?? srcUser.DefaultBranchId ?? srcUser.defaultBranch ?? srcUser.DefaultBranch ?? ''
    ),
    defaultBranch: String(
      srcUser.defaultBranch ?? srcUser.DefaultBranch ?? srcUser.defaultBranchId ?? srcUser.DefaultBranchId ?? srcUser.branchId ?? ''
    ),
    defaultFinancialYearId: String(
      srcUser.defaultFinancialYearId ?? srcUser.DefaultFinancialYearId ?? ''
    ),
    mustChangePassword: Boolean(srcUser.mustChangePassword ?? srcUser.MustChangePassword),
    permissions,
    createdAt: String(srcUser.createdAt ?? srcUser.CreatedAt ?? ''),
    updatedAt: String(srcUser.updatedAt ?? srcUser.UpdatedAt ?? ''),
    lastLoginAt: String(srcUser.lastLoginAt ?? srcUser.lastLogin ?? srcUser.LastLogin ?? ''),
    lastLogin: String(srcUser.lastLogin ?? srcUser.LastLogin ?? srcUser.lastLoginAt ?? ''),
  };
}

export function fromPermissionsDto(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = normalizeStringArray(src.permissions ?? src.Permissions);
  const permSet = new Set(list.map((p) => p.toLowerCase()));
  const has = (k) => permSet.has(String(k).toLowerCase()) || permSet.has('*');
  const readBool = (camel, pascal, fallbackKey = '') => {
    if (typeof src[camel] === 'boolean') return src[camel];
    if (typeof src[pascal] === 'boolean') return src[pascal];
    return fallbackKey ? has(fallbackKey) : has(camel);
  };

  const view = readBool('view', 'View', 'view');
  const create = readBool('create', 'Create', 'create');
  const edit = readBool('edit', 'Edit', 'edit');
  const del = readBool('delete', 'Delete', 'delete');
  const cancel = readBool('cancel', 'Cancel', 'cancel');
  const approve = readBool('approve', 'Approve', 'approve');
  const finalize = readBool('finalize', 'Finalize', 'finalize');
  const post = readBool('post', 'Post', 'post');
  const reverse = readBool('reverse', 'Reverse', 'reverse');
  const print = readBool('print', 'Print', 'print');
  const download = readBool('download', 'Download', 'download');
  const exportPerm = readBool('export', 'Export', 'export');
  const manageSettings = readBool('manageSettings', 'ManageSettings', 'manageSettings');
  const manageCompanies = readBool('manageCompanies', 'ManageCompanies', 'manageCompanies');
  const manageBranches = readBool('manageBranches', 'ManageBranches', 'manageBranches');
  const viewInternalCommercials = readBool(
    'viewInternalCommercials',
    'ViewInternalCommercials',
    'viewInternalCommercials'
  );
  const viewPayroll = readBool('viewPayroll', 'ViewPayroll', 'viewPayroll');
  const manageBranding = readBool('manageBranding', 'ManageBranding', 'manageBranding');
  const manageSignatures = readBool('manageSignatures', 'ManageSignatures', 'manageSignatures');

  // Module/action aliases derived strictly from verified backend flags & keys (deny-by-default)
  const managePlaces = has('managePlaces') || manageSettings;
  const manageUsers = has('manageUsers') || manageSettings;
  const viewUsers = has('viewUsers') || manageUsers;
  const createUser = has('createUser') || manageUsers;
  const editUser = has('editUser') || manageUsers;
  const deleteUser = has('deleteUser') || (manageUsers && del);
  const manageAccess = has('manageAccess') || manageUsers;
  const resetPasswords = has('resetPasswords') || manageSettings;
  const manageRoles = has('manageRoles') || manageSettings;
  const viewDashboard = has('viewDashboard') || view;
  const viewBilling = has('viewBilling') || view;
  const viewAccounts = has('viewAccounts') || post || reverse || view;
  const viewDocuments = has('viewDocuments') || view;
  const viewReports = has('viewReports') || view;
  const viewCompany = has('viewCompany') || manageCompanies || view;
  const createCompany = has('createCompany') || manageCompanies;
  const editCompany = has('editCompany') || manageCompanies;
  const activateCompany = has('activateCompany') || manageCompanies;
  const deactivateCompany = has('deactivateCompany') || manageCompanies;
  const deleteCompany = has('deleteCompany') || manageCompanies;
  const viewAdministration =
    manageBranches || managePlaces || manageUsers || viewUsers || manageRoles || manageSettings;

  return Object.freeze({
    role: String(src.role ?? src.Role ?? ''),
    view,
    create,
    edit,
    delete: del,
    cancel,
    approve,
    finalize,
    post,
    reverse,
    print,
    download,
    export: exportPerm,
    manageSettings,
    manageCompanies,
    viewCompany,
    createCompany,
    editCompany,
    activateCompany,
    deactivateCompany,
    deleteCompany,
    manageBranches,
    managePlaces,
    manageUsers,
    viewUsers,
    createUser,
    editUser,
    deleteUser,
    manageAccess,
    resetPasswords,
    manageRoles,
    viewDashboard,
    viewBilling,
    viewAccounts,
    viewPayroll,
    viewDocuments,
    viewReports,
    viewInternalCommercials,
    manageBranding,
    manageSignatures,
    viewAdministration,
    permissions: list,
    isServerVerified: true,
  });
}

export const authAdapter = {
  toLoginRequest({ username, password }) {
    return {
      username: normalizeUsername(username),
      password: String(password || ''),
    };
  },

  fromLoginResponse(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const user = fromUserProfileDto(src);
    const accessToken = String(src.accessToken ?? src.AccessToken ?? src.token ?? '');
    const tokenType = String(src.tokenType ?? src.TokenType ?? 'Bearer');
    const expiresAt = String(src.expiresAt ?? src.ExpiresAt ?? '');
    const expiresInSeconds = Number(src.expiresInSeconds ?? src.ExpiresInSeconds ?? 0);

    return {
      user,
      accessToken,
      tokenType,
      expiresAt,
      expiresInSeconds: Number.isFinite(expiresInSeconds) ? expiresInSeconds : 0,
    };
  },

  fromUserProfileDto,

  fromValidateSessionDto(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      valid: Boolean(src.valid ?? src.Valid),
      userId: String(src.userId ?? src.UserId ?? ''),
      username: String(src.username ?? src.Username ?? ''),
      expiresAt: String(src.expiresAt ?? src.ExpiresAt ?? ''),
    };
  },

  fromPermissionsDto,

  toSelectCompanyRequest({ companyId, fyId, branchId }) {
    const payload = {
      companyId: String(companyId || '').trim(),
      fyId: String(fyId || '').trim(),
    };
    const trimmedBranch = String(branchId || '').trim();
    if (trimmedBranch && trimmedBranch.toUpperCase() !== 'ALL') {
      payload.branchId = trimmedBranch;
    }
    return payload;
  },

  toChangePasswordRequest({ currentPassword, newPassword }) {
    return {
      currentPassword: String(currentPassword || ''),
      newPassword: String(newPassword || ''),
    };
  },

  toForgotPasswordRequest({ usernameOrEmail }) {
    return {
      usernameOrEmail: String(usernameOrEmail || '').trim(),
    };
  },

  fromForgotPasswordResponse(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const inner = src.data && typeof src.data === 'object' ? src.data : src;
    return {
      status: String(inner.status ?? 'reset_requested'),
      message: String(
        src.message ||
          'If an active account matches the provided username or email, password reset instructions have been issued.'
      ),
      devResetToken: inner.devResetToken ? String(inner.devResetToken) : null,
    };
  },

  toResetPasswordRequest({ usernameOrEmail, token, newPassword }) {
    return {
      usernameOrEmail: String(usernameOrEmail || '').trim(),
      token: String(token || '').trim(),
      newPassword: String(newPassword || ''),
    };
  },

  fromResetPasswordResponse(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const inner = src.data && typeof src.data === 'object' ? src.data : src;
    return {
      status: String(inner.status ?? 'password_reset'),
      message: String(
        src.message ||
          'Password has been reset successfully. You can now sign in with your new password.'
      ),
    };
  },
};
