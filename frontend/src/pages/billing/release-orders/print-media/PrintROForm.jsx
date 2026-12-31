import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRightLeft, Plus, RotateCcw, Save } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormSection,
  InputField,
  OrderAttachmentUpload,
  OrderEntrySelector,
  OrderFormActions,
  OrderSelectionModal,
  ROAdvertisementTable,
  ROCreationMethod,
  RODocumentPreview,
  ROFinancialSummary,
  ROHeaderDetails,
  SearchableDropdown,
} from '../../../../components';
import { printROService, validatePrintRO, validatePrintROEntry } from '../../../../services/printROService';
import { printReleaseOrderService } from '../../../../services/printReleaseOrderService';
import { printMediaOrderService } from '../../../../services/printMediaOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { attachmentService } from '../../../../services/attachmentService';
import { masterService } from '../../../../services/masterService';
import { PRINT_MATERIAL_SUGGESTIONS } from '../../../../mock/ordersData';
import {
  calculatePrintEntry,
  calculatePrintPublisherColCM,
  getDefaultOrderDateForFY,
  isDateWithinFinancialYear,
} from '../../../../utils/orderCalculationUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import './PrintROForm.css';

function resolveDefaultBranch(activeBranch) {
  if (activeBranch && activeBranch !== 'ALL') return activeBranch;
  return '';
}

function createEmptyPrintEntry(defaultDate) {
  return {
    publishDate: defaultDate,
    editionId: '',
    positionId: '',
    material: 'PDF / CDR Print-Ready Artwork',
    languageId: 'LNG-01',
    width: '',
    height: '',
    clientRate: '',
    extraPercentage: '0',
    designCharges: '0',
    publisherWidth: '',
    publisherHeight: '',
    publisherColumnCM: '',
    publisherRate: '',
  };
}

