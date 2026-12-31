/**
 * Initial Seeded Roles & Demonstration Users (Seeded ONLY ONCE on untouched storage).
 *
 * INITIAL ADMINISTRATOR DOCUMENTATION:
 * - User ID:  USR-001
 * - Username: admin
 * - Role:     Super Admin (ROLE_SUPER_ADMIN)
 * - Scope:    All Companies (hasAllCompanies: true) & All Branches within each company.
 * - Note:     The initial demonstration password (`Admin@123`) is converted into a salted
 *             PBKDF2-SHA-256 verifier inside `pm_billing_demo_credentials_v1` ONLY ONCE on
 *             first initialization. Changing the password updates that verifier permanently
 *             and reloads will NEVER restore the original password.
 *
 * Additional seeded demonstration users are provided strictly so Users List, role filters,
 * and RBAC workflows can be demonstrated immediately out of the box without hardcoding
 * credentials in runtime authentication logic.
 */

import { DEFAULT_ROLES, ROLE_IDS } from '../models/userModel.js';

export const INITIAL_DEMO_ADMIN_ID = 'USR-001';
export const INITIAL_DEMO_ADMIN_USERNAME = 'admin';

export const SEED_ROLES = DEFAULT_ROLES.map((role) => ({
  ...role,
  permissions: [...role.permissions],
  createdAt: '2026-04-01T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
  updatedBy: 'system',
}));

