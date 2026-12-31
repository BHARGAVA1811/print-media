import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/esmResolveHook.mjs', import.meta.url);

const memoryStorage = new Map();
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
  dispatchEvent() {},
};

const { authService } = await import('../src/services/authService.js');
const { companyService } = await import('../src/services/companyService.js');
const { branchService } = await import('../src/services/branchService.js');
const { mockDataService } = await import('../src/services/mockDataService.js');
const { canPerformAction, getRolePermissionSet } = await import('../src/services/permissionService.js');
const { branchAdapter } = await import('../src/adapters/branchAdapter.js');
const { getBranchOperationalKey } = await import('../src/models/branchModel.js');
const { orderService } = await import('../src/services/orderService.js');
const { voucherService } = await import('../src/services/voucherService.js');
const { documentAdapterService } = await import('../src/services/documents/documentAdapterService.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');

function buildValidBranchPayload(companyId = 'KCPL', overrides = {}) {
  return {
    companyId,
    name: 'Kakinada Regional Office',
    code: 'KKD1',
    shortName: 'Kakinada RO',
    branchType: 'Regional Office',
    isHeadOffice: false,
    isDefault: false,
    managerName: 'Narasimha Murthy',
    contactPerson: 'Srinivas Rao',
    mobile: '9848022334',
    alternateMobile: '',
    email: 'kakinada@kalyaniads.in',
    landline: '0884-234567',
    addressLine1: 'D.No 14-2-9, Main Road',
    addressLine2: 'Suryaraopeta',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-AP',
    state: 'Andhra Pradesh',
    stateCode: '37',
    districtId: 'DST-EG',
    district: 'East Godavari',
    cityId: 'CTY-KKD',
    city: 'Kakinada',
    pinCode: '533001',
    gstRegistrationStatus: 'Same as Company',
    gstin: '37AABCK1234F1Z5',
    pan: 'AABCK1234F',
    openingDate: '2026-04-01',
    status: 'Active',
    remarks: 'Coastal AP regional desk',
    ...overrides,
  };
}

const { setRegisteredFinancialYears } = await import('../src/models/financialYearModel.js');
const { TEST_FINANCIAL_YEARS } = await import('./helpers/financialYearFixtures.js');

