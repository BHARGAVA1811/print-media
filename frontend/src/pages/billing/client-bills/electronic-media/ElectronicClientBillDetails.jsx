import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  MessageSquarePlus,
  Printer,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Button,
  ClientBillCancelModal,
  ClientBillFinancialSummary,
  ClientBillHeader,
  ClientInvoiceDocument,
  CollectionFollowUpForm,
  ConfirmDialog,
  SelectedROEntriesTable,
} from '../../../../components';
import { electronicClientBillService } from '../../../../services/electronicClientBillService';
import { clientBillService } from '../../../../services/clientBillService';
import { invoiceDocumentService } from '../../../../services/invoiceDocumentService';
import { collectionFollowUpService } from '../../../../services/collectionFollowUpService';
import { recoveryService } from '../../../../services/recoveryService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ElectronicClientBillDetails.css';

export function ElectronicClientBillDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [linkedFollowUps, setLinkedFollowUps] = useState([]);
  const [clientsLookup, setClientsLookup] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadBill = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    electronicClientBillService
      .getById(id, companyId)
      .then(async (rec) => {
        if (!active) return;
        setBill(rec);
        if (rec && companyId) {
          const [fuRes, ref] = await Promise.all([
            collectionFollowUpService.getCollectionFollowUps({
              companyId,
              clientId: rec.clientId,
            }),
            recoveryService.getReferenceLookups(companyId),
          ]);
          if (!active) return;
          setLinkedFollowUps(
            (fuRes.rows || []).filter(
              (f) => (f.invoiceIds || []).includes(rec.id) || (f.invoiceIds || []).length === 0
            )
          );
          setClientsLookup(ref.clients || []);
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

  if (loading) {
    return <div className="screen-elec-cb-details__state">Loading Electronic Client Bill...</div>;
  }

  if (!bill) {
    return (
      <div className="screen-elec-cb-details__state">
        <p>Electronic Client Bill not found in active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/client-bills/electronic')}>
          Back to Electronic Client Bills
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
      await clientBillService.cancelClientBill(bill.id, reason);
      addToast({ type: 'info', title: 'Invoice Cancelled', message: bill.billNumber });
      setCancelOpen(false);
      loadBill();
    } catch (err) {
      addToast({ type: 'error', title: 'Cancellation Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    setBusy(true);
    try {
      await electronicClientBillService.deleteDraft(bill.id);
      addToast({ type: 'success', title: 'Draft Deleted', message: bill.billNumber });
      navigate('/billing/client-bills/electronic');
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen-elec-cb-details">
      <ClientBillHeader
        title={`Electronic Client Bill — ${bill.billNumber}`}
        subtitle={`${selectedCompany?.name} · Branch: ${bill.branchId} · Bill Date: ${formatDateDDMMYYYY(bill.billDate)} · Due Date: ${formatDateDDMMYYYY(bill.dueDate)}`}
        mediaType="Electronic"
        lifecycleStatus={bill.lifecycleStatus}
        paymentStatus={bill.paymentStatus}
        isOverdue={bill.isOverdue}
        overdueDays={bill.overdueDays}
        docPage="Doc p.10"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate('/billing/client-bills/electronic')}
            >
              Back to List
            </Button>
            {bill.lifecycleStatus === 'Draft' ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  icon={Edit2}
                  onClick={() => navigate(`/billing/client-bills/electronic/${bill.id}/edit`)}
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
              Preview Invoice
            </Button>
            <Button variant="outline" size="sm" icon={Printer} onClick={() => setPreviewOpen(true)}>
              Print Invoice
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              onClick={() => {
                invoiceDocumentService.downloadInvoicePdf(bill, selectedCompany);
                addToast({ type: 'success', title: 'PDF Downloaded', message: `${bill.billNumber}.pdf` });
              }}
            >
              Download PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Wallet}
              onClick={() => navigate(`/billing/recovery/clients/${bill.clientId}`)}
            >
              Client Outstanding
            </Button>
            {bill.lifecycleStatus === 'Issued' && bill.outstandingAmount > 0 ? (
              <Button
                variant="outline"
                size="sm"
                icon={MessageSquarePlus}
                onClick={() => setFollowUpOpen(true)}
              >
                Add Follow-up
              </Button>
            ) : null}
            {bill.lifecycleStatus === 'Issued' ? (
              <Button variant="danger" size="sm" icon={Ban} onClick={() => setCancelOpen(true)}>
                Cancel Bill
              </Button>
            ) : null}
          </>
        }
      />

      {bill.lifecycleStatus === 'Cancelled' ? (
        <div className="screen-elec-cb-details__cancel-banner">
          <strong>Cancelled on {formatDateDDMMYYYY(bill.cancelledAt)}:</strong>{' '}
          {bill.cancellationReason || 'No reason provided.'}
        </div>
      ) : null}

      <section className="screen-elec-cb-details__kpis">
        <div>
          <span>Invoice Total</span>
          <strong className="tabular-nums">{formatCurrencyINR(bill.grandTotal)}</strong>
        </div>
        <div>
          <span>Received Amount</span>
          <strong className="tabular-nums is-ok">{formatCurrencyINR(bill.receivedAmount)}</strong>
        </div>
        <div>
          <span>Outstanding Balance</span>
          <strong className="tabular-nums is-warn">{formatCurrencyINR(bill.outstandingAmount)}</strong>
          {bill.isOverdue ? (
            <small style={{ display: 'block', color: 'var(--color-error)', fontSize: 11 }}>
              {bill.overdueDays} day(s) overdue
            </small>
          ) : null}
          {linkedFollowUps.length > 0 ? (
            <button
              type="button"
              style={{
                marginTop: 4,
                border: 'none',
                background: 'none',
                padding: 0,
                color: 'var(--color-primary)',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
              onClick={() => navigate(`/billing/recovery/follow-ups/${linkedFollowUps[0].id}`)}
            >
              {linkedFollowUps.length} Follow-up(s) linked →
            </button>
          ) : null}
        </div>
        <div>
          <span>Linked Electronic ROs</span>
          <div className="screen-elec-cb-details__ro-pills">
            {linkedROs.length > 0 ? (
              linkedROs.map(([roId, roNo]) => (
                <button
                  key={roId}
                  type="button"
                  onClick={() => navigate(`/billing/release-orders/electronic/${roId}`)}
                >
                  {roNo} <ExternalLink size={11} />
                </button>
              ))
            ) : (
              <span>Historical Reference</span>
            )}
          </div>
        </div>
      </section>

      <div className="screen-elec-cb-details__grid">
        <section className="screen-elec-cb-details__card">
          <h3>Client &amp; Broadcast Account Snapshot</h3>
          <dl>
            <div>
              <dt>Client Name</dt>
              <dd>{bill.billingNameSnapshot || bill.clientName}</dd>
            </div>
            <div>
              <dt>Billing Address</dt>
              <dd>{[bill.billingAddressSnapshot, bill.city].filter(Boolean).join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>Client GSTIN</dt>
              <dd>{bill.clientGstinSnapshot || 'Unregistered / Not Specified'}</dd>
            </div>
            <div>
              <dt>Place of Supply</dt>
              <dd>{bill.placeOfSupply || '—'}</dd>
            </div>
            <div>
              <dt>Previous Due Snapshot</dt>
              <dd className="tabular-nums">{formatCurrencyINR(bill.previousDueSnapshot || 0)}</dd>
            </div>
          </dl>
        </section>

        <section className="screen-elec-cb-details__card">
          <h3>Lifecycle &amp; Audit Metadata</h3>
          <dl>
            <div>
              <dt>Bill Done By</dt>
              <dd>{bill.billDoneBy || '—'}</dd>
            </div>
            <div>
              <dt>Created By / Date</dt>
              <dd>
                {bill.createdBy || 'admin'} · {formatDateDDMMYYYY(bill.createdAt)}
              </dd>
            </div>
            <div>
              <dt>Issued By / Date</dt>
              <dd>
                {bill.issuedAt
                  ? `${bill.issuedBy || 'admin'} · ${formatDateDDMMYYYY(bill.issuedAt)}`
                  : 'Draft (Not Issued)'}
              </dd>
            </div>
            <div>
              <dt>Last Modified</dt>
              <dd>{formatDateDDMMYYYY(bill.updatedAt)}</dd>
            </div>
            {bill.otherChargesDescription ? (
              <div>
                <dt>Others Description</dt>
                <dd>{bill.otherChargesDescription}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      </div>

      <div className="screen-elec-cb-details__body">
        <SelectedROEntriesTable
          mediaType="Electronic"
          entries={bill.entries}
          readOnly
          onViewSourceRO={(roId) => navigate(`/billing/release-orders/electronic/${roId}`)}
        />
        <ClientBillFinancialSummary
          totals={{
            selectedROCount: bill.roCount || linkedROs.length,
            selectedEntryCount: bill.entryCount || bill.entries?.length || 0,
            advertisementBaseValue: bill.advertisementBaseValue,
            extraCharges: bill.extraCharges,
            billValue: bill.billValue,
            designCharges: bill.designCharges,
            otherCharges: bill.otherCharges,
            grossAmount: bill.grossAmount,
            discountPercentage: bill.discountPercentage,
            discountAmount: bill.discountAmount,
            taxableValue: bill.taxableValue,
            taxType: bill.taxType,
            taxPercentage: bill.taxPercentage,
            taxBreakdown: bill.taxBreakdown,
            taxAmount: bill.taxAmount,
            roundOff: bill.roundOff,
            grandTotal: bill.grandTotal,
            hasBillValueDrift: false,
          }}
          previousDue={bill.previousDueSnapshot ?? 0}
          showAccountProjection={Boolean(bill.previousDueSnapshot)}
        />
      </div>

      <ClientInvoiceDocument
        isOpen={previewOpen}
        bill={bill}
        company={selectedCompany}
        onClose={() => setPreviewOpen(false)}
      />

      <ClientBillCancelModal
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
        title="Delete Draft Electronic Client Bill"
        message={`Delete draft invoice "${bill.billNumber}" permanently?`}
        confirmLabel="Delete Draft"
        variant="danger"
      />

      <CollectionFollowUpForm
        isOpen={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        companyId={companyId}
        defaultBranchId={bill.branchId}
        initialClientId={bill.clientId}
        initialInvoiceIds={[bill.id]}
        clients={clientsLookup}
        onSaved={() => {
          addToast({
            type: 'success',
            title: 'Collection Follow-up Added',
            message: `Follow-up linked to ${bill.billNumber}.`,
          });
          loadBill();
        }}
      />
    </div>
  );
}

export default ElectronicClientBillDetails;
