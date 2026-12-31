/**
 * Centralized User, Role, Permission & Access Management Service.
 *
 * Manages public user profiles inside `db.users`, role definitions in `db.roles`,
 * non-secret audit logs in `db.userAuditLogs`, and SEPARATE salted PBKDF2-SHA-256
 * demonstration credential verifiers in `pm_billing_demo_credentials_v1`.
 *
 * SECURITY NOTICE:
 * Frontend-only authentication and authorization are strictly for demonstration.
 * Never store plaintext passwords, hashes, salts, or secrets on user profile objects,
 * in API DTOs, in session state, or in error messages/logs.
 */

import apiClient, { mockDelay } from './apiClient.js';
import { API_ENDPOINTS } from '../api/apiEndpoints.js';
import { dataProvider } from '../providers/dataProvider.js';
import { mockDataService } from './mockDataService.js';
import { sessionService } from './sessionService.js';
import {
  canAssignRole,
  canGrantPermission,
  canManageUserInScope,
  canPerformAction,
  getRolePermissionSet,
  isSuperAdminUser,
  resolveRoleDefinition,
} from './permissionService.js';
import { userAdapter } from '../adapters/userAdapter.js';
import {
  ALL_GRANULAR_PERMISSION_KEYS,
  PERMISSION_GROUPS,
  PROTECTED_SUPER_ADMIN_PERMISSIONS,
  ROLE_IDS,
  deriveAvatarInitials,
  getUserAssignedCompanyIds,
  getUserBranchScopeForCompany,
  isUserAdminRoleId,
  normalizeUsername,
  sanitizeUserPublicProfile,
  validatePasswordPolicy,
  validateUsernameFormat,
} from '../models/userModel.js';
import { getInitialDemoSeedSecrets, SEED_ROLES, SEED_USERS } from '../mock/users.js';
import { STORAGE_KEYS } from '../storage/storageKeys.js';
import { storageService } from '../storage/storageService.js';
import { createDemoPasswordVerifier, verifyDemoPassword } from '../utils/demoCrypto.js';
import { validateSafeImageDataUrl } from '../utils/documents/documentValidationUtils.js';
import {
  isRequired,
  isValidEmail,
  isValidIndianMobile,
  normalizeWhitespace,
} from '../utils/validators.js';

let credBootstrapPromise = null;

function emitUsersChanged(detail = {}) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-users-changed', { detail }));
  }
}

function emitRolesChanged(detail = {}) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-roles-changed', { detail }));
  }
}

function emitSessionInvalidated(detail = {}) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-session-invalidated', { detail }));
  }
}

function readCredentialStore() {
  const raw = storageService.get(STORAGE_KEYS.USER_CREDENTIALS, null);
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  return null;
}

function writeCredentialStore(store) {
  storageService.set(STORAGE_KEYS.USER_CREDENTIALS, store, { throwOnQuota: true });
}

/**
 * Seeds PBKDF2-SHA-256 verifiers for initial demo users ONLY ONCE when the
 * credential store has never been initialized. Changing passwords or deleting
 * users will NEVER be reverted on subsequent loads.
 */
async function ensureCredentialsBootstrapped() {
  const existing = readCredentialStore();
  if (existing && existing.initialized === true && existing.records) {
    return existing;
  }
  if (credBootstrapPromise) return credBootstrapPromise;

  credBootstrapPromise = (async () => {
    try {
      // Re-check inside lock
      const again = readCredentialStore();
      if (again && again.initialized === true && again.records) {
        return again;
      }
      const db = mockDataService.getDatabase();
      const deletedSet = new Set(Array.isArray(db.deletedUserIds) ? db.deletedUserIds : []);
      const seedSecrets = getInitialDemoSeedSecrets();
      const records = {};

      for (const seedUser of SEED_USERS) {
        if (deletedSet.has(seedUser.id)) continue;
        const secret = seedSecrets[seedUser.id];
        if (!secret) continue;
        records[seedUser.id] = await createDemoPasswordVerifier(secret);
      }

      const nextStore = {
        initialized: true,
        algorithm: 'PBKDF2-SHA256',
        notice: 'Frontend demonstration password verifiers only — NOT production security.',
        createdAt: new Date().toISOString(),
        records,
      };
      writeCredentialStore(nextStore);
      return nextStore;
    } finally {
      credBootstrapPromise = null;
    }
  })();

  return credBootstrapPromise;
}

function appendAuditLog(db, { action, actor, targetUserId = '', targetUsername = '', summary = '' }) {
  const logs = Array.isArray(db.userAuditLogs) ? db.userAuditLogs : [];
  const entry = {
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    action,
    targetUserId,
    targetUsername,
    actorId: actor?.id || 'system',
    actorUsername: actor?.username || 'system',
    summary,
    timestamp: new Date().toISOString(),
  };
  // Keep latest 500 entries to stay well within browser storage quota
  return [entry, ...logs].slice(0, 500);
}

