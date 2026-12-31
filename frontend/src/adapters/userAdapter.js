/**
 * User, Role & Access DTO Adapter.
 * Normalizes proposed ASP.NET Core Web API payloads cleanly without ever
 * leaking password hashes, salts, temporary passwords, or session tokens.
 */

import {
  deriveAvatarInitials,
  normalizeUsername,
  sanitizeUserPublicProfile,
} from '../models/userModel.js';
import { normalizeWhitespace } from '../utils/validators.js';

export const userAdapter = {
  fromDto(dto = {}) {
    if (!dto || typeof dto !== 'object') return null;
    const clean = sanitizeUserPublicProfile(dto);
    const fullName = normalizeWhitespace(clean.fullName || clean.displayName || clean.username || '');
    const username = normalizeUsername(clean.username || clean.userName || '');
    const companyAssignments = Array.isArray(clean.companyAssignments)
      ? clean.companyAssignments.map((a) =>
          typeof a === 'string'
            ? { companyId: a, allBranches: true }
            : { companyId: a.companyId || '', allBranches: Boolean(a.allBranches) }
        )
      : [];
    const branchAssignments = Array.isArray(clean.branchAssignments)
      ? clean.branchAssignments.map((b) => ({
          companyId: b.companyId || '',
          branchId: b.branchId || '',
        }))
      : [];

    return {
      id: clean.id || clean.userId || '',
      username,
      fullName,
      displayName: normalizeWhitespace(clean.displayName || fullName),
      email: String(clean.email || '').trim().toLowerCase(),
      mobile: String(clean.mobile || '').trim(),
      alternateMobile: String(clean.alternateMobile || '').trim(),
      profilePhoto: clean.profilePhoto || '',
      avatarInitials: clean.avatarInitials || deriveAvatarInitials(fullName, username),
      employeeId: clean.employeeId || '',
      designation: normalizeWhitespace(clean.designation || ''),
      department: normalizeWhitespace(clean.department || ''),
      joiningDate: clean.joiningDate || '',
      roleId: clean.roleId || '',
      role: clean.role || clean.roleName || 'Viewer',
      status: clean.status === 'Inactive' || clean.isActive === false ? 'Inactive' : 'Active',
      hasAllCompanies: Boolean(clean.hasAllCompanies),
      companyAssignments,
      branchAssignments,
      allowedCompanies: Array.isArray(clean.allowedCompanies)
        ? clean.allowedCompanies
        : companyAssignments.map((c) => c.companyId).filter(Boolean),
      allowedBranches: Array.isArray(clean.allowedBranches)
        ? clean.allowedBranches
        : branchAssignments.map((b) => b.branchId).filter(Boolean),
      defaultCompanyId: clean.defaultCompanyId || '',
      defaultBranchId: clean.defaultBranchId || clean.defaultBranch || '',
      defaultFinancialYearId: clean.defaultFinancialYearId || '',
      mustChangePassword: Boolean(clean.mustChangePassword),
      remarks: normalizeWhitespace(clean.remarks || ''),
      createdAt: clean.createdAt || '',
      createdBy: clean.createdBy || '',
      updatedAt: clean.updatedAt || '',
      updatedBy: clean.updatedBy || '',
      lastLoginAt: clean.lastLoginAt || clean.lastLogin || '',
      permissions: Array.isArray(clean.permissions) ? clean.permissions : undefined,
      isProtectedSystemAdmin: Boolean(clean.isProtectedSystemAdmin),
    };
  },

  toCreateRequest(data = {}) {
    return {
      username: normalizeUsername(data.username),
      fullName: normalizeWhitespace(data.fullName),
      displayName: normalizeWhitespace(data.displayName || data.fullName),
      email: String(data.email || '').trim().toLowerCase(),
      mobile: String(data.mobile || '').trim(),
      alternateMobile: String(data.alternateMobile || '').trim(),
      profilePhoto: data.profilePhoto || '',
      employeeId: data.employeeId || '',
      designation: normalizeWhitespace(data.designation || ''),
      department: normalizeWhitespace(data.department || ''),
      joiningDate: data.joiningDate || '',
      roleId: data.roleId || '',
      status: data.status === 'Inactive' ? 'Inactive' : 'Active',
      hasAllCompanies: Boolean(data.hasAllCompanies),
      companyAssignments: Array.isArray(data.companyAssignments) ? data.companyAssignments : [],
      branchAssignments: Array.isArray(data.branchAssignments) ? data.branchAssignments : [],
      defaultCompanyId: data.defaultCompanyId || '',
      defaultBranchId: data.defaultBranchId || '',
      defaultFinancialYearId: data.defaultFinancialYearId || '',
      temporaryPassword: data.temporaryPassword || data.password || '',
      mustChangePassword: data.mustChangePassword !== false,
      remarks: normalizeWhitespace(data.remarks || ''),
    };
  },

  toUpdateRequest(userId, data = {}) {
    const clean = sanitizeUserPublicProfile(data);
    return {
      userId,
      username: normalizeUsername(clean.username),
      fullName: normalizeWhitespace(clean.fullName),
      displayName: normalizeWhitespace(clean.displayName || clean.fullName),
      email: String(clean.email || '').trim().toLowerCase(),
      mobile: String(clean.mobile || '').trim(),
      alternateMobile: String(clean.alternateMobile || '').trim(),
      profilePhoto: clean.profilePhoto || '',
      employeeId: clean.employeeId || '',
      designation: normalizeWhitespace(clean.designation || ''),
      department: normalizeWhitespace(clean.department || ''),
      joiningDate: clean.joiningDate || '',
      roleId: clean.roleId || '',
      hasAllCompanies: Boolean(clean.hasAllCompanies),
      companyAssignments: Array.isArray(clean.companyAssignments) ? clean.companyAssignments : [],
      branchAssignments: Array.isArray(clean.branchAssignments) ? clean.branchAssignments : [],
      defaultCompanyId: clean.defaultCompanyId || '',
      defaultBranchId: clean.defaultBranchId || '',
      defaultFinancialYearId: clean.defaultFinancialYearId || '',
      remarks: normalizeWhitespace(clean.remarks || ''),
    };
  },

  toProfileUpdateRequest(data = {}) {
    return {
      fullName: normalizeWhitespace(data.fullName),
      displayName: normalizeWhitespace(data.displayName || data.fullName),
      email: String(data.email || '').trim().toLowerCase(),
      mobile: String(data.mobile || '').trim(),
      alternateMobile: String(data.alternateMobile || '').trim(),
      profilePhoto: data.profilePhoto || '',
    };
  },

  toStatusPatchRequest(status) {
    return {
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      isActive: status !== 'Inactive',
    };
  },

  toResetPasswordRequest({ temporaryPassword, requireChangeOnFirstLogin = true }) {
    return {
      temporaryPassword: String(temporaryPassword || ''),
      mustChangePassword: Boolean(requireChangeOnFirstLogin),
    };
  },

  fromRoleDto(dto = {}) {
    return {
      id: dto.id || dto.roleId || '',
      name: dto.name || dto.roleName || '',
      code: dto.code || '',
      description: dto.description || '',
      rank: Number(dto.rank || 0),
      isSystemRole: Boolean(dto.isSystemRole),
      isAdminRole: Boolean(dto.isAdminRole),
      allowMultiCompany: Boolean(dto.allowMultiCompany),
      allowMultiBranch: Boolean(dto.allowMultiBranch),
      permissions: Array.isArray(dto.permissions) ? [...new Set(dto.permissions)] : [],
      updatedAt: dto.updatedAt || '',
      updatedBy: dto.updatedBy || '',
    };
  },
};