export function PrintROForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const initialOrderIdParam = searchParams.get('orderId') || '';
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const defaultBranch = resolveDefaultBranch(activeBranch);
  const defaultDate = getDefaultOrderDateForFY(financialYearId);

  const [form, setForm] = useState({
    branchId: defaultBranch,
    roNumber: '',
    roDate: defaultDate,
    sourceType: 'ORDER_FORM',
    sourceOrderId: '',
    clientId: '',
    supplierAccountId: '',
    publicationId: '',
    executiveId: '',
    caption: '',
    scheme: '',
    request: '',
    specialInstructions: '',
    roDoneBy: user?.username || 'admin',
    lifecycleStatus: 'Draft',
    editReason: '',
    rowVersion: '',
  });

  const [entries, setEntries] = useState([]);
  const [draftEntry, setDraftEntry] = useState(() => createEmptyPrintEntry(defaultDate));
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [sharedAttachmentIds, setSharedAttachmentIds] = useState([]);
  const [hasExecutedOrBilled, setHasExecutedOrBilled] = useState(false);

  const [eligibleOrders, setEligibleOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [pickedSourceEntryIds, setPickedSourceEntryIds] = useState([]);
  const [orderPickerOpen, setOrderPickerOpen] = useState(false);

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [editions, setEditions] = useState([]);
  const [positions, setPositions] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [executives, setExecutives] = useState([]);

  const [headerErrors, setHeaderErrors] = useState({});
  const [entryErrors, setEntryErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  const applySelectedOrderToState = useCallback(async (order) => {
    setSelectedOrder(order);
    setForm((prev) => ({
      ...prev,
      sourceType: 'ORDER_FORM',
      sourceOrderId: order.id,
      branchId: order.branchId || prev.branchId,
      clientId: order.clientId,
      supplierAccountId: order.supplierAccountId,
      publicationId: order.publicationId,
      executiveId: order.executiveId,
      caption: order.caption || '',
      scheme: order.scheme || '',
      request: order.request || '',
    }));
    setSharedAttachmentIds(order.attachmentIds || []);
    if (order.attachmentIds?.length) {
      const atts = await attachmentService.getAttachmentsByIds(order.attachmentIds);
      setAttachments(atts);
    } else {
      setAttachments([]);
    }

    const releasedSet = new Set(order.releasedEntryIds || []);
    const eligible = (order.entries || []).filter((e) => !releasedSet.has(e.id));
    setPickedSourceEntryIds(eligible.map((e) => e.id));
    setEntries([]);
    setDirty(true);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterService.getClients({ companyId, status: isEdit ? 'all' : 'Active' }),
      billingMasterService.getPublishers({ companyId, mediaType: 'Print Media', includeInactive: isEdit }),
      billingMasterService.getPublications({ companyId, mediaType: 'Print Media' }),
      billingMasterService.getEditions({ companyId, mediaType: 'Print Media', status: isEdit ? 'all' : 'Active' }),
      billingMasterService.getPositions({ companyId, mediaType: 'Print Media', status: isEdit ? 'all' : 'Active' }),
      billingMasterService.getLanguages({ status: isEdit ? 'all' : 'Active' }),
      billingMasterService.getExecutives({ companyId, branchId: defaultBranch, includeInactive: isEdit }),
      printReleaseOrderService.getEligiblePrintOrders({
        companyId,
        financialYearId,
      }),
    ]).then(([cli, sup, pub, edt, pos, lng, exc, eligOrders]) => {
      if (!active) return;
      const safeEligOrders = Array.isArray(eligOrders) ? eligOrders : [];
      setClients(Array.isArray(cli) ? cli : []);
      setSuppliers(Array.isArray(sup) ? sup : []);
      setPublications(Array.isArray(pub) ? pub.filter((p) => isEdit || p.status !== 'Inactive') : []);
      setEditions(Array.isArray(edt) ? edt : []);
      setPositions(Array.isArray(pos) ? pos : []);
      setLanguages(Array.isArray(lng) ? lng : []);
      setExecutives(Array.isArray(exc) ? exc : []);
      setEligibleOrders(safeEligOrders);

      if (!id && initialOrderIdParam) {
        const pre = safeEligOrders.find((o) => o.id === initialOrderIdParam);
        if (pre) {
          applySelectedOrderToState(pre);
        } else {
          addToast({
            type: 'warning',
            title: 'Order Not Eligible for Release',
            message: 'The pre-selected Print Media Order is not eligible for Release Order creation or has already been fully released.',
          });
        }
      }
    }).catch((err) => {
      if (!active) return;
      addToast({
        type: 'error',
        title: 'Failed to Load Eligible Orders',
        message: err?.message || 'Unable to load master data or eligible Print Media Orders.',
      });
    });

    if (id) {
      printReleaseOrderService.getById(id, companyId).then(async (rec) => {
        if (!active || !rec) return;
        setForm({
          branchId: rec.branchId || defaultBranch,
          roNumber: rec.roNumber || '',
          roDate: rec.roDate || defaultDate,
          sourceType: rec.sourceType || 'DIRECT',
          sourceOrderId: rec.sourceOrderId || '',
          clientId: rec.clientId || '',
          supplierAccountId: rec.supplierAccountId || '',
          publicationId: rec.publicationId || '',
          executiveId: rec.executiveId || '',
          caption: rec.caption || '',
          scheme: rec.scheme || '',
          request: rec.request || '',
          specialInstructions: rec.specialInstructions || '',
          roDoneBy: rec.roDoneBy || user?.username || 'admin',
          lifecycleStatus: rec.lifecycleStatus || 'Draft',
          editReason: '',
          rowVersion: rec.rowVersion || '',
        });
        setEntries((rec.entries || []).map((e) => printROService.calculateEntry(e)));
        setHasExecutedOrBilled(Boolean(rec.hasExecutedOrBilledEntries));

        if (rec.sourceOrderId) {
          const srcOrd = await printMediaOrderService.getById(rec.sourceOrderId, companyId).catch(() => null);
          if (active && srcOrd) {
            const deps = await printMediaOrderService.getReleaseDependencies(srcOrd.id).catch(() => ({ linkedEntryIds: [] }));
            setSelectedOrder({ ...srcOrd, releasedEntryIds: deps.linkedEntryIds || [] });
            setSharedAttachmentIds(srcOrd.attachmentIds || []);
          }
        }
        if (rec.attachmentIds?.length) {
          const atts = await attachmentService.getAttachmentsByIds(rec.attachmentIds);
          if (active) setAttachments(atts);
        }
      }).catch((err) => {
        if (!active) return;
        addToast({
          type: 'error',
          title: 'Failed to Load Release Order',
          message: err?.message || 'Unable to load Print Media Release Order details.',
        });
      });
    } else if (defaultBranch) {
      printReleaseOrderService
        .getNextRONumber({
          companyId,
          branchId: defaultBranch,
          financialYearId,
        })
        .then((num) => {
          if (active && num) setForm((p) => ({ ...p, roNumber: num }));
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [id, companyId, financialYearId, defaultBranch, defaultDate, isEdit, initialOrderIdParam, user?.username, applySelectedOrderToState, addToast]);

  const handleImportSelectedEntries = () => {
    if (!selectedOrder) return;
    const pickedSet = new Set(pickedSourceEntryIds);
    const alreadyInRo = new Set(entries.map((e) => e.sourceOrderEntryId).filter(Boolean));
    const toImport = (selectedOrder.entries || [])
      .filter((e) => pickedSet.has(e.id) && !alreadyInRo.has(e.id))
      .map((e) =>
        printROService.calculateEntry({
          ...e,
          id: masterService.generateId('ROE-P'),
          sourceOrderEntryId: e.id,
          originalClientValue: e.clientValue,
          originalPublisherValue: e.publisherValue,
          publisherWidth: e.width,
          publisherHeight: '',
          executionStatus: 'Pending',
          billingStatus: 'Not Billed',
        })
      );

    if (toImport.length === 0) {
      addToast({ type: 'info', title: 'Nothing to Import', message: 'Selected entries are already in this RO.' });
      return;
    }

    setEntries((prev) => [...prev, ...toImport]);
    setPickedSourceEntryIds([]);
    setDirty(true);
    addToast({
      type: 'success',
      title: 'Entries Imported',
      message: `Added ${toImport.length} entry row(s) from ${selectedOrder.orderNumber}.`,
    });
  };

  const branchClients = useMemo(
    () =>
      clients.filter((c) => {
        const isCur = c.id === form.clientId;
        if (c.status === 'Inactive' && !isCur) return false;
        return c.permissionMode === 'All' || (c.allowedBranches || []).includes(form.branchId) || isCur;
      }),
    [clients, form.branchId, form.clientId]
  );

  const branchSuppliers = useMemo(
    () =>
      suppliers.filter((s) => {
        const isCur = s.id === form.supplierAccountId;
        if (s.status === 'Inactive' && !isCur) return false;
        return s.permissionMode === 'All' || (s.allowedBranches || []).includes(form.branchId) || isCur;
      }),
    [suppliers, form.branchId, form.supplierAccountId]
  );

  const filteredPublications = useMemo(
    () =>
      publications.filter(
        (p) => p.supplierId === form.supplierAccountId && (p.status === 'Active' || p.id === form.publicationId)
      ),
    [publications, form.supplierAccountId, form.publicationId]
  );

  const filteredEditions = useMemo(
    () =>
      editions.filter(
        (e) => e.publicationId === form.publicationId && (e.status === 'Active' || e.id === draftEntry.editionId)
      ),
    [editions, form.publicationId, draftEntry.editionId]
  );

  const filteredPositions = useMemo(
    () =>
      positions.filter(
        (p) => p.publicationId === form.publicationId && (p.status === 'Active' || p.id === draftEntry.positionId)
      ),
    [positions, form.publicationId, draftEntry.positionId]
  );

  const computedBuilder = useMemo(() => {
    const pubColCm = calculatePrintPublisherColCM(draftEntry);
    return calculatePrintEntry({ ...draftEntry, publisherColumnCM: pubColCm });
  }, [draftEntry]);

  const totals = useMemo(() => printROService.calculateTotals(entries), [entries]);

  const resolveMasterName = (type, itemId) => {
    if (type === 'edition') return editions.find((e) => e.id === itemId)?.name || '—';
    if (type === 'position') return positions.find((p) => p.id === itemId)?.name || '—';
    if (type === 'language') return languages.find((l) => l.id === itemId)?.name || '—';
    return '—';
  };

  const handleFieldChange = (key, value) => {
    setForm((p) => ({ ...p, [key]: value }));
    setDirty(true);
    if (headerErrors[key]) setHeaderErrors((p) => ({ ...p, [key]: '' }));
  };

  const handleBuilderChange = (key, value) => {
    setDraftEntry((prev) => {
      const next = { ...prev, [key]: value };
      if ((key === 'publisherWidth' || key === 'publisherHeight') && Number(next.publisherWidth) > 0 && Number(next.publisherHeight) > 0) {
        next.publisherColumnCM = String(
          Number(next.publisherWidth) * Number(next.publisherHeight)
        );
      }
      return next;
    });
    if (entryErrors[key]) setEntryErrors((p) => ({ ...p, [key]: '' }));
  };

  const handleSubmitEntry = () => {
    const candidate = {
      ...draftEntry,
      publicationId: form.publicationId,
      publisherColumnCM: calculatePrintPublisherColCM(draftEntry),
    };
    const nextErrs = {};
    if (!form.publicationId) nextErrs.editionId = 'Select a Publication in Section A first.';
    if (!candidate.publishDate) nextErrs.publishDate = 'Required.';
    if (!candidate.editionId) nextErrs.editionId = 'Required.';
    if (!candidate.positionId) nextErrs.positionId = 'Required.';
    if (!candidate.languageId) nextErrs.languageId = 'Required.';
    if (!(Number(candidate.width) > 0)) nextErrs.width = 'Must be > 0.';
    if (!(Number(candidate.height) > 0)) nextErrs.height = 'Must be > 0.';
    if (candidate.clientRate === '' || Number(candidate.clientRate) < 0) nextErrs.clientRate = 'Required.';
    setEntryErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    try {
      validatePrintROEntry(candidate);
      const calc = printROService.calculateEntry(candidate);
      if (editingEntryId) {
        setEntries((prev) =>
          prev.map((e) => (e.id === editingEntryId ? { ...e, ...calc, id: editingEntryId } : e))
        );
        setEditingEntryId(null);
        addToast({ type: 'success', title: 'Entry Updated', message: 'RO entry updated.' });
      } else {
        setEntries((prev) => [
          ...prev,
          {
            ...calc,
            id: masterService.generateId('ROE-P'),
            sourceOrderEntryId: '',
            executionStatus: 'Pending',
            billingStatus: 'Not Billed',
          },
        ]);
        addToast({ type: 'success', title: 'Entry Added', message: 'Direct RO entry queued.' });
      }
      setDraftEntry((prev) => ({ ...prev, editionId: '', positionId: '' }));
      setDirty(true);
    } catch (err) {
      addToast({ type: 'error', title: 'Invalid Entry', message: err.message });
    }
  };

  const handleEditEntry = (row) => {
    setEditingEntryId(row.id);
    setDraftEntry({
      publishDate: row.publishDate || defaultDate,
      editionId: row.editionId || '',
      positionId: row.positionId || '',
      material: row.material || '',
      languageId: row.languageId || 'LNG-01',
      width: String(row.width ?? ''),
      height: String(row.height ?? ''),
      clientRate: String(row.clientRate ?? ''),
      extraPercentage: String(row.extraPercentage ?? '0'),
      designCharges: String(row.designCharges ?? '0'),
      publisherWidth: String(row.publisherWidth ?? ''),
      publisherHeight: String(row.publisherHeight ?? ''),
      publisherColumnCM: String(row.publisherColumnCM ?? '0'),
      publisherRate: String(row.publisherRate ?? '0'),
    });
  };

  const handlePersist = async (mode) => {
    // mode: 'draft' | 'issue' | 'saveAndNewDraft' | 'saveAndNewIssue'
    const isDraft = mode === 'draft' || mode === 'saveAndNewDraft';
    const nextErrs = {};
    if (!form.branchId) nextErrs.branchId = 'Branch required.';
    if (!form.roNumber.trim()) nextErrs.roNumber = 'RO Number required.';
    if (!form.roDate) nextErrs.roDate = 'RO Date required.';
    else if (!isDateWithinFinancialYear(form.roDate, financialYearId)) {
      nextErrs.roDate = `Date must fall within FY ${financialYearId}.`;
    }
    if (!isDraft) {
      if (!form.clientId) nextErrs.clientId = 'Client required.';
      if (!form.supplierAccountId) nextErrs.supplierAccountId = 'Publisher required.';
      if (!form.publicationId) nextErrs.publicationId = 'Publication required.';
      if (!form.executiveId) nextErrs.executiveId = 'Executive required.';
      if (isEdit && form.lifecycleStatus === 'Issued' && !form.editReason?.trim()) {
        nextErrs.editReason = 'Provide an audit reason for modifying an Issued Release Order.';
      }
    }
    setHeaderErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    const payload = {
      ...form,
      companyId,
      financialYearId,
      attachmentIds: attachments.map((a) => a.id),
      entries: entries.map((e) => printROService.calculateEntry({ ...e, publicationId: form.publicationId })),
      createdBy: user?.username || 'admin',
      updatedBy: user?.username || 'admin',
    };

    if (!isDraft) {
      try {
        validatePrintRO(payload);
      } catch (err) {
        addToast({ type: 'error', title: 'Validation Error', message: err.message });
        return;
      }
    }

    setSaving(true);
    try {
      const saved = isDraft
        ? await printReleaseOrderService.saveDraft(payload, id || null)
        : await printReleaseOrderService.issueRO(payload, id || null);

      addToast({
        type: 'success',
        title: isDraft ? 'Draft RO Saved' : 'Release Order Issued',
        message: `${saved.roNumber} (${saved.lifecycleStatus})`,
      });

      if (mode === 'saveAndNewDraft' || mode === 'saveAndNewIssue') {
        const nextNum = defaultBranch
          ? await printReleaseOrderService.getNextRONumber({
              companyId,
              branchId: defaultBranch,
              financialYearId,
            })
          : '';
        setForm({
          branchId: defaultBranch,
          roNumber: nextNum,
          roDate: defaultDate,
          sourceType: 'ORDER_FORM',
          sourceOrderId: '',
          clientId: '',
          supplierAccountId: '',
          publicationId: '',
          executiveId: '',
          caption: '',
          scheme: '',
          request: '',
          specialInstructions: '',
          roDoneBy: user?.username || 'admin',
          lifecycleStatus: 'Draft',
          editReason: '',
          rowVersion: '',
        });
        setSelectedOrder(null);
        setEntries([]);
        setAttachments([]);
        setDirty(false);
        navigate('/billing/release-orders/print/create');
      } else {
        setDirty(false);
        navigate(`/billing/release-orders/print/${saved.id}`);
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const previewSnapshot = useMemo(
    () => ({
      ...form,
      clientName: clients.find((c) => c.id === form.clientId)?.name || '—',
      supplierName: suppliers.find((s) => s.id === form.supplierAccountId)?.name || '—',
      publicationName: publications.find((p) => p.id === form.publicationId)?.name || '—',
      sourceOrderNumber: selectedOrder?.orderNumber || '',
      entries: entries.map((e) => ({
        ...e,
        editionName: editions.find((ed) => ed.id === e.editionId)?.name || '—',
        positionName: positions.find((po) => po.id === e.positionId)?.name || '—',
        languageName: languages.find((ln) => ln.id === e.languageId)?.name || '—',
      })),
      totalClientValue: totals.totalClientValue,
      totalSupplierValue: totals.totalPublisherValue,
      estimatedMargin: totals.estimatedGrossMargin,
    }),
    [form, clients, suppliers, publications, selectedOrder, entries, totals, editions, positions, languages]
  );

  const canEdit = form.lifecycleStatus !== 'Cancelled';

  return (
    <div className="screen-print-ro-form">
      <ROCreationMethod
        sourceType={form.sourceType}
        selectedOrder={selectedOrder}
        locked={isEdit || hasExecutedOrBilled}
        onSelectMethod={(nextType) => {
          setForm((p) => ({
            ...p,
            sourceType: nextType,
            sourceOrderId: nextType === 'DIRECT' ? '' : p.sourceOrderId,
          }));
          if (nextType === 'DIRECT') {
            setSelectedOrder(null);
            setEntries((prev) => prev.filter((e) => !e.sourceOrderEntryId));
          }
          setDirty(true);
        }}
        onOpenOrderPicker={() => setOrderPickerOpen(true)}
      />

      {form.sourceType === 'ORDER_FORM' && selectedOrder && canEdit ? (
        <OrderEntrySelector
          mediaType="Print"
          sourceOrder={selectedOrder}
          releasedEntryIds={selectedOrder.releasedEntryIds || []}
          alreadyImportedSourceIds={entries.map((e) => e.sourceOrderEntryId).filter(Boolean)}
          selectedIds={pickedSourceEntryIds}
          onToggleEntry={(eid) =>
            setPickedSourceEntryIds((prev) =>
              prev.includes(eid) ? prev.filter((x) => x !== eid) : [...prev, eid]
            )
          }
          onSelectAllEligible={(ids) => setPickedSourceEntryIds(ids)}
          onImportSelected={handleImportSelectedEntries}
        />
      ) : null}

      <ROHeaderDetails
        mediaType="Print"
        form={form}
        errors={headerErrors}
        isEdit={isEdit}
        isEditIssued={isEdit && form.lifecycleStatus === 'Issued'}
        lockParties={hasExecutedOrBilled}
        clients={branchClients}
        suppliers={branchSuppliers}
        publications={filteredPublications}
        executives={executives}
        selectedOrder={selectedOrder}
        onChangeField={handleFieldChange}
        onBranchChange={async (nextBranch) => {
          const nextNum = !isEdit && nextBranch
            ? await printReleaseOrderService.getNextRONumber({
                companyId,
                branchId: nextBranch,
                financialYearId,
              })
            : form.roNumber;
          setForm((p) => ({ ...p, branchId: nextBranch, roNumber: nextNum }));
          setDirty(true);
        }}
        onSupplierChange={(supId) => {
          setForm((p) => ({ ...p, supplierAccountId: supId, publicationId: '' }));
          setDraftEntry((p) => ({ ...p, editionId: '', positionId: '' }));
          setDirty(true);
        }}
        onPublicationChange={(pubId) => {
          setForm((p) => ({ ...p, publicationId: pubId }));
          setDraftEntry((p) => ({ ...p, editionId: '', positionId: '' }));
          setDirty(true);
        }}
        onRegenerateNumber={async () => {
          if (!form.branchId) return;
          const num = await printReleaseOrderService.getNextRONumber({
            companyId,
            branchId: form.branchId,
            financialYearId,
          });
          setForm((p) => ({ ...p, roNumber: num }));
        }}
        onOpenOrderPicker={() => setOrderPickerOpen(true)}
        onViewSourceOrder={(orderId) => navigate(`/billing/order-forms/print/${orderId}`)}
      />

      <OrderAttachmentUpload
        attachments={attachments}
        onAddAttachment={(att) => {
          setAttachments((p) => [...p, att]);
          setDirty(true);
        }}
        onRemoveAttachment={async (attId) => {
          if (!sharedAttachmentIds.includes(attId)) {
            await attachmentService.removeAttachment(attId);
          }
          setAttachments((p) => p.filter((a) => a.id !== attId));
          setDirty(true);
        }}
        onError={(msg) => addToast({ type: 'error', title: 'Attachment Error', message: msg })}
        disabled={!canEdit}
      />

      {canEdit && (
        <FormSection
          title={editingEntryId ? 'Section C — Edit Publication Entry' : 'Section C — Publication Details Builder'}
          subtitle="Add direct entries or edit imported entries. Publisher dimensions remain independent unless explicitly copied."
          badge={editingEntryId ? 'Editing Entry' : 'Print Specs'}
        >
          <div className="screen-print-ro-form__entry-grid">
            <DatePicker
              label="Publish Date"
              value={draftEntry.publishDate}
              onChange={(e) => handleBuilderChange('publishDate', e.target.value)}
              error={entryErrors.publishDate}
              required
            />

            <SearchableDropdown
              label="Edition"
              options={filteredEditions.map((e) => ({ value: e.id, label: e.name, meta: e.code }))}
              value={draftEntry.editionId}
              onChange={(v) => handleBuilderChange('editionId', v)}
              placeholder={form.publicationId ? 'Select Edition...' : 'Select Publication first'}
              disabled={!form.publicationId}
              error={entryErrors.editionId}
              required
            />

            <SearchableDropdown
              label="Position"
              options={filteredPositions.map((p) => ({ value: p.id, label: p.name, meta: p.code }))}
              value={draftEntry.positionId}
              onChange={(v) => handleBuilderChange('positionId', v)}
              placeholder={form.publicationId ? 'Select Position...' : 'Select Publication first'}
              disabled={!form.publicationId}
              error={entryErrors.positionId}
              required
            />

            <SearchableDropdown
              label="Language"
              options={languages.map((l) => ({ value: l.id, label: l.name, meta: l.code }))}
              value={draftEntry.languageId}
              onChange={(v) => handleBuilderChange('languageId', v)}
              error={entryErrors.languageId}
              required
            />

            <div className="ui-field">
              <label className="ui-field__label">Material</label>
              <input
                type="text"
                list="ro-print-materials"
                className="screen-print-ro-form__input"
                value={draftEntry.material}
                onChange={(e) => handleBuilderChange('material', e.target.value)}
              />
              <datalist id="ro-print-materials">
                {PRINT_MATERIAL_SUGGESTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="screen-print-ro-form__subcard">
            <h4>Client Dimensions &amp; Booking Value</h4>
            <div className="screen-print-ro-form__calc-grid">
              <InputField
                label="Size Width (Cols)"
                type="number"
                min="0"
                step="0.5"
                value={draftEntry.width}
                onChange={(e) => handleBuilderChange('width', e.target.value)}
                error={entryErrors.width}
                required
              />
              <InputField
                label="Size Height (CM)"
                type="number"
                min="0"
                step="0.5"
                value={draftEntry.height}
                onChange={(e) => handleBuilderChange('height', e.target.value)}
                error={entryErrors.height}
                required
              />
              <InputField label="Total Col CM" value={String(computedBuilder.totalColumnCM)} disabled />
              <InputField
                label="Rate per Col CM (₹)"
                type="number"
                min="0"
                step="0.01"
                value={draftEntry.clientRate}
                onChange={(e) => handleBuilderChange('clientRate', e.target.value)}
                error={entryErrors.clientRate}
                required
              />
              <InputField
                label="Extra %"
                type="number"
                min="0"
                step="0.5"
                value={draftEntry.extraPercentage}
                onChange={(e) => handleBuilderChange('extraPercentage', e.target.value)}
              />
              <InputField label="Extra Amt" value={formatCurrencyINR(computedBuilder.extraAmount)} disabled />
              <InputField
                label="Design Charges"
                type="number"
                min="0"
                step="0.01"
                value={draftEntry.designCharges}
                onChange={(e) => handleBuilderChange('designCharges', e.target.value)}
              />
              <InputField label="Client Value" value={formatCurrencyINR(computedBuilder.clientValue)} disabled />
            </div>
          </div>

          <div className="screen-print-ro-form__subcard">
            <div className="screen-print-ro-form__subhead">
              <h4>Publisher Dimensions &amp; Cost (Independent of Client Size)</h4>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={ArrowRightLeft}
                onClick={() => {
                  setDraftEntry((p) => ({
                    ...p,
                    publisherWidth: p.width,
                    publisherHeight: p.height,
                    publisherColumnCM: String(computedBuilder.totalColumnCM),
                  }));
                }}
              >
                Use Client Dimensions ({draftEntry.width || 0}×{draftEntry.height || 0})
              </Button>
            </div>
            <div className="screen-print-ro-form__pub-grid">
              <InputField
                label="Publisher Size Width"
                type="number"
                min="0"
                step="0.5"
                value={draftEntry.publisherWidth}
                onChange={(e) => handleBuilderChange('publisherWidth', e.target.value)}
              />
              <InputField
                label="Publisher Size Height"
                type="number"
                min="0"
                step="0.5"
                value={draftEntry.publisherHeight}
                onChange={(e) => handleBuilderChange('publisherHeight', e.target.value)}
              />
              <InputField
                label="Publisher Total Col CM"
                type="number"
                min="0"
                step="0.5"
                value={draftEntry.publisherColumnCM}
                onChange={(e) => handleBuilderChange('publisherColumnCM', e.target.value)}
              />
              <InputField
                label="Publisher Rate (₹)"
                type="number"
                min="0"
                step="0.01"
                value={draftEntry.publisherRate}
                onChange={(e) => handleBuilderChange('publisherRate', e.target.value)}
              />
              <InputField
                label="Publisher Value"
                value={formatCurrencyINR(computedBuilder.publisherValue)}
                disabled
              />
            </div>
          </div>

          <div className="screen-print-ro-form__builder-actions">
            {editingEntryId ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  icon={RotateCcw}
                  onClick={() => {
                    setEditingEntryId(null);
                    setDraftEntry(createEmptyPrintEntry(defaultDate));
                  }}
                >
                  Cancel Edit
                </Button>
                <Button type="button" variant="primary" icon={Save} onClick={handleSubmitEntry}>
                  Update RO Entry
                </Button>
              </>
            ) : (
              <Button type="button" variant="primary" icon={Plus} onClick={handleSubmitEntry}>
                Add Publication Entry
              </Button>
            )}
          </div>
        </FormSection>
      )}

      <section className="screen-print-ro-form__entries">
        <h3>Section D — Release Order Entries ({entries.length})</h3>
        <ROAdvertisementTable
          mediaType="Print"
          entries={entries}
          readOnly={!canEdit}
          resolveMasterName={resolveMasterName}
          onEditEntry={handleEditEntry}
          onDuplicateEntry={(row) => {
            setEntries((p) => [
              ...p,
              printROService.calculateEntry({
                ...row,
                id: masterService.generateId('ROE-P'),
                sourceOrderEntryId: '',
              }),
            ]);
            setDirty(true);
          }}
          onRemoveEntry={(row) => {
            setEntries((p) => p.filter((x) => x.id !== row.id));
            if (editingEntryId === row.id) {
              setEditingEntryId(null);
              setDraftEntry(createEmptyPrintEntry(defaultDate));
            }
            setDirty(true);
          }}
        />
      </section>

      <ROFinancialSummary
        mediaType="Print"
        totals={totals}
        entries={entries}
        sourceType={form.sourceType}
      />

      <OrderFormActions
        isEdit={isEdit}
        saving={saving}
        canEdit={canEdit}
        draftLabel="Save as Draft"
        confirmLabel="Save & Issue RO"
        onSaveDraft={() => handlePersist('draft')}
        onConfirmOrder={() => handlePersist('issue')}
        onSaveAndNew={() => handlePersist('saveAndNewIssue')}
        onPreview={() => setPreviewOpen(true)}
        onGoToList={() => (dirty ? setPendingNav('/billing/release-orders/print') : navigate('/billing/release-orders/print'))}
        onCancel={() => (dirty ? setPendingNav('/billing/release-orders/print') : navigate('/billing/release-orders/print'))}
      />

      <OrderSelectionModal
        isOpen={orderPickerOpen}
        mediaType="Print"
        orders={eligibleOrders}
        selectedOrderId={form.sourceOrderId}
        onSelectOrder={applySelectedOrderToState}
        onClose={() => setOrderPickerOpen(false)}
      />

      <RODocumentPreview
        isOpen={previewOpen}
        ro={previewSnapshot}
        company={selectedCompany}
        onClose={() => setPreviewOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingNav)}
        onClose={() => setPendingNav('')}
        onConfirm={() => {
          const target = pendingNav;
          setPendingNav('');
          navigate(target);
        }}
        title="Unsaved Changes"
        message="You have unsaved changes in this Print Release Order. Leave without saving?"
        confirmLabel="Discard"
        tone="warning"
      />
    </div>
  );
}

export default PrintROForm;