function generateUniqueUserId(existingUsers = [], deletedUserIds = []) {
  const used = new Set([
    ...existingUsers.map((u) => String(u.id || '').toUpperCase()),
    ...deletedUserIds.map((id) => String(id || '').toUpperCase()),
  ]);
  let maxNum = 0;
  for (const id of used) {
    const m = String(id).match(/^USR-(\d+)$/i);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  let nextNum = maxNum + 1;
  while (used.has(`USR-${String(nextNum).padStart(3, '0')}`)) {
    nextNum += 1;
  }
  return `USR-${String(nextNum).padStart(3, '0')}`;
}

function getActiveUserOrThrow() {
  const activeUser = sessionService.getStoredSession();
  if (!activeUser) {
    throw new Error('Unauthorized: Please sign in to perform this action.');
  }
  return activeUser;
}

function isActorAllowedForCompany(actor, companyId) {
  if (!actor || !companyId) return false;
  if (isSuperAdminUser(actor)) return true;
  const assigned = getUserAssignedCompanyIds(actor);
  if (assigned === null) return true;
  const upper = String(companyId).trim().toUpperCase();
  return assigned.some((c) => c.toUpperCase() === upper);
}

function isActorAllowedForBranch(actor, companyId, branchId) {
  if (!actor || !companyId || !branchId) return false;
  if (isSuperAdminUser(actor)) return true;
  const scope = getUserBranchScopeForCompany(actor, companyId);
  if (scope.allBranches) return true;
  const targetUpper = String(branchId).trim().toUpperCase();
  return scope.branchIds.some((b) => b.toUpperCase() === targetUpper);
}

function normalizeAndValidateAssignments({
  actor,
  targetRole,
  hasAllCompanies,
  companyAssignments,
  branchAssignments,
  defaultCompanyId,
  defaultBranchId,
  db,
}) {
  const companies = Array.isArray(db.companies) ? db.companies : [];
  const branches = Array.isArray(db.branches) ? db.branches : [];
  const deletedCompSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
  const validCompanies = companies.filter((c) => c && c.id && !deletedCompSet.has(c.id));
  const companyMap = new Map(validCompanies.map((c) => [c.id, c]));

  const wantsAllCompanies = Boolean(hasAllCompanies) && targetRole.id === ROLE_IDS.SUPER_ADMIN;
  if (Boolean(hasAllCompanies) && !isSuperAdminUser(actor)) {
    throw new Error('Unauthorized: Only a Super Admin can grant system-wide all-company access.');
  }

  if (wantsAllCompanies) {
    let resolvedDefaultComp = defaultCompanyId || '';
    if (resolvedDefaultComp && !companyMap.has(resolvedDefaultComp)) {
      resolvedDefaultComp = '';
    }
    let resolvedDefaultBranch = defaultBranchId || '';
    if (resolvedDefaultBranch && resolvedDefaultComp) {
      const br = branches.find(
        (b) =>
          b.companyId === resolvedDefaultComp &&
          (b.id === resolvedDefaultBranch ||
            b.legacyBranchKey === resolvedDefaultBranch ||
            b.name === resolvedDefaultBranch)
      );
      resolvedDefaultBranch = br ? br.id : '';
    }
    return {
      hasAllCompanies: true,
      companyAssignments: [],
      branchAssignments: [],
      defaultCompanyId: resolvedDefaultComp,
      defaultBranchId: resolvedDefaultBranch,
    };
  }

  const rawCompList = Array.isArray(companyAssignments) ? companyAssignments : [];
  const normalizedCompanies = [];
  const seenCompIds = new Set();

  for (const item of rawCompList) {
    const compId = String(typeof item === 'string' ? item : item?.companyId || '').trim();
    if (!compId || seenCompIds.has(compId)) continue;
    const comp = companyMap.get(compId);
    if (!comp) {
      throw new Error(`Assigned company "${compId}" does not exist.`);
    }
    if (!isActorAllowedForCompany(actor, compId)) {
      throw new Error(
        `Unauthorized: You cannot assign company "${comp.name}" because it is outside your authorized scope.`
      );
    }
    const allBranches =
      typeof item === 'object' ? Boolean(item.allBranches) : true;

    // Branch Admin cannot grant allBranches unless they themselves have allBranches in that company
    if (allBranches && !isSuperAdminUser(actor)) {
      const actorScope = getUserBranchScopeForCompany(actor, compId);
      if (!actorScope.allBranches) {
        throw new Error(
          `Unauthorized: You cannot grant all-branch access for "${comp.shortName || comp.name}".`
        );
      }
    }

    seenCompIds.add(compId);
    normalizedCompanies.push({ companyId: compId, allBranches });
  }

  if (normalizedCompanies.length === 0) {
    throw new Error('Assign at least one company to the user.');
  }

  if (!targetRole.allowMultiCompany && normalizedCompanies.length > 1) {
    throw new Error(
      `The role "${targetRole.name}" permits assignment to only one company.`
    );
  }

  const rawBranchList = Array.isArray(branchAssignments) ? branchAssignments : [];
  const normalizedBranches = [];
  const seenBranchPairs = new Set();

  for (const ba of rawBranchList) {
    const compId = String(ba?.companyId || '').trim();
    const branchToken = String(ba?.branchId || '').trim();
    if (!compId || !branchToken) continue;
    const compEntry = normalizedCompanies.find((c) => c.companyId === compId);
    if (!compEntry) continue; // Ignore stray branches from unassigned companies
    if (compEntry.allBranches) continue; // Company-wide access covers all branches

    const br = branches.find(
      (b) =>
        b.companyId === compId &&
        (b.id === branchToken ||
          b.legacyBranchKey === branchToken ||
          String(b.name || '').toUpperCase() === branchToken.toUpperCase() ||
          String(b.code || '').toUpperCase() === branchToken.toUpperCase())
    );
    if (!br) {
      throw new Error(
        `Branch "${branchToken}" does not belong to company "${companyMap.get(compId)?.shortName || compId}".`
      );
    }
    if (!isActorAllowedForBranch(actor, compId, br.id) &&
        !isActorAllowedForBranch(actor, compId, br.legacyBranchKey || br.name)) {
      throw new Error(
        `Unauthorized: Branch "${br.name}" is outside your authorized scope.`
      );
    }
    const pairKey = `${compId}::${br.id}`;
    if (!seenBranchPairs.has(pairKey)) {
      seenBranchPairs.add(pairKey);
      normalizedBranches.push({ companyId: compId, branchId: br.id });
    }
  }

  // Ensure every company with allBranches=false has at least one assigned branch
  for (const compEntry of normalizedCompanies) {
    if (!compEntry.allBranches) {
      const count = normalizedBranches.filter((b) => b.companyId === compEntry.companyId).length;
      if (count === 0) {
        const compName = companyMap.get(compEntry.companyId)?.shortName || compEntry.companyId;
        throw new Error(
          `Select at least one branch for "${compName}" or enable All Branches access.`
        );
      }
      if (!targetRole.allowMultiBranch && count > 1) {
        throw new Error(
          `The role "${targetRole.name}" permits assignment to only one branch.`
        );
      }
    }
  }

  // Validate or resolve default company
  let resolvedDefaultComp = String(defaultCompanyId || '').trim();
  if (!resolvedDefaultComp || !seenCompIds.has(resolvedDefaultComp)) {
    resolvedDefaultComp = normalizedCompanies[0].companyId;
  }

  // Validate or resolve default branch within the default company
  let resolvedDefaultBranch = String(defaultBranchId || '').trim();
  const defCompEntry = normalizedCompanies.find((c) => c.companyId === resolvedDefaultComp);
  const validBranchesForDefault = branches.filter(
    (b) => b.companyId === resolvedDefaultComp && b.status === 'Active'
  );
  const allowedDefaultBranches = defCompEntry?.allBranches
    ? validBranchesForDefault
    : validBranchesForDefault.filter((b) =>
        normalizedBranches.some((nb) => nb.companyId === resolvedDefaultComp && nb.branchId === b.id)
      );

  if (resolvedDefaultBranch) {
    const matchedDef = allowedDefaultBranches.find(
      (b) =>
        b.id === resolvedDefaultBranch ||
        b.legacyBranchKey === resolvedDefaultBranch ||
        String(b.name || '').toUpperCase() === resolvedDefaultBranch.toUpperCase()
    );
    resolvedDefaultBranch = matchedDef ? matchedDef.id : allowedDefaultBranches[0]?.id || '';
  } else {
    const defBr = allowedDefaultBranches.find((b) => b.isDefault) || allowedDefaultBranches[0];
    resolvedDefaultBranch = defBr?.id || '';
  }

  return {
    hasAllCompanies: false,
    companyAssignments: normalizedCompanies,
    branchAssignments: normalizedBranches,
    defaultCompanyId: resolvedDefaultComp,
    defaultBranchId: resolvedDefaultBranch,
  };
}

function assertNotFinalActiveSystemAdmin(users, targetUser, actionLabel = 'modify') {
  if (!targetUser || targetUser.status !== 'Active') return;
  const targetRole = resolveRoleDefinition(targetUser);
  if (targetRole?.id !== ROLE_IDS.SUPER_ADMIN) return;
  const remainingActiveSuperAdmins = users.filter(
    (u) => u.id !== targetUser.id && u.status === 'Active' && u.roleId === ROLE_IDS.SUPER_ADMIN
  );
  if (remainingActiveSuperAdmins.length === 0) {
    throw new Error(
      `Cannot ${actionLabel} the final active Super Admin account. Create or activate another Super Admin first.`
    );
  }
}

function assertNotFinalActiveCompanyAdmin(users, targetUser, actionLabel = 'modify') {
  if (!targetUser || targetUser.status !== 'Active') return;
  if (targetUser.roleId !== ROLE_IDS.COMPANY_ADMIN) return;
  const targetCompanies = getUserAssignedCompanyIds(targetUser) || [];
  for (const compId of targetCompanies) {
    const otherCapable = users.filter((u) => {
      if (u.id === targetUser.id || u.status !== 'Active') return false;
      if (u.roleId === ROLE_IDS.SUPER_ADMIN) return true;
      if (u.roleId === ROLE_IDS.COMPANY_ADMIN) {
        const comps = getUserAssignedCompanyIds(u);
        return comps === null || comps.some((c) => c.toUpperCase() === compId.toUpperCase());
      }
      return false;
    });
    if (otherCapable.length === 0) {
      throw new Error(
        `Cannot ${actionLabel} the final active administrator capable of managing company "${compId}".`
      );
    }
  }
}

function validateEmployeeLink(employeeId, assignedCompanyIds, hasAllCompanies, db) {
  const cleanEmpId = String(employeeId || '').trim();
  if (!cleanEmpId) return '';
  const emp = (db.executives || []).find((e) => e.id === cleanEmpId);
  if (!emp) {
    throw new Error(`Linked employee "${cleanEmpId}" was not found in Payroll records.`);
  }
  if (!hasAllCompanies) {
    const compSet = new Set(assignedCompanyIds.map((c) => c.toUpperCase()));
    if (!emp.companyId || !compSet.has(String(emp.companyId).toUpperCase())) {
      throw new Error(
        `Linked employee "${emp.name}" belongs to company "${emp.companyId}", which is not assigned to this user.`
      );
    }
  }
  return emp.id;
}

function evaluateUserDependenciesFromDb(db, targetUser) {
  if (!targetUser) {
    return {
      userId: '',
      canDelete: false,
      dependencies: [],
      totalReferences: 0,
      hasAmbiguousReferences: false,
      reason: 'User account not found.',
    };
  }

  const tokens = new Set(
    [targetUser.id, normalizeUsername(targetUser.username)]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase())
  );

  const actorFields = [
    'createdBy',
    'updatedBy',
    'approvedBy',
    'cancelledBy',
    'postedBy',
    'reversedBy',
    'finalizedBy',
    'assignedUserId',
    'executorId',
    'executedBy',
    'userId',
    'ownerId',
    'processedBy',
    'markedBy',
    'requestedBy',
  ];

  const collections = [
    { key: 'orderForms', label: 'Print & Electronic Media Orders', category: 'Billing' },
    { key: 'releaseOrders', label: 'Release Orders & Media Diaries', category: 'Billing' },
    { key: 'clientBills', label: 'Client Bills', category: 'Billing' },
    { key: 'publisherBills', label: 'Publisher Bills', category: 'Billing' },
    { key: 'channelBills', label: 'Channel Bills', category: 'Billing' },
    { key: 'cashReceipts', label: 'Cash Receipts & Recovery', category: 'Recovery' },
    { key: 'bankPayments', label: 'Bank Payments', category: 'Accounts' },
    { key: 'collectionFollowUps', label: 'Collection Follow-ups', category: 'Recovery' },
    { key: 'followUpActivities', label: 'Follow-up Activities', category: 'Recovery' },
    { key: 'creditAdjustments', label: 'Credit Adjustments', category: 'Recovery' },
    { key: 'vouchers', label: 'Accounting Vouchers', category: 'Accounts' },
    { key: 'bankDeposits', label: 'Bank Deposits', category: 'Accounts' },
    { key: 'cashPayments', label: 'Cash Payments', category: 'Accounts' },
    { key: 'gstinUpdateHistory', label: 'GSTIN Update History', category: 'Accounts' },
    { key: 'accountingActivity', label: 'Accounting Activity Logs', category: 'Accounts' },
    { key: 'leaveApplications', label: 'Leave Applications', category: 'Payroll' },
    { key: 'leaveApprovalHistory', label: 'Leave Approval History', category: 'Payroll' },
    { key: 'optionalHolidayApplications', label: 'Optional Holiday Applications', category: 'Payroll' },
    { key: 'attendanceRecords', label: 'Attendance Records', category: 'Payroll' },
    { key: 'payrollBatches', label: 'Payroll Batches', category: 'Payroll' },
    { key: 'payrollActivity', label: 'Payroll Activity Logs', category: 'Payroll' },
    { key: 'documentSettings', label: 'Document Settings', category: 'Documents' },
    { key: 'companies', label: 'Companies (Audit Metadata)', category: 'Organization' },
    { key: 'branches', label: 'Branches (Audit Metadata)', category: 'Organization' },
  ];

  const dependencies = [];
  let hasAmbiguousReferences = false;

  for (const col of collections) {
    const rows = Array.isArray(db[col.key]) ? db[col.key] : [];
    let count = 0;
    for (const row of rows) {
      if (!row || typeof row !== 'object') {
        hasAmbiguousReferences = true;
        continue;
      }
      let matched = false;
      for (const field of actorFields) {
        const val = row[field];
        if (!val) continue;
        if (tokens.has(String(val).trim().toLowerCase())) {
          matched = true;
          break;
        }
      }
      if (matched) count += 1;
    }
    if (count > 0) {
      dependencies.push({ key: col.key, label: col.label, count, category: col.category });
    }
  }

  // Also check if this user is referenced as createdBy/updatedBy on other user accounts
  const otherUsers = (db.users || []).filter((u) => u && u.id !== targetUser.id);
  const userRefs = otherUsers.filter(
    (u) =>
      (u.createdBy && tokens.has(String(u.createdBy).trim().toLowerCase())) ||
      (u.updatedBy && tokens.has(String(u.updatedBy).trim().toLowerCase()))
  ).length;
  if (userRefs > 0) {
    dependencies.push({
      key: 'users',
      label: 'Created/Updated User Accounts',
      count: userRefs,
      category: 'Administration',
    });
  }

  const totalReferences = dependencies.reduce((sum, d) => sum + d.count, 0);
  const isFinalSuperAdmin =
    targetUser.status === 'Active' &&
    targetUser.roleId === ROLE_IDS.SUPER_ADMIN &&
    (db.users || []).filter(
      (u) => u.id !== targetUser.id && u.status === 'Active' && u.roleId === ROLE_IDS.SUPER_ADMIN
    ).length === 0;

  let reason = '';
  let canDelete = true;

  if (targetUser.isProtectedSystemAdmin && isFinalSuperAdmin) {
    canDelete = false;
    reason = 'The final active Super Admin account cannot be permanently deleted.';
  } else if (isFinalSuperAdmin) {
    canDelete = false;
    reason = 'Cannot delete the final active Super Admin account.';
  } else if (totalReferences > 0) {
    canDelete = false;
    reason = `This user is referenced by ${totalReferences} historical or audit record${
      totalReferences === 1 ? '' : 's'
    } across ${dependencies.length} module${dependencies.length === 1 ? '' : 's'}. Deactivate the account instead to preserve historical integrity.`;
  } else if (hasAmbiguousReferences) {
    canDelete = false;
    reason =
      'Permanent deletion is blocked because some repository records have ambiguous ownership metadata. Deactivate the account instead.';
  }

  return {
    userId: targetUser.id,
    username: targetUser.username,
    canDelete,
    totalReferences,
    dependencies,
    hasAmbiguousReferences,
    recommendedAction: canDelete ? 'delete' : 'deactivate',
    reason,
  };
}

