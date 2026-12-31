import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/esmResolveHook.mjs', import.meta.url);

const memoryStorage = new Map();
const listeners = new Map();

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
  addEventListener(type, fn) {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
  },
  removeEventListener(type, fn) {
    const arr = listeners.get(type) || [];
    listeners.set(type, arr.filter((x) => x !== fn));
  },
  dispatchEvent(evt) {
    const arr = listeners.get(evt?.type) || [];
    for (const fn of arr) fn(evt);
  },
};

globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

const { API_ENDPOINTS } = await import('../src/api/apiEndpoints.js');
const { setInMemoryAccessToken } = await import('../src/api/apiInterceptors.js');
const apiClientModule = await import('../src/services/apiClient.js');
const apiClient = apiClientModule.default;
const { financialYearService } = await import('../src/services/financialYearService.js');
const { companyService } = await import('../src/services/companyService.js');
const { companyAdapter } = await import('../src/adapters/companyAdapter.js');
const {
  deriveFinancialYearShortCode,
  formatFinancialYearDropdownOption,
  getDefaultDateForFinancialYearRecord,
  getFinancialYearStatus,
  getRegisteredFinancialYears,
  isDateWithinFinancialYearRecord,
  normalizeFinancialYear,
  resolveDefaultFinancialYear,
  resolveFinancialYearIdFromDate,
} = await import('../src/models/financialYearModel.js');
const { isDateWithinFinancialYear, getDefaultOrderDateForFY } = await import(
  '../src/utils/orderCalculationUtils.js'
);

const SAMPLE_BACKEND_YEARS = [
  {
    id: '2024-2025',
    code: '24-25',
    yearRange: '2024–2025',
    label: '01 Apr 2024 – 31 Mar 2025',
    shortLabel: 'FY 2024–25',
    startDate: '2024-04-01',
    endDate: '2025-03-31',
    isActive: false,
    isClosed: true,
    isDefault: false,
  },
  {
    id: '2025-2026',
    code: '25-26',
    yearRange: '2025–2026',
    label: '01 Apr 2025 – 31 Mar 2026',
    shortLabel: 'FY 2025–26',
    startDate: '2025-04-01',
    endDate: '2026-03-31',
    isActive: true,
    isClosed: false,
    isDefault: false,
  },
  {
    id: '2028-2029',
    code: '28-29',
    yearRange: '2028–2029',
    label: '01 Jul 2028 – 30 Jun 2029',
    shortLabel: 'FY 2028–29',
    startDate: '2028-07-01',
    endDate: '2029-06-30',
    isActive: true,
    isClosed: false,
    isDefault: true,
  },
];

