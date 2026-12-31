import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, FileSpreadsheet } from 'lucide-react';
import {
  Button,
  EmptyState,
  Pagination,
  ROStatusBadge,
  SearchableDropdown,
  SupplierBillReportFilters,
  SupplierBillStatusBadge,
} from '../../../../components';
import { supplierBillReportGatewayService } from '../../../../services/supplierBillReportGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './PublisherBillsPending.css';

const DATE_PRESETS = [
  { value: 'this_fy', label: 'All FY Dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Previous Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

export function PublisherBillsPending() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [supplierId, setSupplierId] = useState('');
  const [clientId, setClientId] = useState('');
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [publicationId, setPublicationId] = useState('');
  const [editionId, setEditionId] = useState('');
  const [roNumber, setRoNumber] = useState('');

  const [suppliers, setSuppliers] = useState([]);
  const [clients, setClients] = useState([]);
  const [publications, setPublications] = useState([]);
  const [editions, setEditions] = useState([]);

  const [pagedItems, setPagedItems] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(25);
  const [summary, setSummary] = useState({
    pendingEntries: 0,
    suppliersPending: 0,
    estimatedUnrecordedCost: 0,
  });
  const [loading, setLoading] = useState(true);
  const [runTick, setRunTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);

  const setPageSize = (sz) => {
    setPageSizeState(sz);
    setCurrentPage(1);
  };

  useEffect(() => {
    let active = true;
    if (!companyId) return undefined;
    Promise.all([
      billingMasterService.getPublishers({ companyId, mediaType: 'Print Media' }),
      billingMasterService.getClients({ companyId, status: 'all' }),
      billingMasterService.getPublications({ companyId, mediaType: 'Print Media' }),
      billingMasterService.getEditions({ companyId, mediaType: 'Print Media' }),
    ])
      .then(([s, c, p, e]) => {
        if (!active) return;
        setSuppliers(Array.isArray(s) ? s : []);
        setClients(Array.isArray(c) ? c : []);
        setPublications(Array.isArray(p) ? p : []);
        setEditions(Array.isArray(e) ? e : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [companyId]);

  const handleRun = useCallback(() => {
    setLoading(true);
    setCurrentPage(1);
    setRunTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    setLoading(true);
    supplierBillReportGatewayService
      .getPublisherBillsPending({
        companyId,
        branchId: branchFilter,
        financialYearId,
        fy: selectedFY,
        datePreset,
        customStart,
        customEnd,
        supplierId,
        clientId,
        publicationId,
        editionId,
        roNumber,
        page: currentPage,
        pageSize,
      })
      .then((res) => {
        if (!active) return;
        setPagedItems(res.rows || []);
        setAllRows(res.allRows || res.rows || []);
        setTotalItems(Number(res.totalCount ?? 0));
        setSummary(res.summary || { pendingEntries: 0, suppliersPending: 0, estimatedUnrecordedCost: 0 });
        setSelectedIds([]);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        addToast({ type: 'error', title: 'Report Error', message: err.message });
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    selectedFY,
    datePreset,
    customStart,
    customEnd,
    supplierId,
    clientId,
    publicationId,
    editionId,
    roNumber,
    currentPage,
    pageSize,
    runTick,
    addToast,
  ]);

  const selectedEntries = useMemo(
    () => pagedItems.filter((r) => selectedIds.includes(r.releaseOrderEntryId)),
    [pagedItems, selectedIds]
  );

  const toggleRow = (entryId) => {
    setSelectedIds((prev) =>
      prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId]
    );
  };

  const handleRecordBill = (targetRows) => {
    const list = targetRows && targetRows.length > 0 ? targetRows : selectedEntries;
    if (list.length === 0) return;

    const uniqueSups = new Set(list.map((r) => r.supplierId));
    const uniqueBranches = new Set(list.map((r) => r.branchId));
    if (uniqueSups.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Publishers Selected',
        message: 'Select entries for one Publisher at a time before recording a Publisher Bill.',
      });
      return;
    }
    if (uniqueBranches.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Branches Selected',
        message: 'Select entries belonging to one billing Branch.',
      });
      return;
    }

    const first = list[0];
    const params = new URLSearchParams({
      supplierId: first.supplierId,
      branchId: first.branchId,
      roEntryIds: list.map((r) => r.releaseOrderEntryId).join(','),
    });
    const uniqueClients = new Set(list.map((r) => r.clientId).filter(Boolean));
    if (uniqueClients.size === 1) params.set('clientId', first.clientId);
    navigate(`/billing/publisher-bills/print/create?${params.toString()}`);
  };

  const handleExportCsv = async () => {
    try {
      const count = await supplierBillReportGatewayService.exportPublisherBillsPendingCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          fy: selectedFY,
          datePreset,
          customStart,
          customEnd,
          supplierId,
          clientId,
          publicationId,
          editionId,
          roNumber,
        },
        allRows
      );
      addToast({
        type: 'success',
        title: 'CSV Exported',
        message: count >= 0 ? `${count} record(s) downloaded.` : 'Publisher bills pending CSV downloaded.',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  };

  return (
    <div className="screen-pbp">
      <SupplierBillReportFilters
        title="Print — Publisher Bills Pending"
        subtitle="Published Print Release Order entries without a Recorded Publisher Bill (distinct from unpaid recorded vendor bills)."
        docPage="Doc p.12–13"
        loading={loading}
        hasRows={totalItems > 0}
        onRun={handleRun}
        onReset={() => {
          setBranchOverride('ALL');
          setSupplierId('');
          setClientId('');
          setDatePreset('this_fy');
          setCustomStart('');
          setCustomEnd('');
          setPublicationId('');
          setEditionId('');
          setRoNumber('');
          setCurrentPage(1);
        }}
        onBack={() => navigate('/billing/publisher-bills')}
        onPrintReport={() => window.print()}
        onExportCsv={handleExportCsv}
        extraActions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={FileSpreadsheet}
            disabled={selectedEntries.length === 0}
            onClick={() => handleRecordBill(selectedEntries)}
          >
            Record Publisher Bill ({selectedEntries.length})
          </Button>
        }
      >
        <label className="screen-pbp__field">
          <span>
            Branch <em>*</em>
          </span>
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

        <div className="screen-pbp__field">
          <SearchableDropdown
            label="Publisher"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierId}
            onChange={(val) => {
              setSupplierId(val);
              setCurrentPage(1);
            }}
            placeholder="All Publishers..."
          />
        </div>

        <label className="screen-pbp__field">
          <span>Date Range (Publish Date)</span>
          <select
            value={datePreset}
            onChange={(e) => {
              setDatePreset(e.target.value);
              setCurrentPage(1);
            }}
          >
            {DATE_PRESETS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        {datePreset === 'custom' ? (
          <>
            <label className="screen-pbp__field">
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
            <label className="screen-pbp__field">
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

        <div className="screen-pbp__field">
          <SearchableDropdown
            label="Client"
            options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={clientId}
            onChange={(val) => {
              setClientId(val);
              setCurrentPage(1);
            }}
            placeholder="All Clients..."
          />
        </div>

        <label className="screen-pbp__field">
          <span>Publication</span>
          <select
            value={publicationId}
            onChange={(e) => {
              setPublicationId(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">All Publications</option>
            {publications.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-pbp__field">
          <span>Edition</span>
          <select
            value={editionId}
            onChange={(e) => {
              setEditionId(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">All Editions</option>
            {editions.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-pbp__field">
          <span>RO Number</span>
          <input
            type="text"
            placeholder="Search RO No..."
            value={roNumber}
            onChange={(e) => {
              setRoNumber(e.target.value);
              setCurrentPage(1);
            }}
          />
        </label>
      </SupplierBillReportFilters>

      <section className="screen-pbp__summary">
        <div>
          <span>Pending Advertisement Entries</span>
          <strong>{summary.pendingEntries}</strong>
        </div>
        <div>
          <span>Publishers Pending Billing</span>
          <strong>{summary.suppliersPending}</strong>
        </div>
        <div>
          <span>Estimated Unrecorded Publisher Cost</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.estimatedUnrecordedCost)}</strong>
        </div>
      </section>

      <section className="screen-pbp__table-card">
        {loading ? (
          <div className="screen-pbp__state">Scanning Published Print ROs...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Unrecorded Publisher Entries"
            description="All Published Print RO entries in scope already have Recorded Publisher Bills."
          />
        ) : (
          <div className="screen-pbp__scroll">
            <table className="screen-pbp__table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>Select</th>
                  <th>Publisher</th>
                  <th>Client</th>
                  <th>RO Number</th>
                  <th>Publication</th>
                  <th>Edition</th>
                  <th>Publish Date</th>
                  <th>Adv. Size</th>
                  <th className="is-num">Expected Cost</th>
                  <th>Execution</th>
                  <th>Supplier Billing</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((row) => (
                  <tr key={row.releaseOrderEntryId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.releaseOrderEntryId)}
                        onChange={() => toggleRow(row.releaseOrderEntryId)}
                      />
                    </td>
                    <td>
                      <strong>{row.supplierName}</strong>
                      <div className="screen-pbp__sub">{row.branchId}</div>
                    </td>
                    <td>{row.clientName}</td>
                    <td>{row.roNumber}</td>
                    <td>{row.publicationName}</td>
                    <td>{row.editionName}</td>
                    <td>{formatDateDDMMYYYY(row.publishDate)}</td>
                    <td>{row.advertisementSize}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(row.expectedSupplierCost)}</strong>
                    </td>
                    <td>
                      <ROStatusBadge status={row.executionStatus} />
                    </td>
                    <td>
                      <SupplierBillStatusBadge status={row.publisherBillingStatus} />
                    </td>
                    <td className="is-actions">
                      <div className="screen-pbp__row-acts">
                        <button
                          type="button"
                          className="screen-pbp__ibtn"
                          title="View Release Order"
                          onClick={() => navigate(`/billing/release-orders/print/${row.roId}`)}
                        >
                          <ExternalLink size={14} />
                        </button>
                        <button
                          type="button"
                          className="screen-pbp__ibtn is-primary"
                          title="Record Publisher Bill"
                          onClick={() => handleRecordBill([row])}
                        >
                          <FileSpreadsheet size={14} />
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
          <div className="screen-pbp__pagination">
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
    </div>
  );
}

export default PublisherBillsPending;