export const userService = {
  /**
   * Synchronous helper for reading current roles catalog (no side effects).
   */
  getRolesSync() {
    const db = mockDataService.getDatabase();
    return Array.isArray(db.roles) && db.roles.length > 0 ? db.roles : SEED_ROLES;
  },

  /**
   * Synchronous lookup for a user's sanitized public profile by ID or username.
   */
  getUserRecordSync(idOrUsername) {
    if (!idOrUsername) return null;
    const db = mockDataService.getDatabase();
    const token = String(idOrUsername).trim();
    const norm = normalizeUsername(token);
    const match = (db.users || []).find(
      (u) => u && (u.id === token || normalizeUsername(u.username) === norm)
    );
    return match ? sanitizeUserPublicProfile(match) : null;
  },

  /**
   * Authenticates username + password against the persistent demonstration repository
   * using Web Crypto PBKDF2-SHA-256 salted verifiers. Never compares hardcoded strings.
   */
  async verifyUserCredentials(username, plainPassword) {
    await ensureCredentialsBootstrapped();
    const db = mockDataService.getDatabase();
    const normUser = normalizeUsername(username);
    if (!normUser || !plainPassword) {
      throw new Error('Username and password are required.');
    }

    const userRecord = (db.users || []).find(
      (u) => u && normalizeUsername(u.username) === normUser
    );
    if (!userRecord) {
      throw new Error('Invalid username or password.');
    }

    const credStore = readCredentialStore();
    const verifier = credStore?.records?.[userRecord.id];
    const ok = await verifyDemoPassword(plainPassword, verifier);
    if (!ok) {
      throw new Error('Invalid username or password.');
    }

    if (userRecord.status === 'Inactive' || userRecord.isActive === false) {
      throw new Error(
        'This user account is currently Inactive. Please contact your administrator to reactivate access.'
      );
    }

    const nowIso = new Date().toISOString();
    let updatedUser = null;
    mockDataService.updateDatabase((cur) => {
      const nextUsers = (cur.users || []).map((u) =>
        u.id === userRecord.id
          ? (updatedUser = {
              ...u,
              lastLoginAt: nowIso,
            })
          : u
      );
      return {
        ...cur,
        users: nextUsers,
        userAuditLogs: appendAuditLog(cur, {
          action: 'LOGIN_SUCCESS',
          actor: userRecord,
          targetUserId: userRecord.id,
          targetUsername: userRecord.username,
          summary: `Successful sign-in for ${userRecord.username}.`,
        }),
      };
    });

    const roleDef = resolveRoleDefinition(updatedUser || userRecord);
    const enriched = sanitizeUserPublicProfile({
      ...(updatedUser || userRecord),
      role: roleDef?.name || userRecord.role,
    });
    return enriched;
  },

  /**
   * Verifies a user's current password against the stored verifier without updating login metadata.
   */
  async verifyCurrentPasswordForUser(userId, plainPassword) {
    await ensureCredentialsBootstrapped();
    if (!userId || !plainPassword) return false;
    const credStore = readCredentialStore();
    const verifier = credStore?.records?.[userId];
    return verifyDemoPassword(plainPassword, verifier);
  },

  /**
   * Replaces a user's demonstration credential verifier safely (PBKDF2 salted hash).
   */
  async updateUserCredential(userId, newPassword, { mustChangePassword = false, actor = null, auditAction = 'PASSWORD_CHANGED' } = {}) {
    await ensureCredentialsBootstrapped();
    const db = mockDataService.getDatabase();
    const target = (db.users || []).find((u) => u && u.id === userId);
    if (!target) {
      throw new Error('User account not found.');
    }

    const policy = validatePasswordPolicy(newPassword, { username: target.username });
    if (!policy.valid) {
      throw new Error(policy.error);
    }

    const newVerifier = await createDemoPasswordVerifier(newPassword);
    const store = readCredentialStore() || {
      initialized: true,
      algorithm: 'PBKDF2-SHA256',
      records: {},
    };
    writeCredentialStore({
      ...store,
      initialized: true,
      records: {
        ...(store.records || {}),
        [target.id]: newVerifier,
      },
    });

    const nowIso = new Date().toISOString();
    let updatedUser = null;
    mockDataService.updateDatabase((cur) => {
      const nextUsers = (cur.users || []).map((u) =>
        u.id === target.id
          ? (updatedUser = {
              ...u,
              mustChangePassword: Boolean(mustChangePassword),
              updatedAt: nowIso,
              updatedBy: actor?.username || target.username,
            })
          : u
      );
      return {
        ...cur,
        users: nextUsers,
        userAuditLogs: appendAuditLog(cur, {
          action: auditAction,
          actor: actor || target,
          targetUserId: target.id,
          targetUsername: target.username,
          summary:
            auditAction === 'PASSWORD_RESET'
              ? `Administrator reset password for ${target.username} (first-login change required: ${Boolean(mustChangePassword)}).`
              : `Password updated for ${target.username}.`,
        }),
      };
    });

    emitUsersChanged({ action: auditAction.toLowerCase(), userId: target.id });
    return sanitizeUserPublicProfile(updatedUser);
  },

  /**
   * Self-service profile update strictly limited to approved personal fields.
   * Privileged fields (role, permissions, company/branch access, status, id, employeeId, username)
   * are ignored and CANNOT be mutated from personal profile settings.
   */
  async updateSelfProfile(userId, patch = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const db = mockDataService.getDatabase();
        const target = (db.users || []).find((u) => u && u.id === userId);
        if (!target) {
          throw new Error('User account not found.');
        }

        const fullName =
          patch.fullName !== undefined ? normalizeWhitespace(patch.fullName) : target.fullName;
        const displayName =
          patch.displayName !== undefined
            ? normalizeWhitespace(patch.displayName)
            : target.displayName || fullName;
        const email =
          patch.email !== undefined ? String(patch.email).trim().toLowerCase() : target.email;
        const mobile = patch.mobile !== undefined ? String(patch.mobile).trim() : target.mobile;
        const alternateMobile =
          patch.alternateMobile !== undefined
            ? String(patch.alternateMobile).trim()
            : target.alternateMobile;

        let profilePhoto = target.profilePhoto || '';
        if (patch.profilePhoto !== undefined) {
          if (!patch.profilePhoto) {
            profilePhoto = '';
          } else {
            const safeImg = validateSafeImageDataUrl(patch.profilePhoto);
            if (!safeImg) {
              throw new Error('Profile photo must be a valid PNG, JPEG, or WebP image.');
            }
            profilePhoto = safeImg;
          }
        }

        if (!isRequired(fullName)) throw new Error('Full Name is required.');
        if (email && !isValidEmail(email)) {
          throw new Error('Please enter a valid Email Address.');
        }
        if (
          email &&
          (db.users || []).some(
            (u) => u.id !== target.id && String(u.email || '').trim().toLowerCase() === email
          )
        ) {
          throw new Error(`Email address "${email}" is already in use by another account.`);
        }
        if (mobile && !isValidIndianMobile(mobile)) {
          throw new Error('Mobile Number must be a valid 10-digit Indian mobile number.');
        }
        if (alternateMobile && !isValidIndianMobile(alternateMobile)) {
          throw new Error('Alternate Mobile Number must be a valid 10-digit Indian mobile number.');
        }

        const nowIso = new Date().toISOString();
        let updatedUser = null;
        mockDataService.updateDatabase((cur) => {
          const nextUsers = (cur.users || []).map((u) =>
            u.id === target.id
              ? (updatedUser = {
                  ...u,
                  fullName,
                  displayName: displayName || fullName,
                  email,
                  mobile,
                  alternateMobile,
                  profilePhoto,
                  avatarInitials: deriveAvatarInitials(fullName, u.username),
                  updatedAt: nowIso,
                  updatedBy: u.username,
                })
              : u
          );
          return {
            ...cur,
            users: nextUsers,
            userAuditLogs: appendAuditLog(cur, {
              action: 'PROFILE_UPDATED',
              actor: target,
              targetUserId: target.id,
              targetUsername: target.username,
              summary: `Updated personal profile for ${target.username}.`,
            }),
          };
        });

        emitUsersChanged({ action: 'profile_updated', userId: target.id });
        return mockDelay(sanitizeUserPublicProfile(updatedUser), 100);
      },
      httpHandler: async () => {
        const dto = userAdapter.toProfileUpdateRequest(patch);
        const res = await apiClient.put(API_ENDPOINTS.users.me, dto);
        return userAdapter.fromDto(res);
      },
    });
  },

  async isUsernameAvailable(username, excludeUserId = '') {
    const check = validateUsernameFormat(username);
    if (!check.valid) return { available: false, error: check.error };
    const db = mockDataService.getDatabase();
    const conflict = (db.users || []).some(
      (u) => u && u.id !== excludeUserId && normalizeUsername(u.username) === check.normalized
    );
    return {
      available: !conflict,
      normalized: check.normalized,
      error: conflict ? `Username "${check.normalized}" is already taken.` : '',
    };
  },

  async isEmailAvailable(email, excludeUserId = '') {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return { available: true, error: '' };
    if (!isValidEmail(clean)) return { available: false, error: 'Invalid email address format.' };
    const db = mockDataService.getDatabase();
    const conflict = (db.users || []).some(
      (u) => u && u.id !== excludeUserId && String(u.email || '').trim().toLowerCase() === clean
    );
    return {
      available: !conflict,
      error: conflict ? `Email "${clean}" is already assigned to another user.` : '',
    };
  },

  async getUsers(filters = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'viewUsers') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: You do not have permission to view users.');
        }

        const db = mockDataService.getDatabase();
        const rolesMap = new Map((db.roles || SEED_ROLES).map((r) => [r.id, r]));
        const q = String(filters.search || '').trim().toLowerCase();

        const scoped = (db.users || [])
          .filter((u) => u && canManageUserInScope(actor, u))
          .map((u) => {
            const roleObj = rolesMap.get(u.roleId) || resolveRoleDefinition(u);
            return sanitizeUserPublicProfile({
              ...u,
              role: roleObj?.name || u.role || 'Viewer',
              allowedCompanies: u.hasAllCompanies
                ? []
                : (u.companyAssignments || []).map((a) => a.companyId),
              allowedBranches: (u.branchAssignments || []).map((b) => b.branchId),
            });
          })
          .filter((u) => !filters.roleId || filters.roleId === 'all' || u.roleId === filters.roleId)
          .filter((u) => !filters.status || filters.status === 'all' || u.status === filters.status)
          .filter((u) => {
            if (!filters.companyId || filters.companyId === 'all') return true;
            if (u.hasAllCompanies) return true;
            return (u.companyAssignments || []).some((a) => a.companyId === filters.companyId);
          })
          .filter((u) => {
            if (!filters.branchId || filters.branchId === 'all') return true;
            if (u.hasAllCompanies) return true;
            const compFilter = filters.companyId && filters.companyId !== 'all' ? filters.companyId : '';
            if (compFilter) {
              const scope = getUserBranchScopeForCompany(u, compFilter);
              if (scope.allBranches) return true;
              return scope.branchIds.some(
                (bid) => String(bid).toUpperCase() === String(filters.branchId).toUpperCase()
              );
            }
            return (
              (u.companyAssignments || []).some((a) => a.allBranches) ||
              (u.branchAssignments || []).some(
                (ba) => String(ba.branchId).toUpperCase() === String(filters.branchId).toUpperCase()
              )
            );
          })
          .filter((u) => {
            if (!q) return true;
            return (
              String(u.fullName || '').toLowerCase().includes(q) ||
              String(u.username || '').toLowerCase().includes(q) ||
              String(u.email || '').toLowerCase().includes(q) ||
              String(u.mobile || '').toLowerCase().includes(q) ||
              String(u.id || '').toLowerCase().includes(q) ||
              String(u.designation || '').toLowerCase().includes(q) ||
              String(u.department || '').toLowerCase().includes(q)
            );
          })
          .sort((a, b) => String(a.id).localeCompare(String(b.id)));

        return mockDelay(scoped, 60);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.users.list, { params: filters });
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        return list.map((u) => userAdapter.fromDto(u));
      },
    });
  },

  async getUserById(userId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        const db = mockDataService.getDatabase();
        const target = (db.users || []).find((u) => u && u.id === userId);
        if (!target) return mockDelay(null, 40);

        const isSelf = actor.id === target.id;
        if (!isSelf && !canManageUserInScope(actor, target)) {
          throw new Error('Unauthorized: This user is outside your authorized management scope.');
        }

        const roleDef = resolveRoleDefinition(target);
        return mockDelay(
          sanitizeUserPublicProfile({
            ...target,
            role: roleDef?.name || target.role,
          }),
          50
        );
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.users.byId(userId));
        return userAdapter.fromDto(res);
      },
    });
  },

  async getUserAuditLogs(userId) {
    const actor = getActiveUserOrThrow();
    if (!canPerformAction(actor, 'viewUsers') && !canPerformAction(actor, 'manageUsers')) {
      throw new Error('Unauthorized: Cannot access audit logs.');
    }
    const db = mockDataService.getDatabase();
    return (db.userAuditLogs || []).filter((l) => !userId || l.targetUserId === userId).slice(0, 50);
  },

  getAssignableRoles(actor = null) {
    const effActor = actor || sessionService.getStoredSession();
    const roles = this.getRolesSync();
    return roles.filter((r) => canAssignRole(effActor, r.id));
  },

  async createUser(userData = {}) {
    if (!dataProvider.isMock()) {
      return dataProvider.dispatch({
        httpHandler: async () => {
          const dto = userAdapter.toCreateRequest(userData);
          const res = await apiClient.post(API_ENDPOINTS.users.list, dto, {
            idempotencyPrefix: 'user-create',
          });
          const mapped = userAdapter.fromDto(res);
          emitUsersChanged({ action: 'create', userId: mapped?.id });
          return mapped;
        },
      });
    }

    await ensureCredentialsBootstrapped();
    return dataProvider.dispatch({
      mockHandler: async () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'createUser') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: You do not have permission to create users.');
        }

        const db = mockDataService.getDatabase();
        const existingUsers = Array.isArray(db.users) ? db.users : [];
        const deletedUserIds = Array.isArray(db.deletedUserIds) ? db.deletedUserIds : [];
        const roles = Array.isArray(db.roles) && db.roles.length > 0 ? db.roles : SEED_ROLES;

        const fullName = normalizeWhitespace(userData.fullName || '');
        const displayName = normalizeWhitespace(userData.displayName || fullName);
        const email = String(userData.email || '').trim().toLowerCase();
        const mobile = String(userData.mobile || '').trim();
        const alternateMobile = String(userData.alternateMobile || '').trim();
        const designation = normalizeWhitespace(userData.designation || '');
        const department = normalizeWhitespace(userData.department || '');
        const joiningDate = String(userData.joiningDate || '').trim();
        const remarks = normalizeWhitespace(userData.remarks || '');
        const status = userData.status === 'Inactive' ? 'Inactive' : 'Active';
        const mustChangePassword = userData.mustChangePassword !== false;

        if (!isRequired(fullName)) throw new Error('Full Name is required.');
        const usernameCheck = validateUsernameFormat(userData.username);
        if (!usernameCheck.valid) throw new Error(usernameCheck.error);
        const username = usernameCheck.normalized;

        if (existingUsers.some((u) => normalizeUsername(u.username) === username)) {
          throw new Error(`Username "${username}" is already taken. Please choose a unique username.`);
        }
        if (email && !isValidEmail(email)) {
          throw new Error('Please enter a valid Email Address.');
        }
        if (email && existingUsers.some((u) => String(u.email || '').trim().toLowerCase() === email)) {
          throw new Error(`Email "${email}" is already associated with another user.`);
        }
        if (mobile && !isValidIndianMobile(mobile)) {
          throw new Error('Mobile Number must be a valid 10-digit Indian mobile number.');
        }
        if (alternateMobile && !isValidIndianMobile(alternateMobile)) {
          throw new Error('Alternate Mobile Number must be a valid 10-digit Indian mobile number.');
        }

        const tempPwd = String(userData.temporaryPassword ?? userData.password ?? '');
        const confirmPwd =
          userData.confirmPassword !== undefined ? String(userData.confirmPassword) : tempPwd;
        const pwdPolicy = validatePasswordPolicy(tempPwd, { username });
        if (!pwdPolicy.valid) throw new Error(pwdPolicy.error);
        if (tempPwd !== confirmPwd) {
          throw new Error('Temporary Password and Confirm Password do not match.');
        }

        let profilePhoto = '';
        if (userData.profilePhoto) {
          profilePhoto = validateSafeImageDataUrl(userData.profilePhoto);
          if (!profilePhoto) {
            throw new Error('Profile photo must be a valid PNG, JPEG, or WebP image.');
          }
        }

        const targetRole = roles.find((r) => r.id === userData.roleId);
        if (!targetRole) {
          throw new Error('Please select a valid Role.');
        }
        if (!canAssignRole(actor, targetRole.id)) {
          throw new Error(
            `Unauthorized: You are not permitted to assign the role "${targetRole.name}".`
          );
        }

        const access = normalizeAndValidateAssignments({
          actor,
          targetRole,
          hasAllCompanies: userData.hasAllCompanies,
          companyAssignments: userData.companyAssignments,
          branchAssignments: userData.branchAssignments,
          defaultCompanyId: userData.defaultCompanyId,
          defaultBranchId: userData.defaultBranchId,
          db,
        });

        const assignedCompIds = access.companyAssignments.map((a) => a.companyId);
        const employeeId = validateEmployeeLink(
          userData.employeeId,
          assignedCompIds,
          access.hasAllCompanies,
          db
        );

        const newId = generateUniqueUserId(existingUsers, deletedUserIds);
        const verifier = await createDemoPasswordVerifier(tempPwd);
        const nowIso = new Date().toISOString();

        const createdUser = {
          id: newId,
          username,
          fullName,
          displayName: displayName || fullName,
          email,
          mobile,
          alternateMobile,
          profilePhoto,
          avatarInitials: deriveAvatarInitials(fullName, username),
          employeeId,
          designation,
          department,
          joiningDate,
          roleId: targetRole.id,
          role: targetRole.name,
          status,
          hasAllCompanies: access.hasAllCompanies,
          companyAssignments: access.companyAssignments,
          branchAssignments: access.branchAssignments,
          defaultCompanyId: access.defaultCompanyId,
          defaultBranchId: access.defaultBranchId,
          defaultFinancialYearId: String(userData.defaultFinancialYearId || '').trim(),
          mustChangePassword,
          remarks,
          isProtectedSystemAdmin: false,
          createdAt: nowIso,
          createdBy: actor.username || actor.id,
          updatedAt: nowIso,
          updatedBy: actor.username || actor.id,
          lastLoginAt: '',
        };

        // Store credential verifier separately BEFORE/WITH profile write
        const credStore = readCredentialStore() || {
          initialized: true,
          algorithm: 'PBKDF2-SHA256',
          records: {},
        };
        writeCredentialStore({
          ...credStore,
          initialized: true,
          records: {
            ...(credStore.records || {}),
            [newId]: verifier,
          },
        });

        mockDataService.updateDatabase((cur) => ({
          ...cur,
          users: [...(cur.users || []), createdUser],
          userAuditLogs: appendAuditLog(cur, {
            action: 'USER_CREATED',
            actor,
            targetUserId: newId,
            targetUsername: username,
            summary: `Created user ${username} with role ${targetRole.name}.`,
          }),
        }));

        emitUsersChanged({ action: 'create', userId: newId });
        return sanitizeUserPublicProfile(createdUser);
      },
    });
  },

  async updateUser(userId, userData = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'editUser') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: You do not have permission to edit users.');
        }

        // Explicitly block password updates via the normal Edit User workflow
        if (
          userData.password ||
          userData.newPassword ||
          userData.temporaryPassword ||
          userData.confirmPassword
        ) {
          throw new Error(
            'Passwords cannot be changed through Edit User. Use Reset Password or Change Password.'
          );
        }

        let updatedUser = null;
        mockDataService.updateDatabase((db) => {
          const existingUsers = Array.isArray(db.users) ? db.users : [];
          const roles = Array.isArray(db.roles) && db.roles.length > 0 ? db.roles : SEED_ROLES;
          const target = existingUsers.find((u) => u && u.id === userId);
          if (!target) {
            throw new Error('User account not found.');
          }

          if (!canManageUserInScope(actor, target)) {
            throw new Error('Unauthorized: You cannot edit a user outside your management scope.');
          }

          const fullName =
            userData.fullName !== undefined ? normalizeWhitespace(userData.fullName) : target.fullName;
          const displayName =
            userData.displayName !== undefined
              ? normalizeWhitespace(userData.displayName)
              : target.displayName || fullName;
          const email =
            userData.email !== undefined ? String(userData.email).trim().toLowerCase() : target.email;
          const mobile =
            userData.mobile !== undefined ? String(userData.mobile).trim() : target.mobile;
          const alternateMobile =
            userData.alternateMobile !== undefined
              ? String(userData.alternateMobile).trim()
              : target.alternateMobile;
          const designation =
            userData.designation !== undefined
              ? normalizeWhitespace(userData.designation)
              : target.designation;
          const department =
            userData.department !== undefined
              ? normalizeWhitespace(userData.department)
              : target.department;
          const joiningDate =
            userData.joiningDate !== undefined
              ? String(userData.joiningDate || '').trim()
              : target.joiningDate || '';
          const remarks =
            userData.remarks !== undefined ? normalizeWhitespace(userData.remarks) : target.remarks;
          const defaultFinancialYearId =
            userData.defaultFinancialYearId !== undefined
              ? String(userData.defaultFinancialYearId || '').trim()
              : target.defaultFinancialYearId || '';

          let username = target.username;
          if (userData.username !== undefined && normalizeUsername(userData.username) !== normalizeUsername(target.username)) {
            const check = validateUsernameFormat(userData.username);
            if (!check.valid) throw new Error(check.error);
            if (existingUsers.some((u) => u.id !== target.id && normalizeUsername(u.username) === check.normalized)) {
              throw new Error(`Username "${check.normalized}" is already taken.`);
            }
            username = check.normalized;
          }

          if (!isRequired(fullName)) throw new Error('Full Name is required.');
          if (email && !isValidEmail(email)) throw new Error('Please enter a valid Email Address.');
          if (
            email &&
            existingUsers.some(
              (u) => u.id !== target.id && String(u.email || '').trim().toLowerCase() === email
            )
          ) {
            throw new Error(`Email "${email}" is already associated with another user.`);
          }
          if (mobile && !isValidIndianMobile(mobile)) {
            throw new Error('Mobile Number must be a valid 10-digit Indian mobile number.');
          }
          if (alternateMobile && !isValidIndianMobile(alternateMobile)) {
            throw new Error('Alternate Mobile Number must be a valid 10-digit Indian mobile number.');
          }

          let profilePhoto = target.profilePhoto || '';
          if (userData.profilePhoto !== undefined) {
            if (!userData.profilePhoto) {
              profilePhoto = '';
            } else {
              const safeImg = validateSafeImageDataUrl(userData.profilePhoto);
              if (!safeImg) {
                throw new Error('Profile photo must be a valid PNG, JPEG, or WebP image.');
              }
              profilePhoto = safeImg;
            }
          }

          // Role changes require assignment permission and cannot demote final active admin
          let nextRole = roles.find((r) => r.id === target.roleId) || resolveRoleDefinition(target);
          if (userData.roleId && userData.roleId !== target.roleId) {
            const requestedRole = roles.find((r) => r.id === userData.roleId);
            if (!requestedRole) throw new Error('Selected role does not exist.');
            if (!canAssignRole(actor, requestedRole.id)) {
              throw new Error(
                `Unauthorized: You are not permitted to assign the role "${requestedRole.name}".`
              );
            }
            if (target.roleId === ROLE_IDS.SUPER_ADMIN && requestedRole.id !== ROLE_IDS.SUPER_ADMIN) {
              assertNotFinalActiveSystemAdmin(existingUsers, target, 'demote');
            }
            if (target.roleId === ROLE_IDS.COMPANY_ADMIN && requestedRole.id !== ROLE_IDS.COMPANY_ADMIN && requestedRole.id !== ROLE_IDS.SUPER_ADMIN) {
              assertNotFinalActiveCompanyAdmin(existingUsers, target, 'demote');
            }
            nextRole = requestedRole;
          }

          const hasAccessPatch =
            userData.hasAllCompanies !== undefined ||
            userData.companyAssignments !== undefined ||
            userData.branchAssignments !== undefined ||
            userData.defaultCompanyId !== undefined ||
            userData.defaultBranchId !== undefined;

          let access = {
            hasAllCompanies: Boolean(target.hasAllCompanies),
            companyAssignments: target.companyAssignments || [],
            branchAssignments: target.branchAssignments || [],
            defaultCompanyId: target.defaultCompanyId || '',
            defaultBranchId: target.defaultBranchId || '',
          };

          if (hasAccessPatch) {
            if (!canPerformAction(actor, 'manageAccess') && !canPerformAction(actor, 'manageUsers')) {
              throw new Error('Unauthorized: You do not have permission to modify company/branch access.');
            }
            access = normalizeAndValidateAssignments({
              actor,
              targetRole: nextRole,
              hasAllCompanies:
                userData.hasAllCompanies !== undefined
                  ? userData.hasAllCompanies
                  : target.hasAllCompanies,
              companyAssignments:
                userData.companyAssignments !== undefined
                  ? userData.companyAssignments
                  : target.companyAssignments,
              branchAssignments:
                userData.branchAssignments !== undefined
                  ? userData.branchAssignments
                  : target.branchAssignments,
              defaultCompanyId:
                userData.defaultCompanyId !== undefined
                  ? userData.defaultCompanyId
                  : target.defaultCompanyId,
              defaultBranchId:
                userData.defaultBranchId !== undefined
                  ? userData.defaultBranchId
                  : target.defaultBranchId,
              db,
            });
          }

          const assignedCompIds = access.companyAssignments.map((a) => a.companyId);
          const employeeId =
            userData.employeeId !== undefined
              ? validateEmployeeLink(userData.employeeId, assignedCompIds, access.hasAllCompanies, db)
              : target.employeeId || '';

          const nowIso = new Date().toISOString();
          updatedUser = {
            ...target,
            id: target.id, // Immutable ID
            username,
            fullName,
            displayName: displayName || fullName,
            email,
            mobile,
            alternateMobile,
            profilePhoto,
            avatarInitials: deriveAvatarInitials(fullName, username),
            employeeId,
            designation,
            department,
            joiningDate,
            roleId: nextRole.id,
            role: nextRole.name,
            hasAllCompanies: access.hasAllCompanies,
            companyAssignments: access.companyAssignments,
            branchAssignments: access.branchAssignments,
            defaultCompanyId: access.defaultCompanyId,
            defaultBranchId: access.defaultBranchId,
            defaultFinancialYearId,
            mustChangePassword:
              userData.mustChangePassword !== undefined
                ? Boolean(userData.mustChangePassword)
                : Boolean(target.mustChangePassword),
            remarks,
            createdAt: target.createdAt, // Immutable
            createdBy: target.createdBy, // Immutable
            updatedAt: nowIso,
            updatedBy: actor.username || actor.id,
          };

          return {
            ...db,
            users: existingUsers.map((u) => (u.id === target.id ? updatedUser : u)),
            userAuditLogs: appendAuditLog(db, {
              action: 'USER_UPDATED',
              actor,
              targetUserId: target.id,
              targetUsername: updatedUser.username,
              summary: `Updated user ${updatedUser.username} (${updatedUser.role}).`,
            }),
          };
        });

        emitUsersChanged({ action: 'update', userId: updatedUser?.id });
        return mockDelay(sanitizeUserPublicProfile(updatedUser), 80);
      },
      httpHandler: async () => {
        const dto = userAdapter.toUpdateRequest(userId, userData);
        const res = await apiClient.put(API_ENDPOINTS.users.byId(userId), dto);
        const mapped = userAdapter.fromDto(res);
        emitUsersChanged({ action: 'update', userId });
        return mapped;
      },
    });
  },

  async activateUser(userId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'editUser') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: You do not have permission to activate users.');
        }

        let updatedUser = null;
        mockDataService.updateDatabase((db) => {
          const existingUsers = Array.isArray(db.users) ? db.users : [];
          const target = existingUsers.find((u) => u && u.id === userId);
          if (!target) throw new Error('User account not found.');
          if (!canManageUserInScope(actor, target)) {
            throw new Error('Unauthorized: This user is outside your management scope.');
          }
          const nowIso = new Date().toISOString();
          updatedUser = {
            ...target,
            status: 'Active',
            updatedAt: nowIso,
            updatedBy: actor.username || actor.id,
          };
          return {
            ...db,
            users: existingUsers.map((u) => (u.id === target.id ? updatedUser : u)),
            userAuditLogs: appendAuditLog(db, {
              action: 'USER_ACTIVATED',
              actor,
              targetUserId: target.id,
              targetUsername: target.username,
              summary: `Activated user account ${target.username}.`,
            }),
          };
        });

        emitUsersChanged({ action: 'activate', userId });
        return mockDelay(sanitizeUserPublicProfile(updatedUser), 60);
      },
      httpHandler: async () => {
        const res = await apiClient.patch(
          API_ENDPOINTS.users.status(userId),
          userAdapter.toStatusPatchRequest('Active')
        );
        const mapped = userAdapter.fromDto(res);
        emitUsersChanged({ action: 'activate', userId });
        return mapped;
      },
    });
  },

  async deactivateUser(userId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'editUser') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: You do not have permission to deactivate users.');
        }
        if (actor.id === userId) {
          throw new Error('You cannot deactivate your own active account.');
        }

        let updatedUser = null;
        mockDataService.updateDatabase((db) => {
          const existingUsers = Array.isArray(db.users) ? db.users : [];
          const target = existingUsers.find((u) => u && u.id === userId);
          if (!target) throw new Error('User account not found.');
          if (!canManageUserInScope(actor, target)) {
            throw new Error('Unauthorized: This user is outside your management scope.');
          }
          assertNotFinalActiveSystemAdmin(existingUsers, target, 'deactivate');
          assertNotFinalActiveCompanyAdmin(existingUsers, target, 'deactivate');

          const nowIso = new Date().toISOString();
          updatedUser = {
            ...target,
            status: 'Inactive',
            updatedAt: nowIso,
            updatedBy: actor.username || actor.id,
          };
          return {
            ...db,
            users: existingUsers.map((u) => (u.id === target.id ? updatedUser : u)),
            userAuditLogs: appendAuditLog(db, {
              action: 'USER_DEACTIVATED',
              actor,
              targetUserId: target.id,
              targetUsername: target.username,
              summary: `Deactivated user account ${target.username} and revoked active demo sessions.`,
            }),
          };
        });

        sessionService.revokeAllSessionsForUser(userId);
        emitSessionInvalidated({ userId, reason: 'deactivated' });
        emitUsersChanged({ action: 'deactivate', userId });
        return mockDelay(sanitizeUserPublicProfile(updatedUser), 60);
      },
      httpHandler: async () => {
        const res = await apiClient.patch(
          API_ENDPOINTS.users.status(userId),
          userAdapter.toStatusPatchRequest('Inactive')
        );
        const mapped = userAdapter.fromDto(res);
        emitUsersChanged({ action: 'deactivate', userId });
        return mapped;
      },
    });
  },

  async getUserDependencies(userId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'viewUsers') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: Cannot inspect user dependencies.');
        }
        const db = mockDataService.getDatabase();
        const target = (db.users || []).find((u) => u && u.id === userId);
        if (!target) {
          return mockDelay(evaluateUserDependenciesFromDb(db, null), 40);
        }
        if (!canManageUserInScope(actor, target)) {
          throw new Error('Unauthorized: This user is outside your management scope.');
        }
        const report = evaluateUserDependenciesFromDb(db, target);
        if (actor.id === target.id) {
          return mockDelay({
            ...report,
            canDelete: false,
            recommendedAction: 'deactivate',
            reason: 'You cannot delete your own active account.',
          }, 40);
        }
        return mockDelay(report, 40);
      },
      httpHandler: (http) => http.get(API_ENDPOINTS.users.dependencies(userId)),
    });
  },

  async deleteUser(userId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'deleteUser') && !canPerformAction(actor, 'manageUsers')) {
          throw new Error('Unauthorized: You do not have permission to delete users.');
        }
        if (actor.id === userId) {
          throw new Error('You cannot permanently delete your own active account.');
        }

        let deletedUsername = '';
        mockDataService.updateDatabase((db) => {
          const existingUsers = Array.isArray(db.users) ? db.users : [];
          const target = existingUsers.find((u) => u && u.id === userId);
          if (!target) throw new Error('User account not found.');
          if (!canManageUserInScope(actor, target)) {
            throw new Error('Unauthorized: This user is outside your management scope.');
          }

          assertNotFinalActiveSystemAdmin(existingUsers, target, 'delete');
          assertNotFinalActiveCompanyAdmin(existingUsers, target, 'delete');

          const report = evaluateUserDependenciesFromDb(db, target);
          if (!report.canDelete) {
            throw new Error(
              report.reason ||
                'This user has historical references and cannot be permanently deleted. Deactivate instead.'
            );
          }

          deletedUsername = target.username;
          const deletedIds = new Set(Array.isArray(db.deletedUserIds) ? db.deletedUserIds : []);
          deletedIds.add(target.id);

          return {
            ...db,
            users: existingUsers.filter((u) => u.id !== target.id),
            deletedUserIds: [...deletedIds],
            userAuditLogs: appendAuditLog(db, {
              action: 'USER_DELETED',
              actor,
              targetUserId: target.id,
              targetUsername: target.username,
              summary: `Permanently deleted unused user account ${target.username}.`,
            }),
          };
        });

        // Remove separate credential verifier & revoke any sessions
        const credStore = readCredentialStore();
        if (credStore?.records?.[userId]) {
          const nextRecords = { ...credStore.records };
          delete nextRecords[userId];
          writeCredentialStore({ ...credStore, records: nextRecords });
        }
        sessionService.revokeAllSessionsForUser(userId);
        emitSessionInvalidated({ userId, reason: 'deleted' });
        emitUsersChanged({ action: 'delete', userId });
        return mockDelay({ deleted: true, userId, username: deletedUsername }, 80);
      },
      httpHandler: async () => {
        const res = await apiClient.delete(API_ENDPOINTS.users.byId(userId));
        emitUsersChanged({ action: 'delete', userId });
        return res;
      },
    });
  },

  async assignRole(userId, roleId) {
    return this.updateUser(userId, { roleId });
  },

  async assignCompanyAccess(userId, assignments = {}) {
    return this.updateUser(userId, {
      hasAllCompanies: Boolean(assignments.hasAllCompanies),
      companyAssignments: assignments.companyAssignments || [],
      branchAssignments: assignments.branchAssignments || [],
      defaultCompanyId: assignments.defaultCompanyId,
      defaultBranchId: assignments.defaultBranchId,
    });
  },

  async assignBranchAccess(userId, assignments = {}) {
    const db = mockDataService.getDatabase();
    const target = (db.users || []).find((u) => u && u.id === userId);
    if (!target) throw new Error('User account not found.');
    return this.updateUser(userId, {
      hasAllCompanies:
        assignments.hasAllCompanies !== undefined
          ? assignments.hasAllCompanies
          : target.hasAllCompanies,
      companyAssignments:
        assignments.companyAssignments !== undefined
          ? assignments.companyAssignments
          : target.companyAssignments,
      branchAssignments:
        assignments.branchAssignments !== undefined
          ? assignments.branchAssignments
          : target.branchAssignments,
      defaultCompanyId:
        assignments.defaultCompanyId !== undefined
          ? assignments.defaultCompanyId
          : target.defaultCompanyId,
      defaultBranchId:
        assignments.defaultBranchId !== undefined
          ? assignments.defaultBranchId
          : target.defaultBranchId,
    });
  },

  async resetUserPassword(userId, resetData = {}) {
    if (!dataProvider.isMock()) {
      return dataProvider.dispatch({
        httpHandler: async () => {
          const dto = userAdapter.toResetPasswordRequest(resetData);
          return apiClient.post(API_ENDPOINTS.users.resetPassword(userId), dto);
        },
      });
    }

    const actor = getActiveUserOrThrow();
    if (!canPerformAction(actor, 'resetPasswords')) {
      throw new Error('Unauthorized: You do not have permission to reset user passwords.');
    }
    const db = mockDataService.getDatabase();
    const target = (db.users || []).find((u) => u && u.id === userId);
    if (!target) throw new Error('User account not found.');
    if (!canManageUserInScope(actor, target)) {
      throw new Error(
        'Unauthorized: You cannot reset the password for a user outside your management scope.'
      );
    }

    const tempPassword = String(resetData.temporaryPassword ?? '');
    const requireChange = resetData.requireChangeOnFirstLogin !== false;
    await this.updateUserCredential(userId, tempPassword, {
      mustChangePassword: requireChange,
      actor,
      auditAction: 'PASSWORD_RESET',
    });

    sessionService.revokeAllSessionsForUser(userId);
    emitSessionInvalidated({ userId, reason: 'password_reset' });

    // Never return or expose the temporary password in the service response
    return {
      userId: target.id,
      username: target.username,
      mustChangePassword: requireChange,
      resetAt: new Date().toISOString(),
    };
  },

  async getRoles() {
    return dataProvider.dispatch({
      mockHandler: () => {
        const db = mockDataService.getDatabase();
        const roles = Array.isArray(db.roles) && db.roles.length > 0 ? db.roles : SEED_ROLES;
        return mockDelay(roles.map((r) => userAdapter.fromRoleDto(r)), 40);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.users.roles);
        return Array.isArray(res) ? res.map((r) => userAdapter.fromRoleDto(r)) : [];
      },
    });
  },

  async getRoleById(roleId) {
    const roles = await this.getRoles();
    return roles.find((r) => r.id === roleId) || null;
  },

  getPermissionsCatalog() {
    return PERMISSION_GROUPS;
  },

  async updateRolePermissions(roleId, nextPermissions = []) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const actor = getActiveUserOrThrow();
        if (!canPerformAction(actor, 'manageRoles')) {
          throw new Error('Unauthorized: You do not have permission to modify role permissions.');
        }

        const actorPerms = getRolePermissionSet(actor);
        const actorRole = resolveRoleDefinition(actor);
        let updatedRole = null;

        mockDataService.updateDatabase((db) => {
          const roles = Array.isArray(db.roles) && db.roles.length > 0 ? db.roles : SEED_ROLES;
          const target = roles.find((r) => r.id === roleId);
          if (!target) throw new Error('Role not found.');

          // Non-super-admin cannot edit Super Admin or peer/higher roles
          if (!isSuperAdminUser(actor)) {
            if (target.id === ROLE_IDS.SUPER_ADMIN) {
              throw new Error('Unauthorized: Only a Super Admin can modify Super Admin permissions.');
            }
            if (Number(target.rank || 0) >= Number(actorRole?.rank || 0)) {
              throw new Error('Unauthorized: Cannot modify a role of equal or higher rank.');
            }
          }

          const cleanNext = [...new Set(Array.isArray(nextPermissions) ? nextPermissions : [])].filter(
            Boolean
          );

          // Anti-escalation: cannot grant permissions the actor does not possess
          const prevSet = new Set(target.permissions || []);
          for (const perm of cleanNext) {
            if (!prevSet.has(perm) && !canGrantPermission(actor, perm)) {
              throw new Error(
                `Unauthorized: You cannot grant the permission "${perm}" because it is outside your grantable scope.`
              );
            }
          }

          // Protect essential Super Admin permissions from accidental removal
          if (target.id === ROLE_IDS.SUPER_ADMIN) {
            const missingEssential = PROTECTED_SUPER_ADMIN_PERMISSIONS.filter(
              (p) => !cleanNext.includes(p)
            );
            if (missingEssential.length > 0) {
              throw new Error(
                `Essential Super Admin permissions cannot be removed: ${missingEssential.join(', ')}.`
              );
            }
          }

          // Sync derived sub-permissions when toggled from the matrix
          const expanded = new Set(cleanNext);
          if (expanded.has('manageCompanies')) {
            expanded.add('viewCompany');
            expanded.add('createCompany');
            expanded.add('editCompany');
            expanded.add('activateCompany');
            expanded.add('deactivateCompany');
            expanded.add('deleteCompany');
          }
          if (expanded.has('manageUsers')) {
            expanded.add('viewUsers');
            expanded.add('createUser');
            expanded.add('editUser');
            expanded.add('manageAccess');
            if (expanded.has('delete')) expanded.add('deleteUser');
          }
          if (expanded.has('manageSettings') && actorPerms.manageBranding) {
            expanded.add('manageBranding');
            expanded.add('manageSignatures');
          }

          // Never drop permissions outside the canonical matrix unless explicitly toggled off
          const canonicalSet = new Set(ALL_GRANULAR_PERMISSION_KEYS);
          for (const oldPerm of target.permissions || []) {
            if (
              !canonicalSet.has(oldPerm) &&
              ![
                'viewCompany', 'createCompany', 'editCompany', 'activateCompany',
                'deactivateCompany', 'deleteCompany', 'viewUsers', 'createUser',
                'editUser', 'deleteUser', 'manageAccess', 'manageBranding', 'manageSignatures',
              ].includes(oldPerm)
            ) {
              expanded.add(oldPerm);
            }
          }

          const nowIso = new Date().toISOString();
          updatedRole = {
            ...target,
            permissions: [...expanded],
            updatedAt: nowIso,
            updatedBy: actor.username || actor.id,
          };

          return {
            ...db,
            roles: roles.map((r) => (r.id === target.id ? updatedRole : r)),
            userAuditLogs: appendAuditLog(db, {
              action: 'ROLE_UPDATED',
              actor,
              targetUserId: target.id,
              targetUsername: target.name,
              summary: `Updated permission matrix for role ${target.name}.`,
            }),
          };
        });

        emitRolesChanged({ roleId, role: updatedRole });
        return mockDelay(userAdapter.fromRoleDto(updatedRole), 60);
      },
      httpHandler: async () => {
        const res = await apiClient.put(API_ENDPOINTS.users.rolePermissions(roleId), {
          permissions: nextPermissions,
        });
        emitRolesChanged({ roleId });
        return userAdapter.fromRoleDto(res);
      },
    });
  },

  async getManagementSummary(actor = null) {
    const users = await this.getUsers();
    const effActor = actor || sessionService.getStoredSession();
    const total = users.length;
    const active = users.filter((u) => u.status === 'Active').length;
    const inactive = users.filter((u) => u.status === 'Inactive').length;
    const administrators = users.filter((u) => isUserAdminRoleId(u.roleId)).length;
    return {
      total,
      active,
      inactive,
      administrators,
      scopedBy: effActor?.role || '',
    };
  },
};
