import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/esmResolveHook.mjs', import.meta.url);

// Isolated in-memory browser storage sandbox for Node test suite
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
  sessionStorage: {
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {},
  },
  location: { pathname: '/' },
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent(evt) {
    dispatchedEvents.push(evt);
  },
};

globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

const { API_ENDPOINTS } = await import('../src/api/apiEndpoints.js');
const { companyAdapter } = await import('../src/adapters/companyAdapter.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');
const apiClientModule = await import('../src/services/apiClient.js');
const apiClient = apiClientModule.default;
const { companyService } = await import('../src/services/companyService.js');

describe('Companies Module API Integration (7 endpoints)', () => {
  const originalDispatch = dataProvider.dispatch.bind(dataProvider);
  const originalAdapter = apiClient.raw.defaults.adapter;

  beforeEach(() => {
    memoryStorage.clear();
    dispatchedEvents.length = 0;
    dataProvider.dispatch = (opts) => originalDispatch({ ...opts, mode: 'api' });
  });

  afterEach(() => {
    dataProvider.dispatch = originalDispatch;
    apiClient.raw.defaults.adapter = originalAdapter;
  });

  it('registers all 7 Companies endpoints centrally without duplicate /api/v1 segments', () => {
    assert.equal(API_ENDPOINTS.context.companies, '/companies');
    assert.equal(API_ENDPOINTS.context.companyById('COMP-1'), '/companies/COMP-1');
    assert.equal(API_ENDPOINTS.context.companyStatus('COMP-1'), '/companies/COMP-1/status');
    assert.equal(API_ENDPOINTS.context.companyDependencies('COMP-1'), '/companies/COMP-1/dependencies');
  });

  it('maps Create, Update, Status, Dependencies, Company, and FinancialYear DTOs accurately', () => {
    const createReq = companyAdapter.toCreateCompanyRequest({
      name: 'Alpha Media Pvt Ltd',
      shortName: 'Alpha Media',
      code: 'alp-01',
      companyType: 'Private Limited',
      countryId: 'CTR-IN',
      countryName: 'India',
      stateId: 'ST-AP',
      stateName: 'Andhra Pradesh',
      cityName: 'Vijayawada',
      gstRegistrationStatus: 'Registered',
      gstin: '37aabca1234f1z5',
      pan: 'aabca1234f',
      defaultFinancialYearId: '2026-2027',
      createInitialHeadOffice: true,
      initialHeadOffice: {
        name: 'Vijayawada Head Office',
        code: 'ho',
        shortName: 'HO',
        branchType: 'Head Office',
        isHeadOffice: true,
        isDefault: true,
        status: 'Active',
      },
    });
    assert.equal(createReq.code, 'ALP-01');
    assert.equal(createReq.companyCode, 'ALP-01');
    assert.equal(createReq.name, 'Alpha Media Pvt Ltd');
    assert.equal(createReq.companyName, 'Alpha Media Pvt Ltd');
    assert.equal(createReq.countryName, 'India');
    assert.equal(createReq.stateName, 'Andhra Pradesh');
    assert.equal(createReq.cityName, 'Vijayawada');
    assert.equal(createReq.gstin, '37AABCA1234F1Z5');
    assert.equal(createReq.createInitialHeadOffice, true);
    assert.equal(createReq.initialHeadOffice.code, 'HO');

    const updateReq = companyAdapter.toUpdateCompanyRequest('COMP-1', {
      ...createReq,
      rowVersion: 'rv-1',
    });
    assert.equal(updateReq.companyId, 'COMP-1');
    assert.equal(updateReq.rowVersion, 'rv-1');
    assert.equal('createInitialHeadOffice' in updateReq, false);
    assert.equal('initialHeadOffice' in updateReq, false);

    const statusReq = companyAdapter.toCompanyStatusRequest('Inactive', {
      confirmLeaveActiveWorkspace: true,
    });
    assert.deepEqual(statusReq, {
      status: 'Inactive',
      isActive: false,
      confirmLeaveActiveWorkspace: true,
    });

    const deps = companyAdapter.fromCompanyDependenciesDto({
      companyId: 'COMP-1',
      canDelete: true,
      totalBlockingRecords: 2,
      dependencies: [{ key: 'branches', label: 'Branches', count: 2, category: 'Organization' }],
      ambiguousCollections: ['legacyOrders'],
      autoCleanupItems: ['documentSettings'],
    });
    assert.equal(deps.canDelete, false);
    assert.equal(deps.totalBlockingRecords, 2);
    assert.deepEqual(deps.ambiguousCollections, ['legacyOrders']);
    assert.deepEqual(deps.autoCleanupItems, ['documentSettings']);

    const fy = companyAdapter.fromFinancialYearDto({
      id: '2026-2027',
      label: '01 Apr 2026 – 31 Mar 2027',
      startDate: '2026-04-01T00:00:00Z',
      endDate: '2027-03-31T00:00:00Z',
    });
    assert.equal(fy.yearRange, '2026–2027');
    assert.equal(fy.shortLabel, 'FY 2026-2027');
  });

  it('forwards Search and Status query params to GET /api/v1/companies', async () => {
    const calls = [];
    apiClient.raw.defaults.adapter = async (config) => {
      calls.push(config);
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: [
          {
            id: 'COMP-1',
            code: 'ALP-01',
            name: 'Alpha Media',
            status: 'Active',
            isActive: true,
          },
        ],
      };
    };

    const list = await companyService.getCompanies({ search: 'alpha', status: 'Active' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'get');
    assert.equal(calls[0].url, '/companies');
    assert.equal(calls[0].params.Search, 'alpha');
    assert.equal(calls[0].params.Status, 'Active');
    assert.equal(list[0].code, 'ALP-01');
  });

  it('routes create, getById, update, activate, deactivate, dependencies, and delete to exact HTTP verbs & headers', async () => {
    const calls = [];
    apiClient.raw.defaults.adapter = async (config) => {
      calls.push(config);
      if (config.method === 'delete') {
        return { status: 204, statusText: 'No Content', headers: {}, config, data: '' };
      }
      if (config.url?.endsWith('/dependencies')) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { companyId: 'COMP-9', canDelete: true, totalBlockingRecords: 0, dependencies: [] },
        };
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          id: 'COMP-9',
          code: 'NEW-09',
          name: 'New Co',
          status: config.url?.endsWith('/status')
            ? JSON.parse(config.data).status
            : 'Active',
          rowVersion: 'rv-2',
        },
      };
    };

    const created = await companyService.createCompany({
      name: 'New Co',
      shortName: 'New',
      code: 'NEW-09',
      companyType: 'Private Limited',
      defaultFinancialYearId: '2026-2027',
    });
    assert.equal(calls[0].method, 'post');
    assert.equal(calls[0].url, '/companies');
    assert.ok(calls[0].headers['Idempotency-Key']);
    assert.equal(created.id, 'COMP-9');

    await companyService.getCompanyById('COMP-9');
    assert.equal(calls[1].method, 'get');
    assert.equal(calls[1].url, '/companies/COMP-9');

    // Store as active company so update sync & deactivate/delete clear are verified
    companyService.saveCompany({ id: 'COMP-9', code: 'NEW-09', name: 'Old Co' });

    const updated = await companyService.updateCompany('COMP-9', {
      name: 'New Co',
      shortName: 'New',
      code: 'NEW-09',
      companyType: 'Private Limited',
      rowVersion: 'rv-1',
    });
    assert.equal(calls[2].method, 'put');
    assert.equal(calls[2].url, '/companies/COMP-9');
    assert.equal(calls[2].headers['If-Match'], 'rv-1');
    assert.equal(companyService.getStoredCompany().name, updated.name);

    await companyService.activateCompany('COMP-9');
    assert.equal(calls[3].method, 'patch');
    assert.equal(calls[3].url, '/companies/COMP-9/status');
    assert.equal(JSON.parse(calls[3].data).status, 'Active');

    await companyService.deactivateCompany('COMP-9', { confirmLeaveActiveWorkspace: true });
    assert.equal(calls[4].method, 'patch');
    assert.equal(calls[4].url, '/companies/COMP-9/status');
    assert.equal(JSON.parse(calls[4].data).status, 'Inactive');
    assert.equal(JSON.parse(calls[4].data).confirmLeaveActiveWorkspace, true);
    assert.equal(companyService.getStoredCompany(), null);

    const deps = await companyService.getCompanyDependencies('COMP-9');
    assert.equal(calls[5].method, 'get');
    assert.equal(calls[5].url, '/companies/COMP-9/dependencies');
    assert.equal(deps.canDelete, true);

    companyService.saveCompany({ id: 'COMP-9', code: 'NEW-09', name: 'New Co' });
    await companyService.deleteCompany('COMP-9', { confirmationCode: 'NEW-09' });
    assert.equal(calls[6].method, 'delete');
    assert.equal(calls[6].url, '/companies/COMP-9');
    assert.equal(calls[6].params.confirmationCode, 'NEW-09');
    assert.equal(companyService.getStoredCompany(), null);
  });

  it('never falls back to mock data when backend returns 400, 403, 404, 409, or 500', async () => {
    for (const status of [400, 403, 404, 409, 500]) {
      apiClient.raw.defaults.adapter = async (config) => {
        const error = new Error(`HTTP ${status}`);
        error.isAxiosError = true;
        error.config = config;
        error.response = {
          status,
          headers: { 'content-type': 'application/json' },
          data: { title: `Error ${status}`, detail: `Backend returned ${status}` },
        };
        throw error;
      };

      await assert.rejects(
        () => companyService.getCompanyById('MISSING-ID'),
        (err) => {
          assert.equal(Number(err.status), status);
          return true;
        }
      );
    }
  });
});
