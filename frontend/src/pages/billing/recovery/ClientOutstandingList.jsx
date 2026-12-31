import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Eye,
  FileSpreadsheet,
  MessageSquarePlus,
  MoreVertical,
  RotateCw,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  CollectionFollowUpForm,
  EmptyState,
  Pagination,
  RecoveryFilters,
  RecoverySummaryCards,
} from '../../../components';
import { recoveryGatewayService } from '../../../services/recoveryGatewayService';
import { getBranchOperationalKey } from '../../../models/branchModel';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { usePagination } from '../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { RECOVERY_AGEING_BUCKETS, getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './ClientOutstandingList.css';

export function ClientOutstandingList() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchId = branchOverride ?? (activeBranch || 'ALL');
  const [asOnDate, setAsOnDate] = useState(() => getLocalTodayISO());
  const [search, setSearch] = useState('');
  const [stateId, setStateId] = useState('');
  const [minOutstanding, setMinOutstanding] = useState('');
  const [ageingRange, setAgeingRange] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [sortBy, setSortBy] = useState('outstandingAmount');
  const [sortDir, setSortDir] = useState('desc');

  const [rows, setRows] = useState([]);
  const [lookups, setLookups] = useState({ clients: [], states: [] });
  const [loadedKey, setLoadedKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [followUpModal, setFollowUpModal] = useState({ open: false, clientId: '' });

  const requestKey = `${companyId}|${branchId}|${financialYearId}|${asOnDate}|${stateId}|${minOutstanding}|${ageingRange}|${paymentStatus}|${search}|${reloadTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      recoveryGatewayService.getClientOutstandingList({
        companyId,
        branchId,
        financialYearId,
        asOnDate,
        stateId,
        minOutstanding,
        ageingRange,
        paymentStatus,
        search,
      }),
      recoveryGatewayService.getReferenceLookups(companyId),
    ])
      .then(([list, ref]) => {
        if (!active) return;
        setRows(list);
        setLookups(ref);
        setErrorMsg('');
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to load client outstanding list.');
        setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchId,
    financialYearId,
    asOnDate,
    stateId,
    minOutstanding,
    ageingRange,
    paymentStatus,
    search,
    requestKey,
  ]);

  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const sortedRows = useMemo(() => {
    const mult = sortDir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      if (['outstandingAmount', 'overdueAmount', 'totalBilled', 'totalReceived', 'outstandingInvoiceCount'].includes(sortBy)) {
        return (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * mult;
      }
      return String(a[sortBy] || '').localeCompare(String(b[sortBy] || '')) * mult;
    });
  }, [rows, sortBy, sortDir]);

  const {
    currentPage,
    pageSize,
    totalItems,
    pagedItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(sortedRows, 25);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const totals = useMemo(() => {
    const out = rows.reduce((s, r) => s + Number(r.outstandingAmount || 0), 0);
    const over = rows.reduce((s, r) => s + Number(r.overdueAmount || 0), 0);
    const rec = rows.reduce((s, r) => s + Number(r.totalReceived || 0), 0);
    return { out, over, rec };
  }, [rows]);

  const handleReset = () => {
    setBranchOverride(null);
    setAsOnDate(getLocalTodayISO());
    setSearch('');
    setStateId('');
    setMinOutstanding('');
    setAgeingRange('all');
    setPaymentStatus('all');
    setReloadTick((t) => t + 1);
  };

  return (
    <div className="screen-rec-clients">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Client Outstanding' },
        ]}
      />

      <header className="screen-rec-clients__header">
        <div>
          <h1>Client Outstanding List</h1>
        </div>

        <div className="screen-rec-clients__acts">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            loading={loading}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileSpreadsheet}
            onClick={async () => {
              try {
                await recoveryGatewayService.exportOutstandingStatement({
                  companyId,
                  branchId,
                  financialYearId,
                  asOnDate,
                  stateId,
                  minOutstanding,
                  ageingRange,
                  paymentStatus,
                  reportMode: 'client',
                  clientRows: sortedRows,
                });
                addToast({
                  type: 'success',
                  title: 'CSV Exported',
                  message: `Exported ${sortedRows.length} client outstanding record(s).`,
                });
              } catch (err) {
                addToast({ type: 'error', title: 'Export Failed', message: err.message });
              }
            }}
          >
            Export CSV
          </Button>
        </div>
      </header>

      <RecoverySummaryCards
        columns={4}
        cards={[
          { id: 'cnt', label: 'Outstanding Clients', value: rows.length, tone: 'info' },
          {
            id: 'out',
            label: 'Total Outstanding',
            value: totals.out,
            isCurrency: true,
            tone: totals.out > 0 ? 'warning' : 'success',
          },
          {
            id: 'over',
            label: 'Total Overdue',
            value: totals.over,
            isCurrency: true,
            tone: totals.over > 0 ? 'danger' : 'success',
          },
          { id: 'rec', label: 'Received on Open Bills', value: totals.rec, isCurrency: true, tone: 'success' },
        ]}
      />

      <RecoveryFilters
        onReset={handleReset}
        primaryControls={
          <>
            <label className="ui-rec-filters__ctrl">
              <span>Search Client (Name / Code / Mobile)</span>
              <div className="screen-rec-clients__search">
                <Search size={14} />
                <input
                  type="text"
                  placeholder="Type name, ACC-CL..., mobile..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Branch</span>
              <select value={branchId} onChange={(e) => setBranchOverride(e.target.value)}>
                <option value="ALL">All Authorized Branches</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={getBranchOperationalKey(b)}>
                    {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>As On Date</span>
              <input
                type="date"
                value={asOnDate}
                onChange={(e) => setAsOnDate(e.target.value || getLocalTodayISO())}
              />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Payment Status</span>
              <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
                <option value="all">All Outstanding Statuses</option>
                <option value="Unpaid">Unpaid</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Overdue">Overdue Only</option>
              </select>
            </label>
          </>
        }
        advancedControls={
          <>
            <label className="ui-rec-filters__ctrl">
              <span>State</span>
              <select value={stateId} onChange={(e) => setStateId(e.target.value)}>
                <option value="">All States</option>
                {(lookups.states || []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Ageing Bucket</span>
              <select value={ageingRange} onChange={(e) => setAgeingRange(e.target.value)}>
                <option value="all">All Ageing Buckets</option>
                <option value="overdue">Overdue (&gt; 0 Days)</option>
                {RECOVERY_AGEING_BUCKETS.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Min Outstanding (₹)</span>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={minOutstanding}
                onChange={(e) => setMinOutstanding(e.target.value)}
              />
            </label>
          </>
        }
      />

      <section className="screen-rec-clients__card">
        {loading ? (
          <div className="screen-rec-clients__state">Loading client outstanding balances...</div>
        ) : errorMsg ? (
          <div className="screen-rec-clients__error">
            <p>{errorMsg}</p>
            <Button variant="outline" size="sm" onClick={() => setReloadTick((t) => t + 1)}>
              Retry
            </Button>
          </div>
        ) : pagedItems.length === 0 ? (
          <div className="screen-rec-clients__empty">
            <EmptyState
              icon={UserCheck}
              title="No Clients With Outstanding Balances"
              description="No client accounts match your search or outstanding filters."
            />
          </div>
        ) : (
          <>
            <div className="screen-rec-clients__table-wrap">
              <table className="screen-rec-clients__table">
                <thead>
                  <tr>
                    <th>Client Code</th>
                    <th>
                      <button
                        type="button"
                        className="screen-rec-clients__sort"
                        onClick={() => toggleSort('clientName')}
                      >
                        Client Name <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th>Contact Person</th>
                    <th>Mobile</th>
                    <th>Branch</th>
                    <th className="is-num">Total Inv.</th>
                    <th className="is-num">Open Inv.</th>
                    <th className="is-num">Total Billed</th>
                    <th className="is-num">Received</th>
                    <th className="is-num">
                      <button
                        type="button"
                        className="screen-rec-clients__sort"
                        onClick={() => toggleSort('outstandingAmount')}
                      >
                        Outstanding <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="is-num">
                      <button
                        type="button"
                        className="screen-rec-clients__sort"
                        onClick={() => toggleSort('overdueAmount')}
                      >
                        Overdue <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th>Last Payment</th>
                    <th>Next Follow-up</th>
                    <th className="is-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((c) => (
                    <tr key={c.clientId}>
                      <td className="is-mono">{c.clientCode}</td>
                      <td>
                        <button
                          type="button"
                          className="screen-rec-clients__link"
                          onClick={() => navigate(`/billing/recovery/clients/${c.clientId}`)}
                        >
                          {c.clientName}
                        </button>
                      </td>
                      <td>{c.contactPerson || '—'}</td>
                      <td>{c.mobileNumber || '—'}</td>
                      <td>{c.branchId}</td>
                      <td className="is-num tabular-nums">{c.totalInvoices}</td>
                      <td className="is-num tabular-nums">{c.outstandingInvoiceCount}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(c.totalBilled)}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(c.totalReceived)}</td>
                      <td className="is-num tabular-nums">
                        <strong>{formatCurrencyINR(c.outstandingAmount)}</strong>
                      </td>
                      <td className="is-num tabular-nums is-red">
                        <strong>{formatCurrencyINR(c.overdueAmount)}</strong>
                      </td>
                      <td>{c.lastPaymentDate ? formatDateDDMMYYYY(c.lastPaymentDate) : '—'}</td>
                      <td>{c.nextFollowUpDate ? formatDateDDMMYYYY(c.nextFollowUpDate) : '—'}</td>
                      <td className="is-actions">
                        <div className="screen-rec-clients__row-acts">
                          <button
                            type="button"
                            className="screen-rec-clients__ibtn"
                            title="View Client Outstanding"
                            onClick={() => navigate(`/billing/recovery/clients/${c.clientId}`)}
                          >
                            <Eye size={14} />
                          </button>

                          <div
                            className="screen-rec-clients__menu-wrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="screen-rec-clients__ibtn"
                              aria-label="More client actions"
                              onClick={() =>
                                setOpenMenuId((cur) => (cur === c.clientId ? null : c.clientId))
                              }
                            >
                              <MoreVertical size={14} />
                            </button>

                            {openMenuId === c.clientId ? (
                              <div className="screen-rec-clients__menu">
                                <button
                                  type="button"
                                  onClick={() => navigate(`/billing/recovery/clients/${c.clientId}`)}
                                >
                                  View Client Outstanding
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/accounts/masters/accounts/${c.clientId}`)}
                                >
                                  View Client Profile
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(`/billing/recovery/clients/${c.clientId}?tab=outstanding`)
                                  }
                                >
                                  View Client Invoices
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setFollowUpModal({ open: true, clientId: c.clientId });
                                  }}
                                >
                                  <MessageSquarePlus size={13} /> Add Follow-up
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(
                                      `/billing/recovery/outstanding-statement?clientId=${c.clientId}&asOnDate=${asOnDate}`
                                    )
                                  }
                                >
                                  Generate Client Statement
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(`/billing/recovery/collection-history?clientId=${c.clientId}`)
                                  }
                                >
                                  View Collection History
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="screen-rec-clients__pager">
              <Pagination
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          </>
        )}
      </section>

      <CollectionFollowUpForm
        isOpen={followUpModal.open}
        onClose={() => setFollowUpModal({ open: false, clientId: '' })}
        companyId={companyId}
        defaultBranchId={branchId}
        initialClientId={followUpModal.clientId}
        clients={lookups.clients || []}
        onSaved={() => {
          addToast({
            type: 'success',
            title: 'Follow-up Saved',
            message: 'Collection follow-up created cleanly.',
          });
          setReloadTick((t) => t + 1);
        }}
      />
    </div>
  );
}

export default ClientOutstandingList;
