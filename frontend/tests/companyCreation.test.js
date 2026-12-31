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
const { mockDataService } = await import('../src/services/mockDataService.js');
const { canPerformAction, getRolePermissionSet } = await import('../src/services/permissionService.js');
const { companyAdapter, deriveCompanyInitials } = await import('../src/adapters/companyAdapter.js');
const { documentSettingsService } = await import('../src/services/documents/documentSettingsService.js');
const { documentAdapterService } = await import('../src/services/documents/documentAdapterService.js');
const { orderService } = await import('../src/services/orderService.js');
const { releaseOrderService } = await import('../src/services/releaseOrderService.js');
const { clientBillService } = await import('../src/services/clientBillService.js');
const { accountService } = await import('../src/services/accountService.js');
const { employeeService } = await import('../src/services/employeeService.js');
const { dashboardService } = await import('../src/services/dashboardService.js');
const { default: apiClient } = await import('../src/api/apiClient.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function buildValidCompanyPayload(overrides = {}) {
  return {
    name: 'Sri Padmavathi Media Solutions Pvt Ltd',
    shortName: 'Padmavathi Media',
    code: 'SPMS-05',
    initials: '',
    companyType: 'Private Limited',
    logoDataUrl: VALID_PNG_DATA_URL,
    contactPerson: 'Raghavendra Rao',
    mobile: '9848012345',
    alternateMobile: '9848054321',
    email: 'accounts@padmavathimedia.in',
    website: 'https://www.padmavathimedia.in',
    addressLine1: 'Plot 14, MG Road',
    addressLine2: 'Benz Circle',
    countryId: 'CTR-IN',
    countryName: 'India',
    stateId: 'ST-AP',
    stateName: 'Andhra Pradesh',
    districtId: 'DST-NTR',
    districtName: 'NTR (Vijayawada)',
    cityId: 'CTY-VJA',
    cityName: 'Vijayawada',
    pinCode: '520010',
    location: 'Vijayawada, Andhra Pradesh',
    gstRegistrationStatus: 'Registered',
    gstin: '37AABCP1234K1Z5',
    pan: 'AABCP1234K',
    cin: 'U74999AP2022PTC121001',
    stateCode: '37',
    defaultFinancialYearId: '2026-2027',
    defaultBranch: 'VIJAYAWADA',
    status: 'Active',
    remarks: 'Primary Vijayawada operating unit',
    ...overrides,
  };
}

const { setRegisteredFinancialYears } = await import('../src/models/financialYearModel.js');
const { TEST_FINANCIAL_YEARS } = await import('./helpers/financialYearFixtures.js');

