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
const { companyService } = await import('../src/services/companyService.js');
const { branchService } = await import('../src/services/branchService.js');
const { mockDataService } = await import('../src/services/mockDataService.js');
const { documentSettingsService } = await import('../src/services/documents/documentSettingsService.js');
const { orderService } = await import('../src/services/orderService.js');
const { companyAdapter } = await import('../src/adapters/companyAdapter.js');
const { canPerformAction, getRolePermissionSet } = await import('../src/services/permissionService.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');

const PNG_1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const PNG_2 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function buildCompany(overrides = {}) {
  return {
    name: 'Godavari News Network Pvt Ltd',
    shortName: 'Godavari News',
    code: 'GNN-10',
    companyType: 'Private Limited',
    logoDataUrl: PNG_1,
    contactPerson: 'Prakash Rao',
    mobile: '9848011223',
    email: 'info@godavarinews.in',
    website: 'https://www.godavarinews.in',
    addressLine1: '12-4-8, Station Road',
    countryId: 'CTR-IN',
    countryName: 'India',
    stateId: 'ST-AP',
    stateName: 'Andhra Pradesh',
    districtId: 'DST-NTR',
    districtName: 'NTR (Vijayawada)',
    cityId: 'CTY-VJA',
    cityName: 'Vijayawada',
    pinCode: '520001',
    location: 'Vijayawada, Andhra Pradesh',
    gstRegistrationStatus: 'Registered',
    gstin: '37AABCG1111P1Z5',
    pan: 'AABCG1111P',
    stateCode: '37',
    defaultFinancialYearId: '2026-2027',
    createInitialHeadOffice: false,
    status: 'Active',
    remarks: 'Initial onboarding',
    ...overrides,
  };
}

const { setRegisteredFinancialYears } = await import('../src/models/financialYearModel.js');
const { TEST_FINANCIAL_YEARS } = await import('./helpers/financialYearFixtures.js');

