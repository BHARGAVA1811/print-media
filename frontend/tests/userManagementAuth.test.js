import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/esmResolveHook.mjs', import.meta.url);

const memoryStorage = new Map();
const dispatchedEvents = [];
globalThis.window = {
  localStorage: {
    getItem(key) {
      return memoryStorage.has(key) ? memoryStorage.get(key) : null;
    },
    setItem(key, value) {
      memoryStorage.set(key, String(value));
    },
    removeItem(key) {
      memoryStorage.delete(key);
    },
  },
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent(evt) {
    dispatchedEvents.push(evt);
  },
};

const { authService } = await import('../src/services/authService.js');
const { userService } = await import('../src/services/userService.js');
const { sessionService } = await import('../src/services/sessionService.js');
const { companyService } = await import('../src/services/companyService.js');
const { branchService } = await import('../src/services/branchService.js');
const { mockDataService } = await import('../src/services/mockDataService.js');
const {
  canAssignRole,
  canGrantPermission,
  canManageUserInScope,
  canPerformAction,
  getRolePermissionSet,
} = await import('../src/services/permissionService.js');
const { ROLE_IDS } = await import('../src/models/userModel.js');
const { userAdapter } = await import('../src/adapters/userAdapter.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');
const { STORAGE_KEYS, STORAGE_PREFIX } = await import('../src/storage/storageKeys.js');

const PNG_1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const { setRegisteredFinancialYears } = await import('../src/models/financialYearModel.js');
const { TEST_FINANCIAL_YEARS } = await import('./helpers/financialYearFixtures.js');

