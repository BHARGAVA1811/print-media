import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Clock,
  FileSpreadsheet,
  History,
  IndianRupee,
  MessageSquarePlus,
  Receipt,
  RotateCw,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AgeingDistributionChart,
  BranchOutstandingChart,
  Breadcrumbs,
  Button,
  Card,
  CollectionFollowUpForm,
  CollectionTrendChart,
  EmptyState,
  RecoverySummaryCards,
} from '../../../components';
import { recoveryService } from '../../../services/recoveryService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './RecoveryDashboard.css';

function TopClientsTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="screen-rec-dash__tooltip">
      <strong>{item.clientName}</strong>
      <div className="tabular-nums">Outstanding: {formatCurrencyINR(item.outstandingAmount)}</div>
      <div className="tabular-nums">Overdue: {formatCurrencyINR(item.overdueAmount)}</div>
    </div>
  );
}

export function RecoveryDashboard() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [asOnDate, setAsOnDate] = useState(() => getLocalTodayISO());
  const [branchOverride, setBranchOverride] = useState(null);
  const branchId = branchOverride ?? (activeBranch || 'ALL');
  const [refreshTick, setRefreshTick] = useState(0);

  const [data, setData] = useState(null);
  const [clientsLookup, setClientsLookup] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [followUpModal, setFollowUpModal] = useState({ open: false, clientId: '', invoiceIds: [] });

  const requestKey = `${companyId}|${branchId}|${financialYearId}|${asOnDate}|${refreshTick}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      recoveryService.getRecoveryDashboardSummary({
        companyId,
        branchId,
        financialYearId,
        asOnDate,
      }),
      recoveryService.getReferenceLookups(companyId),
    ])
      .then(([summary, lookups]) => {
        if (!active) return;
        setData(summary);
        setClientsLookup(lookups.clients || []);
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, financialYearId, asOnDate, requestKey]);

  const kpis = data?.kpis || {
    totalOutstanding: 0,
    totalOverdue: 0,
    collectedThisMonth: 0,
    receiptsThisMonthCount: 0,
    clientsWithOutstanding: 0,
    outstandingInvoices: 0,
    followUpsDueToday: 0,
    followUpsOverdue: 0,
  };

  const summaryCards = [
    {
      id: 'total-outstanding',
      label: 'Total Outstanding Amount',
      value: kpis.totalOutstanding,
      isCurrency: true,
      icon: IndianRupee,
      tone: kpis.totalOutstanding > 0 ? 'warning' : 'success',
      caption: 'Valid issued client invoices less allocations',
    },
    {
      id: 'total-overdue',
      label: 'Total Overdue Amount',
      value: kpis.totalOverdue,
      isCurrency: true,
      icon: AlertTriangle,
      tone: kpis.totalOverdue > 0 ? 'danger' : 'success',
      caption: `Due date earlier than ${formatDateDDMMYYYY(asOnDate)}`,
    },
    {
      id: 'collected-month',
      label: 'Collected This Month',
      value: kpis.collectedThisMonth,
      isCurrency: true,
      icon: Wallet,
      tone: 'success',
      caption: `${kpis.receiptsThisMonthCount} valid receipt transaction(s)`,
    },
    {
      id: 'clients-outstanding',
      label: 'Clients With Outstanding',
      value: kpis.clientsWithOutstanding,
      icon: Users,
      tone: 'info',
      caption: 'Distinct clients with balance > ₹0',
    },
    {
      id: 'outstanding-invoices',
      label: 'Outstanding Invoices',
      value: kpis.outstandingInvoices,
      icon: Receipt,
      tone: 'info',
      caption: 'Excludes Draft & Cancelled bills',
    },
    {
      id: 'followups-today',
      label: 'Follow-ups Due Today',
      value: kpis.followUpsDueToday,
      icon: CalendarClock,
      tone: kpis.followUpsDueToday > 0 || kpis.followUpsOverdue > 0 ? 'warning' : 'success',
      caption: `${kpis.followUpsOverdue} overdue follow-up(s)`,
    },
  ];

  const followUpTotal = (data?.followUpSummary || []).reduce((s, x) => s + Number(x.count || 0), 0);

  return (
    <div className="screen-rec-dash">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery' },
        ]}
      />

      <header className="screen-rec-dash__header">
        <div>
          <div className="screen-rec-dash__title-row">
            <h1>Recovery Dashboard</h1>
            <span className="screen-rec-dash__tag">Accounts Receivable · Doc p.15</span>
          </div>
          <p className="screen-rec-dash__desc">
            Monitor client receivables, invoice overdue ageing, actual collections, and scheduled payment follow-ups strictly separated from supplier payables.
          </p>
        </div>

        <div className="screen-rec-dash__controls">
          <label className="screen-rec-dash__ctrl">
            <span>As On Date</span>
            <input
              type="date"
              value={asOnDate}
              onChange={(e) => setAsOnDate(e.target.value || getLocalTodayISO())}
            />
          </label>
          <label className="screen-rec-dash__ctrl">
            <span>Branch</span>
            <select
              value={branchId}
              onChange={(e) => setBranchOverride(e.target.value)}
            >
              <option value="ALL">All Authorized Branches</option>
              {MOCK_BRANCHES.map((b) => (
                <option key={b.code} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            loading={loading}
            onClick={() => setRefreshTick((t) => t + 1)}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={FileSpreadsheet}
            onClick={() => navigate('/billing/recovery/outstanding-statement')}
          >
            Outstanding Statement
          </Button>
        </div>
      </header>

      {/* Quick Navigation Strip across Recovery Sub-modules */}
      <nav className="screen-rec-dash__subnav" aria-label="Recovery Module Shortcuts">
        <Button
          variant="outline"
          size="sm"
          icon={FileSpreadsheet}
          onClick={() => navigate('/billing/recovery/outstanding-statement')}
        >
          Outstanding Statement (Ranges)
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={Users}
          onClick={() => navigate('/billing/recovery/clients')}
        >
          Client Outstanding
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={Clock}
          onClick={() => navigate('/billing/recovery/ageing-report')}
        >
          Invoice Ageing Report
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={CalendarClock}
          onClick={() => navigate('/billing/recovery/follow-ups')}
        >
          Collection Follow-ups
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={History}
          onClick={() => navigate('/billing/recovery/collection-history')}
        >
          Collection History
        </Button>
      </nav>

      {/* 6 Dynamic Financial KPI Cards */}
      <RecoverySummaryCards cards={summaryCards} columns={6} />

      {/* Charts Row 1: Ageing Distribution + Monthly Collections */}
      <section className="screen-rec-dash__charts">
        <AgeingDistributionChart
          ageing={data?.ageingDistribution}
          loading={loading}
          headerActions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/billing/recovery/ageing-report')}
            >
              Full Ageing
            </Button>
          }
        />
        <CollectionTrendChart data={data?.monthlyCollections || []} loading={loading} />
      </section>

      {/* Charts Row 2: Branch-wise + Top Clients + Follow-up Summary */}
      <section className="screen-rec-dash__charts-3">
        <BranchOutstandingChart data={data?.branchWiseOutstanding || []} loading={loading} />

        <Card
          title="Top Outstanding Clients"
          subtitle="Ranked by active positive receivable balance"
          headerActions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/billing/recovery/clients')}
            >
              View All
            </Button>
          }
        >
          {loading ? (
            <div className="screen-rec-dash__state">Loading top clients...</div>
          ) : (data?.topClients || []).length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No open client balances"
              description="All client invoices in scope are settled."
            />
          ) : (
            <div className="screen-rec-dash__viz">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart
                  data={(data?.topClients || []).slice(0, 6)}
                  layout="vertical"
                  margin={{ top: 6, right: 16, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) =>
                      v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`
                    }
                    tick={{ fontSize: 11, fill: '#756582' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="clientName"
                    width={132}
                    tick={{ fontSize: 11, fill: '#251638' }}
                  />
                  <Tooltip content={<TopClientsTooltip />} />
                  <Bar dataKey="outstandingAmount" fill="#7C3AED" radius={[0, 4, 4, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card
          title="Collection Follow-up Summary"
          subtitle="Workflow breakdown as of reporting date"
          headerActions={
            <Button
              variant="outline"
              size="sm"
              icon={MessageSquarePlus}
              onClick={() => setFollowUpModal({ open: true, clientId: '', invoiceIds: [] })}
            >
              Add Follow-up
            </Button>
          }
        >
          {loading ? (
            <div className="screen-rec-dash__state">Loading follow-ups...</div>
          ) : followUpTotal === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No follow-ups recorded"
              description="Schedule payment follow-ups with clients to track commitments."
            />
          ) : (
            <div className="screen-rec-dash__fu-wrap">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={data?.followUpSummary || []} margin={{ top: 8, right: 10, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#251638' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#756582' }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36}>
                    {(data?.followUpSummary || []).map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <ul className="screen-rec-dash__fu-list">
                {(data?.followUpSummary || []).map((item) => (
                  <li key={item.key}>
                    <span>
                      <i style={{ background: item.color }} />
                      {item.label}
                    </span>
                    <strong className="tabular-nums">{item.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </section>

      {/* Outstanding Clients Table */}
      <section className="screen-rec-dash__table-card">
        <div className="screen-rec-dash__table-head">
          <div>
            <h2>Clients With Outstanding Balances</h2>
            <p>
              Ranked by Overdue &amp; Outstanding Receivables as on {formatDateDDMMYYYY(asOnDate)}
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={MessageSquarePlus}
            onClick={() => setFollowUpModal({ open: true, clientId: '', invoiceIds: [] })}
          >
            Add Follow-up
          </Button>
        </div>

        {(data?.outstandingClients || []).length === 0 && !loading ? (
          <div className="screen-rec-dash__empty-pad">
            <EmptyState
              icon={Users}
              title="No Clients With Outstanding Balances"
              description="No unpaid or partially paid issued Client Bills exist as on this date."
            />
          </div>
        ) : (
          <div className="screen-rec-dash__table-wrap">
            <table className="screen-rec-dash__table">
              <thead>
                <tr>
                  <th>Client Name</th>
                  <th>Client Code</th>
                  <th>Branch</th>
                  <th>Contact Number</th>
                  <th className="is-num">Total Outstanding</th>
                  <th className="is-num">Overdue Amount</th>
                  <th className="is-num">Open Inv.</th>
                  <th>Oldest Unpaid Invoice</th>
                  <th>Last Payment Date</th>
                  <th>Next Follow-up</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data?.outstandingClients || []).map((c) => (
                  <tr key={c.clientId}>
                    <td>
                      <button
                        type="button"
                        className="screen-rec-dash__link"
                        onClick={() => navigate(`/billing/recovery/clients/${c.clientId}`)}
                      >
                        {c.clientName}
                      </button>
                    </td>
                    <td className="is-mono">{c.clientCode}</td>
                    <td>{c.branchId}</td>
                    <td>{c.mobileNumber || '—'}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(c.outstandingAmount)}</strong>
                    </td>
                    <td className="is-num tabular-nums is-danger-txt">
                      <strong>{formatCurrencyINR(c.overdueAmount)}</strong>
                    </td>
                    <td className="is-num tabular-nums">{c.outstandingInvoiceCount}</td>
                    <td>
                      {c.oldestUnpaidInvoice ? (
                        <span className="screen-rec-dash__oldest">
                          {c.oldestUnpaidInvoice.billNumber} (
                          {formatDateDDMMYYYY(c.oldestUnpaidInvoice.billDate)})
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{c.lastPaymentDate ? formatDateDDMMYYYY(c.lastPaymentDate) : '—'}</td>
                    <td>{c.nextFollowUpDate ? formatDateDDMMYYYY(c.nextFollowUpDate) : '—'}</td>
                    <td className="is-actions">
                      <div className="screen-rec-dash__row-acts">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/billing/recovery/clients/${c.clientId}`)}
                        >
                          Details
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            navigate(`/billing/recovery/clients/${c.clientId}?tab=outstanding`)
                          }
                        >
                          Invoices
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setFollowUpModal({
                              open: true,
                              clientId: c.clientId,
                              invoiceIds: c.oldestUnpaidInvoice ? [c.oldestUnpaidInvoice.id] : [],
                            })
                          }
                        >
                          Follow-up
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            navigate(`/billing/recovery/collection-history?clientId=${c.clientId}`)
                          }
                        >
                          Receipts
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            navigate(
                              `/billing/recovery/outstanding-statement?clientId=${c.clientId}&asOnDate=${asOnDate}`
                            )
                          }
                        >
                          Statement
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CollectionFollowUpForm
        isOpen={followUpModal.open}
        onClose={() => setFollowUpModal({ open: false, clientId: '', invoiceIds: [] })}
        companyId={companyId}
        defaultBranchId={branchId}
        initialClientId={followUpModal.clientId}
        initialInvoiceIds={followUpModal.invoiceIds}
        clients={clientsLookup}
        onSaved={() => {
          addToast({
            type: 'success',
            title: 'Follow-up Saved',
            message: 'Collection follow-up logged cleanly.',
          });
          setRefreshTick((t) => t + 1);
        }}
      />
    </div>
  );
}

export default RecoveryDashboard;
