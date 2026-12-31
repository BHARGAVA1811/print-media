import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  ClientBillCharges,
  ClientBillFinancialSummary,
  ClientBillFormActions,
  ClientBillHeader,
  ClientBillTaxSection,
  ClientBillingDetails,
  ClientInvoiceDocument,
  ConfirmDialog,
  EligibleROSelectionModal,
  SelectedROEntriesTable,
} from '../../../../components';
import { electronicClientBillGatewayService } from '../../../../services/electronicClientBillGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { clientBillNumberService } from '../../../../services/clientBillNumberService';
import { branchService } from '../../../../services/branchService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { addDaysISO } from '../../../../utils/financialUtils';
import { isDateWithinFinancialYear } from '../../../../utils/orderCalculationUtils';
import {
  DEFAULT_ELECTRONIC_TAX_RATE,
  calculateClientBillTotals,
  validateClientBillFinancials,
} from '../../../../utils/clientBillCalculationUtils';
import './ElectronicClientBillForm.css';

function getInitialDateForFY(fy) {
  const today = new Date().toISOString().slice(0, 10);
  if (fy?.id && isDateWithinFinancialYear(today, fy.id)) return today;
  return fy?.endDate || '2026-12-02';
}

export function ElectronicClientBillForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, activeCompanyBranches } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const isEdit = Boolean(id);

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [previousDueInfo, setPreviousDueInfo] = useState({
    previousDue: 0,
    openInvoiceCount: 0,
    asOnDate: getInitialDateForFY(selectedFY),
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blockedIssuedBill, setBlockedIssuedBill] = useState(false);

  const [form, setForm] = useState(() => ({
    branchId: activeBranch && activeBranch !== 'ALL' ? activeBranch : '',
    clientId: '',
    billNumber: '',
    billToClient: '',
    billDate: getInitialDateForFY(selectedFY),
    dueDate: getInitialDateForFY(selectedFY),
    address: '',
    city: '',
    billingState: '',
    stateCode: '',
    placeOfSupply: '',
    clientGstin: '',
    clientMobile: '',
    clientEmail: '',
    billDoneBy: user?.username || 'admin',
    otherCharges: 0,
    otherChargesDescription: '',
    discountType: 'NONE',
    discountPercentage: 0,
    discountAmountInput: 0,
    adjustmentReason: '',
    taxType: 'GST',
    taxPercentage: DEFAULT_ELECTRONIC_TAX_RATE,
    roundOffEnabled: true,
    lifecycleStatus: 'Draft',
    rowVersion: '',
  }));

  const [entries, setEntries] = useState([]);
  const [isDirty, setIsDirty] = useState(false);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const billPrefix = useMemo(
    () => clientBillNumberService.buildPrefix(form.branchId, financialYearId, 'Electronic'),
    [form.branchId, financialYearId]
  );

  useEffect(() => {
    let active = true;
    const preClientId = searchParams.get('clientId') || '';
    const preBranchId = searchParams.get('branchId') || '';
    const preEntryIds = (searchParams.get('roEntryIds') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    async function bootstrap() {
      if (!companyId) return;
      setLoading(true);
      try {
        const [clis, sups, chns, progs] = await Promise.all([
          billingMasterService.getClients({ companyId, status: 'Active' }),
          billingMasterService.getPublishers({ companyId, mediaType: 'Electronic Media' }),
          billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
          billingMasterService.getEditions({ companyId }),
        ]);
        if (!active) return;
        setClients(Array.isArray(clis) ? clis : []);
        setSuppliers(Array.isArray(sups) ? sups : []);
        setChannels(Array.isArray(chns) ? chns : []);
        setProgrammes(Array.isArray(progs) ? progs : []);

        if (isEdit) {
          const existing = await electronicClientBillGatewayService.getById(id, companyId);
          if (!active) return;
          if (!existing) {
            addToast({ type: 'error', title: 'Bill Not Found', message: 'Electronic Client Bill not found.' });
            navigate('/billing/client-bills/electronic');
            return;
          }
          if (existing.lifecycleStatus !== 'Draft') {
            setBlockedIssuedBill(true);
            setLoading(false);
            return;
          }
          setForm({
            branchId: existing.branchId,
            clientId: existing.clientId,
            billNumber: existing.billNumber,
            billToClient: existing.billToClient || existing.billingNameSnapshot || '',
            billDate: existing.billDate,
            dueDate: existing.dueDate,
            address: existing.billingAddressSnapshot || '',
            city: existing.city || '',
            billingState: existing.billingState || '',
            stateCode: existing.stateCode || '',
            placeOfSupply: existing.placeOfSupply || '',
            clientGstin: existing.clientGstinSnapshot || '',
            clientMobile: existing.clientMobileSnapshot || '',
            clientEmail: existing.clientEmailSnapshot || '',
            billDoneBy: existing.billDoneBy || user?.username || 'admin',
            otherCharges: existing.otherCharges || 0,
            otherChargesDescription: existing.otherChargesDescription || '',
            discountType: existing.discountType || 'NONE',
            discountPercentage: existing.discountPercentage || 0,
            discountAmountInput: existing.discountAmount || 0,
            adjustmentReason: existing.adjustmentReason || '',
            taxType: existing.taxType || 'GST',
            taxPercentage: existing.taxPercentage ?? DEFAULT_ELECTRONIC_TAX_RATE,
            roundOffEnabled: existing.roundOffEnabled !== false,
            lifecycleStatus: 'Draft',
            rowVersion: existing.rowVersion || '',
          });
          setEntries(existing.entries || []);
          setIsDirty(false);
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
          const suggestedNo = await electronicClientBillGatewayService.previewNextNumber({
            companyId,
            branchId: initBranch,
            financialYearId,
            isDraft: false,
          });
          if (!active) return;

          const baseDate = getInitialDateForFY(selectedFY);
          let nextForm = {
            branchId: initBranch,
            clientId: preClientId,
            billNumber: suggestedNo,
            billToClient: '',
            billDate: baseDate,
            dueDate: baseDate,
            address: '',
            city: '',
            billingState: '',
            stateCode: '',
            placeOfSupply: '',
            clientGstin: '',
            clientMobile: '',
            clientEmail: '',
            billDoneBy: user?.username || 'admin',
            otherCharges: 0,
            otherChargesDescription: '',
            discountType: 'NONE',
            discountPercentage: 0,
            discountAmountInput: 0,
            adjustmentReason: '',
            taxType: 'GST',
            taxPercentage: DEFAULT_ELECTRONIC_TAX_RATE,
            roundOffEnabled: true,
            lifecycleStatus: 'Draft',
            rowVersion: '',
          };

          if (preClientId) {
            const prof = await electronicClientBillGatewayService.getClientProfile(preClientId, companyId);
            if (prof && active) {
              nextForm = {
                ...nextForm,
                billToClient: prof.billingNameSnapshot,
                address: prof.billingAddressSnapshot,
                city: prof.city,
                billingState: prof.billingState,
                stateCode: prof.stateCode,
                placeOfSupply: prof.placeOfSupply,
                clientGstin: prof.clientGstinSnapshot,
                clientMobile: prof.clientMobileSnapshot,
                clientEmail: prof.clientEmailSnapshot,
                dueDate: prof.creditDays ? addDaysISO(baseDate, prof.creditDays) : baseDate,
              };
            }
            if (preEntryIds.length > 0) {
              const eligible = await electronicClientBillGatewayService.getEligibleEntries({
                companyId,
                branchId: initBranch,
                financialYearId,
                clientId: preClientId,
              });
              const wanted = new Set(preEntryIds);
              const matched = eligible.filter((e) => wanted.has(e.releaseOrderEntryId));
              if (active && matched.length > 0) setEntries(matched);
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
  }, [companyId, financialYearId, id, isEdit, activeBranch, selectedFY, searchParams, user?.username, navigate, addToast]);

  // Recalculate Previous Due whenever Client / Bill Date changes
  useEffect(() => {
    let active = true;
    if (!companyId || !form.clientId) {
      return undefined;
    }
    electronicClientBillGatewayService
      .getClientPreviousDue({
        clientId: form.clientId,
        companyId,
        excludeBillId: id || '',
        asOnDate: form.billDate || getInitialDateForFY(selectedFY),
      })
      .then((info) => {
        if (active && info) setPreviousDueInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [companyId, form.clientId, form.billDate, id, selectedFY]);

  const effectivePreviousDueInfo = form.clientId
    ? previousDueInfo
    : { previousDue: 0, openInvoiceCount: 0, asOnDate: form.billDate };

  const totals = useMemo(
    () =>
      calculateClientBillTotals({
        entries,
        otherCharges: form.otherCharges,
        discountType: form.discountType,
        discountPercentage: form.discountPercentage,
        discountAmountInput: form.discountAmountInput,
        taxType: form.taxType,
        taxPercentage: form.taxPercentage,
        roundOffEnabled: form.roundOffEnabled,
      }),
    [entries, form]
  );

  const finValidation = useMemo(
    () =>
      validateClientBillFinancials({
        entries,
        otherCharges: form.otherCharges,
        otherChargesDescription: form.otherChargesDescription,
        discountType: form.discountType,
        discountPercentage: form.discountPercentage,
        discountAmountInput: form.discountAmountInput,
        adjustmentReason: form.adjustmentReason,
        taxType: form.taxType,
        taxPercentage: form.taxPercentage,
      }),
    [entries, form]
  );

  const fieldErrors = useMemo(() => {
    const e = {};
    if (!form.branchId) e.branchId = 'Select a valid Branch.';
    if (!form.clientId) e.clientId = 'Select an active Client.';
    if (form.billDate && !isDateWithinFinancialYear(form.billDate, financialYearId)) {
      e.billDate = `Bill Date must fall inside FY ${financialYearId}.`;
    }
    if (form.dueDate && form.billDate && form.dueDate < form.billDate) {
      e.dueDate = 'Due Date cannot be earlier than Bill Date.';
    }
    if (Number(form.otherCharges || 0) < 0) e.otherCharges = 'Cannot be negative.';
    if (Number(form.otherCharges || 0) > 0 && !String(form.otherChargesDescription || '').trim()) {
      e.otherChargesDescription = 'Required when Others > ₹0.';
    }
    if (totals.discountAmount > 0 && !String(form.adjustmentReason || '').trim()) {
      e.adjustmentReason = 'Reason required for discount.';
    }
    return e;
  }, [form, financialYearId, totals.discountAmount]);

  const handleFieldChange = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setIsDirty(true);
  };

  const handleBranchChange = async (branchId) => {
    const suggested = await electronicClientBillGatewayService.previewNextNumber({
      companyId,
      branchId,
      financialYearId,
      isDraft: false,
    });
    setForm((prev) => ({ ...prev, branchId, billNumber: suggested }));
    setEntries([]);
    setIsDirty(true);
  };

  const handleClientChange = async (clientId) => {
    const prof = clientId ? await electronicClientBillGatewayService.getClientProfile(clientId, companyId) : null;
    setForm((prev) => ({
      ...prev,
      clientId,
      billToClient: prof?.billingNameSnapshot || '',
      address: prof?.billingAddressSnapshot || '',
      city: prof?.city || '',
      billingState: prof?.billingState || '',
      stateCode: prof?.stateCode || '',
      placeOfSupply: prof?.placeOfSupply || '',
      clientGstin: prof?.clientGstinSnapshot || '',
      clientMobile: prof?.clientMobileSnapshot || '',
      clientEmail: prof?.clientEmailSnapshot || '',
      dueDate: prof?.creditDays ? addDaysISO(prev.billDate, prof.creditDays) : prev.dueDate,
    }));
    setEntries([]);
    setIsDirty(true);
  };

  const buildPayload = () => ({
    ...form,
    companyId,
    financialYearId,
    previousDueSnapshot: previousDueInfo.previousDue || 0,
    entries,
  });

  const handleSaveDraft = async () => {
    setBusy(true);
    try {
      const saved = await electronicClientBillGatewayService.saveDraft(buildPayload(), id || null);
      setForm((prev) => ({
        ...prev,
        billNumber: saved.billNumber || prev.billNumber,
        rowVersion: saved.rowVersion || '',
      }));
      addToast({
        type: 'success',
        title: 'Draft Saved',
        message: `${saved.billNumber} saved as Draft (RO entries remain unbilled).`,
      });
      setIsDirty(false);
      navigate(`/billing/client-bills/electronic/${saved.id}/edit`, { replace: true });
    } catch (err) {
      addToast({ type: 'error', title: 'Draft Save Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleIssue = async (andNew = false) => {
    setBusy(true);
    try {
      const issued = await electronicClientBillGatewayService.issue(buildPayload(), id || null);
      addToast({
        type: 'success',
        title: 'Electronic Client Invoice Issued',
        message: `${issued.billNumber} issued.`,
      });
      setIsDirty(false);
      if (andNew) {
        setEntries([]);
        const nextNo = await electronicClientBillGatewayService.previewNextNumber({
          companyId,
          branchId: form.branchId,
          financialYearId,
          isDraft: false,
        });
        setForm((prev) => ({
          ...prev,
          billNumber: nextNo,
          otherCharges: 0,
          otherChargesDescription: '',
          discountType: 'NONE',
          discountPercentage: 0,
          discountAmountInput: 0,
          adjustmentReason: '',
          rowVersion: '',
        }));
        navigate('/billing/client-bills/electronic/create', { replace: true });
      } else {
        navigate(`/billing/client-bills/electronic/${issued.id}`);
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Issue Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = () => {
    setPreviewBill({
      id: id || 'PREVIEW',
      ...form,
      mediaType: 'Electronic',
      companyId,
      financialYearId,
      billingNameSnapshot: form.billToClient,
      billingAddressSnapshot: form.address,
      clientGstinSnapshot: form.clientGstin,
      clientMobileSnapshot: form.clientMobile,
      clientEmailSnapshot: form.clientEmail,
      ...totals,
      entries,
    });
  };

  if (loading) {
    return <div className="screen-elec-cb-form__state">Loading Electronic Client Bill Form...</div>;
  }

  if (blockedIssuedBill) {
    return (
      <div className="screen-elec-cb-form__blocked">
        <h2>Issued / Cancelled Invoice Locked</h2>
        <p>
          Issued or Cancelled Electronic GST invoices cannot be edited directly. View the invoice
          or use Cancellation workflow.
        </p>
        <Button variant="primary" onClick={() => navigate(`/billing/client-bills/electronic/${id}`)}>
          View Electronic Client Bill
        </Button>
      </div>
    );
  }

  return (
    <div className="screen-elec-cb-form">
      <ClientBillHeader
        title={isEdit ? `Edit Draft Electronic Client Bill — ${form.billNumber}` : 'Create Client Bill — Electronic Media'}
        mediaType="Electronic"
        lifecycleStatus={form.lifecycleStatus}
        docPage="Doc p.10"
      />

      <div className="screen-elec-cb-form__layout">
        <div className="screen-elec-cb-form__main">
          <ClientBillingDetails
            mediaType="Electronic"
            form={form}
            branches={activeCompanyBranches}
            clients={clients}
            billPrefix={billPrefix}
            previousDueInfo={effectivePreviousDueInfo}
            errors={fieldErrors}
            onChange={handleFieldChange}
            onClientChange={handleClientChange}
            onBranchChange={handleBranchChange}
          />

          <SelectedROEntriesTable
            mediaType="Electronic"
            entries={entries}
            canOpenSelector={Boolean(form.branchId && form.clientId)}
            onOpenSelector={() => setSelectorOpen(true)}
            onRemoveEntry={(entryId) => {
              setEntries((prev) => prev.filter((e) => e.releaseOrderEntryId !== entryId));
              setIsDirty(true);
            }}
            onViewSourceRO={(roId) => navigate(`/billing/release-orders/electronic/${roId}`)}
          />

          <ClientBillCharges
            form={form}
            totals={totals}
            errors={fieldErrors}
            onChange={handleFieldChange}
          />

          <ClientBillTaxSection
            form={form}
            totals={totals}
            onChange={handleFieldChange}
          />
        </div>

        <div className="screen-elec-cb-form__side">
          <ClientBillFinancialSummary
            totals={totals}
            previousDue={effectivePreviousDueInfo.previousDue}
            showAccountProjection={Boolean(form.clientId)}
          />
        </div>
      </div>

      <ClientBillFormActions
        isDraft
        isDirty={isDirty}
        busy={busy}
        canIssue={
          entries.length > 0 &&
          finValidation.valid &&
          Object.keys(fieldErrors).length === 0
        }
        onSaveDraft={handleSaveDraft}
        onPreview={handlePreview}
        onSaveAndIssue={() => handleIssue(false)}
        onSaveAndNew={() => handleIssue(true)}
        onGoToList={() => navigate('/billing/client-bills/electronic')}
        onCancel={() => {
          if (isDirty) setCancelDialogOpen(true);
          else navigate('/billing/client-bills/electronic');
        }}
      />

      <EligibleROSelectionModal
        isOpen={selectorOpen}
        companyId={companyId}
        branchId={form.branchId}
        financialYearId={financialYearId}
        clientId={form.clientId}
        mediaType="Electronic"
        excludeBillId={id || null}
        alreadySelectedIds={entries.map((e) => e.releaseOrderEntryId)}
        publications={channels}
        editions={programmes}
        suppliers={suppliers}
        onClose={() => setSelectorOpen(false)}
        onAddEntries={(picked) => {
          setEntries((prev) => [...prev, ...picked]);
          setIsDirty(true);
        }}
      />

      <ClientInvoiceDocument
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
          navigate('/billing/client-bills/electronic');
        }}
        title="Discard Unsaved Invoice Changes?"
        message="You have unsaved invoice edits. Leave this form without saving?"
        confirmLabel="Discard & Leave"
        variant="danger"
      />
    </div>
  );
}

export default ElectronicClientBillForm;
