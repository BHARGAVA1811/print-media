import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRightLeft, Plus, RotateCcw, Save } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormSection,
  InputField,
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
import {
  electronicROService,
  validateElectronicRO,
  validateElectronicROEntry,
} from '../../../../services/electronicROService';
import { electronicReleaseOrderService } from '../../../../services/electronicReleaseOrderService';
import { electronicMediaOrderService } from '../../../../services/electronicMediaOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { masterService } from '../../../../services/masterService';
import { ELECTRONIC_CATEGORY_SUGGESTIONS } from '../../../../mock/ordersData';
import {
  ELECTRONIC_RATE_BASIS_OPTIONS,
  calculateElectronicEntry,
  formatTime12Hour,
  getDefaultOrderDateForFY,
  isDateWithinFinancialYear,
  validateTelecastTimeRange,
} from '../../../../utils/orderCalculationUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import './ElectronicROForm.css';

function resolveDefaultBranch(activeBranch) {
  if (activeBranch && activeBranch !== 'ALL') return activeBranch;
  return '';
}

function createEmptyElecRoEntry(defaultDate) {
  return {
    telecastDate: defaultDate,
    telecastTimeFrom: '19:00',
    telecastTimeTo: '20:00',
    isNextDay: false,
    channelId: '',
    spotId: '',
    category: 'Commercial Spot',
    durationSeconds: '',
    clientRateBasis: 'Per 10 Seconds',
    clientRate: '',
    designCharges: '0',
    mediaCompanyDurationSeconds: '',
    mediaCompanyRateBasis: 'Per 10 Seconds',
    mediaCompanyRate: '',
  };
}

