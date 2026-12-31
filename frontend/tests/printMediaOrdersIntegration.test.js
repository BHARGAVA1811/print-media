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
      return 'blob:test-print-export-url';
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
const { calculatePrintEntry } = await import('../src/utils/orderCalculationUtils.js');
const { dataProvider } = await import('../src/providers/dataProvider.js');
const apiClientModule = await import('../src/services/apiClient.js');
const apiClient = apiClientModule.default;
const { printMediaOrderService } = await import('../src/services/printMediaOrderService.js');
const { printReleaseOrderService } = await import('../src/services/printReleaseOrderService.js');

describe('Print Media Orders API Integration (13 endpoints)', () => {
  const originalDispatch = dataProvider.dispatch.bind(dataProvider);
  const originalAdapter = apiClient.raw.defaults.adapter;

  beforeEach(() => {
    lastDownload = null;
    revokedUrls = [];
    dataProvider.dispatch = (opts) => originalDispatch({ ...opts, mode: 'api' });
  });

  afterEach(() => {
    dataProvider.dispatch = originalDispatch;
    apiClient.raw.defaults.adapter = originalAdapter;
  });

  it('registers all 13 Print Media Orders endpoints centrally without duplicate /api/v1 segments', () => {
    assert.equal(API_ENDPOINTS.orders.printEligibleForRelease, '/orders/print-media/eligible-for-release');
    assert.equal(API_ENDPOINTS.orders.print, '/orders/print-media');
    assert.equal(API_ENDPOINTS.orders.printSummary, '/orders/print-media/summary');
    assert.equal(API_ENDPOINTS.orders.printExport, '/orders/print-media/export');
    assert.equal(API_ENDPOINTS.orders.printNextNumber, '/orders/print-media/next-number');
    assert.equal(API_ENDPOINTS.orders.printById('PO-1'), '/orders/print-media/PO-1');
    assert.equal(API_ENDPOINTS.orders.printConfirm('PO-1'), '/orders/print-media/PO-1/confirm');
    assert.equal(API_ENDPOINTS.orders.printReleaseDependencies('PO-1'), '/orders/print-media/PO-1/release-dependencies');
    assert.equal(API_ENDPOINTS.orders.duplicatePrint('PO-1'), '/orders/print-media/PO-1/duplicate');
    assert.equal(API_ENDPOINTS.orders.cancelPrint('PO-1'), '/orders/print-media/PO-1/cancel');
  });

  it('maps EligiblePrintOrderDto, PrintOrderDetailDto (publisherColumnCm casing), and SavePrintOrderRequestDto accurately', () => {
    const eligible = orderAdapter.fromEligiblePrintOrderDto({
      id: 'PO-10',
      orderNumber: 'BHM-26-27-P-0010',
      orderDate: '2026-12-10T00:00:00Z',
      clientId: 'CLI-1',
      clientName: 'Acme Print Buyer',
      caption: 'Festive Ad',
      scheme: '2+1',
      request: 'Front Page',
      totalEntries: 3,
      releasedCount: 1,
      availableCount: 2,
      releasedEntryIds: ['E-1'],
      entries: [
        {
          id: 'E-2',
          publishDate: '2026-12-20T00:00:00Z',
          width: 4,
          height: 10,
          clientRate: 250,
          extraPercentage: 10,
          designCharges: 500,
          clientValue: 11500,
          publisherColumnCm: 40,
          publisherRate: 200,
          supplierValue: 8000,
        },
      ],
    });
    assert.equal(eligible.availableCount, 2);
    assert.equal(eligible.entries[0].publishDate, '2026-12-20');
    assert.equal(eligible.entries[0].publisherColumnCM, 40);
    assert.equal(eligible.entries[0].publisherValue, 8000);

    const mapped = orderAdapter.fromDto({
      id: 'PO-11',
      orderNumber: 'BHM-26-27-P-0011',
      orderDate: '2026-12-11T00:00:00Z',
      totalClientValue: 11500,
      totalSupplierValue: 8000,
      estimatedMargin: 3500,
      entryCount: 1,
      hasReleaseOrders: true,
      rowVersion: 'rv-1',
      entries: [
        {
          id: 'E-1',
          publishDate: '2026-12-21T00:00:00Z',
          publisherColumnCm: 40,
          supplierValue: 8000,
        },
      ],
    });
    assert.equal(mapped.entries[0].publisherColumnCM, 40);
    assert.equal(mapped.entries[0].publisherValue, 8000);

    const calc = calculatePrintEntry({
      width: 4,
      height: 10,
      clientRate: 250,
      extraPercentage: 10,
      designCharges: 500,
      publisherColumnCM: 40,
      publisherRate: 200,
    });
    assert.equal(calc.totalColumnCM, 40);
    assert.equal(calc.baseValue, 10000);
    assert.equal(calc.extraAmount, 1000);
    assert.equal(calc.clientValue, 11500);
    assert.equal(calc.publisherValue, 8000);
    assert.equal(calc.estimatedGrossMargin, 3500);

    const req = orderAdapter.toRequest({
      mediaCategory: 'Print',
      companyId: 'KCPL',
      branchId: 'BHM',
      publicationId: 'PUB-1',
      orderDate: '2026-12-12',
      entries: [
        {
          id: 'E-1',
          publishDate: '2026-12-25',
          width: '4',
          height: '10',
          clientRate: '250',
          publisherColumnCM: '40',
          publisherRate: '200',
        },
      ],
    });
    assert.equal(req.entries[0].width, 4);
    assert.equal(req.entries[0].height, 10);
    assert.equal(req.entries[0].publisherColumnCM, 40);
    assert.equal(req.entries[0].publisherRate, 200);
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
            id: 'PO-ELIG-1',
            orderNumber: 'BHM-26-27-P-0005',
            availableCount: 3,
            entries: [],
          },
        ],
      };
    };

    const result = await printMediaOrderService.getEligibleForRelease({
      companyId: 'KCPL',
      branchId: 'BHM',
      financialYearId: '2026-2027',
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'get');
    assert.equal(calls[0].url, '/orders/print-media/eligible-for-release');
    assert.equal(calls[0].params.eligibleForRelease, undefined);
    assert.equal(result[0].id, 'PO-ELIG-1');
    assert.equal(result[0].availableCount, 3);

    const viaRo = await printReleaseOrderService.getEligiblePrintOrders({
      companyId: 'KCPL',
      financialYearId: '2026-2027',
    });
    assert.equal(viaRo[0].orderNumber, 'BHM-26-27-P-0005');
  });

  it('passes exact pagination, filter, and server sortBy/sortDir params to listPaged and getSummary', async () => {
    const calls = [];
    apiClient.raw.defaults.adapter = async (config) => {
      calls.push(config);
      if (config.url === '/orders/print-media/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { total: 8, drafts: 2, confirmed: 6, totalBookingValue: 120000 },
        };
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          items: [{ id: 'PO-1', orderNumber: 'BHM-26-27-P-0001', totalClientValue: 25000, status: 'Confirmed' }],
          totalCount: 8,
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
      publicationId: 'PUB-1',
      status: 'Confirmed',
      sortBy: 'totalClientValue',
      sortDir: 'desc',
      page: 2,
      pageSize: 10,
    };

    const [paged, summary] = await Promise.all([
      printMediaOrderService.listPaged(filters),
      printMediaOrderService.getSummary(filters),
    ]);

    assert.equal(calls[0].url, '/orders/print-media');
    assert.equal(calls[0].params.page, 2);
    assert.equal(calls[0].params.publicationId, 'PUB-1');
    assert.equal(calls[0].params.sortBy, 'totalClientValue');
    assert.equal(calls[0].params.sortDir, 'desc');
    assert.equal(paged.summary, null);
    assert.equal(paged.totalCount, 8);

    assert.equal(calls[1].url, '/orders/print-media/summary');
    assert.equal(calls[1].params.publicationId, 'PUB-1');
    assert.equal(summary.totalBookingValue, 120000);
  });

  it('exportCsv parses Content-Disposition filename, revokes object URL, and decodes JSON blob errors', async () => {
    apiClient.raw.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: {
        'content-disposition': 'attachment; filename="print-orders-2026.csv"',
        'content-type': 'text/csv;charset=utf-8',
      },
      config,
      data: new Blob(['OrderNumber,Status\nPO-1,Confirmed'], { type: 'text/csv' }),
    });

    const exported = await printMediaOrderService.exportCsv({ companyId: 'KCPL', sortBy: 'orderDate', sortDir: 'desc' });
    assert.equal(exported.filename, 'print-orders-2026.csv');
    assert.equal(lastDownload.download, 'print-orders-2026.csv');
    assert.deepEqual(revokedUrls, ['blob:test-print-export-url']);

    apiClient.raw.defaults.adapter = async (config) => {
      const error = new Error('Request failed with status code 400');
      error.isAxiosError = true;
      error.config = config;
      error.response = {
        status: 400,
        headers: { 'content-type': 'application/problem+json' },
        data: new Blob([JSON.stringify({ detail: 'Invalid print export date range.' })], {
          type: 'application/problem+json',
        }),
      };
      throw error;
    };

    await assert.rejects(
      () => printMediaOrderService.exportCsv({ companyId: 'KCPL' }),
      (err) => {
        assert.match(err.message, /Invalid print export date range/i);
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
        data: { id: 'PO-99', orderNumber: 'BHM-26-27-P-0099', status: 'Draft' },
      };
    };

    await printMediaOrderService.getNextOrderNumber({ companyId: 'KCPL', branchId: 'BHM' });
    await printMediaOrderService.saveDraft({ companyId: 'KCPL', entries: [] }, null);
    await printMediaOrderService.saveDraft({ companyId: 'KCPL', rowVersion: 'v1', entries: [] }, 'PO-99');
    await printMediaOrderService.confirmOrder({ companyId: 'KCPL', entries: [] }, null);
    await printMediaOrderService.confirmOrder({ companyId: 'KCPL', rowVersion: 'v2', entries: [] }, 'PO-99');
    await printMediaOrderService.getById('PO-99', 'KCPL');
    await printMediaOrderService.getReleaseDependencies('PO-99');
    await printMediaOrderService.duplicateOrder('PO-99', { companyId: 'KCPL', branchId: 'BHM' });
    await printMediaOrderService.cancelOrder('PO-99', 'Client cancelled ad');
    await printMediaOrderService.deleteDraft('PO-99');

    assert.equal(calls[0].method, 'get');
    assert.equal(calls[0].url, '/orders/print-media/next-number');
    assert.equal(calls[1].method, 'post');
    assert.equal(calls[1].url, '/orders/print-media');
    assert.equal(calls[2].method, 'put');
    assert.equal(calls[2].url, '/orders/print-media/PO-99');
    assert.equal(calls[2].headers['If-Match'], 'v1');
    assert.equal(calls[3].method, 'post');
    assert.equal(calls[3].url, '/orders/print-media');
    assert.ok(calls[3].headers['Idempotency-Key']);
    assert.equal(calls[4].method, 'put');
    assert.equal(calls[4].url, '/orders/print-media/PO-99/confirm');
    assert.equal(calls[4].headers['If-Match'], 'v2');
    assert.ok(calls[4].headers['Idempotency-Key']);
    assert.equal(calls[5].method, 'get');
    assert.equal(calls[5].url, '/orders/print-media/PO-99');
    assert.equal(calls[6].method, 'get');
    assert.equal(calls[6].url, '/orders/print-media/PO-99/release-dependencies');
    assert.equal(calls[7].method, 'post');
    assert.equal(calls[7].url, '/orders/print-media/PO-99/duplicate');
    assert.equal(calls[8].method, 'post');
    assert.equal(calls[8].url, '/orders/print-media/PO-99/cancel');
    assert.equal(JSON.parse(calls[8].data).reason, 'Client cancelled ad');
    assert.equal(calls[9].method, 'delete');
    assert.equal(calls[9].url, '/orders/print-media/PO-99');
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
        () => printMediaOrderService.getById('MISSING-ID', 'KCPL'),
        (err) => {
          assert.equal(Number(err.status), status);
          return true;
        }
      );
    }
  });
});
