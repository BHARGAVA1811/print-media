import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/esmResolveHook.mjs', import.meta.url);

// Minimal browser globals for exportCsv and localStorage access in Node
const memoryStorage = new Map();
let lastDownload = null;
let revokedUrls = [];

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
  dispatchEvent() {},
  URL: {
    createObjectURL() {
      return 'blob:test-export-url';
    },
    revokeObjectURL(url) {
      revokedUrls.push(url);
    },
  },
};

globalThis.document = {
  createElement() {
    return {
      href: '',
      download: '',
      click() {
        lastDownload = { href: this.href, download: this.download };
      },
      remove() {},
    };
  },
  body: {
    appendChild() {},
  },
};

const { API_ENDPOINTS } = await import('../src/api/apiEndpoints.js');
const { orderAdapter } = await import('../src/adapters/orderAdapter.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');
const apiClientModule = await import('../src/services/apiClient.js');
const apiClient = apiClientModule.default;
const { electronicMediaOrderService } = await import('../src/services/electronicMediaOrderService.js');
const { electronicReleaseOrderService } = await import('../src/services/electronicReleaseOrderService.js');

describe('Electronic Media Orders API Integration (13 endpoints)', () => {
  const originalDispatch = dataProvider.dispatch.bind(dataProvider);
  const originalAdapter = apiClient.raw.defaults.adapter;

  beforeEach(() => {
    lastDownload = null;
    revokedUrls = [];
    // Force API mode strictly inside this test suite without falling back to mock
    dataProvider.dispatch = (opts) => originalDispatch({ ...opts, mode: 'api' });
  });

  afterEach(() => {
    dataProvider.dispatch = originalDispatch;
    apiClient.raw.defaults.adapter = originalAdapter;
  });

  it('registers all 13 Electronic Media Orders endpoints centrally without duplicate /api/v1 segments', () => {
    assert.equal(API_ENDPOINTS.orders.electronicEligibleForRelease, '/orders/electronic-media/eligible-for-release');
    assert.equal(API_ENDPOINTS.orders.electronic, '/orders/electronic-media');
    assert.equal(API_ENDPOINTS.orders.electronicSummary, '/orders/electronic-media/summary');
    assert.equal(API_ENDPOINTS.orders.electronicExport, '/orders/electronic-media/export');
    assert.equal(API_ENDPOINTS.orders.electronicNextNumber, '/orders/electronic-media/next-number');
    assert.equal(API_ENDPOINTS.orders.electronicById('EO-1'), '/orders/electronic-media/EO-1');
    assert.equal(API_ENDPOINTS.orders.electronicConfirm('EO-1'), '/orders/electronic-media/EO-1/confirm');
    assert.equal(API_ENDPOINTS.orders.electronicReleaseDependencies('EO-1'), '/orders/electronic-media/EO-1/release-dependencies');
    assert.equal(API_ENDPOINTS.orders.duplicateElectronic('EO-1'), '/orders/electronic-media/EO-1/duplicate');
    assert.equal(API_ENDPOINTS.orders.cancelElectronic('EO-1'), '/orders/electronic-media/EO-1/cancel');
  });

  it('maps summary, next-number, release-dependencies, eligible-for-release, and order DTOs accurately', () => {
    const summary = orderAdapter.fromSummaryDto({
      total: 12,
      drafts: 3,
      confirmed: 8,
      totalBookingValue: '450000.50',
    });
    assert.deepEqual(summary, {
      total: 12,
      drafts: 3,
      confirmed: 8,
      totalBookingValue: 450000.5,
    });

    const nextNum = orderAdapter.fromNextNumberDto({
      orderNumber: 'BHM-26-27-E-0042',
      prefix: 'BHM-26-27-E-',
      nextSequence: 42,
    });
    assert.equal(nextNum.orderNumber, 'BHM-26-27-E-0042');
    assert.equal(nextNum.nextSequence, 42);

    const deps = orderAdapter.fromReleaseDependenciesDto({
      hasDependencies: true,
      releaseOrders: [
        {
          id: 'ROE-9',
          roNumber: 'RO-E-0009',
          lifecycleStatus: 'Released',
          scheduleDate: '2026-12-15T00:00:00Z',
          amount: 125000,
        },
      ],
      linkedEntryIds: ['E-1', 'E-2'],
    });
    assert.equal(deps.hasDependencies, true);
    assert.equal(deps.releaseOrders[0].roNumber, 'RO-E-0009');
    assert.equal(deps.releaseOrders[0].scheduleDate, '2026-12-15');
    assert.deepEqual(deps.linkedEntryIds, ['E-1', 'E-2']);

    const eligible = orderAdapter.fromEligibleElectronicOrderDto({
      id: 'EO-10',
      orderNumber: 'BHM-26-27-E-0010',
      orderDate: '2026-12-10T00:00:00Z',
      clientId: 'CLI-1',
      clientName: 'Acme TV Buyer',
      totalEntries: 4,
      releasedCount: 1,
      availableCount: 3,
      releasedEntryIds: ['E-1'],
      entries: [
        {
          id: 'E-2',
          telecastDate: '2026-12-20T00:00:00Z',
          durationSeconds: '30',
          clientRate: '1500',
          clientValue: '4500',
          mediaCompanyValue: '3600',
        },
      ],
    });
    assert.equal(eligible.availableCount, 3);
    assert.equal(eligible.entries[0].telecastDate, '2026-12-20');
    assert.equal(eligible.entries[0].clientValue, 4500);
    assert.equal(eligible.entries[0].mediaCompanyValue, 3600);

    const mapped = orderAdapter.fromDto({
      id: 'EO-11',
      orderNumber: 'BHM-26-27-E-0011',
      orderDate: '2026-12-11T00:00:00Z',
      totalClientValue: 10000,
      totalSupplierValue: 8000,
      estimatedMargin: 2000,
      entryCount: 2,
      hasReleaseOrders: true,
      cancellationReason: '',
      linkedReleaseOrders: [{ id: 'ROE-1', roNumber: 'RO-E-0001', lifecycleStatus: 'Draft', amount: 5000 }],
      rowVersion: 'W/"abc"',
    });
    assert.equal(mapped.totalClientValue, 10000);
    assert.equal(mapped.totalSupplierValue, 8000);
    assert.equal(mapped.estimatedMargin, 2000);
    assert.equal(mapped.hasReleaseOrders, true);
    assert.equal(mapped.linkedReleaseOrders[0].id, 'ROE-1');
    assert.equal(mapped.rowVersion, 'W/"abc"');

    const req = orderAdapter.toRequest({
      mediaCategory: 'Electronic',
      companyId: 'KCPL',
      branchId: 'BHM',
      orderDate: '2026-12-12',
      entries: [
        {
          id: 'E-1',
          telecastDate: '2026-12-25',
          durationSeconds: '20',
          clientRate: '1000',
          mediaCompanyDurationSeconds: '20',
          mediaCompanyRate: '800',
        },
      ],
    });
    assert.equal(req.entries[0].durationSeconds, 20);
    assert.equal(req.entries[0].clientRate, 1000);
    assert.equal(req.entries[0].mediaCompanyRate, 800);
  });

  it('calls GET /eligible-for-release (not ?eligibleForRelease=true) and maps via adapter', async () => {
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
            id: 'EO-ELIG-1',
            orderNumber: 'BHM-26-27-E-0005',
            availableCount: 2,
            entries: [],
          },
        ],
      };
    };

    const result = await electronicMediaOrderService.getEligibleForRelease({
      companyId: 'KCPL',
      branchId: 'BHM',
      financialYearId: '2026-2027',
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'get');
    assert.equal(calls[0].url, '/orders/electronic-media/eligible-for-release');
    assert.equal(calls[0].params.eligibleForRelease, undefined);
    assert.equal(result[0].id, 'EO-ELIG-1');
    assert.equal(result[0].availableCount, 2);

    const viaRo = await electronicReleaseOrderService.getEligibleElectronicOrders({
      companyId: 'KCPL',
      financialYearId: '2026-2027',
    });
    assert.equal(viaRo[0].orderNumber, 'BHM-26-27-E-0005');
  });

  it('passes exact pagination, filter, and server sortBy/sortDir params to listPaged and getSummary', async () => {
    const calls = [];
    apiClient.raw.defaults.adapter = async (config) => {
      calls.push(config);
      if (config.url === '/orders/electronic-media/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { total: 5, drafts: 1, confirmed: 4, totalBookingValue: 95000 },
        };
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          items: [{ id: 'EO-1', orderNumber: 'BHM-26-27-E-0001', totalClientValue: 25000, status: 'Confirmed' }],
          totalCount: 5,
          page: 2,
          pageSize: 10,
          summary: null,
        },
      };
    };

    const filters = {
      companyId: 'KCPL',
      branchId: 'BHM',
      financialYearId: '2026-2027',
      search: 'acme',
      status: 'Confirmed',
      sortBy: 'totalClientValue',
      sortDir: 'desc',
      page: 2,
      pageSize: 10,
    };

    const [paged, summary] = await Promise.all([
      electronicMediaOrderService.listPaged(filters),
      electronicMediaOrderService.getSummary(filters),
    ]);

    assert.equal(calls[0].url, '/orders/electronic-media');
    assert.equal(calls[0].params.page, 2);
    assert.equal(calls[0].params.pageSize, 10);
    assert.equal(calls[0].params.sortBy, 'totalClientValue');
    assert.equal(calls[0].params.sortDir, 'desc');
    assert.equal(calls[0].params.search, 'acme');
    assert.equal(paged.summary, null);
    assert.equal(paged.totalCount, 5);

    assert.equal(calls[1].url, '/orders/electronic-media/summary');
    assert.equal(calls[1].params.sortBy, 'totalClientValue');
    assert.equal(summary.totalBookingValue, 95000);
  });

  it('exportCsv parses Content-Disposition filename, revokes object URL, and decodes JSON blob errors', async () => {
    apiClient.raw.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: {
        'content-disposition': 'attachment; filename="elec-orders-2026.csv"',
        'content-type': 'text/csv;charset=utf-8',
      },
      config,
      data: new Blob(['OrderNumber,Status\nEO-1,Confirmed'], { type: 'text/csv' }),
    });

    const exported = await electronicMediaOrderService.exportCsv({ companyId: 'KCPL', sortBy: 'orderDate', sortDir: 'desc' });
    assert.equal(exported.filename, 'elec-orders-2026.csv');
    assert.equal(lastDownload.download, 'elec-orders-2026.csv');
    assert.deepEqual(revokedUrls, ['blob:test-export-url']);

    // Simulate JSON ProblemDetails wrapped in a Blob on HTTP 400
    apiClient.raw.defaults.adapter = async (config) => {
      const error = new Error('Request failed with status code 400');
      error.isAxiosError = true;
      error.config = config;
      error.response = {
        status: 400,
        headers: { 'content-type': 'application/problem+json' },
        data: new Blob([JSON.stringify({ detail: 'Invalid date range for export.' })], {
          type: 'application/problem+json',
        }),
      };
      throw error;
    };

    await assert.rejects(
      () => electronicMediaOrderService.exportCsv({ companyId: 'KCPL' }),
      (err) => {
        assert.match(err.message, /Invalid date range for export/i);
        return true;
      }
    );
  });

  it('routes create/update/confirm/duplicate/cancel/delete to exact HTTP methods & headers', async () => {
    const calls = [];
    apiClient.raw.defaults.adapter = async (config) => {
      calls.push(config);
      if (config.method === 'delete') {
        return { status: 204, statusText: 'No Content', headers: {}, config, data: '' };
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { id: 'EO-99', orderNumber: 'BHM-26-27-E-0099', status: 'Draft' },
      };
    };

    await electronicMediaOrderService.getNextOrderNumber({ companyId: 'KCPL', branchId: 'BHM' });
    await electronicMediaOrderService.saveDraft({ companyId: 'KCPL', entries: [] }, null);
    await electronicMediaOrderService.saveDraft({ companyId: 'KCPL', rowVersion: 'v1', entries: [] }, 'EO-99');
    await electronicMediaOrderService.confirmOrder({ companyId: 'KCPL', entries: [] }, null);
    await electronicMediaOrderService.confirmOrder({ companyId: 'KCPL', rowVersion: 'v2', entries: [] }, 'EO-99');
    await electronicMediaOrderService.getById('EO-99', 'KCPL');
    await electronicMediaOrderService.getReleaseDependencies('EO-99');
    await electronicMediaOrderService.duplicateOrder('EO-99', { companyId: 'KCPL', branchId: 'BHM' });
    await electronicMediaOrderService.cancelOrder('EO-99', 'Client cancelled campaign');
    await electronicMediaOrderService.deleteDraft('EO-99');

    assert.equal(calls[0].method, 'get');
    assert.equal(calls[0].url, '/orders/electronic-media/next-number');

    assert.equal(calls[1].method, 'post');
    assert.equal(calls[1].url, '/orders/electronic-media');

    assert.equal(calls[2].method, 'put');
    assert.equal(calls[2].url, '/orders/electronic-media/EO-99');
    assert.equal(calls[2].headers['If-Match'], 'v1');

    assert.equal(calls[3].method, 'post');
    assert.equal(calls[3].url, '/orders/electronic-media');
    assert.ok(calls[3].headers['Idempotency-Key']);

    assert.equal(calls[4].method, 'put');
    assert.equal(calls[4].url, '/orders/electronic-media/EO-99/confirm');
    assert.equal(calls[4].headers['If-Match'], 'v2');
    assert.ok(calls[4].headers['Idempotency-Key']);

    assert.equal(calls[5].method, 'get');
    assert.equal(calls[5].url, '/orders/electronic-media/EO-99');

    assert.equal(calls[6].method, 'get');
    assert.equal(calls[6].url, '/orders/electronic-media/EO-99/release-dependencies');

    assert.equal(calls[7].method, 'post');
    assert.equal(calls[7].url, '/orders/electronic-media/EO-99/duplicate');

    assert.equal(calls[8].method, 'post');
    assert.equal(calls[8].url, '/orders/electronic-media/EO-99/cancel');
    assert.equal(JSON.parse(calls[8].data).reason, 'Client cancelled campaign');

    assert.equal(calls[9].method, 'delete');
    assert.equal(calls[9].url, '/orders/electronic-media/EO-99');
  });

  it('never falls back to mock data when backend returns 404, 409, or 500', async () => {
    for (const status of [404, 409, 500]) {
      apiClient.raw.defaults.adapter = async (config) => {
        const error = new Error(`HTTP ${status}`);
        error.isAxiosError = true;
        error.config = config;
        error.response = {
          status,
          headers: { 'content-type': 'application/json' },
          data: { title: `Server error ${status}`, detail: `Backend returned ${status}` },
        };
        throw error;
      };

      await assert.rejects(
        () => electronicMediaOrderService.getById('MISSING-ID', 'KCPL'),
        (err) => {
          assert.equal(Number(err.status), status);
          return true;
        }
      );
    }
  });
});
