import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, RotateCw } from 'lucide-react';
import {
  BillingCollectionsChart,
  Button,
  DashboardFilters,
  DashboardHeader,
  EmptyState,
  KPICard,
  MediaDistributionChart,
  OutstandingAgingChart,
  PendingTasks,
  PublisherExpensesChart,
  QuickActions,
  RecentClientBills,
  RecentReleaseOrders,
  UpcomingMediaSchedule,
} from '../../components';
import DashboardErrorState from '../../components/DashboardErrorState';
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import './Dashboard.css';

const SKELETON_KEYS = [1, 2, 3, 4, 5, 6, 7, 8];

function createSectionState(initialData = null) {
  return {
    data: initialData,
    loading: false,
    error: '',
  };
}

function getErrorMessage(err, fallback) {
  if (!err) return fallback;
  return err.message || fallback;
}

export function Dashboard() {
  const { user } = useAuth();
  const {
    selectedCompany,
    selectedFY,
    financialYears: contextFinancialYears,
    activeBranch,
    activeBranchId,
    activeBranchName,
  } = useCompany();

  const workspaceCompanyId = selectedCompany?.id || '';
  const workspaceBranchId = activeBranchId || activeBranch || '';
  const workspaceFyId = selectedFY?.id || '';

  const [companyId, setCompanyId] = useState(workspaceCompanyId);
  const [branchId, setBranchId] = useState(workspaceBranchId);
  const [financialYearId, setFinancialYearId] = useState(workspaceFyId);
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState(selectedFY?.startDate || '');
  const [customEnd, setCustomEnd] = useState(selectedFY?.endDate || '');
  const [roMediaType, setRoMediaType] = useState('All');
  const [scheduleMediaType, setScheduleMediaType] = useState('All');
  const [refreshTick, setRefreshTick] = useState(0);
  const [filtersRetryTick, setFiltersRetryTick] = useState(0);

  // Sync local filter scope whenever global CompanyContext changes
  useEffect(() => {
    setCompanyId(workspaceCompanyId);
    setBranchId(workspaceBranchId);
    setFinancialYearId(workspaceFyId);
    if (selectedFY?.startDate && selectedFY?.endDate) {
      setCustomStart(selectedFY.startDate);
      setCustomEnd(selectedFY.endDate);
    }
  }, [workspaceCompanyId, workspaceBranchId, workspaceFyId, selectedFY?.startDate, selectedFY?.endDate]);

  // 11. Filters state
  const [filtersState, setFiltersState] = useState(() => createSectionState(null));

  // 1–10. Independent section states
  const [overviewState, setOverviewState] = useState(() => createSectionState(null));
  const [kpisState, setKpisState] = useState(() => createSectionState(null));
  const [billingState, setBillingState] = useState(() => createSectionState(null));
  const [mediaDistState, setMediaDistState] = useState(() => createSectionState(null));
  const [agingState, setAgingState] = useState(() => createSectionState(null));
  const [expensesState, setExpensesState] = useState(() => createSectionState(null));
  const [recentRosState, setRecentRosState] = useState(() => createSectionState(null));
  const [recentBillsState, setRecentBillsState] = useState(() => createSectionState(null));
  const [scheduleState, setScheduleState] = useState(() => createSectionState(null));
  const [tasksState, setTasksState] = useState(() => createSectionState(null));

  const mainAbortRef = useRef(null);
  const roAbortRef = useRef(null);
  const scheduleAbortRef = useRef(null);
  const sectionAbortsRef = useRef({});
  const roTabMountedRef = useRef(false);
  const scheduleTabMountedRef = useRef(false);

  const customError =
    datePreset !== 'custom'
      ? ''
      : !customStart || !customEnd
        ? 'Please select both From Date and To Date.'
        : customStart > customEnd
          ? 'From Date cannot be later than To Date.'
          : '';

  const baseFilters = useMemo(
    () => ({
      companyId,
      branchId,
      financialYearId,
      datePreset,
      customStart,
      customEnd,
    }),
    [companyId, branchId, financialYearId, datePreset, customStart, customEnd]
  );

  // Ref to read latest branchId inside filters effect without refetching filters on branch changes
  const branchIdRef = useRef(branchId);
  useEffect(() => {
    branchIdRef.current = branchId;
  }, [branchId]);

  // Ref to read latest media tab values inside the main fetch without causing tab switches to re-fetch all 10 endpoints
  const roMediaTypeRef = useRef(roMediaType);
  const scheduleMediaTypeRef = useRef(scheduleMediaType);
  useEffect(() => {
    roMediaTypeRef.current = roMediaType;
  }, [roMediaType]);
  useEffect(() => {
    scheduleMediaTypeRef.current = scheduleMediaType;
  }, [scheduleMediaType]);

  // Helper to run a single section fetch with abort & stale protection
  const runSectionFetch = useCallback((key, setState, fetcher, fallbackMsg) => {
    sectionAbortsRef.current[key]?.abort();
    const controller = new AbortController();
    sectionAbortsRef.current[key] = controller;

    setState((prev) => ({ ...prev, loading: true, error: '' }));

    return fetcher(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setState({ data: result, loading: false, error: '' });
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.isCanceled) return;
        setState({ data: null, loading: false, error: getErrorMessage(err, fallbackMsg) });
      });
  }, []);

  // Fetch Endpoint 11: GET /api/v1/dashboard/filters
  useEffect(() => {
    const controller = new AbortController();
    setFiltersState((prev) => ({ ...prev, loading: true, error: '' }));

    dashboardService
      .getFilters(companyId, { signal: controller.signal })
      .then((options) => {
        if (controller.signal.aborted) return;
        setFiltersState({ data: options, loading: false, error: '' });

        // If selected branchId no longer belongs to returned branches, reset to ALL
        const currentBranch = branchIdRef.current;
        if (
          currentBranch &&
          currentBranch.toUpperCase() !== 'ALL' &&
          Array.isArray(options?.branches) &&
          options.branches.length > 0 &&
          !options.branches.some((b) => b.id === currentBranch)
        ) {
          setBranchId('ALL');
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.isCanceled) return;
        setFiltersState({
          data: null,
          loading: false,
          error: getErrorMessage(err, 'Unable to load dashboard filter options.'),
        });
      });

    return () => {
      controller.abort();
    };
  }, [companyId, filtersRetryTick, refreshTick]);

  // Fetch Endpoints 1–10 concurrently with independent error handling
  useEffect(() => {
    if (customError) return undefined;

    mainAbortRef.current?.abort();
    const controller = new AbortController();
    mainAbortRef.current = controller;
    const { signal } = controller;

    setOverviewState((prev) => ({ ...prev, loading: true, error: '' }));
    setKpisState((prev) => ({ ...prev, loading: true, error: '' }));
    setBillingState((prev) => ({ ...prev, loading: true, error: '' }));
    setMediaDistState((prev) => ({ ...prev, loading: true, error: '' }));
    setAgingState((prev) => ({ ...prev, loading: true, error: '' }));
    setExpensesState((prev) => ({ ...prev, loading: true, error: '' }));
    setRecentRosState((prev) => ({ ...prev, loading: true, error: '' }));
    setRecentBillsState((prev) => ({ ...prev, loading: true, error: '' }));
    setScheduleState((prev) => ({ ...prev, loading: true, error: '' }));
    setTasksState((prev) => ({ ...prev, loading: true, error: '' }));

    const handleSection = (promise, setState, fallbackMsg) =>
      promise
        .then((result) => {
          if (signal.aborted) return;
          setState({ data: result, loading: false, error: '' });
        })
        .catch((err) => {
          if (signal.aborted || err?.isCanceled) return;
          setState({ data: null, loading: false, error: getErrorMessage(err, fallbackMsg) });
        });

    Promise.allSettled([
      handleSection(
        dashboardService.getOverview(baseFilters, { signal }),
        setOverviewState,
        'Unable to load dashboard overview.'
      ),
      handleSection(
        dashboardService.getKpis(baseFilters, { signal }),
        setKpisState,
        'Unable to load KPI metrics.'
      ),
      handleSection(
        dashboardService.getBillingVsCollections(baseFilters, { signal }),
        setBillingState,
        'Unable to load billing vs collections data.'
      ),
      handleSection(
        dashboardService.getMediaDistribution(baseFilters, { signal }),
        setMediaDistState,
        'Unable to load media distribution.'
      ),
      handleSection(
        dashboardService.getOutstandingAging(baseFilters, { signal }),
        setAgingState,
        'Unable to load outstanding receivables aging.'
      ),
      handleSection(
        dashboardService.getPublisherExpenses(baseFilters, { signal }),
        setExpensesState,
        'Unable to load publisher expenses.'
      ),
      handleSection(
        dashboardService.getRecentReleaseOrders(
          { ...baseFilters, mediaType: roMediaTypeRef.current, limit: 8 },
          { signal }
        ),
        setRecentRosState,
        'Unable to load recent release orders.'
      ),
      handleSection(
        dashboardService.getRecentClientBills({ ...baseFilters, limit: 5 }, { signal }),
        setRecentBillsState,
        'Unable to load recent client bills.'
      ),
      handleSection(
        dashboardService.getUpcomingSchedule(
          { ...baseFilters, mediaType: scheduleMediaTypeRef.current, limit: 6 },
          { signal }
        ),
        setScheduleState,
        'Unable to load upcoming media schedule.'
      ),
      handleSection(
        dashboardService.getPendingTasks(baseFilters, { signal }),
        setTasksState,
        'Unable to load pending tasks.'
      ),
    ]);

    return () => {
      controller.abort();
    };
  }, [baseFilters, customError, refreshTick]);

  // Refetch ONLY Recent Release Orders when mediaType tab changes
  useEffect(() => {
    if (!roTabMountedRef.current) {
      roTabMountedRef.current = true;
      return undefined;
    }
    if (customError) return undefined;

    roAbortRef.current?.abort();
    const controller = new AbortController();
    roAbortRef.current = controller;

    setRecentRosState((prev) => ({ ...prev, loading: true, error: '' }));
    dashboardService
      .getRecentReleaseOrders(
        { ...baseFilters, mediaType: roMediaType, limit: 8 },
        { signal: controller.signal }
      )
      .then((rows) => {
        if (controller.signal.aborted) return;
        setRecentRosState({ data: rows, loading: false, error: '' });
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.isCanceled) return;
        setRecentRosState({
          data: null,
          loading: false,
          error: getErrorMessage(err, 'Unable to load recent release orders.'),
        });
      });

    return () => {
      controller.abort();
    };
  }, [roMediaType, baseFilters, customError]);

  // Refetch ONLY Upcoming Schedule when mediaType tab changes
  useEffect(() => {
    if (!scheduleTabMountedRef.current) {
      scheduleTabMountedRef.current = true;
      return undefined;
    }
    if (customError) return undefined;

    scheduleAbortRef.current?.abort();
    const controller = new AbortController();
    scheduleAbortRef.current = controller;

    setScheduleState((prev) => ({ ...prev, loading: true, error: '' }));
    dashboardService
      .getUpcomingSchedule(
        { ...baseFilters, mediaType: scheduleMediaType, limit: 6 },
        { signal: controller.signal }
      )
      .then((rows) => {
        if (controller.signal.aborted) return;
        setScheduleState({ data: rows, loading: false, error: '' });
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.isCanceled) return;
        setScheduleState({
          data: null,
          loading: false,
          error: getErrorMessage(err, 'Unable to load upcoming media schedule.'),
        });
      });

    return () => {
      controller.abort();
    };
  }, [scheduleMediaType, baseFilters, customError]);

  // Cancel any per-section retry requests on unmount
  useEffect(() => {
    const aborts = sectionAbortsRef.current;
    return () => {
      Object.values(aborts).forEach((c) => c?.abort());
    };
  }, []);

  // Refresh dashboard when global app context changes
  useEffect(() => {
    const onContextChanged = () => setRefreshTick((t) => t + 1);
    window.addEventListener('app-context-changed', onContextChanged);
    return () => window.removeEventListener('app-context-changed', onContextChanged);
  }, []);

  const handleRefresh = () => {
    setRefreshTick((t) => t + 1);
  };

  const handleCompanyChange = (nextCompanyId) => {
    setCompanyId(nextCompanyId);
    setBranchId('ALL');
  };

  const handleFinancialYearChange = (nextFyId) => {
    setFinancialYearId(nextFyId);
    const fyPool =
      Array.isArray(filtersState.data?.financialYears) && filtersState.data.financialYears.length > 0
        ? filtersState.data.financialYears
        : contextFinancialYears;
    const matchedFy = (Array.isArray(fyPool) ? fyPool : []).find((f) => f.id === nextFyId);
    if (matchedFy?.startDate && matchedFy?.endDate) {
      setCustomStart(matchedFy.startDate);
      setCustomEnd(matchedFy.endDate);
    }
  };

  const handleResetFilters = () => {
    setCompanyId(workspaceCompanyId);
    setBranchId(workspaceBranchId);
    setFinancialYearId(workspaceFyId);
    setDatePreset('this_fy');
    setCustomStart(selectedFY?.startDate || '');
    setCustomEnd(selectedFY?.endDate || '');
    setRoMediaType('All');
    setScheduleMediaType('All');
  };

  const canReset =
    companyId !== workspaceCompanyId ||
    branchId !== workspaceBranchId ||
    financialYearId !== workspaceFyId ||
    datePreset !== 'this_fy' ||
    roMediaType !== 'All' ||
    scheduleMediaType !== 'All';

  const anyLoading =
    filtersState.loading ||
    overviewState.loading ||
    kpisState.loading ||
    billingState.loading ||
    mediaDistState.loading ||
    agingState.loading ||
    expensesState.loading ||
    recentRosState.loading ||
    recentBillsState.loading ||
    scheduleState.loading ||
    tasksState.loading;

  const sectionErrors = [
    overviewState.error,
    kpisState.error,
    billingState.error,
    mediaDistState.error,
    agingState.error,
    expensesState.error,
    recentRosState.error,
    recentBillsState.error,
    scheduleState.error,
    tasksState.error,
  ];
  const failedCount = sectionErrors.filter(Boolean).length;
  const allFailed = failedCount === sectionErrors.length;
  const bannerError = allFailed
    ? kpisState.error || overviewState.error || 'Unable to reach the dashboard API.'
    : failedCount > 0
      ? `${failedCount} dashboard section(s) failed to load. Showing available data from the remaining endpoints.`
      : '';

  const activeCompanyObj = useMemo(() => {
    const companies = filtersState.data?.companies;
    if (companyId && Array.isArray(companies)) {
      const match = companies.find((c) => c.id === companyId);
      if (match) return match;
    }
    return selectedCompany;
  }, [companyId, filtersState.data, selectedCompany]);

  const kpiItems = Array.isArray(kpisState.data) ? kpisState.data : [];

  return (
    <div className="screen-dashboard">
      <DashboardHeader
        userName={user?.fullName || user?.username || 'Administrator'}
        company={activeCompanyObj}
        range={overviewState.data?.range || billingState.data?.range || null}
        lastUpdated={overviewState.data?.lastUpdated || ''}
        loading={anyLoading}
        onRefresh={handleRefresh}
      />

      <DashboardFilters
        companyId={companyId}
        branchId={branchId}
        financialYearId={financialYearId}
        datePreset={datePreset}
        customStart={customStart}
        customEnd={customEnd}
        customError={customError}
        activeBranch={activeBranchName || activeBranch || 'All Branches'}
        selectedFY={selectedFY}
        fallbackFinancialYears={contextFinancialYears}
        filterOptions={filtersState.data}
        filtersLoading={filtersState.loading}
        filtersError={filtersState.error}
        canReset={canReset}
        onCompanyChange={handleCompanyChange}
        onBranchChange={setBranchId}
        onFinancialYearChange={handleFinancialYearChange}
        onPresetChange={setDatePreset}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        onReset={handleResetFilters}
        onRetryFilters={() => setFiltersRetryTick((t) => t + 1)}
      />

      {bannerError && (
        <div className="screen-dashboard__error-banner" role="alert">
          <div className="screen-dashboard__error-left">
            <AlertTriangle size={18} />
            <span>{bannerError}</span>
          </div>
          <Button variant="outline" size="sm" icon={RotateCw} onClick={handleRefresh}>
            Retry All
          </Button>
        </div>
      )}

      {/* Row 1 & 2: KPI Cards (4 per row on desktop) */}
      <section className="screen-dashboard__kpis" aria-label="Key Performance Indicators">
        {kpisState.loading ? (
          SKELETON_KEYS.map((k) => <KPICard key={k} loading />)
        ) : kpisState.error ? (
          <div className="screen-dashboard__kpis-full">
            <DashboardErrorState
              title="Unable to load KPI metrics"
              message={kpisState.error}
              onRetry={() =>
                runSectionFetch(
                  'kpis',
                  setKpisState,
                  (signal) => dashboardService.getKpis(baseFilters, { signal }),
                  'Unable to load KPI metrics.'
                )
              }
            />
          </div>
        ) : kpiItems.length === 0 ? (
          <div className="screen-dashboard__kpis-full">
            <EmptyState
              icon={BarChart3}
              title="No KPI metrics available"
              description="No key performance indicators were returned for the selected filters."
            />
          </div>
        ) : (
          kpiItems.map((kpi) => <KPICard key={kpi.id} kpi={kpi} />)
        )}
      </section>

      {/* Row 3: Billing vs Collections + Media Distribution */}
      <section className="screen-dashboard__charts-grid">
        <BillingCollectionsChart
          data={billingState.data?.series || []}
          totalBilling={billingState.data?.totalBilling ?? null}
          totalCollections={billingState.data?.totalCollections ?? null}
          loading={billingState.loading}
          error={billingState.error}
          onRetry={() =>
            runSectionFetch(
              'billing',
              setBillingState,
              (signal) => dashboardService.getBillingVsCollections(baseFilters, { signal }),
              'Unable to load billing vs collections data.'
            )
          }
        />
        <MediaDistributionChart
          distribution={mediaDistState.data}
          loading={mediaDistState.loading}
          error={mediaDistState.error}
          onRetry={() =>
            runSectionFetch(
              'mediaDist',
              setMediaDistState,
              (signal) => dashboardService.getMediaDistribution(baseFilters, { signal }),
              'Unable to load media distribution.'
            )
          }
        />
      </section>

      {/* Row 4: Outstanding Aging + Publisher Expenses */}
      <section className="screen-dashboard__charts-grid">
        <OutstandingAgingChart
          aging={agingState.data}
          loading={agingState.loading}
          error={agingState.error}
          onRetry={() =>
            runSectionFetch(
              'aging',
              setAgingState,
              (signal) => dashboardService.getOutstandingAging(baseFilters, { signal }),
              'Unable to load outstanding receivables aging.'
            )
          }
        />
        <PublisherExpensesChart
          expenses={expensesState.data}
          loading={expensesState.loading}
          error={expensesState.error}
          onRetry={() =>
            runSectionFetch(
              'expenses',
              setExpensesState,
              (signal) => dashboardService.getPublisherExpenses(baseFilters, { signal }),
              'Unable to load publisher expenses.'
            )
          }
        />
      </section>

      {/* Row 5: Quick Actions */}
      <QuickActions />

      {/* Row 6: Full-Width Financial Tables */}
      <RecentReleaseOrders
        orders={recentRosState.data || []}
        mediaFilter={roMediaType}
        onMediaFilterChange={setRoMediaType}
        loading={recentRosState.loading}
        error={recentRosState.error}
        onRetry={() =>
          runSectionFetch(
            'recentRos',
            setRecentRosState,
            (signal) =>
              dashboardService.getRecentReleaseOrders(
                { ...baseFilters, mediaType: roMediaType, limit: 8 },
                { signal }
              ),
            'Unable to load recent release orders.'
          )
        }
      />

      <RecentClientBills
        bills={recentBillsState.data || []}
        loading={recentBillsState.loading}
        error={recentBillsState.error}
        onRetry={() =>
          runSectionFetch(
            'recentBills',
            setRecentBillsState,
            (signal) =>
              dashboardService.getRecentClientBills({ ...baseFilters, limit: 5 }, { signal }),
            'Unable to load recent client bills.'
          )
        }
      />

      {/* Row 7: Upcoming Schedule & Operational Pending Tasks */}
      <section className="screen-dashboard__charts-grid">
        <UpcomingMediaSchedule
          schedule={scheduleState.data || []}
          activeTab={scheduleMediaType}
          onTabChange={setScheduleMediaType}
          loading={scheduleState.loading}
          error={scheduleState.error}
          onRetry={() =>
            runSectionFetch(
              'schedule',
              setScheduleState,
              (signal) =>
                dashboardService.getUpcomingSchedule(
                  { ...baseFilters, mediaType: scheduleMediaType, limit: 6 },
                  { signal }
                ),
              'Unable to load upcoming media schedule.'
            )
          }
        />
        <PendingTasks
          tasks={tasksState.data || []}
          loading={tasksState.loading}
          error={tasksState.error}
          onRetry={() =>
            runSectionFetch(
              'tasks',
              setTasksState,
              (signal) => dashboardService.getPendingTasks(baseFilters, { signal }),
              'Unable to load pending tasks.'
            )
          }
        />
      </section>
    </div>
  );
}

export default Dashboard;
