import { useEffect, useState } from 'react';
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
import { electronicReleaseOrderService } from '../../../../services/electronicReleaseOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import {
  ELECTRONIC_EXECUTION_STATUSES,
  RO_LIFECYCLE_STATUSES,
} from '../../../../services/releaseOrderService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ElectronicROList.css';

const EMPTY_SUMMARY = {
  totalROs: 0,
  draftROs: 0,
  issuedROs: 0,
  pendingEntries: 0,
  completedEntries: 0,
  cancelledROs: 0,
};

export function ElectronicROList() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [ros, setRos] = useState([]);
  const [allFilteredRos, setAllFilteredRos] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [totalItems, setTotalItems] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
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
  const [channelFilter, setChannelFilter] = useState('');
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

  // Load filter dropdown master records scoped to company
  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterService.getClients({ companyId }),
      billingMasterService.getPublishers({
        companyId,
        mediaType: 'Electronic Media',
        includeInactive: true,
      }),
      billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getExecutives({ companyId, includeInactive: true }),
    ])
      .then(([cliList, supList, chnList, execList]) => {
        if (!active) return;
        setClients(Array.isArray(cliList) ? cliList : []);
        setSuppliers(Array.isArray(supList) ? supList : []);
        setChannels(Array.isArray(chnList) ? chnList : []);
        setExecutives(Array.isArray(execList) ? execList : []);
      })
      .catch((err) => {
        if (!active) return;
        addToast({
          type: 'error',
          title: 'Failed to Load Filters',
          message: err.message || 'Unable to load filter dropdown masters.',
        });
      });

    return () => {
      active = false;
    };
  }, [companyId, addToast]);

  // Load filtered Electronic ROs, 6 KPI summary counts, and pagination metadata
  useEffect(() => {
    let active = true;
    setLoading(true);
    electronicReleaseOrderService
      .listPaged({
        companyId,
        branchId: branchFilter,
        financialYearId,
        search: searchQuery,
        orderNumber: orderNumberFilter,
        clientId: clientFilter,
        supplierAccountId: supplierFilter,
        channelId: channelFilter,
        executiveId: executiveFilter,
        lifecycleStatus: lifecycleFilter,
        executionStatus: executionFilter,
        roStartDate,
        roEndDate,
        telecastStartDate: execStartDate,
        telecastEndDate: execEndDate,
        page: currentPage,
        pageSize,
      })
      .then((res) => {
        if (!active) return;
        setRos(res.items || []);
        setAllFilteredRos(res.allFiltered || res.items || []);
        setTotalItems(Number(res.totalCount ?? 0));
        setSummary(res.summary || EMPTY_SUMMARY);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Electronic Media Release Orders.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    searchQuery,
    orderNumberFilter,
    clientFilter,
    supplierFilter,
    channelFilter,
    executiveFilter,
    lifecycleFilter,
    executionFilter,
    roStartDate,
    roEndDate,
    execStartDate,
    execEndDate,
    currentPage,
    pageSize,
    reloadTick,
  ]);

  const handleDuplicate = async (row) => {
    try {
      const copy = await electronicReleaseOrderService.duplicateRO(row.id, {
        companyId,
        branchId: row.branchId,
        financialYearId,
        createdBy: user?.username || 'admin',
      });
      addToast({
        type: 'success',
        title: 'Duplicated as Draft RO',
        message: `Created ${copy.roNumber}.`,
      });
      navigate(`/billing/release-orders/electronic/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    }
  };

  const handleCancelRO = async (reason) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await electronicReleaseOrderService.cancelRO(cancelTarget.id, reason);
      addToast({
        type: 'info',
        title: 'Release Order Cancelled',
        message: `${cancelTarget.roNumber} marked Cancelled.`,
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
      await electronicReleaseOrderService.deleteDraft(deleteTarget.id);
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
    { key: 'supplierName', header: 'Channel Account', sortable: true },
    { key: 'publicationName', header: 'Channel', sortable: true },
    { key: 'programmeName', header: 'Programme', sortable: true },
    { key: 'dateRangeLabel', header: 'Telecast Date(s)', sortable: true },
    { key: 'entryCount', header: 'Spots', sortable: true, align: 'right' },
    {
      key: 'totalClientValue',
      header: 'Client Value',
      sortable: true,
      align: 'right',
      render: (v) => <span className="tabular-nums">{formatCurrencyINR(v)}</span>,
    },
    {
      key: 'totalSupplierValue',
      header: 'Media Co. Value',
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
          onView={(r) => navigate(`/billing/release-orders/electronic/${r.id}`)}
          onEdit={(r) => navigate(`/billing/release-orders/electronic/${r.id}/edit`)}
          onPrint={setPreviewRo}
          onDuplicate={handleDuplicate}
          onCancel={setCancelTarget}
          onDeleteDraft={setDeleteTarget}
        />
      ),
    },
  ];

  const handleExportCsv = async () => {
    try {
      await electronicReleaseOrderService.exportCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          search: searchQuery,
          orderNumber: orderNumberFilter,
          clientId: clientFilter,
          supplierAccountId: supplierFilter,
          channelId: channelFilter,
          executiveId: executiveFilter,
          lifecycleStatus: lifecycleFilter,
          executionStatus: executionFilter,
          roStartDate,
          roEndDate,
          telecastStartDate: execStartDate,
          telecastEndDate: execEndDate,
        },
        columns.slice(0, -1),
        allFilteredRos
      );
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message || 'Unable to export CSV.' });
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setOrderNumberFilter('');
    setBranchOverride(null);
    setClientFilter('');
    setSupplierFilter('');
    setChannelFilter('');
    setExecutiveFilter('');
    setLifecycleFilter('all');
    setExecutionFilter('all');
    setRoStartDate('');
    setRoEndDate('');
    setExecStartDate('');
    setExecEndDate('');
    setCurrentPage(1);
  };

  return (
    <div className="screen-elec-ro-list">
      <header className="screen-elec-ro-list__header">
        <div className="screen-elec-ro-list__top">
          <div>
            <div className="screen-elec-ro-list__title-row">
              <h1>Electronic Media Release Orders</h1>
              <span className="screen-elec-ro-list__doc">Doc p.5, 7</span>
            </div>
          </div>
          <div className="screen-elec-ro-list__actions">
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
              disabled={totalItems === 0}
              onClick={handleExportCsv}
            >
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => navigate('/billing/release-orders/electronic/create')}
            >
              Create Electronic RO
            </Button>
          </div>
        </div>

        <div className="screen-elec-ro-list__summary">
          <div className="screen-elec-ro-list__stat">
            <span>Total ROs</span>
            <strong>{summary.totalROs}</strong>
          </div>
          <div className="screen-elec-ro-list__stat">
            <span>Draft ROs</span>
            <strong>{summary.draftROs}</strong>
          </div>
          <div className="screen-elec-ro-list__stat is-info">
            <span>Issued ROs</span>
            <strong>{summary.issuedROs}</strong>
          </div>
          <div className="screen-elec-ro-list__stat is-warn">
            <span>Pending Telecasts</span>
            <strong>{summary.pendingEntries}</strong>
          </div>
          <div className="screen-elec-ro-list__stat is-ok">
            <span>Telecast Completed</span>
            <strong>{summary.completedEntries}</strong>
          </div>
          <div className="screen-elec-ro-list__stat">
            <span>Cancelled ROs</span>
            <strong>{summary.cancelledROs}</strong>
          </div>
        </div>
      </header>

      <section className="screen-elec-ro-list__filters">
        <div className="screen-elec-ro-list__filter-grid">
          <div className="screen-elec-ro-list__field">
            <span>RO No / Search</span>
            <div className="screen-elec-ro-list__search-box">
              <Search size={14} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="RO no, client, channel..."
              />
            </div>
          </div>

          <label className="screen-elec-ro-list__field">
            <span>Order Form No</span>
            <input
              type="text"
              className="screen-elec-ro-list__input"
              value={orderNumberFilter}
              onChange={(e) => {
                setOrderNumberFilter(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="e.g., BHM-26-27-E-0001"
            />
          </label>

          <label className="screen-elec-ro-list__field">
            <span>Branch</span>
            <select
              className="screen-elec-ro-list__input"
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
            label="Client"
            options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={clientFilter}
            onChange={(v) => {
              setClientFilter(v);
              setCurrentPage(1);
            }}
            placeholder="All Clients..."
          />

          <SearchableDropdown
            label="Channel Account"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierFilter}
            onChange={(v) => {
              setSupplierFilter(v);
              setChannelFilter('');
              setCurrentPage(1);
            }}
            placeholder="All Media Companies..."
          />

          <SearchableDropdown
            label="Channel"
            options={channels
              .filter((c) => !supplierFilter || c.supplierId === supplierFilter)
              .map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={channelFilter}
            onChange={(v) => {
              setChannelFilter(v);
              setCurrentPage(1);
            }}
            placeholder="All Channels..."
          />

          <SearchableDropdown
            label="Executive"
            options={executives.map((e) => ({ value: e.id, label: e.name, meta: e.code }))}
            value={executiveFilter}
            onChange={(v) => {
              setExecutiveFilter(v);
              setCurrentPage(1);
            }}
            placeholder="All Executives..."
          />

          <label className="screen-elec-ro-list__field">
            <span>RO Status</span>
            <select
              className="screen-elec-ro-list__input"
              value={lifecycleFilter}
              onChange={(e) => {
                setLifecycleFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Lifecycle Statuses</option>
              {RO_LIFECYCLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-elec-ro-list__field">
            <span>Telecast Status</span>
            <select
              className="screen-elec-ro-list__input"
              value={executionFilter}
              onChange={(e) => {
                setExecutionFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Telecast Statuses</option>
              {ELECTRONIC_EXECUTION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-elec-ro-list__field">
            <span>RO Date From</span>
            <input
              type="date"
              className="screen-elec-ro-list__input"
              value={roStartDate}
              onChange={(e) => {
                setRoStartDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label className="screen-elec-ro-list__field">
            <span>RO Date To</span>
            <input
              type="date"
              className="screen-elec-ro-list__input"
              value={roEndDate}
              onChange={(e) => {
                setRoEndDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label className="screen-elec-ro-list__field">
            <span>Telecast Date From</span>
            <input
              type="date"
              className="screen-elec-ro-list__input"
              value={execStartDate}
              onChange={(e) => {
                setExecStartDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label className="screen-elec-ro-list__field">
            <span>Telecast Date To</span>
            <input
              type="date"
              className="screen-elec-ro-list__input"
              value={execEndDate}
              onChange={(e) => {
                setExecEndDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <div className="screen-elec-ro-list__reset-wrap">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </div>
      </section>

      {error ? (
        <div className="screen-elec-ro-list__error">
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
        <div className="screen-elec-ro-list__table-card">
          <DataTable
            columns={columns}
            data={loading ? [] : ros}
            rowKey="id"
            onRowClick={(row) => navigate(`/billing/release-orders/electronic/${row.id}`)}
            emptyTitle={
              loading ? 'Loading Electronic Release Orders...' : 'No Electronic Release Orders Found'
            }
            emptyDescription="Create an Electronic RO from an Order Form or adjust your filters."
          />
          {!loading && totalItems > 0 ? (
            <div className="screen-elec-ro-list__pagination">
              <Pagination
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setCurrentPage(1);
                }}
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

export default ElectronicROList;
