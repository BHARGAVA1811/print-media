import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Copy, Edit2, Eye, FileSpreadsheet, Printer } from 'lucide-react';
import {
  AdvertisementEntriesTable,
  Button,
  OrderAttachmentUpload,
  OrderCancelModal,
  OrderFinancialSummary,
  OrderStatusBadge,
} from '../../../../components';
import { printMediaOrderService } from '../../../../services/printMediaOrderService';
import { attachmentService } from '../../../../services/attachmentService';
import { calculatePrintOrderTotals } from '../../../../utils/orderCalculationUtils';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import './PrintOrderDetails.css';

export function PrintOrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [order, setOrder] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    printMediaOrderService
      .getById(id, companyId)
      .then(async (rec) => {
        if (!active) return;
        setOrder(rec);
        if (rec?.attachmentIds?.length) {
          const atts = await attachmentService.getAttachmentsByIds(rec.attachmentIds);
          if (active) setAttachments(atts);
        } else {
          setAttachments([]);
        }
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
    () => calculatePrintOrderTotals(order?.entries || []),
    [order?.entries]
  );

  if (loading) {
    return <div className="screen-print-details__state">Loading Print Media order...</div>;
  }

  if (!order) {
    return (
      <div className="screen-print-details__state">
        <p>Print Media Order not found in the active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/order-forms/print')}>
          Back to Print Orders
        </Button>
      </div>
    );
  }

  const handleDuplicate = async () => {
    try {
      const copy = await printMediaOrderService.duplicateOrder(order.id, {
        companyId: order.companyId,
        branchId: order.branchId,
        financialYearId: order.financialYearId,
        createdBy: user?.username || 'admin',
      });
      addToast({
        type: 'success',
        title: 'Duplicated as Draft',
        message: `Created ${copy.orderNumber}. Review dates and save.`,
      });
      navigate(`/billing/order-forms/print/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    }
  };

  const handleCancel = async (reason) => {
    setBusy(true);
    try {
      await printMediaOrderService.cancelOrder(order.id, reason);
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
    <div className="screen-print-details">
      {/* Header Toolbar */}
      <header className="screen-print-details__header no-print">
        <div>
          <div className="screen-print-details__title-row">
            <h1 className="screen-print-details__title">
              Print Booking Order — {order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="screen-print-details__sub">
            {selectedCompany?.name} · Branch: <strong>{order.branchId}</strong> · Order Date:{' '}
            <strong>{formatDateDDMMYYYY(order.orderDate)}</strong>
          </p>
        </div>

        <div className="screen-print-details__actions">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/order-forms/print')}
          >
            Back to List
          </Button>
          {order.status !== 'Cancelled' ? (
            <Button
              variant="outline"
              size="sm"
              icon={Edit2}
              onClick={() => navigate(`/billing/order-forms/print/${order.id}/edit`)}
            >
              Edit Order
            </Button>
          ) : null}
          {order.status === 'Confirmed' || order.status === 'Partially Released' ? (
            <Button
              variant="primary"
              size="sm"
              icon={FileSpreadsheet}
              onClick={() => navigate(`/billing/release-orders/print/create?orderId=${order.id}`)}
            >
              Create Release Order
            </Button>
          ) : null}
          <Button variant="outline" size="sm" icon={Copy} onClick={handleDuplicate}>
            Duplicate Order
          </Button>
          <Button variant="outline" size="sm" icon={Eye} onClick={() => navigate(`/documents/print-order/${order.id}`)}>
            Document Viewer
          </Button>
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print Order
          </Button>
          {order.status !== 'Cancelled' && !order.hasReleaseOrders ? (
            <Button
              variant="danger"
              size="sm"
              icon={Ban}
              onClick={() => setCancelOpen(true)}
            >
              Cancel Order
            </Button>
          ) : null}
        </div>
      </header>

      {/* Print-Only Formal Banner (clearly labeled Booking Order, never Tax Invoice/RO) */}
      <div className="screen-print-details__print-banner print-only">
        <h2>PRINT MEDIA ADVERTISEMENT BOOKING ORDER</h2>
        <p>
          {selectedCompany?.name} ({order.branchId}) · Order No: {order.orderNumber} · Date:{' '}
          {formatDateDDMMYYYY(order.orderDate)}
        </p>
      </div>

      {order.status === 'Cancelled' ? (
        <div className="screen-print-details__cancel-banner">
          <strong>Cancelled on {formatDateDDMMYYYY(order.cancelledAt)}:</strong>{' '}
          {order.cancellationReason || 'No reason provided.'}
        </div>
      ) : null}

      <div className="screen-print-details__cards">
        <section className="screen-print-details__card">
          <h3>Party &amp; Publication Details</h3>
          <dl className="screen-print-details__dl">
            <div>
              <dt>Client</dt>
              <dd>{order.clientName}</dd>
            </div>
            <div>
              <dt>Publisher</dt>
              <dd>{order.supplierName}</dd>
            </div>
            <div>
              <dt>Publication</dt>
              <dd>{order.publicationName}</dd>
            </div>
            <div>
              <dt>Servicing Executive</dt>
              <dd>{order.executiveName}</dd>
            </div>
          </dl>
        </section>

        <section className="screen-print-details__card">
          <h3>Campaign &amp; Audit Metadata</h3>
          <dl className="screen-print-details__dl">
            <div>
              <dt>Caption</dt>
              <dd>{order.caption || '—'}</dd>
            </div>
            <div>
              <dt>Scheme / Request</dt>
              <dd>{[order.scheme, order.request].filter(Boolean).join(' · ') || '—'}</dd>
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

      <section className="screen-print-details__section">
        <h3 className="screen-print-details__section-title">Publication Schedule &amp; Entries</h3>
        <AdvertisementEntriesTable mediaType="Print" entries={order.entries} readOnly />
      </section>

      {attachments.length > 0 ? (
        <div className="no-print">
          <OrderAttachmentUpload attachments={attachments} disabled />
        </div>
      ) : null}

      <OrderFinancialSummary mediaType="Print" totals={totals} />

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

export default PrintOrderDetails;