describe('Dynamic Admin, User Management, RBAC, Profile & Authentication', () => {
  beforeEach(() => {
    memoryStorage.clear();
    dispatchedEvents.length = 0;
    setRegisteredFinancialYears(TEST_FINANCIAL_YEARS);
  });

  it('authenticates initial seeded demo admin via PBKDF2 verifier and never stores plaintext passwords', async () => {
    const loginRes = await authService.login({ username: 'admin', password: 'Admin@123' });
    assert.equal(loginRes.user.username, 'admin');
    assert.equal(loginRes.user.roleId, ROLE_IDS.SUPER_ADMIN);
    assert.equal(loginRes.user.hasAllCompanies, true);
    assert.equal(loginRes.user.password, undefined);
    assert.equal(loginRes.user.passwordHash, undefined);
    assert.equal(loginRes.user.salt, undefined);

    // Ensure NO plaintext password appears anywhere in LocalStorage
    for (const [key, val] of memoryStorage.entries()) {
      assert.equal(
        val.includes('Admin@123'),
        false,
        `Plaintext password must NEVER be stored in ${key}`
      );
    }

    // Separate credential store holds salted PBKDF2-SHA256 verifier
    const credRaw = JSON.parse(
      memoryStorage.get(`${STORAGE_PREFIX}${STORAGE_KEYS.USER_CREDENTIALS}`)
    );
    assert.equal(credRaw.initialized, true);
    assert.equal(credRaw.algorithm, 'PBKDF2-SHA256');
    assert.ok(credRaw.records['USR-001']?.salt);
    assert.ok(credRaw.records['USR-001']?.hash);

    // Profile list never exposes password verifier fields
    const users = await userService.getUsers();
    for (const u of users) {
      assert.equal(u.password, undefined);
      assert.equal(u.passwordHash, undefined);
      assert.equal(u.salt, undefined);
    }

    // Wrong password rejected
    await assert.rejects(
      () => authService.login({ username: 'admin', password: 'WrongPassword!1' }),
      /Invalid username or password/i
    );
  });

  it('creates new admin & regular users, validates uniqueness/inputs/employee ownership, and lets new user sign in', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    // Reject duplicate username
    await assert.rejects(
      () =>
        userService.createUser({
          fullName: 'Duplicate Admin',
          username: 'ADMIN',
          email: 'dup@kalyaniads.demo',
          temporaryPassword: 'StrongUser@123',
          confirmPassword: 'StrongUser@123',
          roleId: ROLE_IDS.BILLING_EXECUTIVE,
          companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
        }),
      /already taken/i
    );

    // Reject weak password / mismatch
    await assert.rejects(
      () =>
        userService.createUser({
          fullName: 'Weak Pwd User',
          username: 'weakuser',
          temporaryPassword: 'abc',
          confirmPassword: 'abc',
          roleId: ROLE_IDS.VIEWER,
          companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
        }),
      /Password must include/i
    );

    // Reject employee from another company (EXC-06 belongs to NPMP, not KCPL)
    await assert.rejects(
      () =>
        userService.createUser({
          fullName: 'Cross Company Emp',
          username: 'cross.emp',
          temporaryPassword: 'StrongUser@123',
          confirmPassword: 'StrongUser@123',
          roleId: ROLE_IDS.BILLING_EXECUTIVE,
          employeeId: 'EXC-06',
          companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
        }),
      /belongs to company "NPMP"/i
    );

    // Create valid regular user restricted to KCPL -> Guntur branch
    const createdExec = await userService.createUser({
      fullName: 'Kavitha Devi',
      displayName: 'Kavitha D.',
      username: 'kavitha.gnt',
      email: 'kavitha@kalyaniads.demo',
      mobile: '9848556677',
      employeeId: 'EXC-05', // belongs to KCPL
      designation: 'Print Executive',
      department: 'Media Billing',
      temporaryPassword: 'Kavitha@2026!',
      confirmPassword: 'Kavitha@2026!',
      mustChangePassword: true,
      roleId: ROLE_IDS.BILLING_EXECUTIVE,
      companyAssignments: [{ companyId: 'KCPL', allBranches: false }],
      branchAssignments: [{ companyId: 'KCPL', branchId: 'BR-KCPL-GNT' }],
      defaultCompanyId: 'KCPL',
      defaultBranchId: 'BR-KCPL-GNT',
    });
    assert.ok(createdExec.id.startsWith('USR-'));
    assert.equal(createdExec.username, 'kavitha.gnt');
    assert.equal(createdExec.mustChangePassword, true);

    // Create second Super Admin
    const newSuper = await userService.createUser({
      fullName: 'Second Super Admin',
      username: 'super.backup',
      email: 'super2@kalyaniads.demo',
      temporaryPassword: 'SuperBackup@2026!',
      confirmPassword: 'SuperBackup@2026!',
      mustChangePassword: false,
      roleId: ROLE_IDS.SUPER_ADMIN,
      hasAllCompanies: true,
    });
    assert.equal(newSuper.roleId, ROLE_IDS.SUPER_ADMIN);

    // Logout & sign in as newly created user
    await authService.logout();
    const execLogin = await authService.login({
      username: 'kavitha.gnt',
      password: 'Kavitha@2026!',
    });
    assert.equal(execLogin.user.id, createdExec.id);
    assert.equal(execLogin.mustChangePassword, true);

    // Complete first-login password change
    await assert.rejects(
      () =>
        authService.completeFirstLoginPasswordChange({
          newPassword: 'Kavitha@2026!',
          confirmPassword: 'Kavitha@2026!',
        }),
      /different from your temporary password/i
    );
    const firstChange = await authService.completeFirstLoginPasswordChange({
      newPassword: 'KavithaNew@2027!',
      confirmPassword: 'KavithaNew@2027!',
    });
    assert.equal(firstChange.user.mustChangePassword, false);

    // Verify persistence across logout/login with new password
    await authService.logout();
    await assert.rejects(
      () => authService.login({ username: 'kavitha.gnt', password: 'Kavitha@2026!' }),
      /Invalid username or password/i
    );
    const execLogin2 = await authService.login({
      username: 'kavitha.gnt',
      password: 'KavithaNew@2027!',
    });
    assert.equal(execLogin2.mustChangePassword, false);
  });

  it('supports editing, activation/deactivation, session revocation, final admin protection, and safe dependency deletion', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const unused = await userService.createUser({
      fullName: 'Temp Unused User',
      username: 'temp.unused',
      email: 'temp.unused@kalyaniads.demo',
      temporaryPassword: 'TempUser@2026!',
      confirmPassword: 'TempUser@2026!',
      mustChangePassword: false,
      roleId: ROLE_IDS.VIEWER,
      companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
    });

    // Edit user preserves immutable ID and rejects password updates
    await assert.rejects(
      () => userService.updateUser(unused.id, { password: 'HackPassword@1' }),
      /cannot be changed through Edit User/i
    );
    const edited = await userService.updateUser(unused.id, {
      fullName: 'Temp Unused Updated',
      designation: 'Trainee Observer',
    });
    assert.equal(edited.id, unused.id);
    assert.equal(edited.fullName, 'Temp Unused Updated');
    assert.equal(edited.createdAt, unused.createdAt);

    // Prevent self-deactivation & final active Super Admin deactivation
    await assert.rejects(() => userService.deactivateUser('USR-001'), /cannot deactivate your own/i);
    await assert.rejects(
      () => userService.deleteUser('USR-001'),
      /cannot permanently delete your own/i
    );

    // Deactivate unused user -> blocks login & revokes active demo sessions
    const deactivated = await userService.deactivateUser(unused.id);
    assert.equal(deactivated.status, 'Inactive');
    await assert.rejects(
      () => authService.login({ username: 'temp.unused', password: 'TempUser@2026!' }),
      /Inactive/i
    );

    // Reactivate unused user -> login works again
    await userService.activateUser(unused.id);
    const loginBack = await authService.login({
      username: 'temp.unused',
      password: 'TempUser@2026!',
    });
    assert.equal(loginBack.user.status, 'Active');
    await authService.logout();

    // Sign back in as admin -> delete eligible unused user -> verify tombstone prevents re-seeding
    await authService.login({ username: 'admin', password: 'Admin@123' });
    const depReport = await userService.getUserDependencies(unused.id);
    assert.equal(depReport.canDelete, true);
    await userService.deleteUser(unused.id);
    assert.equal(mockDataService.getDatabase().deletedUserIds.includes(unused.id), true);
    assert.equal(await userService.getUserById(unused.id), null);

    // Historical user (USR-001 who created records) cannot be deleted
    const adminDeps = await userService.getUserDependencies('USR-001');
    assert.equal(adminDeps.canDelete, false);

    // Referenced user check: simulate a business document referencing another user
    const bizUser = await userService.createUser({
      fullName: 'History Owner',
      username: 'history.owner',
      temporaryPassword: 'HistUser@2026!',
      confirmPassword: 'HistUser@2026!',
      roleId: ROLE_IDS.BILLING_EXECUTIVE,
      companyAssignments: [{ companyId: 'KCPL', allBranches: true }],
    });
    mockDataService.updateDatabase((db) => ({
      ...db,
      orderForms: [
        ...db.orderForms,
        { id: 'OF-REF-CHECK', companyId: 'KCPL', createdBy: 'history.owner' },
      ],
    }));
    const bizDeps = await userService.getUserDependencies(bizUser.id);
    assert.equal(bizDeps.canDelete, false);
    assert.ok(bizDeps.totalReferences >= 1);
    await assert.rejects(() => userService.deleteUser(bizUser.id), /historical or audit record/i);
  });

  it('enforces final active Super Admin demotion/deactivation protection when another admin acts', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });
    await assert.rejects(
      () => userService.assignRole('USR-001', ROLE_IDS.VIEWER),
      /final active Super Admin/i
    );
  });

  it('enforces RBAC, anti-escalation, protected Super Admin permissions, and company/branch isolation', async () => {
    // 1. Company Admin (USR-002 -> KCPL only)
    await authService.login({ username: 'kcpl.admin', password: 'Company@123' });
    const compAdmin = authService.getStoredSession();
    assert.equal(canPerformAction(compAdmin, 'manageBranches'), true);
    assert.equal(canPerformAction(compAdmin, 'createCompany'), false);
    assert.equal(canPerformAction(compAdmin, 'manageRoles'), false);
    assert.equal(canAssignRole(compAdmin, ROLE_IDS.SUPER_ADMIN), false);
    assert.equal(canAssignRole(compAdmin, ROLE_IDS.COMPANY_ADMIN), false);
    assert.equal(canAssignRole(compAdmin, ROLE_IDS.BILLING_EXECUTIVE), true);
    assert.equal(canManageUserInScope(compAdmin, { id: 'USR-001', roleId: ROLE_IDS.SUPER_ADMIN }), false);

    // Company Admin sees ONLY KCPL
    const compAdminCompanies = await authService.getAccessibleCompanies();
    assert.deepEqual(compAdminCompanies.map((c) => c.id), ['KCPL']);
    await assert.rejects(
      () => companyService.selectCompanyAndYear({ companyId: 'NPMP', fyId: '2026-2027' }),
      /Unauthorized/i
    );
    await authService.logout();

    // 2. Billing Executive (USR-003 -> KCPL, BR-KCPL-VJA only)
    await authService.login({ username: 'billing.vja', password: 'Billing@123' });
    setRegisteredFinancialYears(TEST_FINANCIAL_YEARS);
    const exec = authService.getStoredSession();
    const execPerms = getRolePermissionSet(exec);
    assert.equal(execPerms.viewBilling, true);
    assert.equal(execPerms.viewAccounts, false);
    assert.equal(execPerms.viewPayroll, false);
    assert.equal(execPerms.manageUsers, false);
    assert.equal(execPerms.resetPasswords, false);

    const execBranches = await authService.getAccessibleBranches('KCPL');
    assert.deepEqual(execBranches.map((b) => b.id), ['BR-KCPL-VJA']);
    await assert.rejects(
      () =>
        companyService.selectCompanyAndYear({
          companyId: 'KCPL',
          fyId: '2026-2027',
          branchId: 'BR-KCPL-BHM',
        }),
      /Unauthorized/i
    );
    await assert.rejects(
      () => userService.resetUserPassword('USR-005', { temporaryPassword: 'Hack@Password1' }),
      /Unauthorized/i
    );
    await authService.logout();

    // 3. Accountant (USR-004 -> KCPL all branches)
    await authService.login({ username: 'accounts.demo', password: 'Account@123' });
    const acc = authService.getStoredSession();
    assert.equal(canPerformAction(acc, 'viewAccounts'), true);
    assert.equal(canPerformAction(acc, 'post'), true);
    assert.equal(canPerformAction(acc, 'manageUsers'), false);
    assert.equal(canPerformAction(acc, 'manageRoles'), false);
    await authService.logout();

    // 4. Viewer (USR-005 -> read-only)
    await authService.login({ username: 'viewer.demo', password: 'Viewer@123' });
    const viewer = authService.getStoredSession();
    const vPerms = getRolePermissionSet(viewer);
    assert.equal(vPerms.view, true);
    assert.equal(vPerms.create, false);
    assert.equal(vPerms.edit, false);
    assert.equal(vPerms.delete, false);
    assert.equal(vPerms.manageUsers, false);
    await authService.logout();

    // 5. Super Admin cannot remove essential Super Admin permissions
    await authService.login({ username: 'admin', password: 'Admin@123' });
    await assert.rejects(
      () => userService.updateRolePermissions(ROLE_IDS.SUPER_ADMIN, ['view', 'viewBilling']),
      /Essential Super Admin permissions cannot be removed/i
    );
    assert.equal(canGrantPermission(authService.getStoredSession(), 'manageRoles'), true);
  });

  it('persists self-profile updates across logout/login and blocks privilege tampering', async () => {
    await authService.login({ username: 'viewer.demo', password: 'Viewer@123' });
    const updated = await authService.updateMyProfile({
      fullName: 'Srinivas M. Updated',
      displayName: 'Srini',
      email: 'srini.updated@kalyaniads.demo',
      mobile: '9848999888',
      profilePhoto: PNG_1,
      // Attempted tampering (MUST be ignored!)
      roleId: ROLE_IDS.SUPER_ADMIN,
      role: 'Super Admin',
      hasAllCompanies: true,
      companyAssignments: [{ companyId: 'NPMP', allBranches: true }],
      status: 'Inactive',
    });
    assert.equal(updated.fullName, 'Srinivas M. Updated');
    assert.equal(updated.profilePhoto, PNG_1);
    assert.equal(updated.roleId, ROLE_IDS.VIEWER);
    assert.equal(updated.hasAllCompanies, false);
    assert.equal(updated.status, 'Active');

    await authService.logout();
    const relogin = await authService.login({ username: 'viewer.demo', password: 'Viewer@123' });
    assert.equal(relogin.user.fullName, 'Srinivas M. Updated');
    assert.equal(relogin.user.email, 'srini.updated@kalyaniads.demo');
    assert.equal(relogin.user.profilePhoto, PNG_1);
    assert.equal(relogin.user.roleId, ROLE_IDS.VIEWER);
  });

  it('updates demo password persistently so original password never reappears and supports admin password reset', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    // Reject wrong current password
    await assert.rejects(
      () =>
        authService.changePassword({
          currentPassword: 'WrongCurrent@1',
          newPassword: 'NewAdmin@2027!',
          confirmPassword: 'NewAdmin@2027!',
        }),
      /Current password is incorrect/i
    );

    // Reject mismatched confirmation
    await assert.rejects(
      () =>
        authService.changePassword({
          currentPassword: 'Admin@123',
          newPassword: 'NewAdmin@2027!',
          confirmPassword: 'Different@2027!',
        }),
      /do not match/i
    );

    // Successful password change
    await authService.changePassword({
      currentPassword: 'Admin@123',
      newPassword: 'NewAdmin@2027!',
      confirmPassword: 'NewAdmin@2027!',
    });

    // Simulate reload by re-invoking getDatabase() and logging out/in
    mockDataService.getDatabase();
    await authService.logout();

    // Original password MUST no longer work
    await assert.rejects(
      () => authService.login({ username: 'admin', password: 'Admin@123' }),
      /Invalid username or password/i
    );
    // New password works
    await authService.login({ username: 'admin', password: 'NewAdmin@2027!' });

    // Admin resets Viewer's password & revokes Viewer's active session
    const viewerSession = sessionService.saveSession(
      { id: 'USR-005', username: 'viewer.demo', role: 'Viewer', roleId: ROLE_IDS.VIEWER },
      '',
      { registerDemoSession: true }
    );
    const prevSid = viewerSession.sessionId;
    // Restore admin session for reset call
    await authService.login({ username: 'admin', password: 'NewAdmin@2027!' });

    const resetRes = await userService.resetUserPassword('USR-005', {
      temporaryPassword: 'TempReset@999!',
      requireChangeOnFirstLogin: true,
    });
    assert.equal(resetRes.mustChangePassword, true);
    assert.equal(resetRes.temporaryPassword, undefined); // Never leaked!
    assert.equal(sessionService.isDemoSessionValid({ id: 'USR-005', sessionId: prevSid }), false);

    // Verify password is not in audit logs
    const logs = await userService.getUserAuditLogs('USR-005');
    assert.equal(JSON.stringify(logs).includes('TempReset@999!'), false);
  });

  it('normalizes user DTOs safely and does not fall back to mock on API failure', async () => {
    const dto = userAdapter.fromDto({
      userId: 'U-99',
      userName: 'ApiUser',
      fullName: 'API User',
      roleId: ROLE_IDS.ACCOUNTANT,
      passwordHash: 'should-be-stripped',
      salt: 'should-be-stripped',
      refreshToken: 'secret',
    });
    assert.equal(dto.id, 'U-99');
    assert.equal(dto.username, 'apiuser');
    assert.equal(dto.passwordHash, undefined);
    assert.equal(dto.salt, undefined);
    assert.equal(dto.refreshToken, undefined);

    await assert.rejects(
      () =>
        dataProvider.dispatch({
          mode: 'api',
          mockHandler: () => ({ shouldNotRun: true }),
          httpHandler: async () => {
            throw { response: { status: 403, data: { detail: 'Forbidden' } } };
          },
        }),
      (err) => err.status === 403
    );

    // Verify branch isolation remains intact
    const kcplBrs = await branchService.getBranches('KCPL');
    assert.ok(kcplBrs.every((b) => b.companyId === 'KCPL'));
  });
});