export function ElectronicROForm() {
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
    programmeId: '',
    executiveId: '',
    product: '',
    caption: '',
    keyNumber: '',
    specialInstructions: '',
    roDoneBy: user?.username || 'admin',
    lifecycleStatus: 'Draft',
    editReason: '',
    rowVersion: '',
  });

  const [entries, setEntries] = useState([]);
  const [draftEntry, setDraftEntry] = useState(() => createEmptyElecRoEntry(defaultDate));
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [hasExecutedOrBilled, setHasExecutedOrBilled] = useState(false);

  const [eligibleOrders, setEligibleOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [pickedSourceEntryIds, setPickedSourceEntryIds] = useState([]);
  const [orderPickerOpen, setOrderPickerOpen] = useState(false);

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [spots, setSpots] = useState([]);
  const [executives, setExecutives] = useState([]);

  const [headerErrors, setHeaderErrors] = useState({});
  const [entryErrors, setEntryErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  const applySelectedOrderToState = useCallback((order) => {
    setSelectedOrder(order);
    setForm((prev) => ({
      ...prev,
      sourceType: 'ORDER_FORM',
      sourceOrderId: order.id,
      branchId: order.branchId || prev.branchId,
      clientId: order.clientId,
      supplierAccountId: order.supplierAccountId,
      programmeId: order.programmeId || '',
      executiveId: order.executiveId,
      product: order.product || '',
      caption: order.caption || '',
      keyNumber: order.keyNumber || '',
    }));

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
      billingMasterService.getPublishers({ companyId, mediaType: 'Electronic Media', includeInactive: isEdit }),
      billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getEditions({ companyId, mediaType: 'Electronic Media', status: isEdit ? 'all' : 'Active' }),
      billingMasterService.getPositions({ companyId, mediaType: 'Electronic Media', status: isEdit ? 'all' : 'Active' }),
      billingMasterService.getExecutives({ companyId, branchId: defaultBranch, includeInactive: isEdit }),
      electronicReleaseOrderService.getEligibleElectronicOrders({
        companyId,
        financialYearId,
      }),
    ]).then(([cli, sup, chn, prg, spt, exc, eligOrders]) => {
      if (!active) return;
      const safeEligOrders = Array.isArray(eligOrders) ? eligOrders : [];
      setClients(Array.isArray(cli) ? cli : []);
      setSuppliers(Array.isArray(sup) ? sup : []);
      setChannels(Array.isArray(chn) ? chn.filter((c) => isEdit || c.status !== 'Inactive') : []);
      setProgrammes(Array.isArray(prg) ? prg : []);
      setSpots(Array.isArray(spt) ? spt : []);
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
            message: 'The pre-selected Electronic Media Order is not eligible for Release Order creation or has already been fully released.',
          });
        }
      }
    }).catch((err) => {
      if (!active) return;
      addToast({
        type: 'error',
        title: 'Failed to Load Eligible Orders',
        message: err?.message || 'Unable to load master data or eligible Electronic Media Orders.',
      });
    });

    if (id) {
      electronicReleaseOrderService.getById(id, companyId).then(async (rec) => {
        if (!active || !rec) return;
        setForm({
          branchId: rec.branchId || defaultBranch,
          roNumber: rec.roNumber || '',
          roDate: rec.roDate || defaultDate,
          sourceType: rec.sourceType || 'DIRECT',
          sourceOrderId: rec.sourceOrderId || '',
          clientId: rec.clientId || '',
          supplierAccountId: rec.supplierAccountId || '',
          programmeId: rec.programmeId || '',
          executiveId: rec.executiveId || '',
          product: rec.product || '',
          caption: rec.caption || '',
          keyNumber: rec.keyNumber || '',
          specialInstructions: rec.specialInstructions || '',
          roDoneBy: rec.roDoneBy || user?.username || 'admin',
          lifecycleStatus: rec.lifecycleStatus || 'Draft',
          editReason: '',
          rowVersion: rec.rowVersion || '',
        });
        setEntries((rec.entries || []).map((e) => electronicROService.calculateEntry(e)));
        setHasExecutedOrBilled(Boolean(rec.hasExecutedOrBilledEntries));

        if (rec.sourceOrderId) {
          const srcOrd = await electronicMediaOrderService.getById(rec.sourceOrderId, companyId).catch(() => null);
          if (active && srcOrd) {
            const deps = await electronicMediaOrderService.getReleaseDependencies(srcOrd.id).catch(() => ({ linkedEntryIds: [] }));
            setSelectedOrder({ ...srcOrd, releasedEntryIds: deps.linkedEntryIds || [] });
          }
        }
      }).catch((err) => {
        if (!active) return;
        addToast({
          type: 'error',
          title: 'Failed to Load Release Order',
          message: err?.message || 'Unable to load Electronic Media Release Order details.',
        });
      });
    } else if (defaultBranch) {
      electronicReleaseOrderService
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
      .map((e) => {
        const startT = e.telecastTime || '19:00';
        const [h, m] = startT.split(':').map(Number);
        const endHour = (h + 1) % 24;
        const endT = `${String(endHour).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
        const nextDay = h + 1 >= 24;
        return electronicROService.calculateEntry({
          ...e,
          id: masterService.generateId('ROE-E'),
          sourceOrderEntryId: e.id,
          telecastTimeFrom: startT,
          telecastTimeTo: endT,
          isNextDay: nextDay,
          originalClientValue: e.clientValue,
          originalMediaCompanyValue: e.mediaCompanyValue,
          executionStatus: 'Pending',
          billingStatus: 'Not Billed',
        });
      });

    if (toImport.length === 0) {
      addToast({ type: 'info', title: 'Nothing to Import', message: 'Selected spots already imported.' });
      return;
    }

    setEntries((prev) => [...prev, ...toImport]);
    setPickedSourceEntryIds([]);
    setDirty(true);
    addToast({
      type: 'success',
      title: 'Spots Imported',
      message: `Added ${toImport.length} telecast entry row(s) from ${selectedOrder.orderNumber}.`,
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

  const supplierChannels = useMemo(
    () => channels.filter((c) => c.supplierId === form.supplierAccountId),
    [channels, form.supplierAccountId]
  );

  const supplierProgrammes = useMemo(
    () => programmes.filter((p) => p.supplierId === form.supplierAccountId),
    [programmes, form.supplierAccountId]
  );

  const selectedProgramme = useMemo(
    () => programmes.find((p) => p.id === form.programmeId) || null,
    [programmes, form.programmeId]
  );

  const filteredSpots = useMemo(
    () =>
      spots.filter(
        (s) =>
          s.supplierId === form.supplierAccountId &&
          (!draftEntry.channelId || s.publicationId === draftEntry.channelId)
      ),
    [spots, form.supplierAccountId, draftEntry.channelId]
  );

  const computedBuilder = useMemo(() => calculateElectronicEntry(draftEntry), [draftEntry]);
  const totals = useMemo(() => electronicROService.calculateTotals(entries), [entries]);

  const resolveMasterName = (type, itemId) => {
    if (type === 'channel') return channels.find((c) => c.id === itemId)?.name || '—';
    if (type === 'spot') return spots.find((s) => s.id === itemId)?.name || '—';
    return '—';
  };

  const handleFieldChange = (key, value) => {
    if (key === 'programmeId' && value) {
      const chosen = programmes.find((p) => p.id === value);
      if (chosen?.publicationId && entries.some((e) => e.channelId !== chosen.publicationId)) {
        setHeaderErrors((p) => ({
          ...p,
          programmeId: `Programme "${chosen.name}" belongs to another channel and conflicts with queued entries.`,
        }));
        return;
      }
      if (chosen?.publicationId && !draftEntry.channelId) {
        setDraftEntry((p) => ({ ...p, channelId: chosen.publicationId, spotId: '' }));
      }
    }
    setForm((p) => ({ ...p, [key]: value }));
    setDirty(true);
    if (headerErrors[key]) setHeaderErrors((p) => ({ ...p, [key]: '' }));
  };

  const handleBuilderChange = (key, value) => {
    setDraftEntry((p) => ({ ...p, [key]: value }));
    if (entryErrors[key]) setEntryErrors((p) => ({ ...p, [key]: '' }));
  };

  const handleSubmitEntry = () => {
    const nextErrs = {};
    if (!form.supplierAccountId) nextErrs.channelId = 'Select Channel Account in Section A first.';
    if (!draftEntry.telecastDate) nextErrs.telecastDate = 'Required.';
    const timeErr = validateTelecastTimeRange(
      draftEntry.telecastTimeFrom,
      draftEntry.telecastTimeTo,
      draftEntry.isNextDay
    );
    if (timeErr) nextErrs.telecastTimeTo = timeErr;
    if (!draftEntry.channelId) nextErrs.channelId = 'Required.';
    if (!draftEntry.spotId) nextErrs.spotId = 'Required.';
    if (!(Number(draftEntry.durationSeconds) > 0)) nextErrs.durationSeconds = 'Must be > 0 sec.';
    if (draftEntry.clientRate === '' || Number(draftEntry.clientRate) < 0) {
      nextErrs.clientRate = 'Required.';
    }
    setEntryErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    try {
      validateElectronicROEntry(draftEntry, selectedProgramme);
      const calc = electronicROService.calculateEntry(draftEntry);
      if (editingEntryId) {
        setEntries((prev) =>
          prev.map((e) => (e.id === editingEntryId ? { ...e, ...calc, id: editingEntryId } : e))
        );
        setEditingEntryId(null);
        addToast({ type: 'success', title: 'Entry Updated', message: 'Telecast entry updated.' });
      } else {
        setEntries((prev) => [
          ...prev,
          {
            ...calc,
            id: masterService.generateId('ROE-E'),
            sourceOrderEntryId: '',
            executionStatus: 'Pending',
            billingStatus: 'Not Billed',
          },
        ]);
        addToast({ type: 'success', title: 'Entry Added', message: 'Telecast entry queued.' });
      }
      setDraftEntry((prev) => ({ ...prev, spotId: '' }));
      setDirty(true);
    } catch (err) {
      addToast({ type: 'error', title: 'Invalid Entry', message: err.message });
    }
  };

  const handleEditEntry = (row) => {
    setEditingEntryId(row.id);
    setDraftEntry({
      telecastDate: row.telecastDate || defaultDate,
      telecastTimeFrom: row.telecastTimeFrom || '19:00',
      telecastTimeTo: row.telecastTimeTo || '20:00',
      isNextDay: Boolean(row.isNextDay),
      channelId: row.channelId || '',
      spotId: row.spotId || '',
      category: row.category || 'Commercial Spot',
      durationSeconds: String(row.durationSeconds ?? ''),
      clientRateBasis: row.clientRateBasis || 'Per 10 Seconds',
      clientRate: String(row.clientRate ?? ''),
      designCharges: String(row.designCharges ?? '0'),
      mediaCompanyDurationSeconds: String(row.mediaCompanyDurationSeconds ?? '0'),
      mediaCompanyRateBasis: row.mediaCompanyRateBasis || 'Per 10 Seconds',
      mediaCompanyRate: String(row.mediaCompanyRate ?? '0'),
    });
  };

  const handlePersist = async (mode) => {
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
      if (!form.supplierAccountId) nextErrs.supplierAccountId = 'Channel Account required.';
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
      publicationId: entries[0]?.channelId || selectedProgramme?.publicationId || '',
      entries: entries.map((e) => electronicROService.calculateEntry(e)),
      createdBy: user?.username || 'admin',
      updatedBy: user?.username || 'admin',
    };

    if (!isDraft) {
      try {
        validateElectronicRO(payload, programmes);
      } catch (err) {
        addToast({ type: 'error', title: 'Validation Error', message: err.message });
        return;
      }
    }

    setSaving(true);
    try {
      const saved = isDraft
        ? await electronicReleaseOrderService.saveDraft(payload, id || null)
        : await electronicReleaseOrderService.issueRO(payload, id || null, programmes);

      addToast({
        type: 'success',
        title: isDraft ? 'Draft RO Saved' : 'Electronic RO Issued',
        message: `${saved.roNumber} (${saved.lifecycleStatus})`,
      });

      if (mode === 'saveAndNewIssue') {
        const nextNum = defaultBranch
          ? await electronicReleaseOrderService.getNextRONumber({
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
          programmeId: '',
          executiveId: '',
          product: '',
          caption: '',
          keyNumber: '',
          specialInstructions: '',
          roDoneBy: user?.username || 'admin',
          lifecycleStatus: 'Draft',
          editReason: '',
          rowVersion: '',
        });
        setSelectedOrder(null);
        setEntries([]);
        setDirty(false);
        navigate('/billing/release-orders/electronic/create');
      } else {
        setDirty(false);
        navigate(`/billing/release-orders/electronic/${saved.id}`);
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
      mediaType: 'Electronic',
      clientName: clients.find((c) => c.id === form.clientId)?.name || '—',
      supplierName: suppliers.find((s) => s.id === form.supplierAccountId)?.name || '—',
      programmeName: selectedProgramme?.name || '—',
      sourceOrderNumber: selectedOrder?.orderNumber || '',
      entries: entries.map((e) => ({
        ...e,
        channelName: channels.find((c) => c.id === e.channelId)?.name || '—',
        spotName: spots.find((s) => s.id === e.spotId)?.name || '—',
      })),
      totalClientValue: totals.totalClientValue,
      totalSupplierValue: totals.totalMediaCompanyValue,
      estimatedMargin: totals.estimatedGrossMargin,
    }),
    [form, clients, suppliers, selectedProgramme, selectedOrder, entries, totals, channels, spots]
  );

  const canEdit = form.lifecycleStatus !== 'Cancelled';

  return (
    <div className="screen-elec-ro-form">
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
          mediaType="Electronic"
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
        mediaType="Electronic"
        form={form}
        errors={headerErrors}
        isEdit={isEdit}
        isEditIssued={isEdit && form.lifecycleStatus === 'Issued'}
        lockParties={hasExecutedOrBilled}
        clients={branchClients}
        suppliers={branchSuppliers}
        programmes={supplierProgrammes}
        executives={executives}
        selectedOrder={selectedOrder}
        onChangeField={handleFieldChange}
        onBranchChange={async (nextBranch) => {
          const nextNum = !isEdit && nextBranch
            ? await electronicReleaseOrderService.getNextRONumber({
                companyId,
                branchId: nextBranch,
                financialYearId,
              })
            : form.roNumber;
          setForm((p) => ({ ...p, branchId: nextBranch, roNumber: nextNum }));
          setDirty(true);
        }}
        onSupplierChange={(supId) => {
          setForm((p) => ({ ...p, supplierAccountId: supId, programmeId: '' }));
          setDraftEntry((p) => ({ ...p, channelId: '', spotId: '' }));
          setDirty(true);
        }}
        onRegenerateNumber={async () => {
          if (!form.branchId) return;
          const num = await electronicReleaseOrderService.getNextRONumber({
            companyId,
            branchId: form.branchId,
            financialYearId,
          });
          setForm((p) => ({ ...p, roNumber: num }));
        }}
        onOpenOrderPicker={() => setOrderPickerOpen(true)}
        onViewSourceOrder={(orderId) => navigate(`/billing/order-forms/electronic/${orderId}`)}
      />

      {canEdit && (
        <FormSection
          title={editingEntryId ? 'Section B — Edit Telecast Entry' : 'Section B — Telecast Details Builder'}
          subtitle="Schedule From–To telecast window independently from spot duration (seconds)."
          badge={editingEntryId ? 'Editing Spot' : 'Broadcast Specs'}
        >
          <div className="screen-elec-ro-form__entry-grid">
            <DatePicker
              label="Telecast Date"
              value={draftEntry.telecastDate}
              onChange={(e) => handleBuilderChange('telecastDate', e.target.value)}
              error={entryErrors.telecastDate}
              required
            />

            <div className="ui-field">
              <label className="ui-field__label">
                <span>Telecast Time From</span>
                <span className="ui-field__required">*</span>
              </label>
              <div className="screen-elec-ro-form__time-row">
                <input
                  type="time"
                  className="screen-elec-ro-form__input"
                  value={draftEntry.telecastTimeFrom}
                  onChange={(e) => handleBuilderChange('telecastTimeFrom', e.target.value)}
                />
                <span className="screen-elec-ro-form__time-pill">
                  {formatTime12Hour(draftEntry.telecastTimeFrom)}
                </span>
              </div>
            </div>

            <div className="ui-field">
              <label className="ui-field__label">
                <span>Telecast Time To</span>
                <span className="ui-field__required">*</span>
              </label>
              <div className="screen-elec-ro-form__time-row">
                <input
                  type="time"
                  className="screen-elec-ro-form__input"
                  value={draftEntry.telecastTimeTo}
                  onChange={(e) => handleBuilderChange('telecastTimeTo', e.target.value)}
                />
                <span className="screen-elec-ro-form__time-pill">
                  {formatTime12Hour(draftEntry.telecastTimeTo)}
                </span>
              </div>
              <label className="screen-elec-ro-form__overnight">
                <input
                  type="checkbox"
                  checked={draftEntry.isNextDay}
                  onChange={(e) => handleBuilderChange('isNextDay', e.target.checked)}
                />
                <span>Overnight / Ends Next Day</span>
              </label>
              {entryErrors.telecastTimeTo ? (
                <span className="ui-field__error">{entryErrors.telecastTimeTo}</span>
              ) : null}
            </div>

            <SearchableDropdown
              label="Channel"
              options={supplierChannels.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
              value={draftEntry.channelId}
              onChange={(val) => {
                if (selectedProgramme?.publicationId && val && selectedProgramme.publicationId !== val) {
                  setEntryErrors((p) => ({
                    ...p,
                    channelId: `Incompatible with header Programme "${selectedProgramme.name}".`,
                  }));
                  return;
                }
                setDraftEntry((p) => ({ ...p, channelId: val, spotId: '' }));
              }}
              placeholder={form.supplierAccountId ? 'Select Channel...' : 'Select Channel Account first'}
              disabled={!form.supplierAccountId}
              error={entryErrors.channelId}
              required
            />

            <SearchableDropdown
              label="Spot"
              options={filteredSpots.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
              value={draftEntry.spotId}
              onChange={(v) => handleBuilderChange('spotId', v)}
              placeholder={draftEntry.channelId ? 'Select Spot...' : 'Select Channel first'}
              disabled={!draftEntry.channelId}
              error={entryErrors.spotId}
              required
            />

            <div className="ui-field">
              <label className="ui-field__label">Category</label>
              <input
                type="text"
                list="ro-elec-categories"
                className="screen-elec-ro-form__input"
                value={draftEntry.category}
                onChange={(e) => handleBuilderChange('category', e.target.value)}
              />
              <datalist id="ro-elec-categories">
                {ELECTRONIC_CATEGORY_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="screen-elec-ro-form__subcard">
            <h4>Client Spot Duration &amp; Rate</h4>
            <div className="screen-elec-ro-form__calc-grid">
              <InputField
                label="Duration (Sec)"
                type="number"
                min="1"
                value={draftEntry.durationSeconds}
                onChange={(e) => handleBuilderChange('durationSeconds', e.target.value)}
                error={entryErrors.durationSeconds}
                required
              />
              <div className="ui-field">
                <label className="ui-field__label">Client Rate Basis</label>
                <select
                  className="screen-elec-ro-form__input"
                  value={draftEntry.clientRateBasis}
                  onChange={(e) => handleBuilderChange('clientRateBasis', e.target.value)}
                >
                  {ELECTRONIC_RATE_BASIS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <InputField
                label={`Rate (₹ / ${draftEntry.clientRateBasis})`}
                type="number"
                min="0"
                step="0.01"
                value={draftEntry.clientRate}
                onChange={(e) => handleBuilderChange('clientRate', e.target.value)}
                error={entryErrors.clientRate}
                required
              />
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

          <div className="screen-elec-ro-form__subcard">
            <div className="screen-elec-ro-form__subhead">
              <h4>Media Company Duration &amp; Cost</h4>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={ArrowRightLeft}
                onClick={() =>
                  setDraftEntry((p) => ({
                    ...p,
                    mediaCompanyDurationSeconds: String(computedBuilder.durationSeconds),
                  }))
                }
              >
                Copy Client Duration ({computedBuilder.durationSeconds}s)
              </Button>
            </div>
            <div className="screen-elec-ro-form__mc-grid">
              <InputField
                label="Media Co. Duration (Sec)"
                type="number"
                min="0"
                value={draftEntry.mediaCompanyDurationSeconds}
                onChange={(e) => handleBuilderChange('mediaCompanyDurationSeconds', e.target.value)}
              />
              <div className="ui-field">
                <label className="ui-field__label">Media Co. Rate Basis</label>
                <select
                  className="screen-elec-ro-form__input"
                  value={draftEntry.mediaCompanyRateBasis}
                  onChange={(e) => handleBuilderChange('mediaCompanyRateBasis', e.target.value)}
                >
                  {ELECTRONIC_RATE_BASIS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <InputField
                label={`Media Co. Rate (₹ / ${draftEntry.mediaCompanyRateBasis})`}
                type="number"
                min="0"
                step="0.01"
                value={draftEntry.mediaCompanyRate}
                onChange={(e) => handleBuilderChange('mediaCompanyRate', e.target.value)}
              />
              <InputField
                label="Media Co. Value"
                value={formatCurrencyINR(computedBuilder.mediaCompanyValue)}
                disabled
              />
            </div>
          </div>

          <div className="screen-elec-ro-form__builder-actions">
            {editingEntryId ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  icon={RotateCcw}
                  onClick={() => {
                    setEditingEntryId(null);
                    setDraftEntry(createEmptyElecRoEntry(defaultDate));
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
                Add Telecast Entry
              </Button>
            )}
          </div>
        </FormSection>
      )}

      <section className="screen-elec-ro-form__entries">
        <h3>Section C — Release Order Telecast Entries ({entries.length})</h3>
        <ROAdvertisementTable
          mediaType="Electronic"
          entries={entries}
          readOnly={!canEdit}
          resolveMasterName={resolveMasterName}
          onEditEntry={handleEditEntry}
          onDuplicateEntry={(row) => {
            setEntries((p) => [
              ...p,
              electronicROService.calculateEntry({
                ...row,
                id: masterService.generateId('ROE-E'),
                sourceOrderEntryId: '',
              }),
            ]);
            setDirty(true);
          }}
          onRemoveEntry={(row) => {
            setEntries((p) => p.filter((x) => x.id !== row.id));
            if (editingEntryId === row.id) {
              setEditingEntryId(null);
              setDraftEntry(createEmptyElecRoEntry(defaultDate));
            }
            setDirty(true);
          }}
        />
      </section>

      <ROFinancialSummary
        mediaType="Electronic"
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
        onGoToList={() =>
          dirty ? setPendingNav('/billing/release-orders/electronic') : navigate('/billing/release-orders/electronic')
        }
        onCancel={() =>
          dirty ? setPendingNav('/billing/release-orders/electronic') : navigate('/billing/release-orders/electronic')
        }
      />

      <OrderSelectionModal
        isOpen={orderPickerOpen}
        mediaType="Electronic"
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
        message="You have unsaved changes in this Electronic Release Order. Leave without saving?"
        confirmLabel="Discard"
        tone="warning"
      />
    </div>
  );
}

export default ElectronicROForm;
