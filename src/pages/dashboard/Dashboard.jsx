import { useEffect, useState } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import {
  BillingCollectionsChart,
  Button,
  DashboardFilters,
  DashboardHeader,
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
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import './Dashboard.css';

const SKELETON_KEYS = [1, 2, 3, 4, 5, 6, 7, 8];

export function Dashboard() {
  const { user } = useAuth();
  const { selectedCompany, selectedFY, activeBranch, activeBranchName } = useCompany();

  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState(selectedFY?.startDate || '2026-04-01');
  const [customEnd, setCustomEnd] = useState(selectedFY?.endDate || '2027-03-31');

  const [data, setData] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const customError =
    datePreset !== 'custom'
      ? ''
      : !customStart || !customEnd
        ? 'Please select both From Date and To Date.'
        : customStart > customEnd
          ? 'From Date cannot be later than To Date.'
          : '';

  const companyId = selectedCompany?.id || '';
  const fyId = selectedFY?.id || '';
  const requestKey = `${companyId}|${activeBranch}|${fyId}|${datePreset}|${customStart}|${customEnd}|${refreshTick}`;
  const loading = !customError && !error && loadedKey !== requestKey;

  useEffect(() => {
    if (customError) return undefined;
    let active = true;

    dashboardService
      .getDashboardData({
        companyId,
        branchId: activeBranch,
        financialYearId: fyId,
        fy: selectedFY,
        datePreset,
        customStart,
        customEnd,
      })
      .then((result) => {
        if (!active) return;
        setError('');
        setData(result);
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load dashboard telemetry.');
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [
    companyId,
    activeBranch,
    fyId,
    selectedFY,
    datePreset,
    customStart,
    customEnd,
    customError,
    requestKey,
  ]);

  const handleRefresh = () => {
    setError('');
    setRefreshTick((t) => t + 1);
  };

  return (
    <div className="screen-dashboard">
      <DashboardHeader
        userName={user?.fullName || user?.username || 'Administrator'}
        company={selectedCompany}
        lastUpdated={data?.lastUpdated}
        loading={loading}
        onRefresh={handleRefresh}
      />

      <DashboardFilters
        datePreset={datePreset}
        customStart={customStart}
        customEnd={customEnd}
        customError={customError}
        activeBranch={activeBranchName || activeBranch || 'No Active Branch'}
        selectedFY={selectedFY}
        onPresetChange={setDatePreset}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
      />

      {error && (
        <div className="screen-dashboard__error-banner" role="alert">
          <div className="screen-dashboard__error-left">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" icon={RotateCw} onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      )}

      {/* Row 1 & 2: 8 KPI Cards (4 per row on desktop) */}
      <section className="screen-dashboard__kpis" aria-label="Key Performance Indicators">
        {loading && !data
          ? SKELETON_KEYS.map((k) => <KPICard key={k} loading />)
          : (data?.kpis || []).map((kpi) => (
              <KPICard key={kpi.id} kpi={kpi} loading={loading} />
            ))}
      </section>

      {/* Row 3: Billing vs Collections + Media Distribution */}
      <section className="screen-dashboard__charts-grid">
        <BillingCollectionsChart
          data={data?.billingVsCollections || []}
          loading={loading}
        />
        <MediaDistributionChart
          distribution={data?.mediaDistribution}
          loading={loading}
        />
      </section>

      {/* Row 4: Outstanding Aging + Publisher Expenses */}
      <section className="screen-dashboard__charts-grid">
        <OutstandingAgingChart
          aging={data?.outstandingAging}
          loading={loading}
        />
        <PublisherExpensesChart
          expenses={data?.publisherExpenses}
          loading={loading}
        />
      </section>

      {/* Row 5: Quick Actions */}
      <QuickActions />

      {/* Row 6: Full-Width Financial Tables */}
      <RecentReleaseOrders
        orders={data?.recentReleaseOrders || []}
        loading={loading}
      />

      <RecentClientBills
        bills={data?.recentClientBills || []}
        loading={loading}
      />

      {/* Row 7: Upcoming Schedule & Operational Pending Tasks */}
      <section className="screen-dashboard__charts-grid">
        <UpcomingMediaSchedule
          schedule={data?.upcomingSchedule || []}
          loading={loading}
        />
        <PendingTasks
          tasks={data?.pendingTasks || []}
          loading={loading}
        />
      </section>
    </div>
  );
}

export default Dashboard;
