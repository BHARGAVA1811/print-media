/**
 * Canonical User, Role, Permission & Access Data Model.
 * Centralizes role identifiers, permission definitions, default RBAC matrix,
 * password policy rules, and public profile sanitization helpers.
 *
 * SECURITY NOTE: Credential verifiers are stored separately from user profiles
 * and must NEVER be included in user models, lists, session objects, or API DTOs.
 */

export const USER_STATUSES = ['Active', 'Inactive'];

export const ROLE_IDS = Object.freeze({
  SUPER_ADMIN: 'ROLE_SUPER_ADMIN',
  COMPANY_ADMIN: 'ROLE_COMPANY_ADMIN',
  BRANCH_ADMIN: 'ROLE_BRANCH_ADMIN',
  BILLING_EXECUTIVE: 'ROLE_BILLING_EXECUTIVE',
  ACCOUNTANT: 'ROLE_ACCOUNTANT',
  HR_PAYROLL_ADMIN: 'ROLE_HR_PAYROLL_ADMIN',
  VIEWER: 'ROLE_VIEWER',
});

export const PERMISSION_GROUPS = [
  {
    id: 'general',
    label: 'General & Document Actions',
    description: 'Core record, approval, posting, and export permissions across assigned modules.',
    items: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Create' },
      { key: 'edit', label: 'Edit' },
      { key: 'delete', label: 'Delete' },
      { key: 'approve', label: 'Approve' },
      { key: 'post', label: 'Post' },
      { key: 'cancel', label: 'Cancel' },
      { key: 'print', label: 'Print' },
      { key: 'download', label: 'Download' },
      { key: 'export', label: 'Export' },
    ],
  },
  {
    id: 'modules',
    label: 'Business Module Access',
    description: 'Controls visibility and direct URL access to ERP functional modules.',
    items: [
      { key: 'viewDashboard', label: 'Analytics Dashboard' },
      { key: 'viewBilling', label: 'Billing & Recovery' },
      { key: 'viewAccounts', label: 'Accounts & GST' },
      { key: 'viewPayroll', label: 'HR & Payroll' },
      { key: 'viewDocuments', label: 'Document Viewer' },
      { key: 'viewReports', label: 'Reports & Exports' },
      { key: 'viewInternalCommercials', label: 'Internal Margins / Commercials' },
    ],
  },
  {
    id: 'admin',
    label: 'Administration & Security',
    description: 'Privileged controls for companies, branches, users, roles, and password resets.',
    items: [
      { key: 'manageSettings', label: 'Manage Settings' },
      { key: 'manageCompanies', label: 'Manage Companies' },
      { key: 'manageBranches', label: 'Manage Branches' },
      { key: 'managePlaces', label: 'Manage Places' },
      { key: 'manageUsers', label: 'Manage Users' },
      { key: 'resetPasswords', label: 'Reset Passwords' },
      { key: 'manageRoles', label: 'Manage Roles' },
    ],
  },
];

export const ALL_GRANULAR_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) =>
  g.items.map((item) => item.key)
);

/**
 * Essential permissions on Super Admin that cannot be removed to prevent system lockout.
 */
export const PROTECTED_SUPER_ADMIN_PERMISSIONS = Object.freeze([
  'view',
  'manageSettings',
  'manageCompanies',
  'manageBranches',
  'manageUsers',
  'resetPasswords',
  'manageRoles',
]);

/**
 * Canonical proposed roles & initial permission matrix.
 * Seeded once into `db.roles` and editable within grantable scope via Roles & Permissions screen.
 */
