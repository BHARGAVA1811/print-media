import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Receipt } from 'lucide-react';
import {
  Button,
  ClientBillReportFilters,
  ClientBillStatusBadge,
  EmptyState,
  Pagination,
  ROStatusBadge,
  SearchableDropdown,
} from '../../../../components';
import { clientBillReportGatewayService } from '../../../../services/clientBillReportGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './PrintClientBillsPending.css';

const DATE_PRESETS = [
  { value: 'this_fy', label: 'All FY Dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

export function PrintClientBillsPending() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [clientId, setClientId] = useState('');
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [supplierAccountId, setSupplierAccountId] = useState('');
  const [publicationId, setPublicationId] = useState('');
  const [editionId, setEditionId] = useState('');
  const [roNumber, setRoNumber] = useState('');

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [editions, setEditions] = useState([]);

  const [pagedItems, setPagedItems] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(25);
  const [summary, setSummary] = useState({
    unbilledEntries: 0,
    clientsPending: 0,
    estimatedUnbilledValue: 0,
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
      billingMasterService.getClients({ companyId, status: 'all' }),
      billingMasterService.getPublishers({ companyId, mediaType: 'Print Media' }),
      billingMasterService.getPublications({ companyId, mediaType: 'Print Media' }),
      billingMasterService.getEditions({ companyId }),
    ])
      .then(([c, s, p, e]) => {
        if (!active) return;
        setClients(Array.isArray(c) ? c : []);
        setSuppliers(Array.isArray(s) ? s : []);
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
    clientBillReportGatewayService
      .getPendingPrintBillsReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        fy: selectedFY,
        datePreset,
        customStart,
        customEnd,
        clientId,
        supplierAccountId,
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
        setSummary(
          res.summary || {
            unbilledEntries: 0,
            clientsPending: 0,
            estimatedUnbilledValue: 0,
          }
        );
        setSelectedIds([]);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        addToast({ type: 'error', title: 'Register Error', message: err.message });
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
    clientId,
    supplierAccountId,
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

  const handleCreateBill = (targetRows) => {
    const list = targetRows && targetRows.length > 0 ? targetRows : selectedEntries;
    if (list.length === 0) return;

    const uniqueClients = new Set(list.map((r) => r.clientId));
    const uniqueBranches = new Set(list.map((r) => r.branchId));
    if (uniqueClients.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Clients Selected',
        message: 'Invoices must belong to a single Client. Select entries for one client at a time.',
      });
      return;
    }
    if (uniqueBranches.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Branches Selected',
        message: 'Select entries belonging to one billing Branch at a time.',
      });
      return;
    }

    const first = list[0];
    const params = new URLSearchParams({
      clientId: first.clientId,
      branchId: first.branchId,
      roEntryIds: list.map((r) => r.releaseOrderEntryId).join(','),
    });
    navigate(`/billing/client-bills/print/create?${params.toString()}`);
  };

  const handleExportCsv = async () => {
    try {
      const count = await clientBillReportGatewayService.exportPendingPrintBillsCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          fy: selectedFY,
          datePreset,
          customStart,
          customEnd,
          clientId,
          supplierAccountId,
          publicationId,
          editionId,
          roNumber,
        },
        allRows
      );
      addToast({
        type: 'success',
        title: 'CSV Exported',
        message: count >= 0 ? `${count} record(s) downloaded.` : 'Pending print bills CSV downloaded.',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  };

  return (
    <div className="screen-pcbp">
      <ClientBillReportFilters
        title="Print Client Bill Register (Pending Billing)"
        subtitle="Displays Published & unbilled Print Release Order entries awaiting Client Invoice generation (distinct from unpaid issued bills)."
        docPage="Doc p.11"
        loading={loading}
        hasRows={totalItems > 0}
        onRun={handleRun}
        onReset={() => {
          setBranchOverride('ALL');
          setClientId('');
          setDatePreset('this_fy');
          setCustomStart('');
          setCustomEnd('');
          setSupplierAccountId('');
          setPublicationId('');
          setEditionId('');
          setRoNumber('');
          setCurrentPage(1);
        }}
        onBack={() => navigate('/billing/client-bills')}
        onPrintReport={() => window.print()}
        onExportCsv={handleExportCsv}
        extraActions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Receipt}
            disabled={selectedEntries.length === 0}
            onClick={() => handleCreateBill(selectedEntries)}
          >
            Create Client Bill ({selectedEntries.length})
          </Button>
        }
      >
        <label className="screen-pcbp__field">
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

        <div className="screen-pcbp__field">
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

        <label className="screen-pcbp__field">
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
            <label className="screen-pcbp__field">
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
            <label className="screen-pcbp__field">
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

        <label className="screen-pcbp__field">
          <span>Publisher</span>
          <select
            value={supplierAccountId}
            onChange={(e) => {
              setSupplierAccountId(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">All Publishers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-pcbp__field">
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

        <label className="screen-pcbp__field">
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

        <label className="screen-pcbp__field">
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
      </ClientBillReportFilters>

      <section className="screen-pcbp__summary">
        <div>
          <span>Unbilled Advertisement Entries</span>
          <strong>{summary.unbilledEntries}</strong>
        </div>
        <div>
          <span>Clients Pending Billing</span>
          <strong>{summary.clientsPending}</strong>
        </div>
        <div>
          <span>Estimated Unbilled Value (excl. GST)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.estimatedUnbilledValue)}</strong>
        </div>
      </section>

      <section className="screen-pcbp__table-card">
        {loading ? (
          <div className="screen-pcbp__state">Scanning Published Print ROs...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Unbilled Published Print Entries"
            description="All Published Print Release Order entries in this scope have already been invoiced, or await Publication Confirmation in Print Media Diary."
          />
        ) : (
          <div className="screen-pcbp__scroll">
            <table className="screen-pcbp__table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>Select</th>
                  <th>Client</th>
                  <th>RO Number</th>
                  <th>Publish Date</th>
                  <th>Publisher</th>
                  <th>Publication</th>
                  <th>Edition</th>
                  <th>Adv. Size</th>
                  <th className="is-num">Client Value</th>
                  <th>Execution</th>
                  <th>Billing Status</th>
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
                      <strong>{row.clientName}</strong>
                      <div className="screen-pcbp__sub">{row.branchId}</div>
                    </td>
                    <td>{row.roNumber}</td>
                    <td>{formatDateDDMMYYYY(row.publishDate)}</td>
                    <td>{row.supplierName}</td>
                    <td>{row.publicationName}</td>
                    <td>{row.editionName}</td>
                    <td>{row.advertisementSize}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(row.clientValue)}</strong>
                    </td>
                    <td>
                      <ROStatusBadge status={row.executionStatus} />
                    </td>
                    <td>
                      <ClientBillStatusBadge status={row.billingStatus} />
                    </td>
                    <td className="is-actions">
                      <div className="screen-pcbp__row-acts">
                        <button
                          type="button"
                          className="screen-pcbp__ibtn"
                          title="View Release Order"
                          onClick={() => navigate(`/billing/release-orders/print/${row.roId}`)}
                        >
                          <ExternalLink size={14} />
                        </button>
                        <button
                          type="button"
                          className="screen-pcbp__ibtn is-primary"
                          title="Create Client Bill for Entry"
                          onClick={() => handleCreateBill([row])}
                        >
                          <Receipt size={14} />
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
          <div className="screen-pcbp__pagination">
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

export default PrintClientBillsPending;
