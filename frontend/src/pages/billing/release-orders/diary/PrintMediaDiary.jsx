import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, CheckCircle2, Eye, FileCheck, MessageSquarePlus, Receipt } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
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
import './PrintMediaDiary.css';

const DATE_OPTIONS = [
  { value: 'this_fy', label: 'All FY Dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

const SHOW_OPTIONS = ['Pending', 'Published', 'Cancelled', 'Bill To Client', 'All'];

export function PrintMediaDiary() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [publisherFilter, setPublisherFilter] = useState('');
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
    published: 0,
    cancelled: 0,
    readyForBilling: 0,
  });
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedRowIds, setSelectedRowIds] = useState([]);
  const [modalState, setModalState] = useState({ open: false, mode: 'Published', row: null });
  const [bulkPublishConfirmOpen, setBulkPublishConfirmOpen] = useState(false);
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
      .getPublishers({ companyId, mediaType: 'Print Media', includeInactive: true })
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
        mediaType: 'Print',
        supplierAccountId: publisherFilter,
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
            published: 0,
            cancelled: 0,
            readyForBilling: 0,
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
    publisherFilter,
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

  const selectedRows = useMemo(
    () => pagedItems.filter((e) => selectedRowIds.includes(e.id)),
    [pagedItems, selectedRowIds]
  );

  const toggleRow = (id) => {
    setSelectedRowIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleModalSubmit = async (details) => {
    setBusy(true);
    try {
      if (modalState.bulk) {
        const res = await roDiaryGatewayService.bulkMarkPublished(selectedRows, details);
        addToast({
          type: 'success',
          title: 'Bulk Publication Confirmed',
          message: `Marked ${res.updatedCount} pending entry(ies) as Published.`,
        });
      } else if (modalState.row) {
        await roDiaryGatewayService.updateEntryExecution({
          roId: modalState.row.roId,
          entryIds: [modalState.row.id],
          nextExecutionStatus: modalState.mode,
          ...details,
        });
        addToast({
          type: 'success',
          title: 'Diary Updated',
          message: `${modalState.row.roNumber} entry updated.`,
        });
      }
      setModalState({ open: false, mode: 'Published', row: null });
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
    mediaType: 'Print',
    supplierAccountId: publisherFilter,
    startDate: resolvedRange.startDate,
    endDate: resolvedRange.endDate,
    showStatus,
  };

  const handleBillToClient = async () => {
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
          title: 'No Eligible Published Entries',
          message: 'Select at least one Published & Not Billed advertisement entry to prepare for Client Billing.',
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

  const handlePublisherBillHandoff = async () => {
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
          title: 'No Eligible Published Entries',
          message: 'Select at least one Published entry without a recorded Publisher Bill.',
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
    <div className="screen-print-diary">
      <header className="screen-print-diary__header">
        <div>
          <div className="screen-print-diary__title-row">
            <h1>Diary — Print Media Execution</h1>
            <span className="screen-print-diary__doc">Doc p.5–6</span>
          </div>
        </div>

        <div className="screen-print-diary__top-actions">
          <Button
            variant="outline"
            size="sm"
            icon={CheckCircle2}
            disabled={selectedRows.filter((r) => r.executionStatus === 'Pending').length === 0}
            onClick={() => setBulkPublishConfirmOpen(true)}
          >
            Bulk Mark Published ({selectedRows.filter((r) => r.executionStatus === 'Pending').length})
          </Button>
          <Button variant="primary" size="sm" icon={Receipt} onClick={handleBillToClient}>
            Bill To Client Handoff
          </Button>
          <Button variant="outline" size="sm" icon={Receipt} onClick={handlePublisherBillHandoff}>
            Publisher Bill
          </Button>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="screen-print-diary__summary">
        <div className="screen-print-diary__stat">
          <span>Scheduled Ads</span>
          <strong>{summary.scheduled}</strong>
        </div>
        <div className="screen-print-diary__stat is-warn">
          <span>Pending</span>
          <strong>{summary.pending}</strong>
        </div>
        <div className="screen-print-diary__stat is-ok">
          <span>Published</span>
          <strong>{summary.published}</strong>
        </div>
        <div className="screen-print-diary__stat">
          <span>Cancelled</span>
          <strong>{summary.cancelled}</strong>
        </div>
        <div className="screen-print-diary__stat is-info">
          <span>Ready for Client Billing</span>
          <strong>{summary.readyForBilling}</strong>
        </div>
      </div>

      {/* Filters preserving legacy Branch, Publisher, Publish Date, Show Status, Page Size, View */}
      <section className="screen-print-diary__filters">
        <div className="screen-print-diary__filter-row">
          <label className="screen-print-diary__field">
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
            label="Publisher"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={publisherFilter}
            onChange={(val) => {
              setPublisherFilter(val);
              setCurrentPage(1);
            }}
            placeholder="All Publishers..."
          />

          <label className="screen-print-diary__field">
            <span>Publish Date</span>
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
              <label className="screen-print-diary__field">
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
              <label className="screen-print-diary__field">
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

          <label className="screen-print-diary__field">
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

          <div className="screen-print-diary__view-btn">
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

        <div className="screen-print-diary__status-tabs" role="radiogroup" aria-label="Show status">
          <span>Show:</span>
          {SHOW_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`screen-print-diary__tab ${showStatus === opt ? 'is-active' : ''}`}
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

      <section className="screen-print-diary__table-card">
        {loading ? (
          <div className="screen-print-diary__loading">Loading Print Media Diary entries...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Publication Entries Found"
            description="No Print RO advertisement entries match your active date, publisher, or status filters."
          />
        ) : (
          <div className="screen-print-diary__scroll">
            <table className="screen-print-diary__table">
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
                  <th>Order Form</th>
                  <th>Publish Date</th>
                  <th>Client</th>
                  <th>Publisher</th>
                  <th>Publication</th>
                  <th>Edition / Position</th>
                  <th className="is-num">Ad Size</th>
                  <th className="is-num">Client Value</th>
                  <th className="is-num">Publisher Value</th>
                  <th>Execution</th>
                  <th>Billing</th>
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
                        onChange={() => toggleRow(row.id)}
                        aria-label={`Select ${row.roNumber}`}
                      />
                    </td>
                    <td className="is-bold">{row.roNumber}</td>
                    <td>{row.sourceOrderNumber || 'Direct RO'}</td>
                    <td>{formatDateDDMMYYYY(row.publishDate)}</td>
                    <td>{row.clientName}</td>
                    <td>{row.supplierName}</td>
                    <td>{row.publicationName}</td>
                    <td>
                      {row.editionName} · {row.positionName}
                    </td>
                    <td className="is-num tabular-nums">
                      {row.width}×{row.height} ({row.totalColumnCM})
                    </td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(row.clientValue)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(row.publisherValue)}</td>
                    <td>
                      <ROStatusBadge status={row.executionStatus} title={row.executionRemarks} />
                    </td>
                    <td>
                      <ROStatusBadge status={row.billingStatus} />
                    </td>
                    <td className="is-actions">
                      <div className="screen-print-diary__row-actions">
                        <button
                          type="button"
                          className="screen-print-diary__icon-btn"
                          title="View Release Order"
                          onClick={() => navigate(`/billing/release-orders/print/${row.roId}`)}
                        >
                          <Eye size={14} />
                        </button>
                        {row.executionStatus === 'Pending' ? (
                          <button
                            type="button"
                            className="screen-print-diary__icon-btn is-ok"
                            title="Mark as Published"
                            onClick={() =>
                              setModalState({
                                open: true,
                                mode: 'Published',
                                row,
                                bulk: false,
                              })
                            }
                          >
                            <FileCheck size={14} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="screen-print-diary__icon-btn"
                          title="Remarks & Publication Proof"
                          onClick={() =>
                            setModalState({
                              open: true,
                              mode: 'RemarksOnly',
                              row,
                              bulk: false,
                            })
                          }
                        >
                          <MessageSquarePlus size={14} />
                        </button>
                        {row.executionStatus === 'Pending' &&
                        row.billingStatus !== 'Billed to Client' ? (
                          <button
                            type="button"
                            className="screen-print-diary__icon-btn is-danger"
                            title="Cancel Advertisement"
                            onClick={() =>
                              setModalState({
                                open: true,
                                mode: 'Cancelled',
                                row,
                                bulk: false,
                              })
                            }
                          >
                            <Ban size={14} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalItems > 0 ? (
          <div className="screen-print-diary__pagination">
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
        mediaType="Print"
        targetLabel={
          modalState.bulk
            ? `${selectedRows.filter((r) => r.executionStatus === 'Pending').length} Selected Pending Entries`
            : modalState.row
              ? `${modalState.row.roNumber} — ${modalState.row.publicationName} (${modalState.row.editionName})`
              : ''
        }
        defaultDate={modalState.row?.publishDate || fallbackToday}
        initialRemarks={modalState.row?.executionRemarks || ''}
        initialAttachmentIds={modalState.row?.proofAttachmentIds || []}
        loading={busy}
        onClose={() => setModalState({ open: false, mode: 'Published', row: null })}
        onSubmit={handleModalSubmit}
      />

      <ConfirmDialog
        isOpen={bulkPublishConfirmOpen}
        onClose={() => setBulkPublishConfirmOpen(false)}
        onConfirm={() => {
          setBulkPublishConfirmOpen(false);
          setModalState({ open: true, mode: 'Published', row: null, bulk: true });
        }}
        title="Confirm Bulk Mark as Published"
        message={`Update ${selectedRows.filter((r) => r.executionStatus === 'Pending').length} Pending print advertisement entry(ies) to Published status?`}
        confirmLabel="Continue"
      />

      <Modal
        isOpen={Boolean(billHandoffData)}
        onClose={() => setBillHandoffData(null)}
        title="Bill To Client — Create Print Client Bill"
        size="md"
      >
        {billHandoffData ? (
          <div className="screen-print-diary__handoff">
            <p>
              <strong>{billHandoffData.eligibleCount}</strong> Published &amp; Unbilled Print entry
              row(s) ready for Client Bill creation totalling{' '}
              <strong>{formatCurrencyINR(billHandoffData.totalClientValue)}</strong> (excl. GST).
            </p>
            {billHandoffData.clientGroups?.length > 1 ? (
              <p className="screen-print-diary__handoff-note">
                Selected entries span <strong>{billHandoffData.clientGroups.length}</strong> client/branch
                scopes. Invoices cannot mix different clients — choose a client batch below to launch
                its Client Bill form directly:
              </p>
            ) : null}
            <ul className="screen-print-diary__handoff-list">
              {billHandoffData.entries.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.roNumber} · {item.clientName} ({formatDateDDMMYYYY(item.publishDate)})
                  </span>
                  <strong className="tabular-nums">{formatCurrencyINR(item.clientValue)}</strong>
                </li>
              ))}
            </ul>
            <div className="screen-print-diary__handoff-actions">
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
                    navigate(`/billing/client-bills/print/create?${params.toString()}`);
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
        title="Publisher Bill — Record Print Publisher Bill"
        size="md"
      >
        {supplierHandoffData ? (
          <div className="screen-print-diary__handoff">
            <p>
              <strong>{supplierHandoffData.eligibleCount}</strong> Published entry row(s) without a
              recorded Publisher Bill totalling expected supplier cost{' '}
              <strong>{formatCurrencyINR(supplierHandoffData.totalSupplierCost)}</strong> (excl. GST).
            </p>
            {supplierHandoffData.supplierGroups?.length > 1 ? (
              <p className="screen-print-diary__handoff-note">
                Selected entries span <strong>{supplierHandoffData.supplierGroups.length}</strong>{' '}
                publisher/branch scopes. Vendor bills are recorded per Publisher — choose a batch below:
              </p>
            ) : null}
            <ul className="screen-print-diary__handoff-list">
              {supplierHandoffData.entries.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.roNumber} · {item.supplierName} ({formatDateDDMMYYYY(item.publishDate)})
                  </span>
                  <strong className="tabular-nums">
                    {formatCurrencyINR(item.netSupplierCost ?? item.netCost ?? 0)}
                  </strong>
                </li>
              ))}
            </ul>
            <div className="screen-print-diary__handoff-actions">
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
                    navigate(`/billing/publisher-bills/print/create?${params.toString()}`);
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

export default PrintMediaDiary;