describe('Dynamic Company Creation, Persistence, Validation & Isolation', () => {
  beforeEach(() => {
    memoryStorage.clear();
    setRegisteredFinancialYears(TEST_FINANCIAL_YEARS);
  });

  it('preserves the 4 seed companies without duplication and enforces admin permissions', async () => {
    const initial = await companyService.getCompanies();
    assert.equal(initial.length, 4);
    assert.deepEqual(
      initial.map((c) => c.id),
      ['KCPL', 'NPMP', 'CAPA', 'DSMA']
    );

    const again = await companyService.getCompanies();
    assert.equal(again.length, 4);

    // Unauthenticated creation must fail
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload()),
      /Unauthorized/i
    );

    // Non-admin user lacks manageCompanies permission and cannot create
    authService.saveSession({ id: 'USR-2', username: 'viewer', role: 'Viewer' });
    assert.equal(canPerformAction(authService.getStoredSession(), 'manageCompanies'), false);
    assert.equal(getRolePermissionSet({ role: 'Billing Operator' }).manageCompanies, false);
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload()),
      /Unauthorized/i
    );

    // Billing Administrator has manageCompanies permission
    await authService.login({ username: 'admin', password: 'Admin@123' });
    assert.equal(canPerformAction(authService.getStoredSession(), 'manageCompanies'), true);
  });

  it('creates a valid company, persists across refresh & logout/login, supports multiple companies, and updates branding', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const created = await companyService.createCompany(buildValidCompanyPayload());
    assert.ok(created.id);
    assert.equal(created.code, 'SPMS-05');
    assert.equal(created.initials, 'PM');
    assert.equal(created.location, 'Vijayawada, Andhra Pradesh');
    assert.equal(created.logoDataUrl, VALID_PNG_DATA_URL);

    // Count increases 4 -> 5 and getCompanyById finds it
    const listAfterFirst = await companyService.getCompanies();
    assert.equal(listAfterFirst.length, 5);
    const fetched = await companyService.getCompanyById(created.id);
    assert.equal(fetched?.name, 'Sri Padmavathi Media Solutions Pvt Ltd');

    // Auth accessible companies includes newly created company
    const authCompanies = await authService.getAccessibleCompanies();
    assert.equal(authCompanies.some((c) => c.id === created.id), true);

    // Selecting newly created company & configured FY succeeds
    const selection = await companyService.selectCompanyAndYear({
      companyId: created.id,
      fyId: created.defaultFinancialYearId,
    });
    assert.equal(selection.company.id, created.id);
    assert.equal(selection.fy.id, '2026-2027');

    // Create a second company
    const second = await companyService.createCompany(
      buildValidCompanyPayload({
        name: 'Godavari Digital Print LLP',
        shortName: 'Godavari Digital',
        code: 'GDP-06',
        companyType: 'LLP',
        gstRegistrationStatus: 'Unregistered',
        gstin: '',
        pan: 'AABCG7788M',
        cin: 'AAK-4421',
        stateCode: '37',
      })
    );
    assert.ok(second.id);
    assert.notEqual(second.id, created.id);

    // Simulate logout + re-login: companies & seed data remain persisted
    await authService.logout();
    companyService.clearContext();
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const afterRelogin = await companyService.getCompanies();
    assert.equal(afterRelogin.length, 6);
    assert.equal(afterRelogin.filter((c) => c.id === 'KCPL').length, 1);
    assert.equal(afterRelogin.some((c) => c.id === created.id), true);
    assert.equal(afterRelogin.some((c) => c.id === second.id), true);

    // Document branding uses newly created company instead of falling back to KCPL
    const docSettings = documentSettingsService.getDocumentSettingsSync(created.id);
    assert.equal(docSettings.companyId, created.id);
    assert.equal(docSettings.branding.displayName, created.name);
    assert.equal(docSettings.branding.gstin, created.gstin);
    assert.equal(docSettings.branding.logoDataUrl, VALID_PNG_DATA_URL);
  });

  it('rejects duplicate company codes, duplicate GSTINs, missing mandatory fields, and invalid tax/contact formats', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    // Missing mandatory field
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ name: '   ' })),
      /Company Name is required/i
    );

    // Duplicate code ignoring case & spaces
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ code: ' kcpl-01 ' })),
      /already exists/i
    );

    // Duplicate GSTIN against seed company
    await assert.rejects(
      () =>
        companyService.createCompany(
          buildValidCompanyPayload({
            gstin: '37AABCK1234F1Z5',
            pan: 'AABCK1234F',
          })
        ),
      /GSTIN.*already/i
    );

    // Mandatory GSTIN when GST registered
    await assert.rejects(
      () =>
        companyService.createCompany(
          buildValidCompanyPayload({
            gstRegistrationStatus: 'Registered',
            gstin: '',
          })
        ),
      /GSTIN is mandatory/i
    );

    // Invalid GSTIN format
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ gstin: 'INVALIDGSTIN' })),
      /15-character GST/i
    );

    // State code vs GSTIN prefix mismatch
    await assert.rejects(
      () =>
        companyService.createCompany(
          buildValidCompanyPayload({
            stateCode: '36',
            gstin: '37AABCP1234K1Z5',
          })
        ),
      /does not match/i
    );

    // PAN vs GSTIN mismatch
    await assert.rejects(
      () =>
        companyService.createCompany(
          buildValidCompanyPayload({
            pan: 'ZZZZZ9999Z',
            gstin: '37AABCP1234K1Z5',
          })
        ),
      /characters 3–12 must match/i
    );

    // Invalid email, mobile, PIN, website, SVG logo
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ email: 'not-an-email' })),
      /valid Email/i
    );
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ mobile: '12345' })),
      /10-digit Indian mobile/i
    );
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ pinCode: '012345' })),
      /6-digit/i
    );
    await assert.rejects(
      () => companyService.createCompany(buildValidCompanyPayload({ website: 'not a url' })),
      /valid Website/i
    );
    await assert.rejects(
      () =>
        companyService.createCompany(
          buildValidCompanyPayload({ logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' })
        ),
      /PNG, JPEG, or WebP/i
    );
  });

  it('prevents selecting an Inactive company and isolates newly created company records across modules', async () => {
    await authService.login({ username: 'admin', password: 'Admin@123' });

    const inactive = await companyService.createCompany(
      buildValidCompanyPayload({
        name: 'Inactive Legacy Press Pvt Ltd',
        shortName: 'Legacy Press',
        code: 'ILP-07',
        gstin: '37AABCI7777L1Z2',
        pan: 'AABCI7777L',
        status: 'Inactive',
      })
    );
    assert.equal(inactive.status, 'Inactive');
    assert.equal(inactive.isActive, false);

    // Attempting to select an inactive company must fail
    await assert.rejects(
      () => companyService.selectCompanyAndYear({ companyId: inactive.id, fyId: '2026-2027' }),
      /Inactive companies cannot be selected/i
    );

    // Active newly created company starts with empty module datasets (no KCPL leakage)
    const active = await companyService.createCompany(
      buildValidCompanyPayload({
        name: 'Fresh Horizon Media Pvt Ltd',
        shortName: 'Fresh Horizon',
        code: 'FHM-08',
        gstin: '36AABCF8888M1Z9',
        pan: 'AABCF8888M',
        stateId: 'ST-TS',
        stateName: 'Telangana',
        cityId: 'CTY-HYD',
        cityName: 'Hyderabad',
        stateCode: '36',
        location: 'Hyderabad, Telangana',
      })
    );

    const originalAdapter = apiClient.raw.defaults.adapter;
    apiClient.raw.defaults.adapter = async (config) => ({
      status: 200,
      headers: { 'content-type': 'application/json' },
      config,
      data: {
        range: { preset: 'this_fy', startDate: '2026-04-01', endDate: '2027-03-31', spanDays: 365 },
        lastUpdated: new Date().toISOString(),
        kpis: [
          {
            id: 'total-client-billing',
            title: 'Total Client Billing',
            value: 0,
            isCurrency: true,
            description: '0 client invoice(s) in period',
            statusTone: 'info',
            icon: 'Receipt',
            to: '/billing/client-bills',
          },
        ],
        billingVsCollections: [],
        mediaDistribution: { total: 0, items: [] },
        outstandingAging: { totalOutstanding: 0, cutoffDate: '2027-03-31', buckets: [] },
        publisherExpenses: { printTotal: 0, electronicTotal: 0, combinedTotal: 0, series: [] },
        recentReleaseOrders: [],
        recentClientBills: [],
        upcomingSchedule: [],
        pendingTasks: [],
      },
    });
    let orders, ros, bills, accounts, employees, dash;
    try {
      [orders, ros, bills, accounts, employees, dash] = await Promise.all([
        orderService.getOrderForms({ companyId: active.id, financialYearId: '2026-2027' }),
        releaseOrderService.getReleaseOrders({ companyId: active.id, financialYearId: '2026-2027' }),
        clientBillService.getClientBills({ companyId: active.id, financialYearId: '2026-2027' }),
        accountService.getAll({ companyId: active.id }),
        employeeService.getEmployees({ companyId: active.id }),
        dashboardService.getDashboardData({
          companyId: active.id,
          branchId: 'ALL',
          financialYearId: '2026-2027',
          datePreset: 'this_fy',
        }),
      ]);
    } finally {
      apiClient.raw.defaults.adapter = originalAdapter;
    }

    assert.equal(orders.length, 0);
    assert.equal(ros.length, 0);
    assert.equal(bills.length, 0);
    assert.equal(accounts.length, 0);
    assert.equal(employees.length, 0);
    assert.equal(dash.kpis[0].value, 0);

    // Confirm existing KCPL records were not disturbed
    const kcplOrders = await orderService.getOrderForms({ companyId: 'KCPL' });
    assert.ok(kcplOrders.length > 0);
    assert.ok(mockDataService.getDatabase().clientBills.length > 0);
  });

  it('maps ASP.NET Core DTO payloads cleanly and never falls back to mock on API mode errors', async () => {
    assert.equal(deriveCompanyInitials('Kalyani Communications Private Limited'), 'KC');
    assert.equal(deriveCompanyInitials('Apex Media'), 'AM');

    const dto = companyAdapter.toCreateCompanyRequest(buildValidCompanyPayload({ code: ' abcd-9 ' }));
    assert.equal(dto.companyCode, 'ABCD-9');
    assert.equal(dto.companyName, 'Sri Padmavathi Media Solutions Pvt Ltd');
    assert.equal(dto.isGstRegistered, true);
    assert.equal(dto.isActive, true);

    const mapped = companyAdapter.fromCompanyDto({
      companyId: 'CMP-99',
      companyCode: 'CMP-99',
      companyName: 'DTO Media Corp',
      alias: 'DTO Media',
      city: 'Chennai',
      state: 'Tamil Nadu',
      gstin: '33AABCD1111E1Z5',
      isActive: true,
    });
    assert.equal(mapped.id, 'CMP-99');
    assert.equal(mapped.location, 'Chennai, Tamil Nadu');
    assert.equal(mapped.initials, 'DM');

    // Verify documentAdapterService never throws or falls back to KCPL for new company
    await authService.login({ username: 'admin', password: 'Admin@123' });
    const created = await companyService.createCompany(
      buildValidCompanyPayload({ code: 'DOC-09', name: 'Doc Brand Media', shortName: 'Doc Brand' })
    );
    const settings = await documentSettingsService.getDocumentSettings(created.id);
    assert.equal(settings.branding.displayName, 'Doc Brand Media');
    assert.equal(typeof documentAdapterService.normalizeDocument, 'function');

    // Verify API mode strict non-fallback
    await assert.rejects(
      () =>
        dataProvider.dispatch({
          mode: 'api',
          mockHandler: () => ({ shouldNotRun: true }),
          httpHandler: async () => {
            throw { response: { status: 500, data: { detail: 'API unavailable' } } };
          },
        }),
      (err) => err.status === 500
    );
  });
});
