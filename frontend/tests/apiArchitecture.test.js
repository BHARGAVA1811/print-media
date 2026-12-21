import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { API_CONFIG, isMockApiMode, isTrustedApiUrl } from '../src/api/apiConfig.js';
import { API_ENDPOINTS, buildQueryParams } from '../src/api/apiEndpoints.js';
import { normalizeApiError } from '../src/api/apiErrorHandler.js';
import {
  buildPaginatedResponse,
  normalizeHttpResponse,
  unwrapServicePayload,
} from '../src/api/apiResponseHandler.js';
import {
  attachInterceptors,
  setInMemoryAccessToken,
} from '../src/api/apiInterceptors.js';
import { createIdempotencyKey, withConcurrencyConfig, withIdempotencyConfig } from '../src/api/apiClient.js';
import { dataProvider } from '../src/providers/dataProvider.js';
import { ensureStorageSchemaMeta } from '../src/storage/storageMigration.js';
import { STORAGE_KEYS } from '../src/storage/storageKeys.js';
import { toApiDateOnly } from '../src/utils/dateUtils.js';
import { buildPaginationMeta, paginateArray } from '../src/utils/paginationUtils.js';
import { buildStandardListQuery } from '../src/utils/queryUtils.js';
import { apiCache } from '../src/utils/apiCache.js';
import { getRolePermissionSet } from '../src/services/permissionService.js';
import { validateUploadFile } from '../src/services/fileService.js';
import { clientAdapter } from '../src/adapters/clientAdapter.js';
import { orderAdapter } from '../src/adapters/orderAdapter.js';
import { invoiceAdapter } from '../src/adapters/invoiceAdapter.js';
import { voucherAdapter } from '../src/adapters/voucherAdapter.js';
import { recoveryAdapter } from '../src/adapters/recoveryAdapter.js';
import { payrollAdapter } from '../src/adapters/payrollAdapter.js';

