import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  ConfirmDialog,
  MarginComparison,
  SupplierBillAttachment,
  SupplierBillCharges,
  SupplierBillDocument,
  SupplierBillEntriesTable,
  SupplierBillFinancialSummary,
  SupplierBillFormActions,
  SupplierBillHeader,
  SupplierBillReconciliation,
  SupplierBillTaxSection,
  SupplierBillingDetails,
  SupplierROSelectionModal,
} from '../../../../components';
import { publisherBillGatewayService } from '../../../../services/publisherBillGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { supplierBillAttachmentService } from '../../../../services/supplierBillAttachmentService';
import { supplierBillNumberService } from '../../../../services/supplierBillNumberService';
import { releaseOrderService } from '../../../../services/releaseOrderService';
import { branchService } from '../../../../services/branchService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { addDaysISO } from '../../../../utils/financialUtils';
import { isDateWithinFinancialYear } from '../../../../utils/orderCalculationUtils';
import {
  DEFAULT_PRINT_SUPPLIER_TAX_RATE,
  calculateMarginComparison,
  calculateSupplierBillTotals,
  normalizeSupplierBillEntry,
  validateSupplierBillFinancials,
} from '../../../../utils/supplierBillCalculationUtils';
import './PublisherBillForm.css';

function getInitialDateForFY(fy) {
  const today = new Date().toISOString().slice(0, 10);
  if (fy?.id && isDateWithinFinancialYear(today, fy.id)) return today;
  return fy?.endDate || '2026-12-02';
}

