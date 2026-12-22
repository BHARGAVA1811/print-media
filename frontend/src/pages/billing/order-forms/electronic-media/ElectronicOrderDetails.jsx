import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Copy, Edit2, Eye, FileSpreadsheet, Printer } from 'lucide-react';
import {
  AdvertisementEntriesTable,
  Button,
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
import './ElectronicOrderDetails.css';

export function ElectronicOrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    electronicMediaOrderService
      .getById(id, companyId)
      .then((rec) => {
        if (!active) return;
        setOrder(rec);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, companyId, reloadTick]);

  const totals = useMemo(
    () => calculateElectronicOrderTotals(order?.entries || []),
    [order?.entries]
  );

  if (loading) {
    return <div className="screen-elec-details__state">Loading Electronic Media order...</div>;
  }

  if (!order) {
    return (
      <div className="screen-elec-details__state">
        <p>Electronic Media Order not found in the active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/order-forms/electronic')}>
          Back to Electronic Orders
        </Button>
      </div>
    );
  }

  const handleDuplicate = async () => {
    try {
      const copy = await electronicMediaOrderService.duplicateOrder(order.id, {
        companyId: order.companyId,
        branchId: order.branchId,
        financialYearId: order.financialYearId,
        createdBy: user?.username || 'admin',
      });
      addToast({
        type: 'success',
        title: 'Duplicated as Draft',
        message: `Created ${copy.orderNumber}. Review telecast dates and save.`,
      });
      navigate(`/billing/order-forms/electronic/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    }
  };

  const handleCancel = async (reason) => {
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
          {order.status !== 'Cancelled' ? (
            <Button
              variant="outline"
              size="sm"
              icon={Edit2}
              onClick={() => navigate(`/billing/order-forms/electronic/${order.id}/edit`)}
            >
              Edit Order
            </Button>
          ) : null}
          {order.status === 'Confirmed' || order.status === 'Partially Released' ? (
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
          <Button variant="outline" size="sm" icon={Copy} onClick={handleDuplicate}>
            Duplicate Order
          </Button>
          <Button variant="outline" size="sm" icon={Eye} onClick={() => navigate(`/documents/electronic-order/${order.id}`)}>
            Document Viewer
          </Button>
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print Order
          </Button>
          {order.status !== 'Cancelled' && !order.hasReleaseOrders ? (
            <Button variant="danger" size="sm" icon={Ban} onClick={() => setCancelOpen(true)}>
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

      <div className="screen-elec-details__cards">
        <section className="screen-elec-details__card">
          <h3>Party &amp; Broadcast Details</h3>
          <dl className="screen-elec-details__dl">
            <div>
              <dt>Client</dt>
              <dd>{order.clientName}</dd>
            </div>
            <div>
              <dt>Channel Account (Media Co.)</dt>
              <dd>{order.supplierName}</dd>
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
              <dd>{order.executiveName}</dd>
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
                {order.createdBy || 'admin'} · {formatDateDDMMYYYY(order.createdAt)}
              </dd>
            </div>
            <div>
              <dt>Last Modified</dt>
              <dd>{formatDateDDMMYYYY(order.updatedAt)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="screen-elec-details__section">
        <h3 className="screen-elec-details__section-title">Telecast Schedule &amp; Entries</h3>
        <AdvertisementEntriesTable mediaType="Electronic" entries={order.entries} readOnly />
      </section>

      <OrderFinancialSummary mediaType="Electronic" totals={totals} />

      <OrderCancelModal
        isOpen={cancelOpen}
        order={order}
        loading={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
      />
    </div>
  );
}

export default ElectronicOrderDetails;