describe('Phase 13 Backend API Integration & Architecture Standardization', () => {
  it('defaults safely to mock mode and verifies trusted API origin guards', () => {
    assert.equal(API_CONFIG.mode, 'mock');
    assert.equal(isMockApiMode(), true);
    assert.equal(API_CONFIG.baseURL, 'http://localhost:5000/api/v1');

    assert.equal(isTrustedApiUrl('/billing/client-bills'), true);
    assert.equal(isTrustedApiUrl('http://localhost:5000/api/v1/orders'), true);
    assert.equal(isTrustedApiUrl('https://evil.example.com/steal-token'), false);
    assert.equal(isTrustedApiUrl('//evil.example.com/protocol-relative'), false);
  });

  it('normalizes 200, 204 empty, and ASP.NET Core PagedResult responses', () => {
    const empty204 = normalizeHttpResponse({ status: 204, data: '' });
    assert.equal(empty204.success, true);
    assert.equal(empty204.data, null);

    const paged = normalizeHttpResponse({
      status: 200,
      data: { items: [{ id: 'CB-1' }, { id: 'CB-2' }], page: 2, pageSize: 25, totalCount: 54 },
    });
    assert.equal(paged.success, true);
    assert.equal(paged.data.length, 2);
    assert.equal(paged.pagination.totalRecords, 54);
    assert.equal(paged.pagination.totalPages, 3);
    assert.deepEqual(unwrapServicePayload(paged), [{ id: 'CB-1' }, { id: 'CB-2' }]);

    const sliced = paginateArray([1, 2, 3, 4, 5], { page: 2, pageSize: 2 });
    assert.deepEqual(sliced.items, [3, 4]);
    assert.equal(sliced.pagination.hasNext, true);
    assert.equal(sliced.pagination.hasPrevious, true);
    assert.equal(buildPaginationMeta({ totalCount: 100, pageSize: 25 }).totalPages, 4);
  });

  it('normalizes ProblemDetails validation, 401/403/404/409/500, timeout and AbortController cancellation', () => {
    const canceled = normalizeApiError({ name: 'CanceledError', code: 'ERR_CANCELED' });
    assert.equal(canceled.isCanceled, true);
    assert.equal(canceled.code, 'REQUEST_CANCELLED');

    const timeout = normalizeApiError({ code: 'ECONNABORTED', message: 'timeout of 30000ms exceeded' });
    assert.equal(timeout.isTimeout, true);
    assert.equal(timeout.status, 408);

    const netErr = normalizeApiError({ isAxiosError: true, code: 'ERR_NETWORK' });
    assert.equal(netErr.code, 'NETWORK_ERROR');

    const validationErr = normalizeApiError({
      response: {
        status: 422,
        data: {
          title: 'Validation Error',
          detail: 'GSTIN state mismatch.',
          traceId: 'trace-123',
          errors: {
            ClientGstin: ['Invalid state prefix.'],
            NetAmount: ['Must exceed zero.'],
          },
        },
      },
    });
    assert.equal(validationErr.status, 422);
    assert.equal(validationErr.message, 'GSTIN state mismatch.');
    assert.equal(validationErr.traceId, 'trace-123');
    assert.deepEqual(validationErr.errors.clientGstin, ['Invalid state prefix.']);
    assert.deepEqual(validationErr.errors.netAmount, ['Must exceed zero.']);

    const conflictErr = normalizeApiError({ response: { status: 409, data: {} } });
    assert.equal(conflictErr.isConflict, true);
    assert.equal(conflictErr.code, 'CONFLICT');

    const forbiddenErr = normalizeApiError({ response: { status: 403, data: {} } });
    assert.equal(forbiddenErr.code, 'FORBIDDEN');

    const notFoundErr = normalizeApiError({ response: { status: 404, data: {} } });
    assert.equal(notFoundErr.code, 'NOT_FOUND');

    const serverErr = normalizeApiError({ response: { status: 500, data: {} } });
    assert.equal(serverErr.code, 'SERVER_ERROR');
  });

  it('attaches context/token only on trusted origins, strips FormData content-type, and never replays unsafe POST after 401', async () => {
    setInMemoryAccessToken('test-jwt-123');
    let expiredFired = 0;
    let refreshCalls = 0;
    let adapterCalls = 0;

    const client = axios.create({
      baseURL: 'http://localhost:5000/api/v1',
      headers: { 'Content-Type': 'application/json' },
      adapter: async (config) => {
        adapterCalls += 1;
        // Untrusted third-party origin check
        if (String(config.url).includes('untrusted.org')) {
          assert.equal(config.headers.Authorization, undefined);
          return { status: 200, data: { ok: true }, config, headers: {} };
        }
        // FormData check: default application/json MUST be stripped
        if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
          assert.notEqual(config.headers['Content-Type'], 'application/json');
          return { status: 200, data: { uploaded: true }, config, headers: {} };
        }
        // Unsafe POST 401 test
        if (config.method === 'post') {
          const err = new Error('Unauthorized');
          err.config = config;
          err.response = { status: 401, data: { detail: 'Session expired' } };
          throw err;
        }
        // Idempotent GET 401 -> single refresh retry
        if (config.method === 'get' && !config._retried) {
          const err = new Error('Unauthorized');
          err.config = config;
          err.response = { status: 401, data: {} };
          throw err;
        }
        return { status: 200, data: { ok: true, auth: config.headers.Authorization }, config, headers: {} };
      },
    });

    let shouldFailRefresh = false;
    attachInterceptors(client, {
      getContextHeaders: () => ({ companyId: 'CMP-1', branchId: 'Bhopal', financialYearId: '2026-2027' }),
      refreshFn: async () => {
        refreshCalls += 1;
        if (shouldFailRefresh) {
          throw new Error('Refresh expired');
        }
        return 'refreshed-jwt-456';
      },
      onSessionExpired: () => {
        expiredFired += 1;
      },
    });

    // 1. Untrusted origin must NOT carry token
    await client.get('https://untrusted.org/public-feed');

    // 2. Multipart FormData drops Content-Type: application/json
    if (typeof FormData !== 'undefined') {
      const fd = new FormData();
      fd.append('file', 'dummy');
      await client.post('/upload', fd);
    }

    // 3. Safe GET refreshes token once and retries cleanly
    const getRes = await client.get('/billing/client-bills');
    assert.equal(getRes.data.auth, 'Bearer refreshed-jwt-456');
    assert.equal(refreshCalls, 1);

    // 4. Unsafe POST returning 401 NEVER replays financial mutation automatically
    const callsBeforePost = adapterCalls;
    await assert.rejects(
      () => client.post('/billing/client-bills/finalize', { clientId: 'CL-1' }),
      (err) => err.isUnauthorized === true && err.status === 401 && /verify state before saving again/i.test(err.message)
    );
    assert.equal(adapterCalls, callsBeforePost + 1);

    // 5. Failed refresh triggers single session expiration callback
    shouldFailRefresh = true;
    await assert.rejects(
      () => client.get('/billing/client-bills'),
      (err) => err.isUnauthorized === true && err.status === 401
    );
    assert.equal(expiredFired, 1);
    setInMemoryAccessToken('');
  });

  it('enforces idempotency, concurrency headers, strict API error non-fallback, and upload validation', async () => {
    const idempCfg = withIdempotencyConfig({}, 'cb');
    assert.ok(idempCfg.headers['Idempotency-Key'].startsWith('cb-'));
    assert.notEqual(createIdempotencyKey('tx'), createIdempotencyKey('tx'));

    const etagCfg = withConcurrencyConfig({}, 'W/"v5"');
    assert.equal(etagCfg.headers['If-Match'], 'W/"v5"');

    // Mock mode must NOT fall back if forced into api mode failure
    let mockCalled = false;
    await assert.rejects(
      () =>
        dataProvider.dispatch({
          mode: 'api',
          mockHandler: () => {
            mockCalled = true;
            return { fallback: true };
          },
          httpHandler: async () => {
            throw { response: { status: 503, data: { detail: 'Backend offline' } } };
          },
        }),
      (err) => err.status === 503 && err.code === 'SERVICE_UNAVAILABLE'
    );
    assert.equal(mockCalled, false);

    assert.throws(() => validateUploadFile({ name: 'hack.exe', size: 100, type: 'application/x-msdownload' }));
    assert.throws(() => validateUploadFile({ name: 'huge.pdf', size: 25 * 1024 * 1024, type: 'application/pdf' }));
    assert.equal(
      validateUploadFile({ name: 'invoice.pdf', size: 1024, type: 'application/pdf' }).valid,
      true
    );
  });

  it('preserves YYYY-MM-DD calendar dates, historical DTO financials, context-scoped cache, and non-destructive storage migration', () => {
    // Date-only formatting preserves exact calendar date cleanly
    assert.equal(toApiDateOnly('2026-11-30T18:30:00.000Z'), '2026-11-30');
    assert.equal(toApiDateOnly('30/11/2026'), '2026-11-30');
    assert.equal(toApiDateOnly(new Date(2026, 10, 30, 0, 15, 0)), '2026-11-30');

    // Query parameter cleaning omits empty/All values
    const q = buildStandardListQuery({
      search: ' Times ',
      status: 'All',
      fromDate: '01/04/2026',
      page: 2,
      pageSize: 50,
    });
    assert.deepEqual(buildQueryParams(q), {
      search: 'Times',
      fromDate: '2026-04-01',
      page: 2,
      pageSize: 50,
    });

    // DTO adapters preserve saved financials & concurrency tokens verbatim
    const mappedClient = clientAdapter.fromDto({
      clientId: 'CL-10',
      clientName: 'Apex Auto',
      gstin: '23aaaca1234a1z5',
      creditDays: 45,
      rowVersion: 'RV-1',
    });
    assert.equal(mappedClient.id, 'CL-10');
    assert.equal(mappedClient.creditDays, 45);
    assert.equal(mappedClient.rowVersion, 'RV-1');

    const mappedOrder = orderAdapter.toRequest({
      id: 'OR-1',
      orderDate: '2026-05-12',
      grossAmount: 100000,
      discountAmount: 15000,
      taxAmount: 4250,
      netAmount: 89250,
      rowVersion: 'RV-2',
    });
    assert.equal(mappedOrder.orderDate, '2026-05-12');
    assert.equal(mappedOrder.netAmount, 89250);
    assert.equal(mappedOrder.rowVersion, 'RV-2');

    const mappedBill = invoiceAdapter.fromClientBillDto({
      id: 'CB-9',
      billNumber: 'BHM/CB/26-27/0009',
      billDate: '2026-06-01',
      taxableValue: 50000,
      cgstAmount: 1250,
      sgstAmount: 1250,
      netAmount: 52500,
      balanceAmount: 20000,
    });
    assert.equal(mappedBill.netAmount, 52500);
    assert.equal(mappedBill.balanceAmount, 20000);

    const mappedVoucher = voucherAdapter.toRequest({
      voucherType: 'JournalVoucher',
      voucherDate: '2026-07-15',
      narration: 'Adjustment',
      lines: [{ accountId: 'ACC-1', drCr: 'dr', amount: 2500 }],
    });
    assert.equal(mappedVoucher.lines[0].drCr, 'DR');
    assert.equal(recoveryAdapter.fromReceiptDto({ receivedAmount: 12000 }).receivedAmount, 12000);
    assert.equal(payrollAdapter.fromEmployeeDto({ basicSalary: 32000 }).basicSalary, 32000);

    // Context-scoped apiCache isolation & prefix invalidation
    apiCache.clearAll();
    apiCache.set('orders:list', [{ id: 'A' }], 60000, { companyId: 'C1', branchId: 'B1', fyId: '26-27' });
    apiCache.set('orders:list', [{ id: 'B' }], 60000, { companyId: 'C2', branchId: 'B1', fyId: '26-27' });
    assert.deepEqual(
      apiCache.get('orders:list', 60000, { companyId: 'C1', branchId: 'B1', fyId: '26-27' }),
      [{ id: 'A' }]
    );
    assert.deepEqual(
      apiCache.get('orders:list', 60000, { companyId: 'C2', branchId: 'B1', fyId: '26-27' }),
      [{ id: 'B' }]
    );
    apiCache.invalidateByPrefix('orders:');
    assert.equal(apiCache.get('orders:list', 60000, { companyId: 'C1', branchId: 'B1', fyId: '26-27' }), null);

    // Non-destructive storage schema migration preserves existing collections
    const store = new Map([
      [STORAGE_KEYS.MOCK_DB, { companies: [{ id: 'C1' }], clientBills: [{ id: 'CB-KEEP' }] }],
    ]);
    const fakeStorage = {
      get: (k, d) => (store.has(k) ? store.get(k) : d),
      set: (k, v) => store.set(k, v),
    };
    const migRes = ensureStorageSchemaMeta(fakeStorage);
    assert.equal(migRes.migrated, true);
    assert.equal(migRes.valid, true);
    assert.deepEqual(store.get(STORAGE_KEYS.MOCK_DB).clientBills, [{ id: 'CB-KEEP' }]);

    // Permission checks & endpoint sanity
    assert.equal(getRolePermissionSet({ role: 'Admin' }).post, true);
    assert.equal(getRolePermissionSet({ role: 'Viewer' }).create, false);
    assert.equal(API_ENDPOINTS.clientBills.finalize('CB-1'), '/client-bills/CB-1/finalize');
    assert.equal(buildPaginatedResponse([1, 2], { page: 1, pageSize: 10, totalRecords: 2 }).pagination.totalRecords, 2);
  });
});
