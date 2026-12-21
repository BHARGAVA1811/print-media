import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  MarginComparison,
  SupplierBillAttachment,
  SupplierBillCancelModal,
  SupplierBillDocument,
  SupplierBillEntriesTable,
  SupplierBillFinancialSummary,
  SupplierBillHeader,
} from '../../../../components';
import { publisherBillService } from '../../../../services/publisherBillService';
import { supplierBillAttachmentService } from '../../../../services/supplierBillAttachmentService';
import { supplierBillDocumentService } from '../../../../services/supplierBillDocumentService';
import { releaseOrderService } from '../../../../services/releaseOrderService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { calculateMarginComparison } from '../../../../utils/supplierBillCalculationUtils';
import './PublisherBillDetails.css';

export function PublisherBillDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [bill, setBill] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [roMap, setRoMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    publisherBillService
      .getById(id, companyId)
      .then(async (rec) => {
        if (!active) return;
        setBill(rec);
        if (rec) {
          const roIds = Array.from(new Set((rec.entries || []).map((e) => e.releaseOrderId).filter(Boolean)));
          const [atts, ros] = await Promise.all([
            rec.attachmentIds?.length
              ? supplierBillAttachmentService.getAttachmentsByIds(rec.attachmentIds)
              : Promise.resolve([]),
            Promise.all(roIds.map((rid) => releaseOrderService.getReleaseOrderById(rid, rec.companyId))),
          ]);
          if (!active) return;
          setAttachments(atts);
          setRoMap(Object.fromEntries(ros.filter(Boolean).map((r) => [r.id, r])));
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

  const marginComparison = useMemo(() => {
    if (!bill) return null;
    const selectedIds = new Set((bill.entries || []).map((e) => e.releaseOrderEntryId));
    const matchedRoEntries = Object.values(roMap).flatMap((ro) =>
      (ro.entries || []).filter((e) => selectedIds.has(e.id))
    );
    const linkedClientBills = Object.values(roMap).flatMap((ro) => ro.linkedClientBills || []);
    return calculateMarginComparison({
      roEntries: matchedRoEntries,
      supplierEntries: bill.entries || [],
      linkedClientBills,
      supplierBillTotals: {
        netAdvertisementAmount: Math.max(0, Number(bill.actualGrossAmount || 0) - Number(bill.discountAmount || 0)),
      },
    });
  }, [bill, roMap]);

  if (loading) {
    return <div className="screen-pb-details__state">Loading Publisher Bill Details...</div>;
  }

  if (!bill) {
    return (
      <div className="screen-pb-details__state">
        <p>Publisher Bill not found in active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/publisher-bills/print')}>
          Back to Publisher Bills
        </Button>
      </div>
    );
  }

  const linkedROs = Array.from(
    new Map(
      (bill.entries || [])
        .filter((e) => e.releaseOrderId)
        .map((e) => [e.releaseOrderId, e.releaseOrderNumber || e.releaseOrderId])
    ).entries()
  );

  const handleCancelConfirm = async (reason) => {
    setBusy(true);
    try {
      await publisherBillService.cancel(bill.id, reason);
      addToast({ type: 'info', title: 'Publisher Bill Cancelled', message: bill.internalReferenceNumber });
      setCancelOpen(false);
      triggerReload();
    } catch (err) {
      addToast({ type: 'error', title: 'Cancellation Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    setBusy(true);
    try {
      await publisherBillService.deleteDraft(bill.id);
      addToast({ type: 'success', title: 'Draft Deleted', message: bill.internalReferenceNumber });
      navigate('/billing/publisher-bills/print');
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen-pb-details">
      <SupplierBillHeader
        title={`Publisher Bill — ${bill.internalReferenceNumber} (${bill.supplierBillNumber})`}
        subtitle={`${selectedCompany?.name} · Branch: ${bill.branchId} · Bill Date: ${formatDateDDMMYYYY(bill.billDate)} · Due Date: ${formatDateDDMMYYYY(bill.dueDate)}`}
        mediaType="Print"
        lifecycleStatus={bill.lifecycleStatus}
        paymentStatus={bill.paymentStatus}
        isOverdue={bill.isOverdue}
        overdueDays={bill.overdueDays}
        docPage="Doc p.12"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate('/billing/publisher-bills/print')}
            >
              Back to List
            </Button>
            {bill.lifecycleStatus === 'Draft' ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  icon={Edit2}
                  onClick={() => navigate(`/billing/publisher-bills/print/${bill.id}/edit`)}
                >
                  Edit Draft
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setDeleteOpen(true)}
                >
                  Delete Draft
                </Button>
              </>
            ) : null}
            <Button variant="outline" size="sm" icon={Eye} onClick={() => setPreviewOpen(true)}>
              Preview Record
            </Button>
            <Button variant="outline" size="sm" icon={Printer} onClick={() => setPreviewOpen(true)}>
              Print Record
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              onClick={() => supplierBillDocumentService.downloadSupplierBillPdf(bill, selectedCompany)}
            >
              Download PDF
            </Button>
            {bill.lifecycleStatus === 'Recorded' ? (
              <Button
                variant="danger"
                size="sm"
                icon={Ban}
                disabled={Number(bill.paidAmount || 0) > 0}
                title={
                  Number(bill.paidAmount || 0) > 0
                    ? 'Reverse allocated supplier payments before cancelling this bill.'
                    : 'Cancel Publisher Bill'
                }
                onClick={() => setCancelOpen(true)}
              >
                Cancel Bill
              </Button>
            ) : null}
          </>
        }
      />

      {bill.lifecycleStatus === 'Cancelled' ? (
        <div className="screen-pb-details__cancel-banner">
          <strong>Cancelled on {formatDateDDMMYYYY(bill.cancelledAt)}:</strong>{' '}
          {bill.cancellationReason || 'No reason provided.'}
        </div>
      ) : null}

      <section className="screen-pb-details__kpis">
        <div>
          <span>Net Payable</span>
          <strong className="tabular-nums">{formatCurrencyINR(bill.netPayable)}</strong>
        </div>
        <div>
          <span>Paid Amount</span>
          <strong className="tabular-nums is-ok">{formatCurrencyINR(bill.paidAmount)}</strong>
        </div>
        <div>
          <span>Outstanding Payable</span>
          <strong className="tabular-nums is-warn">{formatCurrencyINR(bill.outstandingPayable)}</strong>
        </div>
        <div>
          <span>Linked Release Orders</span>
          <div className="screen-pb-details__ro-pills">
            {linkedROs.length > 0 ? (
              linkedROs.map(([roId, roNo]) => (
                <button
                  key={roId}
                  type="button"
                  onClick={() => navigate(`/billing/release-orders/print/${roId}`)}
                >
                  {roNo} <ExternalLink size={11} />
                </button>
              ))
            ) : (
              <span>No Linked RO</span>
            )}
          </div>
        </div>
      </section>

      <div className="screen-pb-details__grid">
        <section className="screen-pb-details__card">
          <h3>Publisher &amp; Invoice Snapshot</h3>
          <dl>
            <div>
              <dt>Publisher</dt>
              <dd>{bill.supplierName}</dd>
            </div>
            <div>
              <dt>Publisher GSTIN</dt>
              <dd>{bill.supplierGstinSnapshot || 'Not specified'}</dd>
            </div>
            <div>
              <dt>Supplier Bill No.</dt>
              <dd>{bill.supplierBillNumber}</dd>
            </div>
            <div>
              <dt>Place of Supply</dt>
              <dd>{bill.placeOfSupply || '—'}</dd>
            </div>
            <div>
              <dt>Bill Received Date</dt>
              <dd>{formatDateDDMMYYYY(bill.billReceivedDate)}</dd>
            </div>
          </dl>
        </section>

        <section className="screen-pb-details__card">
          <h3>Reconciliation &amp; Audit Metadata</h3>
          <dl>
            <div>
              <dt>Client(s) Covered</dt>
              <dd>{bill.clientName}</dd>
            </div>
            <div>
              <dt>Stated Invoice Total</dt>
              <dd className="tabular-nums">
                {bill.supplierInvoiceStatedTotal !== null && bill.supplierInvoiceStatedTotal !== undefined
                  ? `${formatCurrencyINR(bill.supplierInvoiceStatedTotal)} (Diff: ${formatCurrencyINR(bill.reconciliationDifference)})`
                  : 'Not entered'}
              </dd>
            </div>
            <div>
              <dt>Created By / Date</dt>
              <dd>
                {bill.createdBy || 'admin'} · {formatDateDDMMYYYY(bill.createdAt)}
              </dd>
            </div>
            <div>
              <dt>Recorded By / Date</dt>
              <dd>
                {bill.recordedAt
                  ? `${bill.recordedBy || 'admin'} · ${formatDateDDMMYYYY(bill.recordedAt)}`
                  : 'Draft (Not Recorded)'}
              </dd>
            </div>
            <div>
              <dt>Internal Remarks</dt>
              <dd>{bill.remarks || '—'}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="screen-pb-details__body">
        <div className="screen-pb-details__left">
          <SupplierBillEntriesTable
            mediaType="Print"
            entries={bill.entries}
            readOnly
            onViewSourceRO={(roId) => navigate(`/billing/release-orders/print/${roId}`)}
          />
          <SupplierBillAttachment attachments={attachments} disabled />
          <MarginComparison comparison={marginComparison} />
        </div>
        <SupplierBillFinancialSummary
          mediaType="Print"
          totals={{
            selectedROCount: bill.roCount || linkedROs.length,
            selectedEntryCount: bill.entryCount || bill.entries?.length || 0,
            expectedCost: bill.expectedCost,
            actualGrossAmount: bill.actualGrossAmount,
            costVariance: bill.costVariance,
            tradeDiscountAmount: bill.tradeDiscountAmount,
            additionalDiscountAmount: bill.additionalDiscountAmount,
            discountAmount: bill.discountAmount,
            boxAndPostage: bill.boxAndPostage,
            otherCharges: bill.otherCharges,
            taxableAmount: bill.taxableAmount,
            taxType: bill.taxType,
            taxPercentage: bill.taxPercentage,
            taxBreakdown: bill.taxBreakdown,
            taxAmount: bill.taxAmount,
            roundOff: bill.roundOff,
            netPayable: bill.netPayable,
          }}
        />
      </div>

      <SupplierBillDocument
        isOpen={previewOpen}
        bill={bill}
        company={selectedCompany}
        onClose={() => setPreviewOpen(false)}
      />

      <SupplierBillCancelModal
        isOpen={cancelOpen}
        bill={bill}
        loading={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancelConfirm}
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteDraft}
        title="Delete Draft Publisher Bill"
        message={`Delete draft "${bill.internalReferenceNumber}" permanently?`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </div>
  );
}

export default PublisherBillDetails;
