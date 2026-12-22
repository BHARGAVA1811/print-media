import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RotateCw, Search } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  OrderCancelModal,
  OrderPageHeader,
  OrderRowActions,
  OrderStatusBadge,
  Pagination,
  SearchableDropdown,
} from '../../../../components';
import { electronicMediaOrderService } from '../../../../services/electronicMediaOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { ORDER_STATUSES } from '../../../../services/orderService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ElectronicOrdersList.css';

const EMPTY_SUMMARY = {
  total: 0,
  drafts: 0,
  confirmed: 0,
  totalBookingValue: 0,
};

export function ElectronicOrdersList() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [orders, setOrders] = useState([]);
  const [allFilteredOrders, setAllFilteredOrders] = useState([]);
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
  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [clientFilter, setClientFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [executiveFilter, setExecutiveFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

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

  // Load filtered orders, summary KPIs, and pagination metadata
  useEffect(() => {
    let active = true;
    setLoading(true);
    electronicMediaOrderService
      .listPaged({
        companyId,
        branchId: branchFilter,
        financialYearId,
        search: searchQuery,
        clientId: clientFilter,
        supplierAccountId: supplierFilter,
        channelId: channelFilter,
        executiveId: executiveFilter,
        status: statusFilter,
        startDate,
        endDate,
        page: currentPage,
        pageSize,
      })
      .then((res) => {
        if (!active) return;
        setOrders(res.items || []);
        setAllFilteredOrders(res.allFiltered || res.items || []);
        setTotalItems(Number(res.totalCount ?? 0));
        setSummary(res.summary || EMPTY_SUMMARY);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Electronic Media Orders.');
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
    clientFilter,
    supplierFilter,
    channelFilter,
    executiveFilter,
    statusFilter,
    startDate,
    endDate,
    currentPage,
    pageSize,
    reloadTick,
  ]);

  const handleDuplicate = async (row) => {
    try {
      const copy = await electronicMediaOrderService.duplicateOrder(row.id, {
        companyId,
        branchId: row.branchId,
        financialYearId,
        createdBy: user?.username || 'admin',
      });
      addToast({
        type: 'success',
        title: 'Order Duplicated as Draft',
        message: `Created ${copy.orderNumber}. Please review telecast dates before confirming.`,
      });
      navigate(`/billing/order-forms/electronic/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    }
  };

  const handleCancelOrder = async (reason) => {
    if (!cancelTarget) return;
    setActionBusy(true);
    try {
      await electronicMediaOrderService.cancelOrder(cancelTarget.id, reason);
      addToast({
        type: 'info',
        title: 'Order Cancelled',
        message: `${cancelTarget.orderNumber} marked Cancelled.`,
      });
      setCancelTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Cancellation Blocked', message: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!deleteTarget) return;
    setActionBusy(true);
    try {
      await electronicMediaOrderService.deleteDraft(deleteTarget.id);
      addToast({
        type: 'success',
        title: 'Draft Deleted',
        message: `${deleteTarget.orderNumber} permanently removed.`,
      });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    } finally {
      setActionBusy(false);
    }
  };

  const columns = [
    { key: 'orderNumber', header: 'Order Number', sortable: true },
    {
      key: 'orderDate',
      header: 'Order Date',
      sortable: true,
      render: (v) => formatDateDDMMYYYY(v),
    },
    { key: 'clientName', header: 'Client Name', sortable: true },
    { key: 'supplierName', header: 'Channel Account', sortable: true },
    { key: 'publicationName', header: 'Channel', sortable: true },
    { key: 'programmeName', header: 'Programme', sortable: true },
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
      header: 'Media Co. Value',
      sortable: true,
      align: 'right',
      render: (v) => <span className="tabular-nums">{formatCurrencyINR(v)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <OrderStatusBadge status={v} />,
    },
    {
      key: '__actions',
      header: 'Actions',
      align: 'right',
      width: '120px',
      render: (_, row) => (
        <OrderRowActions
          order={row}
          onView={(r) => navigate(`/billing/order-forms/electronic/${r.id}`)}
          onEdit={(r) => navigate(`/billing/order-forms/electronic/${r.id}/edit`)}
          onDuplicate={handleDuplicate}
          onCancel={setCancelTarget}
          onDeleteDraft={setDeleteTarget}
        />
      ),
    },
  ];

  const handleExportCsv = async () => {
    try {
      await electronicMediaOrderService.exportCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          search: searchQuery,
          clientId: clientFilter,
          supplierAccountId: supplierFilter,
          channelId: channelFilter,
          executiveId: executiveFilter,
          status: statusFilter,
          startDate,
          endDate,
        },
        columns.slice(0, -1),
        allFilteredOrders
      );
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Export Failed',
        message: err.message || 'Unable to export CSV.',
      });
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setBranchOverride(null);
    setClientFilter('');
    setSupplierFilter('');
    setChannelFilter('');
    setExecutiveFilter('');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  return (
    <div className="screen-elec-orders">
      <OrderPageHeader
        title="Electronic Media Order Forms"
        docRef="Doc p.2–3"
        createLabel="Create Electronic Order"
        onCreateNew={() => navigate('/billing/order-forms/electronic/create')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={handleExportCsv}
        exportDisabled={totalItems === 0}
        loading={loading}
        summary={summary}
      />

      <section className="screen-elec-orders__filters">
        <div className="screen-elec-orders__filter-grid">
          <div className="screen-elec-orders__search">
            <span className="screen-elec-orders__label">Search</span>
            <div className="screen-elec-orders__search-box">
              <Search size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Order no, client, channel, programme..."
              />
            </div>
          </div>

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">Branch</span>
            <select
              className="screen-elec-orders__select"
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
            onChange={(val) => {
              setClientFilter(val);
              setCurrentPage(1);
            }}
            placeholder="All Clients..."
          />

          <SearchableDropdown
            label="Channel Account"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierFilter}
            onChange={(val) => {
              setSupplierFilter(val);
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
            onChange={(val) => {
              setChannelFilter(val);
              setCurrentPage(1);
            }}
            placeholder="All Channels..."
          />

          <SearchableDropdown
            label="Executive"
            options={executives.map((e) => ({ value: e.id, label: e.name, meta: e.code }))}
            value={executiveFilter}
            onChange={(val) => {
              setExecutiveFilter(val);
              setCurrentPage(1);
            }}
            placeholder="All Executives..."
          />

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">Status</span>
            <select
              className="screen-elec-orders__select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">From Date</span>
            <input
              type="date"
              className="screen-elec-orders__select"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">To Date</span>
            <input
              type="date"
              className="screen-elec-orders__select"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <div className="screen-elec-orders__reset-wrap">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </div>
      </section>

      {error ? (
        <div className="screen-elec-orders__error">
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
        <div className="screen-elec-orders__table-card">
          <DataTable
            columns={columns}
            data={loading ? [] : orders}
            rowKey="id"
            onRowClick={(row) => navigate(`/billing/order-forms/electronic/${row.id}`)}
            emptyTitle={
              loading ? 'Loading Electronic Media orders...' : 'No Electronic Media orders found'
            }
            emptyDescription={
              loading
                ? 'Fetching company telecast bookings...'
                : 'Create a new Electronic Media order or adjust your filter selection.'
            }
          />
          {!loading && totalItems > 0 ? (
            <div className="screen-elec-orders__pagination">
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

      <OrderCancelModal
        isOpen={Boolean(cancelTarget)}
        order={cancelTarget}
        loading={actionBusy}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelOrder}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteDraft}
        title="Delete Draft Order"
        message={`Permanently delete draft "${deleteTarget?.orderNumber}"? Confirmed or released orders cannot be deleted.`}
        confirmLabel="Delete Draft"
        tone="danger"
      />
    </div>
  );
}

export default ElectronicOrdersList;