export const DEFAULT_ROLES = [
  {
    id: ROLE_IDS.SUPER_ADMIN,
    name: 'Super Admin',
    code: 'SUPER_ADMIN',
    description:
      'Full system administration across authorized companies, branches, users, roles, settings, and all business modules.',
    rank: 100,
    isSystemRole: true,
    isAdminRole: true,
    allowMultiCompany: true,
    allowMultiBranch: true,
    permissions: [
      'view', 'create', 'edit', 'delete', 'approve', 'post', 'cancel', 'finalize', 'reverse',
      'print', 'download', 'export',
      'viewDashboard', 'viewBilling', 'viewAccounts', 'viewPayroll', 'viewDocuments', 'viewReports',
      'viewInternalCommercials',
      'manageSettings', 'manageCompanies', 'viewCompany', 'createCompany', 'editCompany',
      'activateCompany', 'deactivateCompany', 'deleteCompany',
      'manageBranches', 'managePlaces', 'manageBranding', 'manageSignatures',
      'manageUsers', 'viewUsers', 'createUser', 'editUser', 'deleteUser', 'manageAccess',
      'resetPasswords', 'manageRoles',
    ],
  },
  {
    id: ROLE_IDS.COMPANY_ADMIN,
    name: 'Company Admin',
    code: 'COMPANY_ADMIN',
    description:
      'Manages assigned company details, its branches, company users within permitted limits, and company business modules.',
    rank: 80,
    isSystemRole: true,
    isAdminRole: true,
    allowMultiCompany: false,
    allowMultiBranch: true,
    permissions: [
      'view', 'create', 'edit', 'delete', 'approve', 'post', 'cancel', 'finalize', 'reverse',
      'print', 'download', 'export',
      'viewDashboard', 'viewBilling', 'viewAccounts', 'viewPayroll', 'viewDocuments', 'viewReports',
      'viewInternalCommercials',
      'manageSettings', 'viewCompany', 'editCompany',
      'manageBranches', 'managePlaces', 'manageBranding', 'manageSignatures',
      'manageUsers', 'viewUsers', 'createUser', 'editUser', 'manageAccess',
      'resetPasswords',
    ],
  },
  {
    id: ROLE_IDS.BRANCH_ADMIN,
    name: 'Branch Admin',
    code: 'BRANCH_ADMIN',
    description:
      'Manages assigned branch operations and branch-scoped users without cross-branch or company-wide admin privileges.',
    rank: 60,
    isSystemRole: true,
    isAdminRole: true,
    allowMultiCompany: false,
    allowMultiBranch: true,
    permissions: [
      'view', 'create', 'edit', 'approve', 'cancel', 'finalize',
      'print', 'download', 'export',
      'viewDashboard', 'viewBilling', 'viewDocuments', 'viewReports',
      'viewCompany',
      'manageUsers', 'viewUsers', 'createUser', 'editUser', 'resetPasswords',
    ],
  },
  {
    id: ROLE_IDS.BILLING_EXECUTIVE,
    name: 'Billing Executive',
    code: 'BILLING_EXECUTIVE',
    description:
      'Handles Print & Electronic Media Orders, Release Orders, Media Diaries, Client Bills, Publisher Bills, and billing reports.',
    rank: 40,
    isSystemRole: true,
    isAdminRole: false,
    allowMultiCompany: false,
    allowMultiBranch: true,
    permissions: [
      'view', 'create', 'edit', 'cancel', 'finalize',
      'print', 'download', 'export',
      'viewDashboard', 'viewBilling', 'viewDocuments', 'viewReports',
      'viewInternalCommercials', 'viewCompany',
    ],
  },
  {
    id: ROLE_IDS.ACCOUNTANT,
    name: 'Accountant',
    code: 'ACCOUNTANT',
    description:
      'Manages Account Masters, Vouchers, Recovery, Ledgers, Financial Reports, and GST Registers.',
    rank: 40,
    isSystemRole: true,
    isAdminRole: false,
    allowMultiCompany: false,
    allowMultiBranch: true,
    permissions: [
      'view', 'create', 'edit', 'post', 'cancel', 'finalize', 'reverse',
      'print', 'download', 'export',
      'viewDashboard', 'viewAccounts', 'viewBilling', 'viewDocuments', 'viewReports',
      'viewInternalCommercials', 'viewCompany',
    ],
  },
  {
    id: ROLE_IDS.HR_PAYROLL_ADMIN,
    name: 'HR / Payroll Admin',
    code: 'HR_PAYROLL_ADMIN',
    description:
      'Manages Employee Management, Attendance, Leave Management, Optional Holidays, Salary Processing, and Payroll Reports.',
    rank: 45,
    isSystemRole: true,
    isAdminRole: false,
    allowMultiCompany: false,
    allowMultiBranch: true,
    permissions: [
      'view', 'create', 'edit', 'approve', 'cancel', 'finalize',
      'print', 'download', 'export',
      'viewDashboard', 'viewPayroll', 'viewDocuments', 'viewReports',
      'viewCompany',
    ],
  },
  {
    id: ROLE_IDS.VIEWER,
    name: 'Viewer',
    code: 'VIEWER',
    description:
      'Read-only access to authorized business dashboards and reports. Cannot create, edit, delete, or administer.',
    rank: 10,
    isSystemRole: true,
    isAdminRole: false,
    allowMultiCompany: false,
    allowMultiBranch: true,
    permissions: [
      'view',
      'viewDashboard', 'viewBilling', 'viewAccounts', 'viewDocuments', 'viewReports',
      'viewCompany',
    ],
  },
];

