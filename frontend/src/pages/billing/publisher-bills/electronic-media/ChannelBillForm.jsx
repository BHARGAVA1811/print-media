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
import { channelBillGatewayService } from '../../../../services/channelBillGatewayService';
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
import {
  DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,
  calculateMarginComparison,
  calculateSupplierBillTotals,
  normalizeSupplierBillEntry,
  validateSupplierBillFinancials,
} from '../../../../utils/supplierBillCalculationUtils';
import './ChannelBillForm.css';

function getInitialDateForFY(fy) {
  const today = new Date().toISOString().slice(0, 10);
  if (fy?.startDate && fy?.endDate && today >= fy.startDate && today <= fy.endDate) return today;
  return fy?.endDate || '2026-12-02';
}

export function ChannelBillForm() {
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
  const [channels, setChannels] = useState([]);
  const [programmes, setProgrammes] = useState([]);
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
    miscellaneousCharges: 0,
    otherCharges: 0,
    taxType: 'GST',
    taxPercentage: DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,
    legacyCessEnabled: false,
    legacyCessRate: 0,
    legacyCessAmountInput: '',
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
    () => supplierBillNumberService.buildInternalPrefix(financialYearId, 'Electronic'),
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
        const [sups, clis, chns, progs, ros] = await Promise.all([
          billingMasterService.getPublishers({ companyId, mediaType: 'Electronic Media' }),
          billingMasterService.getClients({ companyId, status: 'Active' }),
          billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
          billingMasterService.getEditions({ companyId, mediaType: 'Electronic Media' }),
          releaseOrderService
            .getReleaseOrders({ companyId, financialYearId, mediaType: 'Electronic' })
            .catch(() => []),
        ]);
        if (!active) return;
        setSuppliers(Array.isArray(sups) ? sups : []);
        setClients(Array.isArray(clis) ? clis : []);
        setChannels(Array.isArray(chns) ? chns : []);
        setProgrammes(Array.isArray(progs) ? progs : []);
        setAllROs(Array.isArray(ros) ? ros : []);

        if (isEdit) {
          const existing = await channelBillGatewayService.getById(id, companyId);
          if (!active) return;
          if (!existing) {
            addToast({ type: 'error', title: 'Not Found', message: 'Channel Bill not found.' });
            navigate('/billing/publisher-bills/channel');
            return;
          }
          if (existing.lifecycleStatus !== 'Draft') {
            setBlockedRecorded(true);
            setLoading(false);
            return;
          }
          const atts = existing.attachmentIds?.length
            ? await supplierBillAttachmentService
                .getAttachmentsByIds(existing.attachmentIds)
                .catch(() => [])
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
            boldTickFlag: '',
            tradeDiscountType: existing.tradeDiscountType || 'NONE',
            tradeDiscountPercentage: existing.tradeDiscountPercentage || 0,
            tradeDiscountAmountInput: existing.tradeDiscountAmount || 0,
            additionalDiscountType: 'NONE',
            additionalDiscountPercentage: 0,
            additionalDiscountAmountInput: 0,
            addlDiscountBase: 'AFTER_TRADE',
            boxAndPostage: 0,
            miscellaneousCharges: existing.miscellaneousCharges || 0,
            otherCharges: existing.otherCharges || 0,
            taxType: existing.taxType || 'GST',
            taxPercentage: existing.taxPercentage ?? DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,
            legacyCessEnabled: Boolean(existing.legacyCessEnabled),
            legacyCessRate: existing.legacyCessRate || 0,
            legacyCessAmountInput: existing.legacyCessAmount || '',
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
          const nextRef = await channelBillGatewayService.previewNextRef({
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
            miscellaneousCharges: 0,
            otherCharges: 0,
            taxType: 'GST',
            taxPercentage: DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,
            legacyCessEnabled: false,
            legacyCessRate: 0,
            legacyCessAmountInput: '',
            roundOffEnabled: true,
            supplierInvoiceStatedTotal: '',
            supplierStatedTaxAmount: '',
            reconciliationReason: '',
            lifecycleStatus: 'Draft',
            rowVersion: '',
          };

          if (preSupplierId) {
            const prof = await channelBillGatewayService.getSupplierProfile(preSupplierId, companyId);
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
              const eligible = await channelBillGatewayService.getEligibleEntries({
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
        mediaType: 'Electronic',
        entries,
        tradeDiscountType: form.tradeDiscountType,
        tradeDiscountPercentage: form.tradeDiscountPercentage,
        tradeDiscountAmountInput: form.tradeDiscountAmountInput,
        miscellaneousCharges: form.miscellaneousCharges,
        otherCharges: form.otherCharges,
        taxType: form.taxType,
        taxPercentage: form.taxPercentage,
        legacyCessEnabled: form.legacyCessEnabled,
        legacyCessRate: form.legacyCessRate,
        legacyCessAmountInput: form.legacyCessAmountInput,
        roundOffEnabled: form.roundOffEnabled,
        supplierInvoiceStatedTotal: form.supplierInvoiceStatedTotal,
        supplierStatedTaxAmount: form.supplierStatedTaxAmount,
      }),
    [entries, form]
  );

  const finValidation = useMemo(
    () =>
      validateSupplierBillFinancials({
        mediaType: 'Electronic',
        entries,
        tradeDiscountType: form.tradeDiscountType,
        tradeDiscountPercentage: form.tradeDiscountPercentage,
        tradeDiscountAmountInput: form.tradeDiscountAmountInput,
        miscellaneousCharges: form.miscellaneousCharges,
        otherCharges: form.otherCharges,
        taxType: form.taxType,
        taxPercentage: form.taxPercentage,
        legacyCessEnabled: form.legacyCessEnabled,
        legacyCessRate: form.legacyCessRate,
        legacyCessAmountInput: form.legacyCessAmountInput,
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
    if (!form.supplierId) e.supplierId = 'Select an active Media Company.';
    if (!String(form.supplierBillNumber || '').trim()) {
      e.supplierBillNumber = 'Enter the Media Company Invoice Number.';
    }
    if (!form.billDate) e.billDate = 'Bill Date is required.';
    if (form.dueDate && form.billDate && form.dueDate < form.billDate) {
      e.dueDate = 'Due Date cannot be earlier than Bill Date.';
    }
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
      ? await channelBillGatewayService.getSupplierProfile(supplierId, companyId)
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
      const saved = await channelBillGatewayService.saveDraft(buildPayload(), id || null);
      setForm((prev) => ({
        ...prev,
        internalReferenceNumber: saved.internalReferenceNumber || prev.internalReferenceNumber,
        rowVersion: saved.rowVersion || '',
      }));
      addToast({ type: 'success', title: 'Draft Saved', message: `${saved.internalReferenceNumber} saved.` });
      setIsDirty(false);
      navigate(`/billing/publisher-bills/channel/${saved.id}/edit`, { replace: true });
    } catch (err) {
      addToast({ type: 'error', title: 'Draft Save Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRecord = async (andNew = false) => {
    setBusy(true);
    try {
      const recorded = await channelBillGatewayService.record(buildPayload(), id || null);
      addToast({
        type: 'success',
        title: 'Channel Bill Recorded',
        message: `${recorded.internalReferenceNumber} (${recorded.supplierBillNumber}) recorded.`,
      });
      setIsDirty(false);
      if (andNew) {
        setEntries([]);
        setAttachments([]);
        const nextRef = await channelBillGatewayService.previewNextRef({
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
        navigate('/billing/publisher-bills/channel/create', { replace: true });
      } else {
        navigate(`/billing/publisher-bills/channel/${recorded.id}`);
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
      mediaType: 'Electronic',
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
    return <div className="screen-cb-form__state">Loading Channel Bill Form...</div>;
  }

  if (blockedRecorded) {
    return (
      <div className="screen-cb-form__blocked">
        <h2>Recorded / Cancelled Channel Bill Locked</h2>
        <p>Recorded or Cancelled Channel Bills cannot be edited directly.</p>
        <Button variant="primary" onClick={() => navigate(`/billing/publisher-bills/channel/${id}`)}>
          View Channel Bill Details
        </Button>
      </div>
    );
  }

  return (
    <div className="screen-cb-form">
      <SupplierBillHeader
        title={
          isEdit
            ? `Edit Draft Channel Bill — ${form.internalReferenceNumber}`
            : 'Record Channel Bill — Electronic Media'
        }
        mediaType="Electronic"
        lifecycleStatus={form.lifecycleStatus}
        docPage="Doc p.13–14"
      />

      <div className="screen-cb-form__layout">
        <div className="screen-cb-form__main">
          <SupplierBillingDetails
            mediaType="Electronic"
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
            mediaType="Electronic"
            entries={entries}
            canSelectRO={Boolean(form.branchId && form.supplierId)}
            onOpenSelector={() => setSelectorOpen(true)}
            onUpdateEntryCost={handleUpdateEntryCost}
            onRemoveEntry={(entryId) => {
              setEntries((prev) => prev.filter((e) => e.releaseOrderEntryId !== entryId));
              setIsDirty(true);
            }}
            onViewSourceRO={(roId) => navigate(`/billing/release-orders/electronic/${roId}`)}
          />

          <SupplierBillCharges
            mediaType="Electronic"
            form={form}
            totals={totals}
            errors={fieldErrors}
            onChange={handleFieldChange}
          />

          <SupplierBillTaxSection
            mediaType="Electronic"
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

        <div className="screen-cb-form__side">
          <SupplierBillFinancialSummary mediaType="Electronic" totals={totals} />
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
        onGoToList={() => navigate('/billing/publisher-bills/channel')}
        onCancel={() => {
          if (isDirty) setCancelDialogOpen(true);
          else navigate('/billing/publisher-bills/channel');
        }}
      />

      <SupplierROSelectionModal
        isOpen={selectorOpen}
        companyId={companyId}
        branchId={form.branchId}
        financialYearId={financialYearId}
        supplierId={form.supplierId}
        clientId={form.clientId}
        mediaType="Electronic"
        excludeBillId={id || null}
        alreadySelectedIds={entries.map((e) => e.releaseOrderEntryId)}
        clients={clients}
        publications={channels}
        editions={programmes}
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
          navigate('/billing/publisher-bills/channel');
        }}
        title="Discard Unsaved Channel Bill Changes?"
        message="Leave this form without saving changes?"
        confirmLabel="Discard & Leave"
        variant="danger"
      />
    </div>
  );
}

export default ChannelBillForm;
