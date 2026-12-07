import { useEffect, useMemo, useState } from 'react';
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
import { electronicOrderService } from '../../../../services/electronicOrderService';
import { ORDER_STATUSES, orderService } from '../../../../services/orderService';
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
import './ElectronicOrdersList.css';

export function ElectronicOrdersList() {
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [orders, setOrders] = useState([]);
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

  useEffect(() => {
    let active = true;
    Promise.all([
      electronicOrderService.getOrders({ companyId, financialYearId }),
      accountService.getAll({ companyId, accountCategory: 'Client' }),
      accountService.getSupplierAccounts({
        companyId,
        mediaType: 'Electronic Media',
        includeInactive: true,
      }),
      publicationService.getAll({ companyId, mediaType: 'Electronic Media' }),
      orderService.getExecutives({ companyId, includeInactive: true }),
    ])
      .then(([ordList, cliList, supList, chnList, execList]) => {
        if (!active) return;
        setOrders(ordList);
        setClients(cliList);
        setSuppliers(supList);
        setChannels(chnList);
        setExecutives(execList);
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
  }, [companyId, financialYearId, reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (branchFilter && branchFilter !== 'ALL' && o.branchId !== branchFilter) return false;
      if (clientFilter && o.clientId !== clientFilter) return false;
      if (supplierFilter && o.supplierAccountId !== supplierFilter) return false;
      if (
        channelFilter &&
        o.publicationId !== channelFilter &&
        !(o.entries || []).some((e) => e.channelId === channelFilter)
      ) {
        return false;
      }
      if (executiveFilter && o.executiveId !== executiveFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (startDate && o.orderDate < startDate) return false;
      if (endDate && o.orderDate > endDate) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q) ||
        o.supplierName.toLowerCase().includes(q) ||
        o.publicationName.toLowerCase().includes(q) ||
        o.programmeName.toLowerCase().includes(q) ||
        (o.product || '').toLowerCase().includes(q)
      );
    });
  }, [
    orders,
    searchQuery,
    branchFilter,
    clientFilter,
    supplierFilter,
    channelFilter,
    executiveFilter,
    statusFilter,
    startDate,
    endDate,
  ]);

  const summary = useMemo(() => {
    const drafts = filtered.filter((o) => o.status === 'Draft').length;
    const confirmed = filtered.filter(
      (o) =>
        o.status === 'Confirmed' ||
        o.status === 'Partially Released' ||
        o.status === 'Released'
    ).length;
    const totalBookingValue = filtered
      .filter((o) => o.status !== 'Cancelled')
      .reduce((acc, o) => acc + Number(o.totalClientValue || 0), 0);
    return { total: filtered.length, drafts, confirmed, totalBookingValue };
  }, [filtered]);

  const { currentPage, pageSize, totalItems, pagedItems, setCurrentPage, setPageSize } =
    usePagination(filtered, 10);

  const handleDuplicate = async (row) => {
    try {
      const copy = await electronicOrderService.duplicateOrder(row.id, {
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
      await electronicOrderService.cancelOrder(cancelTarget.id, reason);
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
      await electronicOrderService.deleteDraft(deleteTarget.id);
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
  };

  return (
    <div className="screen-elec-orders">
      <OrderPageHeader
        title="Electronic Media Order Forms"
        description="Manage television and broadcast spot bookings, programme linkages, duration pricing, and estimated margin."
        docRef="Doc p.2–3"
        createLabel="Create Electronic Order"
        onCreateNew={() => navigate('/billing/order-forms/electronic/create')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() =>
          exportRowsToCsv('electronic-media-orders.csv', columns.slice(0, -1), filtered)
        }
        exportDisabled={filtered.length === 0}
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
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Order no, client, channel, programme..."
              />
            </div>
          </div>

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">Branch</span>
            <select
              className="screen-elec-orders__select"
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
            label="Channel Account"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierFilter}
            onChange={(val) => {
              setSupplierFilter(val);
              setChannelFilter('');
            }}
            placeholder="All Media Companies..."
          />

          <SearchableDropdown
            label="Channel"
            options={channels
              .filter((c) => !supplierFilter || c.supplierId === supplierFilter)
              .map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={channelFilter}
            onChange={setChannelFilter}
            placeholder="All Channels..."
          />

          <SearchableDropdown
            label="Executive"
            options={executives.map((e) => ({ value: e.id, label: e.name, meta: e.code }))}
            value={executiveFilter}
            onChange={setExecutiveFilter}
            placeholder="All Executives..."
          />

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">Status</span>
            <select
              className="screen-elec-orders__select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>

          <label className="screen-elec-orders__field">
            <span className="screen-elec-orders__label">To Date</span>
            <input
              type="date"
              className="screen-elec-orders__select"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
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
            data={loading ? [] : pagedItems}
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
                onPageSizeChange={setPageSize}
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