describe('Dynamic Company-wise Branch Management, Isolation, Validations & Persistence', () => {
  beforeEach(() => {
    memoryStorage.clear();
    setRegisteredFinancialYears(TEST_FINANCIAL_YEARS);
  });

  it('performs controlled non-destructive legacy migration without blindly assigning unused branches', async () => {
    const kcplBranches = await branchService.getBranches('KCPL');
    const npmpBranches = await branchService.getBranches('NPMP');
    const capaBranches = await branchService.getBranches('CAPA');
    const dsmaBranches = await branchService.getBranches('DSMA');

    assert.deepEqual(
      kcplBranches.map((b) => b.legacyBranchKey).sort(),
      ['BHIMAVARAM', 'ELURU', 'GUNTUR', 'HYDERABAD', 'VIJAYAWADA']
    );
    assert.deepEqual(
      npmpBranches.map((b) => b.legacyBranchKey).sort(),
      ['BHIMAVARAM', 'HYDERABAD']
    );
    assert.deepEqual(
      capaBranches.map((b) => b.legacyBranchKey),
      ['VISAKHAPATNAM']
    );
    assert.deepEqual(
      dsmaBranches.map((b) => b.legacyBranchKey),
      ['GUNTUR']
    );

    // Unused legacy branches (e.g., TIRUPATI, KAKINADA) are not blindly added to CAPA
    assert.equal(capaBranches.some((b) => b.name === 'TIRUPATI'), false);

    // Repeated reads do not duplicate migrated seed branches
    const kcplAgain = await branchService.getBranches('KCPL');
    assert.equal(kcplAgain.length, kcplBranches.length);
  });

  it('enforces manageBranches permission and restricts non-admin allowedBranches selection', async () => {
    await assert.rejects(
      () => branchService.createBranch(buildValidBranchPayload('KCPL')),
      /Unauthorized/i
    );

    authService.saveSession({
      id: 'USR-OP',
      username: 'operator1',
      role: 'Billing Operator',
      allowedBranches: ['VIJAYAWADA'],
    });
    assert.equal(canPerformAction(authService.getStoredSession(), 'manageBranches'), false);
    assert.equal(getRolePermissionSet({ role: 'Viewer' }).manageBranches, false);

    await assert.rejects(
      () => branchService.createBranch(buildValidBranchPayload('KCPL')),
      /Unauthorized/i
    );

    const restrictedAccessible = await authService.getAccessibleBranches('KCPL');
    assert.equal(restrictedAccessible.length, 1);
    assert.equal(restrictedAccessible[0].name, 'VIJAYAWADA');

    await authService.login({ username: 'admin', password: 'Admin@123' });
    assert.equal(canPerformAction(authService.getStoredSession(), 'manageBranches'), true);
  });

  it('enforces company-scoped uniqueness, same code across companies, Head Office uniqueness, and GST rules', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const c1 = await companyService.createCompany({
      name: 'Alpha Media Pvt Ltd',
      shortName: 'Alpha Media',
      code: 'ALP-01',
      companyType: 'Private Limited',
      gstRegistrationStatus: 'Registered',
      gstin: '37AABCA1111B1Z5',
      pan: 'AABCA1111B',
      stateCode: '37',
      defaultFinancialYearId: '2026-2027',
      createInitialHeadOffice: true,
      initialHeadOffice: {
        name: 'Vijayawada Head Office',
        code: 'HO1',
      },
    });

    const c2 = await companyService.createCompany({
      name: 'Beta Print LLP',
      shortName: 'Beta Print',
      code: 'BET-02',
      companyType: 'LLP',
      gstRegistrationStatus: 'Registered',
      gstin: '36AABCB2222C1Z5',
      pan: 'AABCB2222C',
      stateCode: '36',
      defaultFinancialYearId: '2026-2027',
      createInitialHeadOffice: true,
      initialHeadOffice: {
        name: 'Hyderabad Head Office',
        code: 'HO1', // Same branch code allowed in a different company
      },
    });

    const c1Branches = await branchService.getBranches(c1.id);
    const c2Branches = await branchService.getBranches(c2.id);
    assert.equal(c1Branches.length, 1);
    assert.equal(c2Branches.length, 1);
    assert.equal(c1Branches[0].code, 'HO1');
    assert.equal(c2Branches[0].code, 'HO1');
    assert.notEqual(c1Branches[0].id, c2Branches[0].id);

    // Duplicate code within same company (case & spaces ignored) is rejected
    await assert.rejects(
      () =>
        branchService.createBranch(
          buildValidBranchPayload(c1.id, {
            name: 'Guntur Office',
            code: ' ho1 ',
            branchType: 'Branch Office',
            isHeadOffice: false,
            gstin: c1.gstin,
            pan: c1.pan,
          })
        ),
      /already exists/i
    );

    // Second Head Office in same company is rejected
    await assert.rejects(
      () =>
        branchService.createBranch(
          buildValidBranchPayload(c1.id, {
            name: 'Second Head Office',
            code: 'HO2',
            branchType: 'Head Office',
            isHeadOffice: true,
            gstin: c1.gstin,
            pan: c1.pan,
          })
        ),
      /Only one Head Office is allowed per company/i
    );

    // Two branches in the same company CAN share the same GSTIN ('Same as Company')
    const gunturBranch = await branchService.createBranch(
      buildValidBranchPayload(c1.id, {
        name: 'Guntur Branch Office',
        code: 'GNT',
        branchType: 'Branch Office',
        isHeadOffice: false,
        gstRegistrationStatus: 'Same as Company',
        gstin: c1.gstin,
        pan: c1.pan,
        stateCode: '37',
      })
    );
    assert.equal(gunturBranch.gstin, c1.gstin);

    // Branch with Separate Registration validates GSTIN & State Code consistency
    await assert.rejects(
      () =>
        branchService.createBranch(
          buildValidBranchPayload(c1.id, {
            name: 'Chennai Branch',
            code: 'CHN',
            gstRegistrationStatus: 'Separate Registration',
            stateCode: '33',
            gstin: '37AABCA1111B1Z5',
            pan: c1.pan,
          })
        ),
      /does not match/i
    );

    // Branch isolation: Alpha branches do not appear under Beta
    const alphaList = await branchService.getBranches(c1.id);
    const betaList = await branchService.getBranches(c2.id);
    assert.equal(alphaList.some((b) => b.name === 'Hyderabad Head Office'), false);
    assert.equal(betaList.some((b) => b.name === 'Guntur Branch Office'), false);
  });

  it('persists branches across logout/login and restores per-company branch selection', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const created = await branchService.createBranch(
      buildValidBranchPayload('KCPL', {
        name: 'Kakinada Branch',
        code: 'KKD',
        branchType: 'Branch Office',
        isHeadOffice: false,
        isDefault: false,
      })
    );

    // Switch KCPL active branch to the newly created branch, then switch to NPMP, then back to KCPL
    const kcplSel1 = await companyService.selectCompanyAndYear({
      companyId: 'KCPL',
      fyId: '2026-2027',
      branchId: created.id,
    });
    assert.equal(kcplSel1.branchKey, created.id);

    const npmpSel = await companyService.selectCompanyAndYear({
      companyId: 'NPMP',
      fyId: '2026-2027',
    });
    assert.equal(npmpSel.branchKey, 'HYDERABAD');

    // Switching back to KCPL restores Kakinada Branch preference, not NPMP's HYDERABAD
    const kcplRestored = await companyService.selectCompanyAndYear({
      companyId: 'KCPL',
      fyId: '2026-2027',
    });
    assert.equal(kcplRestored.branchKey, created.id);

    // Logout & re-login preserves created branch
    await authService.logout();
    companyService.clearContext();
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const persisted = await branchService.getBranchById(created.id, 'KCPL');
    assert.equal(persisted?.name, 'Kakinada Branch');
    assert.equal(persisted?.code, 'KKD');
  });

  it('supports editing branch name without breaking history, safe deactivation, and zero-branch setup enforcement', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    // 1. Company with 0 initial branches
    const zeroBranchCompany = await companyService.createCompany({
      name: 'Zero Branch Media Pvt Ltd',
      shortName: 'Zero Branch Media',
      code: 'ZBM-01',
      companyType: 'Private Limited',
      gstRegistrationStatus: 'Unregistered',
      defaultFinancialYearId: '2026-2027',
      createInitialHeadOffice: false,
    });

    const initialZbm = await branchService.getBranches(zeroBranchCompany.id);
    assert.equal(initialZbm.length, 0);
    const selZero = await companyService.selectCompanyAndYear({
      companyId: zeroBranchCompany.id,
      fyId: '2026-2027',
    });
    assert.equal(selZero.branchKey, '');

    // Must block transactions when company has no active branches
    await assert.rejects(
      () =>
        voucherService.createVoucherDraft({
          companyId: zeroBranchCompany.id,
          branchId: 'BHIMAVARAM',
          financialYearId: '2026-2027',
          voucherType: 'Cash Receipt',
          transactionDate: '2026-04-10',
          rows: [],
        }),
      /no branches configured/i
    );

    // 2. Add branch to Zero Branch Media -> enables transactions
    const newBranch = await branchService.createBranch(
      buildValidBranchPayload(zeroBranchCompany.id, {
        name: 'Nellore Head Office',
        code: 'NLR',
        branchType: 'Head Office',
        isHeadOffice: true,
        isDefault: true,
        gstRegistrationStatus: 'Unregistered',
        gstin: '',
        pan: '',
      })
    );
    const newOpKey = getBranchOperationalKey(newBranch);

    // Create a Print Order under the newly added branch
    const dbBefore = mockDataService.getDatabase();
    const clientId = 'CL-ZBM-1';
    const supId = 'SUP-ZBM-1';
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      accounts: [
        ...(cur.accounts || []),
        { id: clientId, companyId: zeroBranchCompany.id, name: 'Test ZBM Client', accountCategory: 'Client', status: 'Active' },
        { id: supId, companyId: zeroBranchCompany.id, name: 'Test ZBM Publisher', accountCategory: 'Publisher', status: 'Active' },
      ],
    }));
    const createdOrder = await orderService.saveDraft({
      companyId: zeroBranchCompany.id,
      branchId: newOpKey,
      financialYearId: '2026-2027',
      mediaType: 'Print',
      orderDate: '2026-04-12',
      clientId,
      supplierAccountId: supId,
      entries: [],
    });
    assert.equal(createdOrder.branchId, newOpKey);
    assert.ok(createdOrder.orderNumber.startsWith('NLR-26-27-P-') || createdOrder.id);

    // Rename the branch -> historical order stays accessible & document model reflects new name
    const renamed = await branchService.updateBranch(newBranch.id, {
      ...newBranch,
      name: 'Nellore Corporate Hub',
    });
    assert.equal(renamed.id, newBranch.id);
    const ordersAfterRename = await orderService.getOrderForms({
      companyId: zeroBranchCompany.id,
      branchId: getBranchOperationalKey(renamed),
      financialYearId: '2026-2027',
    });
    assert.equal(ordersAfterRename.length, 1);

    const doc = await documentAdapterService.normalizeDocument({
      documentType: 'print-order',
      documentId: createdOrder.id,
      companyId: zeroBranchCompany.id,
      branchId: newOpKey,
      financialYearId: '2026-2027',
    });
    assert.equal(doc.branchLabel, 'Nellore Corporate Hub');

    // Safe deactivation requires confirmation for Default/Head Office, then blocks new orders while keeping historical records
    await assert.rejects(
      () => branchService.deactivateBranch(renamed.id, zeroBranchCompany.id),
      /Confirm reassignment/i
    );
    const deactivated = await branchService.deactivateBranch(renamed.id, zeroBranchCompany.id, {
      confirmReassignDefault: true,
    });
    assert.equal(deactivated.status, 'Inactive');

    await assert.rejects(
      () =>
        orderService.saveDraft({
          companyId: zeroBranchCompany.id,
          branchId: newOpKey,
          financialYearId: '2026-2027',
          mediaType: 'Print',
          orderDate: '2026-04-15',
          clientId,
          supplierAccountId: supId,
          entries: [],
        }),
      /Inactive/i
    );

    const historyStillThere = await orderService.getOrderForms({
      companyId: zeroBranchCompany.id,
      branchId: 'ALL',
      financialYearId: '2026-2027',
    });
    assert.equal(historyStillThere.length, 1);

    // Reactivate restores operational use
    const reactivated = await branchService.activateBranch(renamed.id, zeroBranchCompany.id);
    assert.equal(reactivated.status, 'Active');
    assert.ok(dbBefore.companies.length >= 4);
  });

  it('maps ASP.NET Core branch DTOs accurately and never falls back to mock on API failure', async () => {
    const reqDto = branchAdapter.toCreateRequest(
      buildValidBranchPayload('KCPL', { code: ' rjy-1 ', name: '  Rajahmundry  Branch ' })
    );
    assert.equal(reqDto.companyId, 'KCPL');
    assert.equal(reqDto.branchCode, 'RJY-1');
    assert.equal(reqDto.branchName, 'Rajahmundry Branch');
    assert.equal(reqDto.isActive, true);

    const mapped = branchAdapter.fromDto({
      branchId: 'BR-900',
      companyId: 'KCPL',
      branchCode: 'TPT',
      branchName: 'Tirupati Regional Office',
      city: 'Tirupati',
      state: 'Andhra Pradesh',
      isActive: true,
    });
    assert.equal(mapped.id, 'BR-900');
    assert.equal(mapped.location, 'Tirupati, Andhra Pradesh');

    const patch = branchAdapter.toStatusPatchRequest('Inactive', {
      confirmReassignDefault: true,
      replacementBranchId: 'BR-100',
    });
    assert.equal(patch.status, 'Inactive');
    assert.equal(patch.isActive, false);

    await assert.rejects(
      () =>
        dataProvider.dispatch({
          mode: 'api',
          mockHandler: () => [],
          httpHandler: async () => {
            throw { response: { status: 503, data: { detail: 'Branch API down' } } };
          },
        }),
      (err) => err.status === 503
    );
  });
});
