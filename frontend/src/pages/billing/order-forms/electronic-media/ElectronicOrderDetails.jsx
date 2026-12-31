import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Copy,
  Edit2,
  Eye,
  FileSpreadsheet,
  Printer,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  AdvertisementEntriesTable,
  Button,
  ConfirmDialog,
  OrderCancelModal,
  OrderFinancialSummary,
  OrderStatusBadge,
} from '../../../../components';
import { electronicMediaOrderService } from '../../../../services/electronicMediaOrderService';
import { calculateElectronicOrderTotals } from '../../../../utils/orderCalculationUtils';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ElectronicOrderDetails.css';

function isAbortError(err) {
  return (
    err?.name === 'AbortError' ||
    err?.name === 'CanceledError' ||
    err?.code === 'ERR_CANCELED'
  );
}

const EMPTY_DEPS = {
  hasDependencies: false,
  releaseOrders: [],
  linkedEntryIds: [],
};

export function ElectronicOrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { user, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canCreate = typeof hasPermission === 'function' ? hasPermission('create') : false;
  const canEdit = typeof hasPermission === 'function' ? hasPermission('edit') : false;
  const canDelete = typeof hasPermission === 'function' ? hasPermission('delete') : false;
  const canCancel = typeof hasPermission === 'function' ? hasPermission('cancel') : false;

  const companyId = selectedCompany?.id || '';
  const [order, setOrder] = useState(null);
  const [releaseDeps, setReleaseDeps] = useState(EMPTY_DEPS);
  const [depsError, setDepsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setNotFound(false);
    setDepsError('');

    Promise.all([
      electronicMediaOrderService.getById(id, companyId, { signal: controller.signal }),
      electronicMediaOrderService
        .getReleaseDependencies(id, { signal: controller.signal })
        .catch((err) => {
          if (isAbortError(err)) throw err;
          return { __depsError: err };
        }),
    ])
      .then(([rec, deps]) => {
        if (!active) return;
        if (!rec || !rec.id) {
          setOrder(null);
          setNotFound(true);
          setLoading(false);
          return;
        }
        setOrder(rec);
        if (deps && deps.__depsError) {
          setDepsError(
            deps.__depsError?.message ||
              'Unable to verify Release Order dependencies. Destructive actions are locked until verified.'
          );
          setReleaseDeps({
            hasDependencies: true,
            releaseOrders: Array.isArray(rec.linkedReleaseOrders) ? rec.linkedReleaseOrders : [],
            linkedEntryIds: [],
          });
        } else {
          setReleaseDeps(deps || EMPTY_DEPS);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active || isAbortError(err)) return;
        if (Number(err?.status) === 404) {
          setNotFound(true);
        } else {
          setError(err?.message || 'Unable to load Electronic Media Order.');
        }
        setOrder(null);
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, companyId, reloadTick]);

  const totals = useMemo(() => {
    const computed = calculateElectronicOrderTotals(order?.entries || []);
    if (!order) return computed;
    const hasServerTotals =
      order.totalClientValue !== undefined ||
      order.totalSupplierValue !== undefined ||
      order.estimatedMargin !== undefined;
    if (!hasServerTotals) return computed;

    const totalClientValue = Number(order.totalClientValue ?? computed.totalClientValue ?? 0);
    const totalMediaCompanyValue = Number(
      order.totalSupplierValue ?? computed.totalMediaCompanyValue ?? 0
    );
    const estimatedGrossMargin =
      order.estimatedMargin !== undefined
        ? Number(order.estimatedMargin)
        : totalClientValue - totalMediaCompanyValue;
    const estimatedMarginPercent =
      totalClientValue > 0
        ? Math.round((estimatedGrossMargin / totalClientValue) * 10000) / 100
        : computed.estimatedMarginPercent || 0;

    return {
      ...computed,
      totalEntries: Number(order.entryCount ?? computed.totalEntries ?? 0),
      totalClientValue,
      totalMediaCompanyValue,
      estimatedGrossMargin,
      estimatedMarginPercent,
    };
  }, [order]);

  if (loading) {
    return <div className="screen-elec-details__state">Loading Electronic Media order...</div>;
  }

  if (notFound) {
    return (
      <div className="screen-elec-details__state">
        <p>Electronic Media Order not found in the active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/order-forms/electronic')}>
          Back to Electronic Orders
        </Button>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="screen-elec-details__state">
        <p>{error || 'Unable to load Electronic Media Order.'}</p>
        <div className="screen-elec-details__state-actions">
          <Button variant="outline" icon={RotateCw} onClick={() => setReloadTick((t) => t + 1)}>
            Retry
          </Button>
          <Button variant="outline" onClick={() => navigate('/billing/order-forms/electronic')}>
            Back to Electronic Orders
          </Button>
        </div>
      </div>
    );
  }

  const hasDependencies = Boolean(order.hasReleaseOrders || releaseDeps.hasDependencies);
  const canConfirmOrder = canEdit && order.status === 'Draft';
  const canDeleteDraft = canDelete && order.status === 'Draft' && !hasDependencies && !depsError;
  const canCancelOrder = canCancel && order.status !== 'Cancelled' && !hasDependencies && !depsError;

  const handleConfirm = async () => {
    if (!canConfirmOrder || busy) return;
    setBusy(true);
    try {
      const updated = await electronicMediaOrderService.confirmOrder(order, order.id);
      addToast({
        type: 'success',
        title: 'Order Confirmed',
        message: `${updated.orderNumber} is now ${updated.status}.`,
      });
      setConfirmOpen(false);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Confirm Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async () => {
    if (!canCreate || busy) return;
    setBusy(true);
    try {
      const copy = await electronicMediaOrderService.duplicateOrder(order.id, {
        companyId: order.companyId,
        branchId: order.branchId,
        financialYearId: order.financialYearId,
        createdBy: user?.username || user?.email || '',
      });
      addToast({
        type: 'success',
        title: 'Duplicated as Draft',
        message: `Created ${copy.orderNumber}. Review telecast dates and save.`,
      });
      navigate(`/billing/order-forms/electronic/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (reason) => {
    if (!canCancelOrder || busy) return;
    setBusy(true);
    try {
      await electronicMediaOrderService.cancelOrder(order.id, reason);
      addToast({ type: 'info', title: 'Order Cancelled', message: order.orderNumber });
      setCancelOpen(false);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Cannot Cancel Order', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!canDeleteDraft || busy) return;
    setBusy(true);
    try {
      await electronicMediaOrderService.deleteDraft(order.id);
      addToast({
        type: 'success',
        title: 'Draft Deleted',
        message: `${order.orderNumber} permanently removed.`,
      });
      navigate('/billing/order-forms/electronic');
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const linkedReleaseOrders =
    Array.isArray(releaseDeps.releaseOrders) && releaseDeps.releaseOrders.length > 0
      ? releaseDeps.releaseOrders
      : Array.isArray(order.linkedReleaseOrders)
        ? order.linkedReleaseOrders
        : [];

  return (
    <div className="screen-elec-details">
      <header className="screen-elec-details__header no-print">
        <div>
          <div className="screen-elec-details__title-row">
            <h1 className="screen-elec-details__title">
              Electronic Booking Order — {order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="screen-elec-details__sub">
            {selectedCompany?.name} · Branch: <strong>{order.branchId}</strong> · Order Date:{' '}
            <strong>{formatDateDDMMYYYY(order.orderDate)}</strong>
          </p>
        </div>

        <div className="screen-elec-details__actions">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/order-forms/electronic')}
          >
            Back to List
          </Button>
          {canEdit && order.status !== 'Cancelled' ? (
            <Button
              variant="outline"
              size="sm"
              icon={Edit2}
              onClick={() => navigate(`/billing/order-forms/electronic/${order.id}/edit`)}
            >
              Edit Order
            </Button>
          ) : null}
          {canConfirmOrder ? (
            <Button
              variant="primary"
              size="sm"
              icon={CheckCircle2}
              disabled={busy}
              onClick={() => setConfirmOpen(true)}
            >
              Confirm Order
            </Button>
          ) : null}
          {canCreate && (order.status === 'Confirmed' || order.status === 'Partially Released') ? (
            <Button
              variant="primary"
              size="sm"
              icon={FileSpreadsheet}
              onClick={() =>
                navigate(`/billing/release-orders/electronic/create?orderId=${order.id}`)
              }
            >
              Create Release Order
            </Button>
          ) : null}
          {canCreate ? (
            <Button
              variant="outline"
              size="sm"
              icon={Copy}
              disabled={busy}
              onClick={handleDuplicate}
            >
              Duplicate Order
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            icon={Eye}
            onClick={() => navigate(`/documents/electronic-order/${order.id}`)}
          >
            Document Viewer
          </Button>
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print Order
          </Button>
          {canDeleteDraft ? (
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              disabled={busy}
              onClick={() => setDeleteOpen(true)}
            >
              Delete Draft
            </Button>
          ) : null}
          {canCancelOrder ? (
            <Button
              variant="danger"
              size="sm"
              icon={Ban}
              disabled={busy}
              onClick={() => setCancelOpen(true)}
            >
              Cancel Order
            </Button>
          ) : null}
        </div>
      </header>

      <div className="screen-elec-details__print-banner print-only">
        <h2>ELECTRONIC MEDIA ADVERTISEMENT BOOKING ORDER</h2>
        <p>
          {selectedCompany?.name} ({order.branchId}) · Order No: {order.orderNumber} · Date:{' '}
          {formatDateDDMMYYYY(order.orderDate)}
        </p>
      </div>

      {order.status === 'Cancelled' ? (
        <div className="screen-elec-details__cancel-banner">
          <strong>Cancelled on {formatDateDDMMYYYY(order.cancelledAt)}:</strong>{' '}
          {order.cancellationReason || 'No reason provided.'}
        </div>
      ) : null}

      {depsError ? (
        <div className="screen-elec-details__warn-banner">{depsError}</div>
      ) : null}

      <div className="screen-elec-details__cards">
        <section className="screen-elec-details__card">
          <h3>Party &amp; Broadcast Details</h3>
          <dl className="screen-elec-details__dl">
            <div>
              <dt>Client</dt>
              <dd>{order.clientName || '—'}</dd>
            </div>
            <div>
              <dt>Channel Account (Media Co.)</dt>
              <dd>{order.supplierName || '—'}</dd>
            </div>
            <div>
              <dt>Primary Channel / Programme</dt>
              <dd>
                {[order.publicationName, order.programmeName !== '—' ? order.programmeName : null]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </dd>
            </div>
            <div>
              <dt>Servicing Executive</dt>
              <dd>{order.executiveName || '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="screen-elec-details__card">
          <h3>Campaign &amp; Audit Metadata</h3>
          <dl className="screen-elec-details__dl">
            <div>
              <dt>Product / Key Number</dt>
              <dd>{[order.product, order.keyNumber].filter(Boolean).join(' · ') || '—'}</dd>
            </div>
            <div>
              <dt>Caption</dt>
              <dd>{order.caption || '—'}</dd>
            </div>
            <div>
              <dt>Created By / At</dt>
              <dd>
                {order.createdBy || '—'} · {formatDateDDMMYYYY(order.createdAt)}
              </dd>
            </div>
            <div>
              <dt>Last Modified</dt>
              <dd>{formatDateDDMMYYYY(order.updatedAt)}</dd>
            </div>
          </dl>
        </section>
      </div>

      {linkedReleaseOrders.length > 0 ? (
        <section className="screen-elec-details__card no-print">
          <h3>Linked Release Orders ({linkedReleaseOrders.length})</h3>
          <div className="screen-elec-details__deps-list">
            {linkedReleaseOrders.map((ro) => (
              <button
                key={ro.id || ro.roNumber}
                type="button"
                className="screen-elec-details__dep-item"
                onClick={() => ro.id && navigate(`/billing/release-orders/electronic/${ro.id}`)}
              >
                <strong>{ro.roNumber}</strong>
                <span className="screen-elec-details__dep-meta">
                  {[
                    ro.lifecycleStatus || ro.status,
                    ro.scheduleDate ? formatDateDDMMYYYY(ro.scheduleDate) : null,
                    ro.amount ? formatCurrencyINR(ro.amount) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="screen-elec-details__section">
        <h3 className="screen-elec-details__section-title">Telecast Schedule &amp; Entries</h3>
        <AdvertisementEntriesTable
          mediaType="Electronic"
          entries={order.entries || []}
          lockedEntryIds={releaseDeps.linkedEntryIds}
          hasOrderLevelRos={hasDependencies}
          readOnly
        />
      </section>

      <OrderFinancialSummary mediaType="Electronic" totals={totals} />

      <OrderCancelModal
        isOpen={cancelOpen}
        order={order}
        loading={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
      />

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm Electronic Media Order"
        message={`Confirm order "${order.orderNumber}"? Confirmed orders become eligible for Release Order creation.`}
        confirmLabel="Confirm Order"
        tone="primary"
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteDraft}
        title="Delete Draft Order"
        message={`Permanently delete draft "${order.orderNumber}"? Confirmed or released orders cannot be deleted.`}
        confirmLabel="Delete Draft"
        tone="danger"
      />
    </div>
  );
}

export default ElectronicOrderDetails;