export function PublisherBillForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, activeCompanyBranches } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const isEdit = Boolean(id);

  const [suppliers, setSuppliers] = useState([]);
  const [clients, setClients] = useState([]);
  const [publications, setPublications] = useState([]);
  const [editions, setEditions] = useState([]);
  const [allROs, setAllROs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blockedRecorded, setBlockedRecorded] = useState(false);

  const [form, setForm] = useState(() => ({
    branchId: activeBranch && activeBranch !== 'ALL' ? activeBranch : '',
    supplierId: '',
    clientId: '',
    supplierBillNumber: '',
    supplierReferenceNumber: '',
    internalReferenceNumber: '',
    billDate: getInitialDateForFY(selectedFY),
    dueDate: getInitialDateForFY(selectedFY),
    billReceivedDate: getInitialDateForFY(selectedFY),
    supplierGstin: '',
    supplierAddress: '',
    supplierState: '',
    stateCode: '',
    placeOfSupply: '',
    remarks: '',
    boldTickFlag: '',
    tradeDiscountType: 'NONE',
    tradeDiscountPercentage: 0,
    tradeDiscountAmountInput: 0,
    additionalDiscountType: 'NONE',
    additionalDiscountPercentage: 0,
    additionalDiscountAmountInput: 0,
    addlDiscountBase: 'AFTER_TRADE',
    boxAndPostage: 0,
    otherCharges: 0,
    taxType: 'GST',
    taxPercentage: DEFAULT_PRINT_SUPPLIER_TAX_RATE,
    roundOffEnabled: true,
    supplierInvoiceStatedTotal: '',
    supplierStatedTaxAmount: '',
    reconciliationReason: '',
    lifecycleStatus: 'Draft',
    rowVersion: '',
  }));

  const [entries, setEntries] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [isDirty, setIsDirty] = useState(false);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const refHint = useMemo(
    () => supplierBillNumberService.buildInternalPrefix(financialYearId, 'Print'),
    [financialYearId]
  );

  useEffect(() => {
    let active = true;
    const preSupplierId = searchParams.get('supplierId') || '';
    const preBranchId = searchParams.get('branchId') || '';
    const preClientId = searchParams.get('clientId') || '';
    const preEntryIds = (searchParams.get('roEntryIds') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    async function bootstrap() {
      if (!companyId) return;
      setLoading(true);
      try {
        const [sups, clis, pubs, eds, ros] = await Promise.all([
          billingMasterService.getPublishers({ companyId, mediaType: 'Print Media' }),
          billingMasterService.getClients({ companyId, status: 'Active' }),
          billingMasterService.getPublications({ companyId, mediaType: 'Print Media' }),
          billingMasterService.getEditions({ companyId, mediaType: 'Print Media' }),
          releaseOrderService
            .getReleaseOrders({ companyId, financialYearId, mediaType: 'Print' })
            .catch(() => []),
        ]);
        if (!active) return;
        setSuppliers(Array.isArray(sups) ? sups : []);
        setClients(Array.isArray(clis) ? clis : []);
        setPublications(Array.isArray(pubs) ? pubs : []);
        setEditions(Array.isArray(eds) ? eds : []);
        setAllROs(Array.isArray(ros) ? ros : []);

        if (isEdit) {
          const existing = await publisherBillGatewayService.getById(id, companyId);
          if (!active) return;
          if (!existing) {
            addToast({ type: 'error', title: 'Not Found', message: 'Publisher Bill not found.' });
            navigate('/billing/publisher-bills/print');
            return;
          }
          if (existing.lifecycleStatus !== 'Draft') {
            setBlockedRecorded(true);
            setLoading(false);
            return;
          }
          const atts = existing.attachmentIds?.length
            ? await supplierBillAttachmentService.getAttachmentsByIds(existing.attachmentIds).catch(() => [])
            : [];
          if (!active) return;
          setAttachments(Array.isArray(atts) ? atts : []);
          setForm({
            branchId: existing.branchId,
            supplierId: existing.supplierId,
            clientId: existing.clientId || '',
            supplierBillNumber: existing.supplierBillNumber || '',
            supplierReferenceNumber: existing.supplierReferenceNumber || '',
            internalReferenceNumber: existing.internalReferenceNumber || '',
            billDate: existing.billDate,
            dueDate: existing.dueDate,
            billReceivedDate: existing.billReceivedDate || existing.billDate,
            supplierGstin: existing.supplierGstinSnapshot || '',
            supplierAddress: existing.supplierAddressSnapshot || '',
            supplierState: existing.supplierState || '',
            stateCode: existing.stateCode || '',
            placeOfSupply: existing.placeOfSupply || '',
            remarks: existing.remarks || '',
            boldTickFlag: existing.boldTickFlag || '',
            tradeDiscountType: existing.tradeDiscountType || 'NONE',
            tradeDiscountPercentage: existing.tradeDiscountPercentage || 0,
            tradeDiscountAmountInput: existing.tradeDiscountAmount || 0,
            additionalDiscountType: existing.additionalDiscountType || 'NONE',
            additionalDiscountPercentage: existing.additionalDiscountPercentage || 0,
            additionalDiscountAmountInput: existing.additionalDiscountAmount || 0,
            addlDiscountBase: existing.addlDiscountBase || 'AFTER_TRADE',
            boxAndPostage: existing.boxAndPostage || 0,
            otherCharges: existing.otherCharges || 0,
            taxType: existing.taxType || 'GST',
            taxPercentage: existing.taxPercentage ?? DEFAULT_PRINT_SUPPLIER_TAX_RATE,
            roundOffEnabled: existing.roundOffEnabled !== false,
            supplierInvoiceStatedTotal: existing.supplierInvoiceStatedTotal ?? '',
            supplierStatedTaxAmount: existing.supplierStatedTaxAmount ?? '',
            reconciliationReason: existing.reconciliationReason || '',
            lifecycleStatus: 'Draft',
            rowVersion: existing.rowVersion || '',
          });
          setEntries(existing.entries || []);
        } else {
          const matchedPre = preBranchId ? branchService.resolveBranchByKey(preBranchId, companyId) : null;
          const activeList = branchService.getBranchesSync(companyId, { activeOnly: true });
          const initBranch =
            matchedPre && matchedPre.status === 'Active'
              ? getBranchOperationalKey(matchedPre)
              : activeBranch && activeBranch !== 'ALL'
                ? activeBranch
                : activeList[0]
                  ? getBranchOperationalKey(activeList[0])
                  : '';
          const nextRef = await publisherBillGatewayService.previewNextRef({
            companyId,
            financialYearId,
            isDraft: false,
          });
          if (!active) return;

          const baseDate = getInitialDateForFY(selectedFY);
          let nextForm = {
            branchId: initBranch,
            supplierId: preSupplierId,
            clientId: preClientId,
            supplierBillNumber: '',
            supplierReferenceNumber: '',
            internalReferenceNumber: nextRef,
            billDate: baseDate,
            dueDate: baseDate,
            billReceivedDate: baseDate,
            supplierGstin: '',
            supplierAddress: '',
            supplierState: '',
            stateCode: '',
            placeOfSupply: '',
            remarks: '',
            boldTickFlag: '',
            tradeDiscountType: 'NONE',
            tradeDiscountPercentage: 0,
            tradeDiscountAmountInput: 0,
            additionalDiscountType: 'NONE',
            additionalDiscountPercentage: 0,
            additionalDiscountAmountInput: 0,
            addlDiscountBase: 'AFTER_TRADE',
            boxAndPostage: 0,
            otherCharges: 0,
            taxType: 'GST',
            taxPercentage: DEFAULT_PRINT_SUPPLIER_TAX_RATE,
            roundOffEnabled: true,
            supplierInvoiceStatedTotal: '',
            supplierStatedTaxAmount: '',
            reconciliationReason: '',
            lifecycleStatus: 'Draft',
            rowVersion: '',
          };

          if (preSupplierId) {
            const prof = await publisherBillGatewayService.getSupplierProfile(preSupplierId, companyId);
            if (prof && active) {
              nextForm = {
                ...nextForm,
                supplierGstin: prof.supplierGstinSnapshot,
                supplierAddress: prof.supplierAddressSnapshot,
                supplierState: prof.supplierState,
                stateCode: prof.stateCode,
                placeOfSupply: prof.placeOfSupply,
                dueDate: prof.creditDays ? addDaysISO(baseDate, prof.creditDays) : baseDate,
              };
            }
            if (preEntryIds.length > 0) {
              const eligible = await publisherBillGatewayService.getEligibleEntries({
                companyId,
                branchId: initBranch,
                financialYearId,
                supplierId: preSupplierId,
                clientId: preClientId,
              });
              const wanted = new Set(preEntryIds);
              const matched = eligible.filter((e) => wanted.has(e.releaseOrderEntryId));
              if (active && matched.length > 0) {
                setEntries(matched);
                if (!preClientId && matched.length === 1) {
                  nextForm.clientId = matched[0].clientId || '';
                }
              }
            }
          }
          setForm(nextForm);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [companyId, financialYearId, id, isEdit, activeBranch, selectedFY, searchParams, navigate, addToast]);

  const totals = useMemo(
    () =>
      calculateSupplierBillTotals({
        mediaType: 'Print',
        entries,
        tradeDiscountType: form.tradeDiscountType,
        tradeDiscountPercentage: form.tradeDiscountPercentage,
        tradeDiscountAmountInput: form.tradeDiscountAmountInput,
        additionalDiscountType: form.additionalDiscountType,
        additionalDiscountPercentage: form.additionalDiscountPercentage,
        additionalDiscountAmountInput: form.additionalDiscountAmountInput,
        addlDiscountBase: form.addlDiscountBase,
        boxAndPostage: form.boxAndPostage,
        otherCharges: form.otherCharges,
        taxType: form.taxType,
        taxPercentage: form.taxPercentage,
        roundOffEnabled: form.roundOffEnabled,
        supplierInvoiceStatedTotal: form.supplierInvoiceStatedTotal,
        supplierStatedTaxAmount: form.supplierStatedTaxAmount,
      }),
    [entries, form]
  );

  const finValidation = useMemo(
    () =>
      validateSupplierBillFinancials({
        mediaType: 'Print',
        entries,
        tradeDiscountType: form.tradeDiscountType,
        tradeDiscountPercentage: form.tradeDiscountPercentage,
        tradeDiscountAmountInput: form.tradeDiscountAmountInput,
        additionalDiscountType: form.additionalDiscountType,
        additionalDiscountPercentage: form.additionalDiscountPercentage,
        additionalDiscountAmountInput: form.additionalDiscountAmountInput,
        addlDiscountBase: form.addlDiscountBase,
        boxAndPostage: form.boxAndPostage,
        otherCharges: form.otherCharges,
        taxType: form.taxType,
        taxPercentage: form.taxPercentage,
        roundOffEnabled: form.roundOffEnabled,
        supplierInvoiceStatedTotal: form.supplierInvoiceStatedTotal,
        reconciliationReason: form.reconciliationReason,
      }),
    [entries, form]
  );

  const marginComparison = useMemo(() => {
    const selectedIds = new Set(entries.map((e) => e.releaseOrderEntryId));
    const matchedRoEntries = allROs.flatMap((ro) =>
      (ro.entries || []).filter((e) => selectedIds.has(e.id))
    );
    const linkedClientBills = allROs
      .filter((ro) => (ro.entries || []).some((e) => selectedIds.has(e.id) && e.clientBillId))
      .flatMap((ro) => ro.linkedClientBills || []);
    return calculateMarginComparison({
      roEntries: matchedRoEntries,
      supplierEntries: entries,
      linkedClientBills,
      supplierBillTotals: totals,
    });
  }, [entries, allROs, totals]);

  const fieldErrors = useMemo(() => {
    const e = {};
    if (!form.branchId) e.branchId = 'Select a Branch.';
    if (!form.supplierId) e.supplierId = 'Select an active Publisher.';
    if (!String(form.supplierBillNumber || '').trim()) {
      e.supplierBillNumber = 'Enter the Supplier Invoice Bill Number.';
    }
    if (!form.billDate) e.billDate = 'Bill Date is required.';
    if (form.dueDate && form.billDate && form.dueDate < form.billDate) {
      e.dueDate = 'Due Date cannot be earlier than Bill Date.';
    }
    if (Number(form.boxAndPostage || 0) < 0) e.boxAndPostage = 'Cannot be negative.';
    return e;
  }, [form]);

  const handleFieldChange = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setIsDirty(true);
  };

  const handleBranchChange = (branchId) => {
    setForm((prev) => ({ ...prev, branchId }));
    setEntries([]);
    setIsDirty(true);
  };

  const handleSupplierChange = async (supplierId) => {
    const prof = supplierId
      ? await publisherBillGatewayService.getSupplierProfile(supplierId, companyId)
      : null;
    setForm((prev) => ({
      ...prev,
      supplierId,
      supplierGstin: prof?.supplierGstinSnapshot || '',
      supplierAddress: prof?.supplierAddressSnapshot || '',
      supplierState: prof?.supplierState || '',
      stateCode: prof?.stateCode || '',
      placeOfSupply: prof?.placeOfSupply || '',
      dueDate: prof?.creditDays ? addDaysISO(prev.billDate, prof.creditDays) : prev.dueDate,
    }));
    setEntries([]);
    setIsDirty(true);
  };

  const handleClientChange = (clientId) => {
    setForm((prev) => ({ ...prev, clientId }));
    setIsDirty(true);
  };

  const handleUpdateEntryCost = (entryId, key, val) => {
    setEntries((prev) =>
      prev.map((item) => {
        if ((item.releaseOrderEntryId || item.id) !== entryId) return item;
        return normalizeSupplierBillEntry({ ...item, [key]: val });
      })
    );
    setIsDirty(true);
  };

  const buildPayload = () => ({
    ...form,
    companyId,
    financialYearId,
    attachmentIds: attachments.map((a) => a.id),
    createdBy: user?.username || 'admin',
    recordedBy: user?.username || 'admin',
    entries,
  });

  const handleSaveDraft = async () => {
    setBusy(true);
    try {
      const saved = await publisherBillGatewayService.saveDraft(buildPayload(), id || null);
      setForm((prev) => ({
        ...prev,
        internalReferenceNumber: saved.internalReferenceNumber || prev.internalReferenceNumber,
        rowVersion: saved.rowVersion || '',
      }));
      addToast({
        type: 'success',
        title: 'Draft Saved',
        message: `${saved.internalReferenceNumber} saved as Draft (RO entries remain unbilled).`,
      });
      setIsDirty(false);
      navigate(`/billing/publisher-bills/print/${saved.id}/edit`, { replace: true });
    } catch (err) {
      addToast({ type: 'error', title: 'Draft Save Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRecord = async (andNew = false) => {
    setBusy(true);
    try {
      const recorded = await publisherBillGatewayService.record(buildPayload(), id || null);
      addToast({
        type: 'success',
        title: 'Publisher Bill Recorded',
        message: `${recorded.internalReferenceNumber} (${recorded.supplierBillNumber}) recorded.`,
      });
      setIsDirty(false);
      if (andNew) {
        setEntries([]);
        setAttachments([]);
        const nextRef = await publisherBillGatewayService.previewNextRef({
          companyId,
          financialYearId,
          isDraft: false,
        });
        setForm((prev) => ({
          ...prev,
          supplierBillNumber: '',
          supplierReferenceNumber: '',
          internalReferenceNumber: nextRef,
          supplierInvoiceStatedTotal: '',
          supplierStatedTaxAmount: '',
          reconciliationReason: '',
          rowVersion: '',
        }));
        navigate('/billing/publisher-bills/print/create', { replace: true });
      } else {
        navigate(`/billing/publisher-bills/print/${recorded.id}`);
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Record Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = () => {
    const sup = suppliers.find((s) => s.id === form.supplierId);
    const cli = clients.find((c) => c.id === form.clientId);
    setPreviewBill({
      id: id || 'PREVIEW',
      ...form,
      mediaType: 'Print',
      companyId,
      financialYearId,
      supplierNameSnapshot: sup?.name || '—',
      supplierAddressSnapshot: form.supplierAddress,
      supplierGstinSnapshot: form.supplierGstin,
      clientName: cli?.name || '',
      ...totals,
      entries,
    });
  };

  if (loading) {
    return <div className="screen-pb-form__state">Loading Publisher Bill Form...</div>;
  }

  if (blockedRecorded) {
    return (
      <div className="screen-pb-form__blocked">
        <h2>Recorded / Cancelled Supplier Bill Locked</h2>
        <p>
          Recorded or Cancelled Publisher Bills preserve supplier audit figures and cannot be edited
          directly. View the bill or cancel (if unallocated) to re-enter.
        </p>
        <Button variant="primary" onClick={() => navigate(`/billing/publisher-bills/print/${id}`)}>
          View Publisher Bill Details
        </Button>
      </div>
    );
  }

  return (
    <div className="screen-pb-form">
      <SupplierBillHeader
        title={
          isEdit
            ? `Edit Draft Publisher Bill — ${form.internalReferenceNumber}`
            : 'Record Publisher Bill — Print Media'
        }
        mediaType="Print"
        lifecycleStatus={form.lifecycleStatus}
        docPage="Doc p.12"
      />

      <div className="screen-pb-form__layout">
        <div className="screen-pb-form__main">
          <SupplierBillingDetails
            mediaType="Print"
            form={form}
            financialYearId={financialYearId}
            branches={activeCompanyBranches}
            suppliers={suppliers}
            clients={clients}
            internalRefHint={refHint}
            errors={fieldErrors}
            onChange={handleFieldChange}
            onSupplierChange={handleSupplierChange}
            onBranchChange={handleBranchChange}
            onClientChange={handleClientChange}
          />

          <SupplierBillEntriesTable
            mediaType="Print"
            entries={entries}
            canSelectRO={Boolean(form.branchId && form.supplierId)}
            onOpenSelector={() => setSelectorOpen(true)}
            onUpdateEntryCost={handleUpdateEntryCost}
            onRemoveEntry={(entryId) => {
              setEntries((prev) => prev.filter((e) => e.releaseOrderEntryId !== entryId));
              setIsDirty(true);
            }}
            onViewSourceRO={(roId) => navigate(`/billing/release-orders/print/${roId}`)}
          />

          <SupplierBillCharges
            mediaType="Print"
            form={form}
            totals={totals}
            errors={fieldErrors}
            onChange={handleFieldChange}
          />

          <SupplierBillTaxSection
            mediaType="Print"
            form={form}
            totals={totals}
            onChange={handleFieldChange}
          />

          <SupplierBillReconciliation
            form={form}
            totals={totals}
            onChange={handleFieldChange}
          />

          <SupplierBillAttachment
            attachments={attachments}
            onUploadComplete={(meta) => {
              setAttachments((prev) => [...prev, meta]);
              setIsDirty(true);
            }}
            onRemove={(attId) => {
              supplierBillAttachmentService.removeAttachment(attId).catch(() => {});
              setAttachments((prev) => prev.filter((a) => a.id !== attId));
              setIsDirty(true);
            }}
          />

          {entries.length > 0 ? <MarginComparison comparison={marginComparison} /> : null}
        </div>

        <div className="screen-pb-form__side">
          <SupplierBillFinancialSummary mediaType="Print" totals={totals} />
        </div>
      </div>

      <SupplierBillFormActions
        isDraft
        isDirty={isDirty}
        busy={busy}
        canRecord={
          entries.length > 0 &&
          finValidation.valid &&
          Object.keys(fieldErrors).length === 0
        }
        onSaveDraft={handleSaveDraft}
        onPreview={handlePreview}
        onSaveAndRecord={() => handleRecord(false)}
        onSaveAndNew={() => handleRecord(true)}
        onGoToList={() => navigate('/billing/publisher-bills/print')}
        onCancel={() => {
          if (isDirty) setCancelDialogOpen(true);
          else navigate('/billing/publisher-bills/print');
        }}
      />

      <SupplierROSelectionModal
        isOpen={selectorOpen}
        companyId={companyId}
        branchId={form.branchId}
        financialYearId={financialYearId}
        supplierId={form.supplierId}
        clientId={form.clientId}
        mediaType="Print"
        excludeBillId={id || null}
        alreadySelectedIds={entries.map((e) => e.releaseOrderEntryId)}
        clients={clients}
        publications={publications}
        editions={editions}
        onClose={() => setSelectorOpen(false)}
        onAddEntries={(picked) => {
          setEntries((prev) => [...prev, ...picked]);
          setIsDirty(true);
        }}
      />

      <SupplierBillDocument
        isOpen={Boolean(previewBill)}
        bill={previewBill}
        company={selectedCompany}
        onClose={() => setPreviewBill(null)}
      />

      <ConfirmDialog
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        onConfirm={() => {
          setCancelDialogOpen(false);
          navigate('/billing/publisher-bills/print');
        }}
        title="Discard Unsaved Publisher Bill Changes?"
        message="Leave this form without saving changes?"
        confirmLabel="Discard & Leave"
        variant="danger"
      />
    </div>
  );
}

export default PublisherBillForm;