export const FORBIDDEN_USER_FIELDS = Object.freeze([
  'password',
  'newPassword',
  'currentPassword',
  'confirmPassword',
  'tempPassword',
  'passwordHash',
  'passwordVerifier',
  'salt',
  'refreshToken',
  'secret',
  'connectionString',
]);

export function normalizeUsername(username = '') {
  return String(username || '').trim().toLowerCase();
}

export function deriveAvatarInitials(fullName = '', username = '') {
  const source = String(fullName || username || 'U').trim();
  if (!source) return 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function sanitizeUserPublicProfile(user) {
  if (!user || typeof user !== 'object') return null;
  const clean = { ...user };
  for (const field of FORBIDDEN_USER_FIELDS) {
    delete clean[field];
  }
  return clean;
}

/**
 * Validates username format (3-40 chars, letters/digits/._-, starts with letter or digit).
 */
export function validateUsernameFormat(username = '') {
  const raw = String(username || '').trim();
  if (!raw) return { valid: false, error: 'Username is required.' };
  if (raw.length < 3 || raw.length > 40) {
    return { valid: false, error: 'Username must be between 3 and 40 characters.' };
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(raw)) {
    return {
      valid: false,
      error: 'Username may only contain letters, numbers, dots (.), underscores (_), and hyphens (-).',
    };
  }
  return { valid: true, normalized: normalizeUsername(raw), error: '' };
}

/**
 * Centralized password policy shared by Create User, Change Password,
 * First-Login Change Password, and Administrator Reset Password.
 */
export function validatePasswordPolicy(password = '', { username = '' } = {}) {
  const pwd = String(password ?? '');
  const checks = [
    { id: 'length', label: 'At least 8 characters', passed: pwd.length >= 8 },
    { id: 'upper', label: 'One uppercase letter (A-Z)', passed: /[A-Z]/.test(pwd) },
    { id: 'lower', label: 'One lowercase letter (a-z)', passed: /[a-z]/.test(pwd) },
    { id: 'digit', label: 'One number (0-9)', passed: /[0-9]/.test(pwd) },
    { id: 'symbol', label: 'One special character (!@#$%...)', passed: /[^A-Za-z0-9\s]/.test(pwd) },
  ];

  if (!pwd) {
    return { valid: false, error: 'Password is required.', checks, score: 0 };
  }
  if (pwd.length > 128) {
    return { valid: false, error: 'Password must not exceed 128 characters.', checks, score: 0 };
  }
  if (username && pwd.toLowerCase() === String(username).trim().toLowerCase()) {
    return {
      valid: false,
      error: 'Password cannot be identical to the username.',
      checks,
      score: 0,
    };
  }

  const failed = checks.filter((c) => !c.passed);
  const score = checks.length - failed.length;
  if (failed.length > 0) {
    return {
      valid: false,
      error: `Password must include: ${failed.map((f) => f.label).join(', ')}.`,
      checks,
      score,
    };
  }
  return { valid: true, error: '', checks, score };
}

/**
 * Computes normalized company IDs assigned to a user.
 * Supports both new `companyAssignments` (`[{ companyId, allBranches }]`) and legacy `allowedCompanies`.
 * Returns `null` when the user has unrestricted system-wide access (Super Admin with `hasAllCompanies`).
 */
export function getUserAssignedCompanyIds(user) {
  if (!user) return [];
  if (user.hasAllCompanies === true) return null;
  if (Array.isArray(user.companyAssignments) && user.companyAssignments.length > 0) {
    return [
      ...new Set(
        user.companyAssignments
          .map((a) => (typeof a === 'string' ? a : a?.companyId))
          .filter(Boolean)
          .map((id) => String(id).trim())
      ),
    ];
  }
  if (Array.isArray(user.allowedCompanies) && user.allowedCompanies.length > 0) {
    return [...new Set(user.allowedCompanies.filter(Boolean).map((id) => String(id).trim()))];
  }
  // Explicit empty assignments array on a managed user means NO company access
  if (Array.isArray(user.companyAssignments) && user.companyAssignments.length === 0 && user.roleId) {
    return user.roleId === ROLE_IDS.SUPER_ADMIN ? null : [];
  }
  return null;
}

/**
 * Computes whether a user has company-wide branch access for a given company,
 * and otherwise returns the array of allowed branch IDs / keys.
 */
export function getUserBranchScopeForCompany(user, companyId) {
  if (!user || !companyId) return { allBranches: false, branchIds: [] };
  const targetComp = String(companyId).trim().toUpperCase();

  // New canonical structure
  if (Array.isArray(user.companyAssignments) && user.companyAssignments.length > 0) {
    const compEntry = user.companyAssignments.find(
      (a) => String(typeof a === 'string' ? a : a?.companyId || '').trim().toUpperCase() === targetComp
    );
    if (!compEntry && user.hasAllCompanies !== true) {
      return { allBranches: false, branchIds: [] };
    }
    if (compEntry && typeof compEntry === 'object' && compEntry.allBranches === true) {
      return { allBranches: true, branchIds: [] };
    }
  } else if (user.hasAllCompanies === true) {
    return { allBranches: true, branchIds: [] };
  }

  if (Array.isArray(user.branchAssignments)) {
    const scoped = user.branchAssignments.filter(
      (ba) => String(ba?.companyId || '').trim().toUpperCase() === targetComp
    );
    if (scoped.length > 0) {
      return {
        allBranches: false,
        branchIds: [...new Set(scoped.map((ba) => String(ba.branchId || '').trim()).filter(Boolean))],
      };
    }
  }

  // Backward-compatible legacy `allowedBranches` array (used by existing tests & legacy sessions)
  if (Array.isArray(user.allowedBranches) && user.allowedBranches.length > 0) {
    return {
      allBranches: false,
      branchIds: [...new Set(user.allowedBranches.filter(Boolean).map((v) => String(v).trim()))],
    };
  }

  if (user.roleId === ROLE_IDS.SUPER_ADMIN || user.hasAllCompanies === true) {
    return { allBranches: true, branchIds: [] };
  }

  // If user has explicit companyAssignments for this company but no branch entries & not allBranches
  if (Array.isArray(user.companyAssignments) && user.companyAssignments.length > 0) {
    const compEntry = user.companyAssignments.find(
      (a) => String(typeof a === 'string' ? a : a?.companyId || '').trim().toUpperCase() === targetComp
    );
    if (compEntry && typeof compEntry === 'object' && compEntry.allBranches === false) {
      return { allBranches: false, branchIds: [] };
    }
    return { allBranches: true, branchIds: [] };
  }

  // Legacy session objects without company/branch restrictions retain existing behavior
  if (!user.roleId) {
    return { allBranches: true, branchIds: [] };
  }

  return { allBranches: false, branchIds: [] };
}

export function isUserAdminRoleId(roleId = '') {
  return (
    roleId === ROLE_IDS.SUPER_ADMIN ||
    roleId === ROLE_IDS.COMPANY_ADMIN ||
    roleId === ROLE_IDS.BRANCH_ADMIN
  );
}
