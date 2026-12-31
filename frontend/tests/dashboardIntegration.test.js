import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiBaseUrl } from '../src/api/apiConfig.js';
import { API_ENDPOINTS } from '../src/api/apiEndpoints.js';
import { normalizeApiError } from '../src/api/apiErrorHandler.js';
import { normalizeHttpResponse } from '../src/api/apiResponseHandler.js';
import { dashboardAdapter } from '../src/adapters/dashboardAdapter.js';
import apiClient from '../src/api/apiClient.js';
import { dashboardService } from '../src/services/dashboardService.js';

describe('Dashboard API Integration & Contract Verification', () => {
  it('normalizes base URLs cleanly without missing or duplicate /api/v1 segments', () => {
    assert.equal(
      normalizeApiBaseUrl('https://sisters-msgstr-thickness-man.trycloudflare.com'),
      'https://sisters-msgstr-thickness-man.trycloudflare.com/api/v1'
    );
    assert.equal(
      normalizeApiBaseUrl('https://sisters-msgstr-thickness-man.trycloudflare.com/api/v1/'),
      'https://sisters-msgstr-thickness-man.trycloudflare.com/api/v1'
    );
    assert.equal(
      normalizeApiBaseUrl('https://sisters-msgstr-thickness-man.trycloudflare.com/api/v1/api/v1'),
      'https://sisters-msgstr-thickness-man.trycloudflare.com/api/v1'
    );
    assert.equal(normalizeApiBaseUrl(''), 'http://localhost:5000/api/v1');
  });

  it('registers all 11 Dashboard GET endpoints centrally', () => {
    assert.deepEqual(API_ENDPOINTS.dashboard, {
      overview: '/dashboard/overview',
      kpis: '/dashboard/kpis',
      billingVsCollections: '/dashboard/billing-vs-collections',
      mediaDistribution: '/dashboard/media-distribution',
      outstandingAging: '/dashboard/outstanding-aging',
      publisherExpenses: '/dashboard/publisher-expenses',
      recentReleaseOrders: '/dashboard/recent-release-orders',
      recentClientBills: '/dashboard/recent-client-bills',
      upcomingSchedule: '/dashboard/upcoming-schedule',
      pendingTasks: '/dashboard/pending-tasks',
      filters: '/dashboard/filters',
    });
  });

  it('builds strictly supported query params and strips ALL/empty/unused custom dates', () => {
    assert.deepEqual(
      dashboardAdapter.toDashboardQueryParams({
        companyId: 'KCPL',
        branchId: 'ALL',
        financialYearId: '2026-2027',
        datePreset: 'this_fy',
        customStart: '2026-04-01',
        customEnd: '2026-05-01',
        unsupportedExtra: 'ignored',
      }),
      {
        companyId: 'KCPL',
        financialYearId: '2026-2027',
        datePreset: 'this_fy',
      }
    );

    assert.deepEqual(
      dashboardAdapter.toDashboardQueryParams({
        companyId: 'KCPL',
        branchId: 'BR-1',
        financialYearId: '2026-2027',
        datePreset: 'custom',
        customStart: '2026-05-01',
        customEnd: '2026-05-31',
      }),
      {
        companyId: 'KCPL',
        branchId: 'BR-1',
        financialYearId: '2026-2027',
        datePreset: 'custom',
        customStart: '2026-05-01',
        customEnd: '2026-05-31',
      }
    );
  });

  it('maps all 11 backend DTO contracts safely including omitted nulls, zero, negative, and empty payloads', () => {
    const kpis = dashboardAdapter.fromKpisDto([
      {
        id: 'total-client-billing',
        title: 'Total Client Billing',
        value: 250000.5,
        isCurrency: true,
        // changePct intentionally omitted (JsonIgnoreCondition.WhenWritingNull)
        description: '4 invoices',
        statusTone: 'info',
        icon: 'Receipt',
        to: '/billing/client-bills',
      },
      {
        id: 'net-delta',
        title: 'Collections',
        value: -100,
        isCurrency: true,
        changePct: -12.5,
      },
    ]);
    assert.equal(kpis[0].changePct, null);
    assert.equal(kpis[0].value, 250000.5);
    assert.equal(kpis[1].value, -100);
    assert.equal(kpis[1].changePct, -12.5);

    const bvc = dashboardAdapter.fromBillingVsCollectionsDto({
      range: { preset: 'this_fy', startDate: '2026-04-01', endDate: '2027-03-31', spanDays: 365 },
      totalBilling: 500000,
      totalCollections: 320000,
      series: [{ period: 'Apr', billing: 500000, collections: 320000 }],
    });
    assert.equal(bvc.totalBilling, 500000);
    assert.equal(bvc.series[0].period, 'Apr');

    const media = dashboardAdapter.fromMediaDistributionDto({
      total: 1000,
      items: [{ name: 'Outdoor', value: 1000, percentage: 100 }],
    });
    assert.equal(media.items[0].name, 'Outdoor');
    assert.ok(media.items[0].color);

    const aging = dashboardAdapter.fromOutstandingAgingDto({
      totalOutstanding: 0,
      cutoffDate: '2027-03-31',
      buckets: [],
    });
    assert.equal(aging.totalOutstanding, 0);
    assert.deepEqual(aging.buckets, []);

    const pub = dashboardAdapter.fromPublisherExpensesDto({
      printTotal: 100,
      electronicTotal: 50,
      combinedTotal: 150,
      series: [],
    });
    assert.equal(pub.combinedTotal, 150);

    const ros = dashboardAdapter.fromRecentReleaseOrdersDto([
      {
        id: 'RO-1',
        roNumber: 'KCPL/RO/001',
        transactionDate: '2026-05-10',
        clientName: 'Acme',
        mediaType: 'Print',
        amount: 45000,
        status: 'Pending',
      },
    ]);
    assert.equal(ros[0].telecastTime, null);
    assert.equal(ros[0].id, 'RO-1');

    const bills = dashboardAdapter.fromRecentClientBillsDto([]);
    assert.deepEqual(bills, []);

    const sched = dashboardAdapter.fromUpcomingScheduleDto([
      { id: 'RO-2', roNumber: 'RO/2', clientName: 'Beta', mediaType: 'Electronic', scheduleDate: '2026-12-30' },
    ]);
    assert.equal(sched[0].telecastTime, null);

    const tasks = dashboardAdapter.fromPendingTasksDto([
      { id: 't1', label: 'Awaiting', count: 3, tone: 'warning', to: '/test', rule: 'Pending' },
    ]);
    assert.equal(tasks[0].count, 3);

    const filters = dashboardAdapter.fromFiltersDto({
      companies: [{ id: 'KCPL', code: 'KCPL', name: 'Kalyani', shortName: 'KCPL', initials: 'KC' }],
      branches: [{ id: 'BR-1', companyId: 'KCPL', code: 'HO', name: 'Head Office' }],
      financialYears: [{ id: '2026-2027', label: 'FY 2026-27', startDate: '2026-04-01', endDate: '2027-03-31' }],
      dateRangePresets: [{ value: 'this_fy', label: 'This Financial Year' }],
    });
    assert.equal(filters.companies[0].defaultBranch, null);
    assert.equal(filters.dateRangePresets[0].value, 'this_fy');

    assert.throws(() => dashboardAdapter.fromKpisDto({ invalid: true }), /expected an array/i);
    assert.throws(() => dashboardAdapter.fromMediaDistributionDto([]), /expected an object/i);
  });

  it('rejects Cloudflare/proxy HTML responses and normalizes HTTP 530 tunnel errors', () => {
    assert.throws(
      () =>
        normalizeHttpResponse({
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
          data: '<!DOCTYPE html><html><body>Tunnel error</body></html>',
        }),
      /unexpected HTML response/i
    );

    const err530 = normalizeApiError({
      response: {
        status: 530,
        headers: { 'content-type': 'text/html' },
        data: '<html>Cloudflare Tunnel Error 1033</html>',
      },
    });
    assert.equal(err530.status, 530);
    assert.equal(err530.code, 'CLOUDFLARE_TUNNEL_UNAVAILABLE');
    assert.match(err530.message, /tunnel/i);
  });

  it('calls all 11 real endpoints with AbortSignal and never falls back to mock data on failure', async () => {
    const calls = [];
    const originalAdapter = apiClient.raw.defaults.adapter;

    const fakeResponses = {
      '/dashboard/overview': { range: { preset: 'this_fy' }, lastUpdated: '2026-12-28T10:00:00Z', kpis: [] },
      '/dashboard/kpis': [],
      '/dashboard/billing-vs-collections': { totalBilling: 0, totalCollections: 0, series: [] },
      '/dashboard/media-distribution': { total: 0, items: [] },
      '/dashboard/outstanding-aging': { totalOutstanding: 0, cutoffDate: '2027-03-31', buckets: [] },
      '/dashboard/publisher-expenses': { printTotal: 0, electronicTotal: 0, combinedTotal: 0, series: [] },
      '/dashboard/recent-release-orders': [],
      '/dashboard/recent-client-bills': [],
      '/dashboard/upcoming-schedule': [],
      '/dashboard/pending-tasks': [],
      '/dashboard/filters': { companies: [], branches: [], financialYears: [], dateRangePresets: [] },
    };

    try {
      apiClient.raw.defaults.adapter = async (config) => {
        calls.push({ url: config.url, params: config.params, hasSignal: Boolean(config.signal) });
        if (config.url === '/dashboard/pending-tasks' && config.params?.companyId === 'FAIL_TEST') {
          const err = new Error('Server Error');
          err.config = config;
          err.response = { status: 500, data: { detail: 'Database unavailable' } };
          throw err;
        }
        return {
          status: 200,
          data: fakeResponses[config.url],
          headers: { 'content-type': 'application/json' },
          config,
        };
      };

      const ac = new AbortController();
      const base = { companyId: 'KCPL', branchId: 'BR-1', financialYearId: '2026-2027', datePreset: 'this_fy' };

      await Promise.all([
        dashboardService.getOverview(base, { signal: ac.signal }),
        dashboardService.getKpis(base, { signal: ac.signal }),
        dashboardService.getBillingVsCollections(base, { signal: ac.signal }),
        dashboardService.getMediaDistribution(base, { signal: ac.signal }),
        dashboardService.getOutstandingAging(base, { signal: ac.signal }),
        dashboardService.getPublisherExpenses(base, { signal: ac.signal }),
        dashboardService.getRecentReleaseOrders({ ...base, mediaType: 'Print', limit: 8 }, { signal: ac.signal }),
        dashboardService.getRecentClientBills({ ...base, limit: 5 }, { signal: ac.signal }),
        dashboardService.getUpcomingSchedule({ ...base, mediaType: 'Electronic', limit: 6 }, { signal: ac.signal }),
        dashboardService.getPendingTasks(base, { signal: ac.signal }),
        dashboardService.getFilters('KCPL', { signal: ac.signal }),
      ]);

      assert.equal(calls.length, 11);
      assert.ok(calls.every((c) => c.hasSignal));
      assert.equal(calls.find((c) => c.url === '/dashboard/recent-release-orders').params.mediaType, 'Print');
      assert.equal(calls.find((c) => c.url === '/dashboard/upcoming-schedule').params.mediaType, 'Electronic');
      assert.equal(calls.find((c) => c.url === '/dashboard/filters').params.companyId, 'KCPL');

      await assert.rejects(
        () => dashboardService.getPendingTasks({ companyId: 'FAIL_TEST' }),
        (err) => err.status === 500 && /Database unavailable/i.test(err.message)
      );
    } finally {
      apiClient.raw.defaults.adapter = originalAdapter;
    }
  });
});