describe('Complete Company Management — View, Edit, Activate, Deactivate, Safe Delete & Branch Scope', () => {
  beforeEach(() => {
    memoryStorage.clear();
    dispatchedEvents.length = 0;
    setRegisteredFinancialYears(TEST_FINANCIAL_YEARS);
  });

  it('retrieves company details by ID and returns null for unknown IDs while isolating branches', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const kcpl = await companyService.getCompanyById('KCPL');
    assert.equal(kcpl?.code, 'KCPL-01');
    const missing = await companyService.getCompanyById('NON-EXISTENT-ID');
    assert.equal(missing, null);

    const kcplBranches = await branchService.getBranches('KCPL');
    const dsmaBranches = await branchService.getBranches('DSMA');
    assert.ok(kcplBranches.length >= 5);
    assert.ok(kcplBranches.every((b) => b.companyId === 'KCPL'));
    assert.ok(dsmaBranches.every((b) => b.companyId === 'DSMA'));
    assert.equal(dsmaBranches.some((b) => b.companyId === 'KCPL'), false);
  });

  it('edits existing company details, preserves immutable ID/creation metadata/branches, updates active context, and persists across logout/login', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const created = await companyService.createCompany(
      buildCompany({
        createInitialHeadOffice: true,
        initialHeadOffice: { name: 'Vijayawada HQ', code: 'HQ' },
      })
    );
    const origId = created.id;
    const origCreatedAt = created.createdAt;
    const origCreatedBy = created.createdBy;
    const origBranches = await branchService.getBranches(origId);
    assert.equal(origBranches.length, 1);

    // Select as active operating company before editing
    await companyService.selectCompanyAndYear({ companyId: origId, fyId: '2026-2027' });

    // Edit name, contact, logo, remarks while keeping SAME code, GSTIN, PAN
    const updated = await companyService.updateCompany(origId, {
      name: 'Godavari News & Print Network Pvt Ltd',
      shortName: 'Godavari Print',
      code: created.code, // Self code allowed!
      contactPerson: 'Suresh Babu',
      mobile: '9848099887',
      logoDataUrl: PNG_2,
      remarks: 'Updated corporate details',
    });

    assert.equal(updated.id, origId);
    assert.equal(updated.name, 'Godavari News & Print Network Pvt Ltd');
    assert.equal(updated.contactPerson, 'Suresh Babu');
    assert.equal(updated.logoDataUrl, PNG_2);
    assert.equal(updated.createdAt, origCreatedAt);
    assert.equal(updated.createdBy, origCreatedBy);
    assert.equal(updated.updatedBy, 'admin');
    assert.ok(updated.updatedAt);

    // No duplicate created
    const allAfterEdit = await companyService.getCompanies();
    assert.equal(allAfterEdit.length, 5);

    // Active stored company immediately synced
    assert.equal(companyService.getStoredCompany()?.name, 'Godavari News & Print Network Pvt Ltd');
    assert.equal(companyService.getStoredCompany()?.logoDataUrl, PNG_2);

    // Untouched default document settings updated branding cleanly
    const docSettings = documentSettingsService.getDocumentSettingsSync(origId);
    assert.equal(docSettings.branding.displayName, 'Godavari News & Print Network Pvt Ltd');
    assert.equal(docSettings.branding.logoDataUrl, PNG_2);

    // Branch relationship preserved
    const branchesAfterEdit = await branchService.getBranches(origId);
    assert.equal(branchesAfterEdit.length, 1);
    assert.equal(branchesAfterEdit[0].id, origBranches[0].id);

    // Duplicate company code / GSTIN / PAN against another company rejected
    await assert.rejects(
      () => companyService.updateCompany(origId, { code: 'KCPL-01' }),
      /already exists/i
    );
    await assert.rejects(
      () => companyService.updateCompany(origId, { gstin: '37AABCK1234F1Z5', pan: 'AABCK1234F' }),
      /already/i
    );

    // Invalid cross-company defaultBranch rejected
    const foreignBranch = (await branchService.getBranches('KCPL'))[0];
    await assert.rejects(
      () => companyService.updateCompany(origId, { defaultBranch: foreignBranch.id }),
      /does not belong to this company/i
    );

    // Persists across logout and re-login
    await authService.logout();
    companyService.clearContext();
    await authService.login({ username: 'admin', password: 'Admin@123' });
    const reloaded = await companyService.getCompanyById(origId);
    assert.equal(reloaded?.name, 'Godavari News & Print Network Pvt Ltd');
    assert.equal(reloaded?.logoDataUrl, PNG_2);
  });

  it('detects existing company code references without altering historical document numbers', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const created = await companyService.createCompany(
      buildCompany({ code: 'REF-11', name: 'Reference Press Ltd', shortName: 'Ref Press' })
    );
    // Simulate a numbering counter and historical order referencing REF-11
    mockDataService.updateDatabase((db) => ({
      ...db,
      orderNumberCounters: { ...(db.orderNumberCounters || {}), 'REF-11-26-27': 5 },
      orderForms: [
        ...(db.orderForms || []),
        {
          id: 'OF-REF-1',
          companyId: created.id,
          branchId: 'HO',
          financialYearId: '2026-2027',
          orderNumber: 'REF-11/26-27/001',
          mediaType: 'Print',
        },
      ],
    }));

    const impact = companyService.inspectCompanyCodeChange(created.id, 'REF-11');
    assert.equal(impact.hasReferences, true);
    assert.ok(impact.details.length >= 2);

    await companyService.updateCompany(created.id, { code: 'REF-12' });
    const order = mockDataService.getDatabase().orderForms.find((o) => o.id === 'OF-REF-1');
    assert.equal(order?.orderNumber, 'REF-11/26-27/001');
  });

  it('activates and deactivates safely, protects active workspace, blocks new transactions, and preserves inactive branches', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const comp = await companyService.createCompany(
      buildCompany({
        code: 'ACT-20',
        name: 'Lifecycle Media Pvt Ltd',
        shortName: 'Lifecycle',
        createInitialHeadOffice: true,
        initialHeadOffice: { name: 'Main HO', code: 'HO' },
      })
    );
    const secondBr = await branchService.createBranch({
      companyId: comp.id,
      name: 'Secondary Branch',
      code: 'SEC',
      branchType: 'Branch Office',
      isHeadOffice: false,
      gstRegistrationStatus: 'Same as Company',
      gstin: comp.gstin,
      pan: comp.pan,
      stateCode: '37',
      status: 'Active',
    });
    await branchService.deactivateBranch(secondBr.id, comp.id);

    // Select company as active workspace
    await companyService.selectCompanyAndYear({ companyId: comp.id, fyId: '2026-2027' });

    // Deactivating currently active workspace without explicit confirmation is rejected
    await assert.rejects(
      () => companyService.deactivateCompany(comp.id),
      /currently selected as the active operating workspace/i
    );

    // Explicit leave & deactivate clears active context safely
    const deactivated = await companyService.deactivateCompany(comp.id, {
      confirmLeaveActiveWorkspace: true,
    });
    assert.equal(deactivated.status, 'Inactive');
    assert.equal(deactivated.isActive, false);
    assert.equal(companyService.getStoredCompany(), null);

    // Excluded from getActiveCompanies, still present in getCompanies
    const activeList = await companyService.getActiveCompanies();
    const allList = await companyService.getCompanies();
    assert.equal(activeList.some((c) => c.id === comp.id), false);
    assert.equal(allList.some((c) => c.id === comp.id), true);

    // Cannot select inactive company
    await assert.rejects(
      () => companyService.selectCompanyAndYear({ companyId: comp.id, fyId: '2026-2027' }),
      /Inactive companies cannot be selected/i
    );

    // Cannot create new orders under inactive company
    await assert.rejects(
      () =>
        orderService.saveDraft({
          companyId: comp.id,
          branchId: 'HO',
          financialYearId: '2026-2027',
          mediaType: 'Print',
          orderDate: '2026-04-12',
          clientId: 'CL-NONE',
          supplierAccountId: 'SUP-NONE',
          entries: [],
        }),
      /Inactive/i
    );

    // Reactivate restores active status WITHOUT reactivating previously inactive branch
    const reactivated = await companyService.activateCompany(comp.id);
    assert.equal(reactivated.status, 'Active');
    const secAfter = await branchService.getBranchById(secondBr.id, comp.id);
    assert.equal(secAfter?.status, 'Inactive');

    // Can select again
    const sel = await companyService.selectCompanyAndYear({ companyId: comp.id, fyId: '2026-2027' });
    assert.equal(sel.company.id, comp.id);
  });

  it('enforces strict dependency checks, ambiguous ownership blocking, active workspace blocking, and tombstone deletion', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    // Seed companies with branches/transactions cannot be deleted
    for (const seedId of ['KCPL', 'NPMP', 'CAPA', 'DSMA']) {
      const check = await companyService.canDeleteCompany(seedId);
      assert.equal(check.canDelete, false);
      assert.ok(check.totalBlockingRecords > 0);
      assert.equal(check.recommendedAction, 'deactivate');
    }

    await assert.rejects(
      () => companyService.deleteCompany('KCPL', { confirmationCode: 'KCPL-01' }),
      /linked record/i
    );

    // Dependency-free company
    const clean = await companyService.createCompany(
      buildCompany({ code: 'DEL-99', name: 'Disposable Shell Co', shortName: 'Shell Co' })
    );
    const checkClean = await companyService.canDeleteCompany(clean.id);
    assert.equal(checkClean.canDelete, true);

    // Currently selected workspace cannot be deleted even with zero dependencies
    await companyService.selectCompanyAndYear({ companyId: clean.id, fyId: '2026-2027' });
    const checkSelected = await companyService.canDeleteCompany(clean.id);
    assert.equal(checkSelected.canDelete, false);
    assert.equal(checkSelected.isCurrentlySelected, true);
    await assert.rejects(
      () => companyService.deleteCompany(clean.id, { confirmationCode: 'DEL-99' }),
      /active operating workspace/i
    );
    companyService.clearContext();

    // Customized document settings block deletion
    await documentSettingsService.updateDocumentSettings(clean.id, {
      branding: { displayName: 'Custom Shell Branding' },
    });
    const checkCustomDoc = await companyService.canDeleteCompany(clean.id);
    assert.equal(checkCustomDoc.canDelete, false);
    assert.ok(checkCustomDoc.dependencies.some((d) => d.key === 'documentSettings'));

    // Revert doc settings to untouched system default for clean delete test
    mockDataService.updateDatabase((db) => ({
      ...db,
      documentSettings: db.documentSettings.map((s) =>
        s.companyId === clean.id ? { ...s, updatedBy: 'system' } : s
      ),
    }));

    // Wrong confirmation code rejected
    await assert.rejects(
      () => companyService.deleteCompany(clean.id, { confirmationCode: 'WRONG-CODE' }),
      /Confirmation failed/i
    );
    assert.ok(await companyService.getCompanyById(clean.id));

    // Correct confirmation code (case-insensitive) succeeds
    const deleted = await companyService.deleteCompany(clean.id, { confirmationCode: ' del-99 ' });
    assert.equal(deleted.deleted, true);
    assert.equal(await companyService.getCompanyById(clean.id), null);

    // Deleted company does not reappear after logout/re-login
    await authService.logout();
    await authService.login({ username: 'admin', password: 'Admin@123' });
    assert.equal((await companyService.getCompanies()).some((c) => c.id === clean.id), false);

    // Deleted seed company stays deleted via deletedCompanyIds tombstone
    mockDataService.updateDatabase((db) => ({
      ...db,
      branches: db.branches.filter((b) => b.companyId !== 'DSMA'),
    }));
    const dsmaCheck = await companyService.canDeleteCompany('DSMA');
    assert.equal(dsmaCheck.canDelete, true);
    await companyService.deleteCompany('DSMA', { confirmationCode: 'DSMA-04' });
    assert.equal(mockDataService.getCompanies().some((c) => c.id === 'DSMA'), false);
    assert.ok(mockDataService.getDatabase().deletedCompanyIds.includes('DSMA'));

    // Ambiguous ownership record (missing companyId) blocks permanent deletion
    const clean2 = await companyService.createCompany(
      buildCompany({
        code: 'AMB-01',
        name: 'Ambiguous Check Media',
        shortName: 'Ambiguous Check',
        gstin: '37AABCA9999M1Z5',
        pan: 'AABCA9999M',
      })
    );
    mockDataService.updateDatabase((db) => ({
      ...db,
      orderForms: [...db.orderForms, { id: 'OF-ORPHAN-1', mediaType: 'Print' }],
    }));
    const ambReport = await companyService.canDeleteCompany(clean2.id);
    assert.equal(ambReport.canDelete, false);
    assert.equal(ambReport.hasAmbiguousOwnership, true);
  });

  it('enforces granular permissions, allowedCompanies restriction, and API DTO adapters without fallback', async () => {
    // Viewer permissions
    const viewerPerms = getRolePermissionSet({ role: 'Viewer' });
    assert.equal(viewerPerms.viewCompany, true);
    assert.equal(viewerPerms.createCompany, false);
    assert.equal(viewerPerms.editCompany, false);
    assert.equal(viewerPerms.activateCompany, false);
    assert.equal(viewerPerms.deactivateCompany, false);
    assert.equal(viewerPerms.deleteCompany, false);
    assert.equal(viewerPerms.manageBranches, false);

    authService.saveSession({ id: 'USR-V', username: 'viewer', role: 'Viewer' });
    await assert.rejects(() => companyService.updateCompany('KCPL', { shortName: 'Hacked' }), /Unauthorized/i);
    await assert.rejects(() => companyService.deactivateCompany('KCPL'), /Unauthorized/i);
    await assert.rejects(() => companyService.activateCompany('KCPL'), /Unauthorized/i);
    await assert.rejects(() => companyService.deleteCompany('KCPL', { confirmationCode: 'KCPL-01' }), /Unauthorized/i);

    // Company-restricted admin cannot access unauthorized companies
    authService.saveSession({
      id: 'USR-R',
      username: 'regional_admin',
      role: 'Billing Administrator',
      allowedCompanies: ['KCPL'],
    });
    const scopedList = await companyService.getCompanies();
    assert.deepEqual(scopedList.map((c) => c.id), ['KCPL']);
    await assert.rejects(() => companyService.getCompanyById('NPMP'), /Unauthorized/i);
    await assert.rejects(() => companyService.updateCompany('NPMP', { shortName: 'X' }), /Unauthorized/i);

    // Billing Administrator has full company permissions
    await authService.login({ username: 'admin', password: 'Admin@123' });
    const admin = authService.getStoredSession();
    assert.equal(canPerformAction(admin, 'viewCompany'), true);
    assert.equal(canPerformAction(admin, 'editCompany'), true);
    assert.equal(canPerformAction(admin, 'activateCompany'), true);
    assert.equal(canPerformAction(admin, 'deactivateCompany'), true);
    assert.equal(canPerformAction(admin, 'deleteCompany'), true);
    assert.equal(canPerformAction(admin, 'manageBranches'), true);

    // Adapter mappings
    const updDto = companyAdapter.toUpdateCompanyRequest('KCPL', buildCompany({ rowVersion: 'rv1' }));
    assert.equal(updDto.companyId, 'KCPL');
    assert.equal(updDto.rowVersion, 'rv1');

    const statusDto = companyAdapter.toCompanyStatusRequest('Inactive', {
      confirmLeaveActiveWorkspace: true,
    });
    assert.equal(statusDto.status, 'Inactive');
    assert.equal(statusDto.isActive, false);
    assert.equal(statusDto.confirmLeaveActiveWorkspace, true);

    const depDto = companyAdapter.fromCompanyDependenciesDto({
      companyId: 'KCPL',
      canDelete: true, // Server must still be blocked client-side if blocking records > 0
      dependencies: [{ key: 'branches', label: 'Branches', count: 5 }],
    });
    assert.equal(depDto.canDelete, false);
    assert.equal(depDto.totalBlockingRecords, 5);

    // API mode strict non-fallback
    await assert.rejects(
      () =>
        dataProvider.dispatch({
          mode: 'api',
          mockHandler: () => ({ shouldNotRun: true }),
          httpHandler: async () => {
            throw { response: { status: 409, data: { detail: 'Company has FK constraints' } } };
          },
        }),
      (err) => err.status === 409
    );
  });
});
