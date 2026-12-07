import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, RefreshCw, RotateCw, Search } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  OrderRowActions,
  Pagination,
  ROCancelModal,
  RODocumentPreview,
  ROStatusBadge,
  SearchableDropdown,
} from '../../../../components';
import { printROService } from '../../../../services/printROService';
import { PRINT_EXECUTION_STATUSES, RO_LIFECYCLE_STATUSES } from '../../../../services/releaseOrderService';
import { orderService } from '../../../../services/orderService';
import { accountService } from '../../../../services/accountService';
import { publicationService } from '../../../../services/publicationService';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { usePagination } from '../../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { exportRowsToCsv } from '../../../../utils/exportCsv';
import './PrintROList.css';

export function PrintROList() {
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [ros, setRos] = useState([]);
  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [executives, setExecutives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [orderNumberFilter, setOrderNumberFilter] = useState('');
  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [clientFilter, setClientFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [publicationFilter, setPublicationFilter] = useState('');
  const [executiveFilter, setExecutiveFilter] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [executionFilter, setExecutionFilter] = useState('all');
  const [roStartDate, setRoStartDate] = useState('');
  const [roEndDate, setRoEndDate] = useState('');
  const [execStartDate, setExecStartDate] = useState('');
  const [execEndDate, setExecEndDate] = useState('');

  const [previewRo, setPreviewRo] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      printROService.getPrintROs({ companyId, financialYearId }),
      accountService.getAll({ companyId, accountCategory: 'Client' }),
      accountService.getSupplierAccounts({ companyId, mediaType: 'Print Media', includeInactive: true }),
      publicationService.getAll({ companyId, mediaType: 'Print Media' }),
      orderService.getExecutives({ companyId, includeInactive: true }),
    ])
      .then(([roList, cliList, supList, pubList, execList]) => {
        if (!active) return;
        setRos(roList);
        setClients(cliList);
        setSuppliers(supList);
        setPublications(pubList);
        setExecutives(execList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Print Media Release Orders.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [companyId, financialYearId, reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const oq = orderNumberFilter.trim().toLowerCase();
    return ros.filter((r) => {
      if (branchFilter && branchFilter !== 'ALL' && r.branchId !== branchFilter) return false;
      if (clientFilter && r.clientId !== clientFilter) return false;
      if (supplierFilter && r.supplierAccountId !== supplierFilter) return false;
      if (
        publicationFilter &&
        r.publicationId !== publicationFilter &&
        !(r.entries || []).some((e) => e.publicationId === publicationFilter)
      ) {
        return false;
      }
      if (executiveFilter && r.executiveId !== executiveFilter) return false;
      if (lifecycleFilter !== 'all' && r.lifecycleStatus !== lifecycleFilter) return false;
      if (
        executionFilter !== 'all' &&
        !(r.entries || []).some((e) => e.executionStatus === executionFilter)
      ) {
        return false;
      }
      if (roStartDate && r.roDate < roStartDate) return false;
      if (roEndDate && r.roDate > roEndDate) return false;
      if (execStartDate || execEndDate) {
        const matchesDate = (r.entries || []).some((e) => {
          if (execStartDate && e.publishDate < execStartDate) return false;
          if (execEndDate && e.publishDate > execEndDate) return false;
          return true;
        });
        if (!matchesDate) return false;
      }
      if (oq && !(r.sourceOrderNumber || '').toLowerCase().includes(oq)) return false;
      if (!q) return true;
      return (
        r.roNumber.toLowerCase().includes(q) ||
        (r.sourceOrderNumber || '').toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q) ||
        r.publicationName.toLowerCase().includes(q) ||
        (r.caption || '').toLowerCase().includes(q)
      );
    });
  }, [
    ros,
    searchQuery,
    orderNumberFilter,
    branchFilter,
    clientFilter,
    supplierFilter,
    publicationFilter,
    executiveFilter,
    lifecycleFilter,
    executionFilter,
    roStartDate,
    roEndDate,
    execStartDate,
    execEndDate,
  ]);

  const summary = useMemo(() => {
    const issued = filtered.filter((r) => r.lifecycleStatus === 'Issued');
    const pendingEntries = issued.reduce(
      (sum, r) => sum + (r.entries || []).filter((e) => e.executionStatus === 'Pending').length,
      0
    );
    const completedEntries = issued.reduce(
      (sum, r) => sum + (r.entries || []).filter((e) => e.executionStatus === 'Published').length,
      0
    );
    return {
      totalROs: filtered.length,
      draftROs: filtered.filter((r) => r.lifecycleStatus === 'Draft').length,
      issuedROs: issued.length,
      cancelledROs: filtered.filter((r) => r.lifecycleStatus === 'Cancelled').length,
      pendingEntries,
      completedEntries,
    };
  }, [filtered]);

  const { currentPage, pageSize, totalItems, pagedItems, setCurrentPage, setPageSize } =
    usePagination(filtered, 10);

  const handleDuplicate = async (row) => {
    try {
      const copy = await printROService.duplicateRO(row.id, {
        companyId,
        branchId: row.branchId,
        financialYearId,
        createdBy: user?.username || 'admin',
      });
      addToast({
        type: 'success',
        title: 'Duplicated as Draft RO',
        message: `Created ${copy.roNumber}. Source Order links cleared.`,
      });
      navigate(`/billing/release-orders/print/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    }
  };

  const handleCancelRO = async (reason) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await printROService.cancelRO(cancelTarget.id, reason);
      addToast({
        type: 'info',
        title: 'Release Order Cancelled',
        message: `${cancelTarget.roNumber} cancelled; source order progress recalculated.`,
      });
      setCancelTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Cancellation Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await printROService.deleteDraft(deleteTarget.id);
      addToast({
        type: 'success',
        title: 'Draft Deleted',
        message: `${deleteTarget.roNumber} removed.`,
      });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'roNumber', header: 'RO Number', sortable: true },
    {
      key: 'roDate',
      header: 'RO Date',
      sortable: true,
      render: (v) => formatDateDDMMYYYY(v),
    },
    {
      key: 'sourceOrderNumber',
      header: 'Order Form No',
      sortable: true,
      render: (v, row) => v || (row.sourceType === 'DIRECT' ? 'Direct RO' : '—'),
    },
    { key: 'clientName', header: 'Client', sortable: true },
    { key: 'supplierName', header: 'Publisher', sortable: true },
    { key: 'publicationName', header: 'Publication', sortable: true },
    { key: 'dateRangeLabel', header: 'Publish Date(s)', sortable: true },
    { key: 'entryCount', header: 'Entries', sortable: true, align: 'right' },
    {
      key: 'totalClientValue',
      header: 'Client Value',
      sortable: true,
      align: 'right',
      render: (v) => <span className="tabular-nums">{formatCurrencyINR(v)}</span>,
    },
    {
      key: 'totalSupplierValue',
      header: 'Publisher Value',
      sortable: true,
      align: 'right',
      render: (v) => <span className="tabular-nums">{formatCurrencyINR(v)}</span>,
    },
    {
      key: 'lifecycleStatus',
      header: 'RO Status',
      sortable: true,
      render: (v) => <ROStatusBadge status={v} />,
    },
    {
      key: '__actions',
      header: 'Actions',
      align: 'right',
      width: '148px',
      render: (_, row) => (
        <OrderRowActions
          order={row}
          onView={(r) => navigate(`/billing/release-orders/print/${r.id}`)}
          onEdit={(r) => navigate(`/billing/release-orders/print/${r.id}/edit`)}
          onPrint={setPreviewRo}
          onDuplicate={handleDuplicate}
          onCancel={setCancelTarget}
          onDeleteDraft={setDeleteTarget}
        />
      ),
    },
  ];

  const resetFilters = () => {
    setSearchQuery('');
    setOrderNumberFilter('');
    setBranchOverride(null);
    setClientFilter('');
    setSupplierFilter('');
    setPublicationFilter('');
    setExecutiveFilter('');
    setLifecycleFilter('all');
    setExecutionFilter('all');
    setRoStartDate('');
    setRoEndDate('');
    setExecStartDate('');
    setExecEndDate('');
  };

  return (
    <div className="screen-print-ro-list">
      <header className="screen-print-ro-list__header">
        <div className="screen-print-ro-list__top">
          <div>
            <div className="screen-print-ro-list__title-row">
              <h1>Print Media Release Orders</h1>
              <span className="screen-print-ro-list__doc">Doc p.4</span>
            </div>
            <p className="screen-print-ro-list__desc">
              Issue Print Release Orders from confirmed Order Forms or direct bookings, track entry execution, and print publisher-facing A4 documents.
            </p>
          </div>
          <div className="screen-print-ro-list__actions">
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              loading={loading}
              onClick={() => {
                setLoading(true);
                setReloadTick((t) => t + 1);
              }}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              disabled={filtered.length === 0}
              onClick={() =>
                exportRowsToCsv('print-release-orders.csv', columns.slice(0, -1), filtered)
              }
            >
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => navigate('/billing/release-orders/print/create')}
            >
              Create Print RO
            </Button>
          </div>
        </div>

        {/* Summary Cards separating RO counts vs Advertisement Entry counts */}
        <div className="screen-print-ro-list__summary">
          <div className="screen-print-ro-list__stat">
            <span>Total ROs</span>
            <strong>{summary.totalROs}</strong>
          </div>
          <div className="screen-print-ro-list__stat">
            <span>Draft ROs</span>
            <strong>{summary.draftROs}</strong>
          </div>
          <div className="screen-print-ro-list__stat is-info">
            <span>Issued ROs</span>
            <strong>{summary.issuedROs}</strong>
          </div>
          <div className="screen-print-ro-list__stat is-warn">
            <span>Pending Ad Entries</span>
            <strong>{summary.pendingEntries}</strong>
          </div>
          <div className="screen-print-ro-list__stat is-ok">
            <span>Published Ad Entries</span>
            <strong>{summary.completedEntries}</strong>
          </div>
          <div className="screen-print-ro-list__stat">
            <span>Cancelled ROs</span>
            <strong>{summary.cancelledROs}</strong>
          </div>
        </div>
      </header>

      <section className="screen-print-ro-list__filters">
        <div className="screen-print-ro-list__filter-grid">
          <div className="screen-print-ro-list__field">
            <span>RO No / Search</span>
            <div className="screen-print-ro-list__search-box">
              <Search size={14} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="RO no, client, publisher..."
              />
            </div>
          </div>

          <label className="screen-print-ro-list__field">
            <span>Order Form No</span>
            <input
              type="text"
              className="screen-print-ro-list__input"
              value={orderNumberFilter}
              onChange={(e) => setOrderNumberFilter(e.target.value)}
              placeholder="e.g., BHM-26-27-P-0001"
            />
          </label>

          <label className="screen-print-ro-list__field">
            <span>Branch</span>
            <select
              className="screen-print-ro-list__input"
              value={branchFilter}
              onChange={(e) => setBranchOverride(e.target.value)}
            >
              <option value="ALL">All Branches</option>
              {MOCK_BRANCHES.map((b) => (
                <option key={b.code} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <SearchableDropdown
            label="Client"
            options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={clientFilter}
            onChange={setClientFilter}
            placeholder="All Clients..."
          />

          <SearchableDropdown
            label="Publisher"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierFilter}
            onChange={(v) => {
              setSupplierFilter(v);
              setPublicationFilter('');
            }}
            placeholder="All Publishers..."
          />

          <SearchableDropdown
            label="Publication"
            options={publications
              .filter((p) => !supplierFilter || p.supplierId === supplierFilter)
              .map((p) => ({ value: p.id, label: p.name, meta: p.code }))}
            value={publicationFilter}
            onChange={setPublicationFilter}
            placeholder="All Publications..."
          />

          <SearchableDropdown
            label="Executive"
            options={executives.map((e) => ({ value: e.id, label: e.name, meta: e.code }))}
            value={executiveFilter}
            onChange={setExecutiveFilter}
            placeholder="All Executives..."
          />

          <label className="screen-print-ro-list__field">
            <span>RO Status</span>
            <select
              className="screen-print-ro-list__input"
              value={lifecycleFilter}
              onChange={(e) => setLifecycleFilter(e.target.value)}
            >
              <option value="all">All Lifecycle Statuses</option>
              {RO_LIFECYCLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-print-ro-list__field">
            <span>Ad Execution Status</span>
            <select
              className="screen-print-ro-list__input"
              value={executionFilter}
              onChange={(e) => setExecutionFilter(e.target.value)}
            >
              <option value="all">All Execution Statuses</option>
              {PRINT_EXECUTION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-print-ro-list__field">
            <span>RO Date From</span>
            <input
              type="date"
              className="screen-print-ro-list__input"
              value={roStartDate}
              onChange={(e) => setRoStartDate(e.target.value)}
            />
          </label>

          <label className="screen-print-ro-list__field">
            <span>RO Date To</span>
            <input
              type="date"
              className="screen-print-ro-list__input"
              value={roEndDate}
              onChange={(e) => setRoEndDate(e.target.value)}
            />
          </label>

          <label className="screen-print-ro-list__field">
            <span>Publish Date From</span>
            <input
              type="date"
              className="screen-print-ro-list__input"
              value={execStartDate}
              onChange={(e) => setExecStartDate(e.target.value)}
            />
          </label>

          <label className="screen-print-ro-list__field">
            <span>Publish Date To</span>
            <input
              type="date"
              className="screen-print-ro-list__input"
              value={execEndDate}
              onChange={(e) => setExecEndDate(e.target.value)}
            />
          </label>

          <div className="screen-print-ro-list__reset-wrap">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </div>
      </section>

      {error ? (
        <div className="screen-print-ro-list__error">
          <p>{error}</p>
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div className="screen-print-ro-list__table-card">
          <DataTable
            columns={columns}
            data={loading ? [] : pagedItems}
            rowKey="id"
            onRowClick={(row) => navigate(`/billing/release-orders/print/${row.id}`)}
            emptyTitle={loading ? 'Loading Print Release Orders...' : 'No Print Release Orders Found'}
            emptyDescription="Create a Release Order from an approved Order Form or relax your filters."
          />
          {!loading && totalItems > 0 ? (
            <div className="screen-print-ro-list__pagination">
              <Pagination
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          ) : null}
        </div>
      )}

      <RODocumentPreview
        isOpen={Boolean(previewRo)}
        ro={previewRo}
        company={selectedCompany}
        onClose={() => setPreviewRo(null)}
      />

      <ROCancelModal
        isOpen={Boolean(cancelTarget)}
        ro={cancelTarget}
        loading={busy}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelRO}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteDraft}
        title="Delete Draft Release Order"
        message={`Delete draft RO "${deleteTarget?.roNumber}"? Issued Release Orders cannot be deleted.`}
        confirmLabel="Delete Draft"
        tone="danger"
      />
    </div>
  );
}

export default PrintROList;