describe('Financial Years API Integration (GET /api/v1/financial-years)', () => {
  const originalAdapter = apiClient.raw.defaults.adapter;

  beforeEach(() => {
    memoryStorage.clear();
    financialYearService.clearCache();
    setInMemoryAccessToken('test-jwt-token');
  });

  afterEach(() => {
    apiClient.raw.defaults.adapter = originalAdapter;
    financialYearService.clearCache();
    setInMemoryAccessToken('');
  });

  it('registers /financial-years centrally without duplicate /api/v1 segments', () => {
    assert.equal(API_ENDPOINTS.context.financialYears, '/financial-years');
  });

  it('normalizes FinancialYearDto including isActive, isClosed, isDefault, and nullable fields', () => {
    const normalized = normalizeFinancialYear({
      id: '2028-2029',
      code: '28-29',
      yearRange: null,
      label: null,
      shortLabel: null,
      startDate: '2028-07-01',
      endDate: '2029-06-30',
      isActive: true,
      isClosed: false,
      isDefault: true,
    });
    assert.equal(normalized.id, '2028-2029');
    assert.equal(normalized.code, '28-29');
    assert.equal(normalized.yearRange, '2028–2029');
    assert.equal(normalized.label, '2028–2029');
    assert.equal(normalized.shortLabel, 'FY 2028-2029');
    assert.equal(normalized.isActive, true);
    assert.equal(normalized.isClosed, false);
    assert.equal(normalized.isDefault, true);
    assert.equal(getFinancialYearStatus(normalized), 'Current');

    const closed = normalizeFinancialYear(SAMPLE_BACKEND_YEARS[0]);
    assert.equal(closed.isActive, false);
    assert.equal(closed.isClosed, true);
    assert.equal(getFinancialYearStatus(closed), 'Closed');

    const viaAdapter = companyAdapter.fromFinancialYearDto(SAMPLE_BACKEND_YEARS[0]);
    assert.equal(viaAdapter.isActive, false);
    assert.equal(viaAdapter.isClosed, true);

    const compDto = companyAdapter.fromCompanyDto({ id: 'C1', code: 'C1', name: 'Test Co' });
    assert.equal(compDto.defaultFinancialYearId, '');
  });

  it('selects default FY using backend isDefault and handles non-April-March ranges', () => {
    const def = resolveDefaultFinancialYear(SAMPLE_BACKEND_YEARS);
    assert.equal(def?.id, '2028-2029');

    assert.equal(isDateWithinFinancialYearRecord('2028-08-15', def), true);
    assert.equal(isDateWithinFinancialYearRecord('2028-05-01', def), false);
    assert.equal(isDateWithinFinancialYearRecord('2029-06-30', def), true);
    assert.equal(getDefaultDateForFinancialYearRecord(def), '2028-07-01');
    assert.equal(deriveFinancialYearShortCode(def), '28-29');
    assert.equal(
      resolveFinancialYearIdFromDate('2028-11-10', SAMPLE_BACKEND_YEARS, ''),
      '2028-2029'
    );

    const optCurrent = formatFinancialYearDropdownOption(SAMPLE_BACKEND_YEARS[2]);
    assert.match(optCurrent.meta, /Current/);
    const optClosed = formatFinancialYearDropdownOption(SAMPLE_BACKEND_YEARS[0]);
    assert.match(optClosed.meta, /Closed/);
  });

  it('fetches via centralized apiClient, attaches auth header, deduplicates concurrent calls, and caches', async () => {
    let callCount = 0;
    let seenUrl = '';
    let seenAuth = '';

    apiClient.raw.defaults.adapter = async (config) => {
      callCount += 1;
      seenUrl = config.url;
      seenAuth = config.headers?.Authorization || config.headers?.get?.('Authorization') || '';
      await new Promise((r) => setTimeout(r, 20));
      return {
        data: SAMPLE_BACKEND_YEARS,
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        config,
      };
    };

    const [a, b, c] = await Promise.all([
      financialYearService.getFinancialYears(),
      companyService.getFinancialYears(),
      financialYearService.getFinancialYears(),
    ]);

    assert.equal(callCount, 1);
    assert.equal(seenUrl, '/financial-years');
    assert.equal(seenAuth, 'Bearer test-jwt-token');
    assert.equal(a.length, 3);
    assert.deepEqual(a, b);
    assert.deepEqual(b, c);
    assert.equal(getRegisteredFinancialYears().length, 3);

    // Works with orderCalculationUtils after real backend registration (no mock data!)
    assert.equal(isDateWithinFinancialYear('2028-08-15', '2028-2029'), true);
    assert.equal(isDateWithinFinancialYear('2028-05-01', '2028-2029'), false);
    assert.equal(getDefaultOrderDateForFY('2028-2029'), '2028-07-01');

    // Cached call should not hit network again
    await financialYearService.getFinancialYears();
    assert.equal(callCount, 1);

    // forceRefresh bypasses cache
    await financialYearService.getFinancialYears({ forceRefresh: true });
    assert.equal(callCount, 2);

    // auth-session-expired clears cache cleanly
    globalThis.window.dispatchEvent(new globalThis.CustomEvent('auth-session-expired'));
    assert.equal(getRegisteredFinancialYears().length, 0);
    await financialYearService.getFinancialYears();
    assert.equal(callCount, 3);
  });

  it('handles empty responses and rejects cleanly on 401/403/500/network errors without mock fallbacks', async () => {
    apiClient.raw.defaults.adapter = async (config) => ({
      data: [],
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      config,
    });

    const empty = await financialYearService.getFinancialYears({ forceRefresh: true });
    assert.deepEqual(empty, []);
    assert.equal(resolveDefaultFinancialYear(empty), null);

    for (const status of [401, 403, 500]) {
      apiClient.raw.defaults.adapter = async (config) => {
        const err = new Error(`HTTP ${status}`);
        err.isAxiosError = true;
        err.config = config;
        err.response = {
          status,
          data: { status, title: `Error ${status}`, detail: `Server returned ${status}` },
          headers: { 'content-type': 'application/problem+json' },
        };
        throw err;
      };

      await assert.rejects(
        () => financialYearService.getFinancialYears({ forceRefresh: true }),
        (err) => err.status === status
      );
      assert.deepEqual(financialYearService.getCachedFinancialYears(), []);
    }

    // Network failure
    apiClient.raw.defaults.adapter = async (config) => {
      const err = new Error('Network Error');
      err.isAxiosError = true;
      err.code = 'ERR_NETWORK';
      err.config = config;
      throw err;
    };

    await assert.rejects(
      () => financialYearService.getFinancialYears({ forceRefresh: true }),
      (err) => err.code === 'NETWORK_ERROR'
    );
  });
});
