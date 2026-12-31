import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Eye, MessageSquarePlus, Receipt, XCircle } from 'lucide-react';
import {
  Button,
  EmptyState,
  ExecutionStatusModal,
  Modal,
  Pagination,
  ROStatusBadge,
  SearchableDropdown,
} from '../../../../components';
import { resolveDiaryDateRange } from '../../../../services/roDiaryService';
import { roDiaryGatewayService } from '../../../../services/roDiaryGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { formatTime12Hour } from '../../../../utils/orderCalculationUtils';
import './ElectronicMediaDiary.css';

const DATE_OPTIONS = [
  { value: 'this_fy', label: 'All FY Dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

const SHOW_OPTIONS = ['Pending', 'Telecast', 'Not Telecast', 'Cancelled', 'All'];

export function ElectronicMediaDiary() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showStatus, setShowStatus] = useState('Pending');
  const [defaultPageSize, setDefaultPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const [suppliers, setSuppliers] = useState([]);
  const [pagedItems, setPagedItems] = useState([]);
  const [allFilteredEntries, setAllFilteredEntries] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [summary, setSummary] = useState({
    scheduled: 0,
    pending: 0,
    telecast: 0,
    notTelecast: 0,
  });
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedRowIds, setSelectedRowIds] = useState([]);
  const [modalState, setModalState] = useState({ open: false, mode: 'Telecast', row: null });
  const [billHandoffData, setBillHandoffData] = useState(null);
  const [supplierHandoffData, setSupplierHandoffData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fallbackToday] = useState(() => new Date().toISOString().slice(0, 10));

  const resolvedRange = useMemo(
    () => resolveDiaryDateRange(datePreset, customStart, customEnd, selectedFY),
    [datePreset, customStart, customEnd, selectedFY]
  );

  useEffect(() => {
    let active = true;
    billingMasterService
      .getPublishers({ companyId, mediaType: 'Electronic Media', includeInactive: true })
      .then((sups) => {
        if (active) setSuppliers(sups);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    roDiaryGatewayService
      .listEntriesPaged({
        companyId,
        branchId: branchFilter,
        financialYearId,
        mediaType: 'Electronic',
        supplierAccountId: supplierFilter,
        datePreset,
        startDate: resolvedRange.startDate,
        endDate: resolvedRange.endDate,
        showStatus,
        page: currentPage,
        pageSize: defaultPageSize,
      })
      .then((res) => {
        if (!active) return;
        setPagedItems(res.items || []);
        setAllFilteredEntries(res.allFiltered || res.items || []);
        setTotalItems(Number(res.totalCount ?? 0));
        setSummary(
          res.summary || {
            scheduled: 0,
            pending: 0,
            telecast: 0,
            notTelecast: 0,
          }
        );
        setSelectedRowIds([]);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        addToast({ type: 'error', title: 'Diary Load Error', message: err.message });
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    supplierFilter,
    datePreset,
    resolvedRange.startDate,
    resolvedRange.endDate,
    showStatus,
    currentPage,
    defaultPageSize,
    reloadTick,
    addToast,
  ]);

  const pageSize = defaultPageSize;
  const setPageSize = (sz) => {
    setDefaultPageSize(sz);
    setCurrentPage(1);
  };

  const handleModalSubmit = async (details) => {
    if (!modalState.row) return;
    setBusy(true);
    try {
      await roDiaryGatewayService.updateEntryExecution({
        roId: modalState.row.roId,
        entryIds: [modalState.row.id],
        nextExecutionStatus: modalState.mode,
        ...details,
      });
      addToast({
        type: 'success',
        title: 'Telecast Diary Updated',
        message: `${modalState.row.roNumber} updated (${modalState.mode}).`,
      });
      setModalState({ open: false, mode: 'Telecast', row: null });
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Update Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handoffFilterContext = {
    companyId,
    branchId: branchFilter,
    financialYearId,
    mediaType: 'Electronic',
    supplierAccountId: supplierFilter,
    startDate: resolvedRange.startDate,
    endDate: resolvedRange.endDate,
    showStatus,
  };

  const handleBillToClient = async () => {
    const selectedRows = pagedItems.filter((e) => selectedRowIds.includes(e.id));
    const isSelection = selectedRows.length > 0;
    const targetRows = isSelection ? selectedRows : allFilteredEntries;
    setBusy(true);
    try {
      const prepared = await roDiaryGatewayService.prepareBillToClientHandoff(
        targetRows,
        handoffFilterContext,
        isSelection
      );
      if (!prepared || prepared.eligibleCount === 0) {
        addToast({
          type: 'warning',
          title: 'No Eligible Telecast Entries',
          message: 'Select at least one Telecast & Not Billed entry to prepare for Electronic Client Billing.',
        });
        return;
      }
      setBillHandoffData(prepared);
    } catch (err) {
      addToast({ type: 'error', title: 'Handoff Error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleChannelBillHandoff = async () => {
    const selectedRows = pagedItems.filter((e) => selectedRowIds.includes(e.id));
    const isSelection = selectedRows.length > 0;
    const targetRows = isSelection ? selectedRows : allFilteredEntries;
    setBusy(true);
    try {
      const prepared = await roDiaryGatewayService.prepareSupplierBillHandoff(
        targetRows,
        handoffFilterContext,
        isSelection
      );
      if (!prepared || prepared.eligibleCount === 0) {
        addToast({
          type: 'warning',
          title: 'No Eligible Telecast Entries',
          message: 'Select at least one Telecast entry without a recorded Channel Bill.',
        });
        return;
      }
      setSupplierHandoffData(prepared);
    } catch (err) {
      addToast({ type: 'error', title: 'Handoff Error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen-elec-diary">
      <header className="screen-elec-diary__header">
        <div>
          <div className="screen-elec-diary__title-row">
            <h1>Diary — Electronic Media Execution</h1>
            <span className="screen-elec-diary__doc">Doc p.7–8</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="primary" size="sm" icon={Receipt} onClick={handleBillToClient}>
            Bill To Client Handoff
          </Button>
          <Button variant="outline" size="sm" icon={Receipt} onClick={handleChannelBillHandoff}>
            Channel Bill
          </Button>
        </div>
      </header>

      <div className="screen-elec-diary__summary">
        <div className="screen-elec-diary__stat">
          <span>Scheduled Telecasts</span>
          <strong>{summary.scheduled}</strong>
        </div>
        <div className="screen-elec-diary__stat is-warn">
          <span>Pending</span>
          <strong>{summary.pending}</strong>
        </div>
        <div className="screen-elec-diary__stat is-ok">
          <span>Telecast</span>
          <strong>{summary.telecast}</strong>
        </div>
        <div className="screen-elec-diary__stat is-purple">
          <span>Not Telecast</span>
          <strong>{summary.notTelecast}</strong>
        </div>
      </div>

      <section className="screen-elec-diary__filters">
        <div className="screen-elec-diary__filter-row">
          <label className="screen-elec-diary__field">
            <span>Branch</span>
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchOverride(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">All Branches</option>
              {companyBranches.map((b) => (
                <option key={b.id} value={getBranchOperationalKey(b)}>
                  {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                </option>
              ))}
            </select>
          </label>

          <SearchableDropdown
            label="Media Company / Publisher"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierFilter}
            onChange={(val) => {
              setSupplierFilter(val);
              setCurrentPage(1);
            }}
            placeholder="All Media Companies..."
          />

          <label className="screen-elec-diary__field">
            <span>Telecast Date</span>
            <select
              value={datePreset}
              onChange={(e) => {
                setDatePreset(e.target.value);
                setCurrentPage(1);
              }}
            >
              {DATE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          {datePreset === 'custom' ? (
            <>
              <label className="screen-elec-diary__field">
                <span>From Date</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => {
                    setCustomStart(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </label>
              <label className="screen-elec-diary__field">
                <span>To Date</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => {
                    setCustomEnd(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </label>
            </>
          ) : null}

          <label className="screen-elec-diary__field">
            <span>Page Size</span>
            <select
              value={defaultPageSize}
              onChange={(e) => {
                const sz = Number(e.target.value);
                setPageSize(sz);
              }}
            >
              <option value={10}>10 rows</option>
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
            </select>
          </label>

          <div className="screen-elec-diary__view-btn">
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={loading}
              onClick={() => setReloadTick((t) => t + 1)}
            >
              View
            </Button>
          </div>
        </div>

        <div className="screen-elec-diary__status-tabs">
          <span>Show:</span>
          {SHOW_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`screen-elec-diary__tab ${showStatus === opt ? 'is-active' : ''}`}
              onClick={() => {
                setShowStatus(opt);
                setCurrentPage(1);
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      </section>

      <section className="screen-elec-diary__table-card">
        {loading ? (
          <div className="screen-elec-diary__loading">Loading Electronic Media Diary...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Telecast Entries Found"
            description="No Electronic RO telecast spots match the current date, media company, or status filters."
          />
        ) : (
          <div className="screen-elec-diary__scroll">
            <table className="screen-elec-diary__table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all visible rows"
                      checked={
                        pagedItems.length > 0 &&
                        pagedItems.every((r) => selectedRowIds.includes(r.id))
                      }
                      onChange={(e) =>
                        setSelectedRowIds(
                          e.target.checked ? pagedItems.map((r) => r.id) : []
                        )
                      }
                    />
                  </th>
                  <th>RO Number</th>
                  <th>Telecast Date</th>
                  <th>Time From</th>
                  <th>Time To</th>
                  <th>Client</th>
                  <th>Media Company</th>
                  <th>Channel / Programme</th>
                  <th>Spot</th>
                  <th className="is-num">Duration</th>
                  <th className="is-num">Client Value</th>
                  <th>Execution</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedRowIds.includes(row.id)}
                        onChange={() =>
                          setSelectedRowIds((prev) =>
                            prev.includes(row.id)
                              ? prev.filter((x) => x !== row.id)
                              : [...prev, row.id]
                          )
                        }
                      />
                    </td>
                    <td className="is-bold">{row.roNumber}</td>
                    <td>{formatDateDDMMYYYY(row.telecastDate)}</td>
                    <td>{formatTime12Hour(row.telecastTimeFrom)}</td>
                    <td>
                      {formatTime12Hour(row.telecastTimeTo)}
                      {row.isNextDay ? ' (+1d)' : ''}
                    </td>
                    <td>{row.clientName}</td>
                    <td>{row.supplierName}</td>
                    <td>
                      {row.channelName}
                      {row.programmeName && row.programmeName !== '—'
                        ? ` · ${row.programmeName}`
                        : ''}
                    </td>
                    <td>{row.spotName}</td>
                    <td className="is-num tabular-nums">{row.durationSeconds}s</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(row.clientValue)}</td>
                    <td>
                      <ROStatusBadge status={row.executionStatus} title={row.executionRemarks} />
                    </td>
                    <td className="is-actions">
                      <div className="screen-elec-diary__row-actions">
                        <button
                          type="button"
                          className="screen-elec-diary__icon-btn"
                          title="View Release Order"
                          onClick={() => navigate(`/billing/release-orders/electronic/${row.roId}`)}
                        >
                          <Eye size={14} />
                        </button>
                        {row.executionStatus === 'Pending' || row.executionStatus === 'Not Telecast' ? (
                          <button
                            type="button"
                            className="screen-elec-diary__icon-btn is-ok"
                            title="Mark as Telecast"
                            onClick={() =>
                              setModalState({ open: true, mode: 'Telecast', row })
                            }
                          >
                            <CheckCircle2 size={14} />
                          </button>
                        ) : null}
                        {row.executionStatus === 'Pending' ? (
                          <button
                            type="button"
                            className="screen-elec-diary__icon-btn is-warn"
                            title="Mark as Not Telecast"
                            onClick={() =>
                              setModalState({ open: true, mode: 'Not Telecast', row })
                            }
                          >
                            <XCircle size={14} />
                          </button>
                        ) : null}
                        {(row.executionStatus === 'Pending' || row.executionStatus === 'Not Telecast') &&
                        row.billingStatus !== 'Billed to Client' ? (
                          <button
                            type="button"
                            className="screen-elec-diary__icon-btn"
                            title="Reschedule Spot"
                            onClick={() =>
                              setModalState({ open: true, mode: 'Reschedule', row })
                            }
                          >
                            <CalendarClock size={14} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="screen-elec-diary__icon-btn"
                          title="Remarks & Telecast Proof"
                          onClick={() =>
                            setModalState({ open: true, mode: 'RemarksOnly', row })
                          }
                        >
                          <MessageSquarePlus size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalItems > 0 ? (
          <div className="screen-elec-diary__pagination">
            <Pagination
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        ) : null}
      </section>

      <ExecutionStatusModal
        isOpen={modalState.open}
        mode={modalState.mode}
        mediaType="Electronic"
        targetLabel={
          modalState.row
            ? `${modalState.row.roNumber} — ${modalState.row.channelName} (${modalState.row.spotName})`
            : ''
        }
        defaultDate={modalState.row?.telecastDate || fallbackToday}
        defaultTimeFrom={modalState.row?.telecastTimeFrom || '19:00'}
        defaultTimeTo={modalState.row?.telecastTimeTo || '20:00'}
        defaultDuration={modalState.row?.durationSeconds || 30}
        initialRemarks={modalState.row?.executionRemarks || ''}
        initialAttachmentIds={modalState.row?.proofAttachmentIds || []}
        loading={busy}
        onClose={() => setModalState({ open: false, mode: 'Telecast', row: null })}
        onSubmit={handleModalSubmit}
      />

      <Modal
        isOpen={Boolean(billHandoffData)}
        onClose={() => setBillHandoffData(null)}
        title="Bill To Client — Create Electronic Client Bill"
        size="md"
      >
        {billHandoffData ? (
          <div className="screen-elec-diary__handoff">
            <p>
              <strong>{billHandoffData.eligibleCount}</strong> Telecast &amp; Unbilled entry row(s)
              ready for Electronic Client Bill creation totalling{' '}
              <strong>{formatCurrencyINR(billHandoffData.totalClientValue)}</strong> (excl. GST).
            </p>
            <ul style={{ margin: '10px 0', paddingLeft: 18, fontSize: 13 }}>
              {billHandoffData.entries.map((item) => (
                <li key={item.id} style={{ marginBottom: 4 }}>
                  {item.roNumber} · {item.clientName} ({formatDateDDMMYYYY(item.telecastDate)}) —{' '}
                  <strong>{formatCurrencyINR(item.clientValue)}</strong>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
              <Button variant="outline" onClick={() => setBillHandoffData(null)}>
                Cancel
              </Button>
              {billHandoffData.clientGroups?.map((grp) => (
                <Button
                  key={grp.key}
                  variant="primary"
                  onClick={() => {
                    const params = new URLSearchParams({
                      clientId: grp.clientId,
                      branchId: grp.branchId,
                      roEntryIds: grp.entries.map((e) => e.id).join(','),
                    });
                    setBillHandoffData(null);
                    navigate(`/billing/client-bills/electronic/create?${params.toString()}`);
                  }}
                >
                  Create Bill: {grp.clientName} ({grp.entries.length})
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={Boolean(supplierHandoffData)}
        onClose={() => setSupplierHandoffData(null)}
        title="Channel Bill — Record Electronic Media Bill"
        size="md"
      >
        {supplierHandoffData ? (
          <div className="screen-elec-diary__handoff">
            <p>
              <strong>{supplierHandoffData.eligibleCount}</strong> Telecast entry row(s) without a
              recorded Channel Bill totalling expected media cost{' '}
              <strong>{formatCurrencyINR(supplierHandoffData.totalSupplierCost)}</strong> (excl. GST).
            </p>
            {supplierHandoffData.supplierGroups?.length > 1 ? (
              <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 6 }}>
                Selected entries span <strong>{supplierHandoffData.supplierGroups.length}</strong>{' '}
                Media Company/branch scopes — choose a vendor batch below:
              </p>
            ) : null}
            <ul style={{ margin: '10px 0', paddingLeft: 18, fontSize: 13 }}>
              {supplierHandoffData.entries.map((item) => (
                <li key={item.id} style={{ marginBottom: 4 }}>
                  {item.roNumber} · {item.supplierName} ({formatDateDDMMYYYY(item.telecastDate)}) —{' '}
                  <strong>{formatCurrencyINR(item.netSupplierCost ?? item.netCost ?? 0)}</strong>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
              <Button variant="outline" onClick={() => setSupplierHandoffData(null)}>
                Cancel
              </Button>
              {supplierHandoffData.supplierGroups?.map((grp) => (
                <Button
                  key={grp.key}
                  variant="primary"
                  onClick={() => {
                    const params = new URLSearchParams({
                      supplierId: grp.supplierId,
                      branchId: grp.branchId,
                      roEntryIds: grp.entries.map((e) => e.id).join(','),
                    });
                    if (grp.clientId) params.set('clientId', grp.clientId);
                    setSupplierHandoffData(null);
                    navigate(`/billing/publisher-bills/channel/create?${params.toString()}`);
                  }}
                >
                  Record Bill: {grp.supplierName} ({grp.entries.length})
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default ElectronicMediaDiary;