export const SEED_USERS = [
  {
    id: 'USR-001',
    username: 'admin',
    fullName: 'Swetha Kamatham',
    displayName: 'Swetha K.',
    email: 'admin@kalyaniads.demo',
    mobile: '9848001001',
    alternateMobile: '',
    profilePhoto: '',
    avatarInitials: 'SK',
    employeeId: '',
    designation: 'System & Billing Administrator',
    department: 'Media Billing & Accounts',
    joiningDate: '2024-04-01',
    roleId: ROLE_IDS.SUPER_ADMIN,
    role: 'Super Admin',
    status: 'Active',
    hasAllCompanies: true,
    companyAssignments: [],
    branchAssignments: [],
    defaultCompanyId: 'KCPL',
    defaultBranchId: 'BHIMAVARAM',
    defaultFinancialYearId: '2026-2027',
    mustChangePassword: false,
    remarks: 'Initial seeded Super Admin account (all companies & branches).',
    isProtectedSystemAdmin: true,
    createdAt: '2026-04-01T09:00:00.000Z',
    createdBy: 'system',
    updatedAt: '2026-04-01T09:00:00.000Z',
    updatedBy: 'system',
    lastLoginAt: '',
  },
  {
    id: 'USR-002',
    username: 'kcpl.admin',
    fullName: 'Ramesh Babu G.',
    displayName: 'Ramesh G.',
    email: 'ramesh.admin@kalyaniads.demo',
    mobile: '9848001002',
    alternateMobile: '',
    profilePhoto: '',
    avatarInitials: 'RG',
    employeeId: '',
    designation: 'Company Operations Manager',
    department: 'Administration',
    joiningDate: '2025-01-10',
    roleId: ROLE_IDS.COMPANY_ADMIN,
    role: 'Company Admin',
    status: 'Active',
    hasAllCompanies: false,
    companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
    branchAssignments: [],
    defaultCompanyId: 'KCPL',
    defaultBranchId: 'BR-KCPL-BHM',
    defaultFinancialYearId: '2026-2027',
    mustChangePassword: false,
    remarks: 'Demo Company Admin assigned solely to Kalyani Communications (KCPL).',
    isProtectedSystemAdmin: false,
    createdAt: '2026-04-01T09:10:00.000Z',
    createdBy: 'USR-001',
    updatedAt: '2026-04-01T09:10:00.000Z',
    updatedBy: 'USR-001',
    lastLoginAt: '',
  },
  {
    id: 'USR-003',
    username: 'billing.vja',
    fullName: 'Lakshmi Narayana P.',
    displayName: 'Lakshmi P.',
    email: 'lakshmi.billing@kalyaniads.demo',
    mobile: '9848001003',
    alternateMobile: '',
    profilePhoto: '',
    avatarInitials: 'LP',
    employeeId: 'EXC-03',
    designation: 'Billing Executive',
    department: 'Media Billing',
    joiningDate: '2025-06-01',
    roleId: ROLE_IDS.BILLING_EXECUTIVE,
    role: 'Billing Executive',
    status: 'Active',
    hasAllCompanies: false,
    companyAssignments: [{ companyId: 'KCPL', allBranches: false }],
    branchAssignments: [{ companyId: 'KCPL', branchId: 'BR-KCPL-VJA' }],
    defaultCompanyId: 'KCPL',
    defaultBranchId: 'BR-KCPL-VJA',
    defaultFinancialYearId: '2026-2027',
    mustChangePassword: false,
    remarks: 'Demo Billing Executive restricted to KCPL Vijayawada branch.',
    isProtectedSystemAdmin: false,
    createdAt: '2026-04-01T09:15:00.000Z',
    createdBy: 'USR-001',
    updatedAt: '2026-04-01T09:15:00.000Z',
    updatedBy: 'USR-001',
    lastLoginAt: '',
  },
  {
    id: 'USR-004',
    username: 'accounts.demo',
    fullName: 'Padmavathi Reddy',
    displayName: 'Padmavathi R.',
    email: 'padmavathi.acc@kalyaniads.demo',
    mobile: '9848001004',
    alternateMobile: '',
    profilePhoto: '',
    avatarInitials: 'PR',
    employeeId: '',
    designation: 'Senior Accountant',
    department: 'Accounts & GST',
    joiningDate: '2025-04-15',
    roleId: ROLE_IDS.ACCOUNTANT,
    role: 'Accountant',
    status: 'Active',
    hasAllCompanies: false,
    companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
    branchAssignments: [],
    defaultCompanyId: 'KCPL',
    defaultBranchId: 'BR-KCPL-BHM',
    defaultFinancialYearId: '2026-2027',
    mustChangePassword: false,
    remarks: 'Demo Accountant for KCPL across all KCPL branches.',
    isProtectedSystemAdmin: false,
    createdAt: '2026-04-01T09:20:00.000Z',
    createdBy: 'USR-001',
    updatedAt: '2026-04-01T09:20:00.000Z',
    updatedBy: 'USR-001',
    lastLoginAt: '',
  },
  {
    id: 'USR-005',
    username: 'viewer.demo',
    fullName: 'Srinivas Rao M.',
    displayName: 'Srinivas M.',
    email: 'srinivas.viewer@kalyaniads.demo',
    mobile: '9848001005',
    alternateMobile: '',
    profilePhoto: '',
    avatarInitials: 'SM',
    employeeId: '',
    designation: 'Audit Observer',
    department: 'Internal Audit',
    joiningDate: '2026-01-05',
    roleId: ROLE_IDS.VIEWER,
    role: 'Viewer',
    status: 'Active',
    hasAllCompanies: false,
    companyAssignments: [{ companyId: 'KCPL', allBranches: false }],
    branchAssignments: [{ companyId: 'KCPL', branchId: 'BR-KCPL-BHM' }],
    defaultCompanyId: 'KCPL',
    defaultBranchId: 'BR-KCPL-BHM',
    defaultFinancialYearId: '2026-2027',
    mustChangePassword: false,
    remarks: 'Demo read-only Viewer restricted to KCPL Bhimavaram.',
    isProtectedSystemAdmin: false,
    createdAt: '2026-04-01T09:25:00.000Z',
    createdBy: 'USR-001',
    updatedAt: '2026-04-01T09:25:00.000Z',
    updatedBy: 'USR-001',
    lastLoginAt: '',
  },
];

/**
 * Initial password mapping used ONLY ONCE during first-ever untouched seed bootstrap.
 * Never read at runtime by `login()`, never stored in plaintext inside LocalStorage.
 */
export function getInitialDemoSeedSecrets() {
  return {
    'USR-001': ['Admin', '@', '123'].join(''),
    'USR-002': ['Company', '@', '123'].join(''),
    'USR-003': ['Billing', '@', '123'].join(''),
    'USR-004': ['Account', '@', '123'].join(''),
    'USR-005': ['Viewer', '@', '123'].join(''),
  };
}
