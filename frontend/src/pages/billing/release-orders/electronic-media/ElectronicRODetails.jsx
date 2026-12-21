import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Copy, Edit2, ExternalLink, Eye, Printer, Receipt } from 'lucide-react';
import {
  Button,
  ROAdvertisementTable,
  ROCancelModal,
  RODocumentPreview,
  ROFinancialSummary,
  ROStatusBadge,
} from '../../../../components';
import { electronicROService } from '../../../../services/electronicROService';
import { electronicReleaseOrderService } from '../../../../services/electronicReleaseOrderService';
import { accountService } from '../../../../services/accountService';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import './ElectronicRODetails.css';

export function ElectronicRODetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [ro, setRo] = useState(null);
  const [clientAccount, setClientAccount] = useState(null);
  const [supplierAccount, setSupplierAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    electronicReleaseOrderService
      .getById(id, companyId)
      .then(async (rec) => {
        if (!active) return;
        setRo(rec);
        if (rec) {
          const [cli, sup] = await Promise.all([
            rec.clientId ? accountService.getById(rec.clientId, companyId).catch(() => null) : null,
            rec.supplierAccountId ? accountService.getById(rec.supplierAccountId, companyId).catch(() => null) : null,
          ]);
          if (!active) return;
          setClientAccount(cli);
          setSupplierAccount(sup);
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

  const totals = useMemo(() => electronicROService.calculateTotals(ro?.entries || []), [ro?.entries]);

  if (loading) {
    return <div className="screen-elec-ro-details__state">Loading Electronic Media Release Order...</div>;
  }

  if (!ro) {
    return (
      <div className="screen-elec-ro-details__state">
        <p>Electronic Release Order not found in active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/release-orders/electronic')}>
          Back to Electronic ROs
        </Button>
      </div>
    );
  }

  const handleDuplicate = async () => {
    try {
      const copy = await electronicReleaseOrderService.duplicateRO(ro.id, {
        companyId: ro.companyId,
        branchId: ro.branchId,
        financialYearId: ro.financialYearId,
        createdBy: user?.username || 'admin',
      });
      addToast({ type: 'success', title: 'Duplicated as Draft RO', message: copy.roNumber });
      navigate(`/billing/release-orders/electronic/${copy.id}/edit`);
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate Failed', message: err.message });
    }
  };

  const handleCancel = async (reason) => {
    setBusy(true);
    try {
      await electronicReleaseOrderService.cancelRO(ro.id, reason);
      addToast({ type: 'info', title: 'RO Cancelled', message: ro.roNumber });
      setCancelOpen(false);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Cancellation Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen-elec-ro-details">
      <header className="screen-elec-ro-details__header">
        <div>
          <div className="screen-elec-ro-details__title-row">
            <h1>Electronic Release Order — {ro.roNumber}</h1>
            <ROStatusBadge status={ro.lifecycleStatus} />
            <ROStatusBadge status={ro.sourceType} />
          </div>
          <p className="screen-elec-ro-details__sub">
            {selectedCompany?.name} · Branch: <strong>{ro.branchId}</strong> · RO Date:{' '}
            <strong>{formatDateDDMMYYYY(ro.roDate)}</strong>
            {ro.sourceOrderId ? (
              <>
                {' '}
                · Source Order:{' '}
                <button
                  type="button"
                  className="screen-elec-ro-details__link"
                  onClick={() => navigate(`/billing/order-forms/electronic/${ro.sourceOrderId}`)}
                >
                  {ro.sourceOrderNumber} <ExternalLink size={12} />
                </button>
              </>
            ) : null}
          </p>
        </div>

        <div className="screen-elec-ro-details__actions">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/release-orders/electronic')}
          >
            Back to List
          </Button>
          {ro.lifecycleStatus !== 'Cancelled' ? (
            <Button
              variant="outline"
              size="sm"
              icon={Edit2}
              onClick={() => navigate(`/billing/release-orders/electronic/${ro.id}/edit`)}
            >
              Edit RO
            </Button>
          ) : null}
          <Button variant="outline" size="sm" icon={Eye} onClick={() => setPreviewOpen(true)}>
            Preview RO
          </Button>
          <Button variant="outline" size="sm" icon={Printer} onClick={() => setPreviewOpen(true)}>
            Print RO
          </Button>
          <Button variant="outline" size="sm" icon={Copy} onClick={handleDuplicate}>
            Duplicate
          </Button>
          {ro.lifecycleStatus === 'Issued' &&
          (ro.entries || []).some(
            (e) => e.executionStatus === 'Telecast' && e.billingStatus !== 'Billed to Client' && !e.clientBillId
          ) ? (
            <Button
              variant="primary"
              size="sm"
              icon={Receipt}
              onClick={() => {
                const eligibleIds = (ro.entries || [])
                  .filter((e) => e.executionStatus === 'Telecast' && e.billingStatus !== 'Billed to Client' && !e.clientBillId)
                  .map((e) => e.id);
                const params = new URLSearchParams({
                  clientId: ro.clientId,
                  branchId: ro.branchId,
                  roEntryIds: eligibleIds.join(','),
                });
                navigate(`/billing/client-bills/electronic/create?${params.toString()}`);
              }}
            >
              Create Client Bill
            </Button>
          ) : null}
          {ro.lifecycleStatus === 'Issued' &&
          (ro.entries || []).some(
            (e) =>
              e.executionStatus === 'Telecast' &&
              e.publisherBillingStatus !== 'Billed' &&
              !e.publisherBillId
          ) ? (
            <Button
              variant="outline"
              size="sm"
              icon={Receipt}
              onClick={() => {
                const eligibleIds = (ro.entries || [])
                  .filter(
                    (e) =>
                      e.executionStatus === 'Telecast' &&
                      e.publisherBillingStatus !== 'Billed' &&
                      !e.publisherBillId
                  )
                  .map((e) => e.id);
                const params = new URLSearchParams({
                  supplierId: ro.supplierAccountId,
                  branchId: ro.branchId,
                  clientId: ro.clientId || '',
                  roEntryIds: eligibleIds.join(','),
                });
                navigate(`/billing/publisher-bills/channel/create?${params.toString()}`);
              }}
            >
              Record Channel Bill
            </Button>
          ) : null}
          {ro.lifecycleStatus !== 'Cancelled' && !ro.hasExecutedOrBilledEntries ? (
            <Button variant="danger" size="sm" icon={Ban} onClick={() => setCancelOpen(true)}>
              Cancel RO
            </Button>
          ) : null}
        </div>
      </header>

      {ro.lifecycleStatus === 'Cancelled' ? (
        <div className="screen-elec-ro-details__cancel-banner">
          <strong>Cancelled on {formatDateDDMMYYYY(ro.cancelledAt)}:</strong>{' '}
          {ro.cancellationReason || 'No reason provided.'}
        </div>
      ) : null}

      <div className="screen-elec-ro-details__cards">
        <section className="screen-elec-ro-details__card">
          <h3>Party &amp; Channel Summary</h3>
          <dl className="screen-elec-ro-details__dl">
            <div>
              <dt>Client</dt>
              <dd>{ro.clientName}</dd>
            </div>
            <div>
              <dt>Channel Account (Media Co.)</dt>
              <dd>{ro.supplierName}</dd>
            </div>
            <div>
              <dt>Channel / Programme</dt>
              <dd>
                {[ro.publicationName, ro.programmeName !== '—' ? ro.programmeName : null]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </dd>
            </div>
            <div>
              <dt>Executive / RO Done By</dt>
              <dd>
                {ro.executiveName} · {ro.roDoneBy || 'admin'}
              </dd>
            </div>
            <div>
              <dt>Client Billing Status</dt>
              <dd>
                <ROStatusBadge status={ro.billingStatus || (ro.billedToClient ? 'Billed to Client' : 'Not Billed')} />
                {ro.linkedClientBills?.length > 0 ? (
                  <span style={{ marginLeft: 8, display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                    {ro.linkedClientBills.map((cb) => (
                      <button
                        key={cb.id}
                        type="button"
                        className="screen-elec-ro-details__link"
                        onClick={() => navigate(`/billing/client-bills/electronic/${cb.id}`)}
                      >
                        {cb.billNumber} <ExternalLink size={11} />
                      </button>
                    ))}
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt>Channel Billing Status</dt>
              <dd>
                <ROStatusBadge
                  status={
                    ro.publisherBillingStatus || (ro.publisherBillLogged ? 'Fully Billed' : 'Not Billed')
                  }
                />
                {ro.linkedSupplierBills?.length > 0 ? (
                  <span style={{ marginLeft: 8, display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                    {ro.linkedSupplierBills.map((sb) => (
                      <button
                        key={sb.id}
                        type="button"
                        className="screen-elec-ro-details__link"
                        onClick={() => navigate(`/billing/publisher-bills/channel/${sb.id}`)}
                      >
                        {sb.billNumber || sb.internalReferenceNumber} <ExternalLink size={11} />
                      </button>
                    ))}
                  </span>
                ) : null}
              </dd>
            </div>
          </dl>
        </section>

        <section className="screen-elec-ro-details__card">
          <h3>Campaign &amp; Audit Metadata</h3>
          <dl className="screen-elec-ro-details__dl">
            <div>
              <dt>Product / Key Number</dt>
              <dd>{[ro.product, ro.keyNumber].filter(Boolean).join(' · ') || '—'}</dd>
            </div>
            <div>
              <dt>Caption</dt>
              <dd>{ro.caption || '—'}</dd>
            </div>
            <div>
              <dt>Special Instructions</dt>
              <dd>{ro.specialInstructions || '—'}</dd>
            </div>
            <div>
              <dt>Created / Issued / Modified</dt>
              <dd>
                {formatDateDDMMYYYY(ro.createdAt)} ·{' '}
                {ro.issuedAt ? `Issued ${formatDateDDMMYYYY(ro.issuedAt)}` : 'Draft'} · Updated{' '}
                {formatDateDDMMYYYY(ro.updatedAt)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="screen-elec-ro-details__section">
        <h3>Release Order Telecast Entries</h3>
        <ROAdvertisementTable mediaType="Electronic" entries={ro.entries} readOnly />
      </section>

      <ROFinancialSummary
        mediaType="Electronic"
        totals={totals}
        entries={ro.entries}
        sourceType={ro.sourceType}
      />

      <RODocumentPreview
        isOpen={previewOpen}
        ro={ro}
        company={selectedCompany}
        clientDetails={clientAccount}
        supplierDetails={supplierAccount}
        onClose={() => setPreviewOpen(false)}
      />

      <ROCancelModal
        isOpen={cancelOpen}
        ro={ro}
        loading={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
      />
    </div>
  );
}

export default ElectronicRODetails;
