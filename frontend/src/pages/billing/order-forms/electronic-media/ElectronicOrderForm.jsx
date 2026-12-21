import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AdvertisementEntriesTable,
  ConfirmDialog,
  ElectronicTelecastEntry,
  OrderBasicDetails,
  OrderFinancialSummary,
  OrderFormActions,
} from '../../../../components';
import {
  buildElectronicDuplicateKey,
  validateElectronicEntry,
  validateElectronicOrder,
} from '../../../../services/electronicOrderService';
import { electronicMediaOrderService } from '../../../../services/electronicMediaOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { masterService } from '../../../../services/masterService';
import {
  calculateElectronicEntry,
  calculateElectronicOrderTotals,
  getDefaultOrderDateForFY,
  isDateWithinFinancialYear,
} from '../../../../utils/orderCalculationUtils';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import './ElectronicOrderForm.css';

function resolveDefaultBranch(activeBranch) {
  if (activeBranch && activeBranch !== 'ALL') return activeBranch;
  return '';
}

function createEmptyTelecastEntry(defaultDate) {
  return {
    telecastDate: defaultDate,
    telecastTime: '20:00',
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

export function ElectronicOrderForm() {
  const { id } = useParams();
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
    orderNumber: '',
    orderDate: defaultDate,
    clientId: '',
    supplierAccountId: '',
    programmeId: '',
    executiveId: '',
    caption: '',
    product: '',
    keyNumber: '',
    status: 'Draft',
    rowVersion: '',
  });

  const [entries, setEntries] = useState([]);
  const [draftEntry, setDraftEntry] = useState(() => createEmptyTelecastEntry(defaultDate));
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [roDeps, setRoDeps] = useState({ hasDependencies: false, linkedEntryIds: [] });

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

  const [duplicateConfirmEntry, setDuplicateConfirmEntry] = useState(null);
  const [pendingSupplierSwitch, setPendingSupplierSwitch] = useState(null);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterService.getClients({
        companyId,
        status: isEdit ? 'all' : 'Active',
      }),
      billingMasterService.getPublishers({
        companyId,
        mediaType: 'Electronic Media',
        includeInactive: isEdit,
      }),
      billingMasterService.getPublications({
        companyId,
        mediaType: 'Electronic Media',
      }),
      billingMasterService.getEditions({
        companyId,
        mediaType: 'Electronic Media',
        status: isEdit ? 'all' : 'Active',
      }),
      billingMasterService.getPositions({
        companyId,
        mediaType: 'Electronic Media',
        status: isEdit ? 'all' : 'Active',
      }),
      billingMasterService.getExecutives({ companyId, branchId: defaultBranch, includeInactive: isEdit }),
    ]).then(([cli, sup, chn, prg, spt, exc]) => {
      if (!active) return;
      setClients(Array.isArray(cli) ? cli : []);
      setSuppliers(Array.isArray(sup) ? sup : []);
      setChannels(Array.isArray(chn) ? chn.filter((c) => isEdit || c.status !== 'Inactive') : []);
      setProgrammes(Array.isArray(prg) ? prg : []);
      setSpots(Array.isArray(spt) ? spt : []);
      setExecutives(Array.isArray(exc) ? exc : []);
    });

    if (id) {
      Promise.all([
        electronicMediaOrderService.getById(id, companyId),
        electronicMediaOrderService.getReleaseDependencies(id),
      ]).then(([rec, deps]) => {
        if (!active || !rec) return;
        setForm({
          branchId: rec.branchId || defaultBranch,
          orderNumber: rec.orderNumber || '',
          orderDate: rec.orderDate || defaultDate,
          clientId: rec.clientId || '',
          supplierAccountId: rec.supplierAccountId || '',
          programmeId: rec.programmeId || '',
          executiveId: rec.executiveId || '',
          caption: rec.caption || '',
          product: rec.product || '',
          keyNumber: rec.keyNumber || '',
          status: rec.status || 'Draft',
          rowVersion: rec.rowVersion || '',
        });
        setEntries((rec.entries || []).map((e) => calculateElectronicEntry(e)));
        setRoDeps(deps || { hasDependencies: false, linkedEntryIds: [] });
      });
    } else if (defaultBranch) {
      electronicMediaOrderService
        .getNextOrderNumber({
          companyId,
          branchId: defaultBranch,
          financialYearId,
        })
        .then((num) => {
          if (active && num) setForm((prev) => ({ ...prev, orderNumber: num }));
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [id, companyId, financialYearId, defaultBranch, defaultDate, isEdit]);

  const branchClients = useMemo(
    () =>
      clients.filter((c) => {
        const isCurrent = c.id === form.clientId;
        if (c.status === 'Inactive' && !isCurrent) return false;
        return (
          c.permissionMode === 'All' ||
          (c.allowedBranches || []).includes(form.branchId) ||
          isCurrent
        );
      }),
    [clients, form.branchId, form.clientId]
  );

  const branchSuppliers = useMemo(
    () =>
      suppliers.filter((s) => {
        const isCurrent = s.id === form.supplierAccountId;
        if (s.status === 'Inactive' && !isCurrent) return false;
        return (
          s.permissionMode === 'All' ||
          (s.allowedBranches || []).includes(form.branchId) ||
          isCurrent
        );
      }),
    [suppliers, form.branchId, form.supplierAccountId]
  );

  const supplierChannels = useMemo(
    () =>
      channels.filter(
        (c) =>
          c.supplierId === form.supplierAccountId &&
          (c.status === 'Active' || entries.some((e) => e.channelId === c.id))
      ),
    [channels, form.supplierAccountId, entries]
  );

  const supplierProgrammes = useMemo(
    () =>
      programmes.filter(
        (p) =>
          p.supplierId === form.supplierAccountId &&
          (p.status === 'Active' || p.id === form.programmeId)
      ),
    [programmes, form.supplierAccountId, form.programmeId]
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
          (s.status === 'Active' || entries.some((e) => e.spotId === s.id))
      ),
    [spots, form.supplierAccountId, entries]
  );

  const totals = useMemo(() => calculateElectronicOrderTotals(entries), [entries]);

  const resolveMasterName = (type, itemId) => {
    if (type === 'channel') return channels.find((c) => c.id === itemId)?.name || '—';
    if (type === 'spot') return spots.find((s) => s.id === itemId)?.name || '—';
    return '—';
  };

  const handleFieldChange = (key, value) => {
    if (key === 'programmeId' && value) {
      const chosenProg = programmes.find((p) => p.id === value);
      if (
        chosenProg?.publicationId &&
        entries.some((e) => e.channelId !== chosenProg.publicationId)
      ) {
        setHeaderErrors((prev) => ({
          ...prev,
          programmeId: `Programme "${chosenProg.name}" belongs to another channel and conflicts with existing telecast entries.`,
        }));
        return;
      }
      if (chosenProg?.publicationId && !draftEntry.channelId) {
        setDraftEntry((prev) => ({ ...prev, channelId: chosenProg.publicationId, spotId: '' }));
      }
    }
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (headerErrors[key]) setHeaderErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleBranchChange = async (nextBranch) => {
    let nextNumber = form.orderNumber;
    if (!isEdit && nextBranch) {
      nextNumber = await electronicMediaOrderService.getNextOrderNumber({
        companyId,
        branchId: nextBranch,
        financialYearId,
      });
    }

    const nextClientAllowed = clients.some(
      (c) =>
        c.id === form.clientId &&
        (c.permissionMode === 'All' || (c.allowedBranches || []).includes(nextBranch))
    );
    const nextSupplierAllowed = suppliers.some(
      (s) =>
        s.id === form.supplierAccountId &&
        (s.permissionMode === 'All' || (s.allowedBranches || []).includes(nextBranch))
    );

    setForm((prev) => ({
      ...prev,
      branchId: nextBranch,
      orderNumber: nextNumber,
      clientId: nextClientAllowed ? prev.clientId : '',
      supplierAccountId: nextSupplierAllowed ? prev.supplierAccountId : '',
      programmeId: nextSupplierAllowed ? prev.programmeId : '',
    }));
    setDirty(true);
  };

  const applySupplierSwitch = (nextSupplierId) => {
    setForm((prev) => ({
      ...prev,
      supplierAccountId: nextSupplierId,
      programmeId: '',
    }));
    setDraftEntry((prev) => ({ ...prev, channelId: '', spotId: '' }));
    setEntries([]);
    setEditingEntryId(null);
    setDirty(true);
  };

  const handleSupplierChange = (nextSupplierId) => {
    if (nextSupplierId === form.supplierAccountId) return;
    if (entries.length > 0 || form.programmeId) {
      setPendingSupplierSwitch(nextSupplierId);
      return;
    }
    applySupplierSwitch(nextSupplierId);
  };

  const handleEntryFieldChange = (key, value) => {
    setDraftEntry((prev) => ({ ...prev, [key]: value }));
    if (entryErrors[key]) setEntryErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleChannelChange = (nextChannelId) => {
    if (
      selectedProgramme?.publicationId &&
      nextChannelId &&
      selectedProgramme.publicationId !== nextChannelId
    ) {
      setEntryErrors((prev) => ({
        ...prev,
        channelId: `Incompatible with header Programme "${selectedProgramme.name}" (${selectedProgramme.publicationName}). Clear Programme or pick the matching channel.`,
      }));
      return;
    }
    setDraftEntry((prev) => ({ ...prev, channelId: nextChannelId, spotId: '' }));
    if (entryErrors.channelId) setEntryErrors((prev) => ({ ...prev, channelId: '' }));
  };

  const commitEntryToOrder = (calculated, allowDuplicate = false) => {
    const dupKey = buildElectronicDuplicateKey(calculated);
    if (!allowDuplicate && !editingEntryId) {
      const hasDup = entries.some((e) => buildElectronicDuplicateKey(e) === dupKey);
      if (hasDup) {
        setDuplicateConfirmEntry(calculated);
        return;
      }
    }

    if (editingEntryId) {
      setEntries((prev) =>
        prev.map((e) => (e.id === editingEntryId ? { ...calculated, id: editingEntryId } : e))
      );
      setEditingEntryId(null);
      addToast({ type: 'success', title: 'Entry Updated', message: 'Telecast entry updated.' });
    } else {
      const newEntry = { ...calculated, id: masterService.generateId('OFE-E') };
      setEntries((prev) => [...prev, newEntry]);
      addToast({ type: 'success', title: 'Entry Added', message: 'Telecast entry queued.' });
    }

    // Retain channel, rate basis, rates, duration; clear spotId so next slot can be picked quickly
    setDraftEntry((prev) => ({
      ...prev,
      spotId: '',
    }));
    setEntryErrors({});
    setDirty(true);
  };

  const handleSubmitEntry = () => {
    const nextErrs = {};
    if (!form.supplierAccountId) nextErrs.channelId = 'Select Channel Account in Section A first.';
    if (!draftEntry.telecastDate) nextErrs.telecastDate = 'Required.';
    if (!draftEntry.telecastTime) nextErrs.telecastTime = 'Required.';
    if (!draftEntry.channelId) nextErrs.channelId = 'Required.';
    if (!draftEntry.spotId) nextErrs.spotId = 'Required.';
    if (!(Number(draftEntry.durationSeconds) > 0)) nextErrs.durationSeconds = 'Must be > 0 sec.';
    if (draftEntry.clientRate === '' || Number(draftEntry.clientRate) < 0) {
      nextErrs.clientRate = 'Required (≥ 0).';
    }
    setEntryErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    try {
      validateElectronicEntry(draftEntry, selectedProgramme);
      const calculated = calculateElectronicEntry(draftEntry);
      commitEntryToOrder(calculated, false);
    } catch (err) {
      addToast({ type: 'error', title: 'Invalid Telecast Entry', message: err.message });
    }
  };

  const handleEditEntry = (row) => {
    setEditingEntryId(row.id);
    setDraftEntry({
      telecastDate: row.telecastDate || defaultDate,
      telecastTime: row.telecastTime || '20:00',
      channelId: row.channelId || '',
      spotId: row.spotId || '',
      category: row.category || '',
      durationSeconds: String(row.durationSeconds ?? ''),
      clientRateBasis: row.clientRateBasis || 'Per 10 Seconds',
      clientRate: String(row.clientRate ?? ''),
      designCharges: String(row.designCharges ?? '0'),
      mediaCompanyDurationSeconds: String(row.mediaCompanyDurationSeconds ?? '0'),
      mediaCompanyRateBasis: row.mediaCompanyRateBasis || 'Per 10 Seconds',
      mediaCompanyRate: String(row.mediaCompanyRate ?? '0'),
    });
    setEntryErrors({});
  };

  const handleDuplicateEntry = (row) => {
    const copy = calculateElectronicEntry({
      ...row,
      id: masterService.generateId('OFE-E'),
    });
    setEntries((prev) => [...prev, copy]);
    setDirty(true);
    addToast({ type: 'info', title: 'Entry Duplicated', message: 'Adjust telecast date or time as needed.' });
  };

  const handleRemoveEntry = (row) => {
    if ((roDeps.linkedEntryIds || []).includes(row.id)) {
      addToast({
        type: 'error',
        title: 'Entry Protected',
        message: 'This telecast entry is referenced by an active Release Order.',
      });
      return;
    }
    setEntries((prev) => prev.filter((e) => e.id !== row.id));
    if (editingEntryId === row.id) {
      setEditingEntryId(null);
      setDraftEntry(createEmptyTelecastEntry(defaultDate));
    }
    setDirty(true);
  };

  const validateHeader = (strict = true) => {
    const next = {};
    if (!form.branchId) next.branchId = 'Branch is required.';
    if (!form.orderDate) {
      next.orderDate = 'Order Date is required.';
    } else if (!isDateWithinFinancialYear(form.orderDate, financialYearId)) {
      next.orderDate = `Date must fall within FY ${financialYearId}.`;
    }
    if (!form.orderNumber.trim()) next.orderNumber = 'Order Number is required.';

    if (strict) {
      if (!form.clientId) next.clientId = 'Client is required.';
      if (!form.supplierAccountId) next.supplierAccountId = 'Channel Account is required.';
      if (!form.executiveId) next.executiveId = 'Executive is required.';
    }
    setHeaderErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePersist = async (actionType) => {
    const isDraftSave = actionType === 'draft';
    if (!validateHeader(!isDraftSave)) {
      addToast({
        type: 'error',
        title: 'Missing Required Fields',
        message: 'Review highlighted fields in Electronic Order Details.',
      });
      return;
    }

    const payload = {
      ...form,
      companyId,
      financialYearId,
      publicationId: entries[0]?.channelId || selectedProgramme?.publicationId || '',
      entries: entries.map((e) => calculateElectronicEntry(e)),
      createdBy: user?.username || 'admin',
    };

    if (!isDraftSave) {
      try {
        validateElectronicOrder(payload, programmes);
      } catch (err) {
        addToast({ type: 'error', title: 'Validation Error', message: err.message });
        return;
      }
    }

    setSaving(true);
    try {
      const saved = isDraftSave
        ? await electronicMediaOrderService.saveDraft(payload, id || null)
        : await electronicMediaOrderService.confirmOrder(payload, id || null, programmes);

      addToast({
        type: 'success',
        title: isDraftSave ? 'Draft Saved' : 'Order Saved',
        message: `${saved.orderNumber} (${saved.status})`,
      });

      if (actionType === 'saveAndNew') {
        const nextNum = defaultBranch
          ? await electronicMediaOrderService.getNextOrderNumber({
              companyId,
              branchId: defaultBranch,
              financialYearId,
            })
          : '';
        setForm({
          branchId: defaultBranch,
          orderNumber: nextNum,
          orderDate: defaultDate,
          clientId: '',
          supplierAccountId: '',
          programmeId: '',
          executiveId: '',
          caption: '',
          product: '',
          keyNumber: '',
          status: 'Draft',
          rowVersion: '',
        });
        setEntries([]);
        setDraftEntry(createEmptyTelecastEntry(defaultDate));
        setDirty(false);
        navigate('/billing/order-forms/electronic/create');
      } else {
        setDirty(false);
        navigate(`/billing/order-forms/electronic/${saved.id}`);
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const attemptNav = (target) => {
    if (dirty) {
      setPendingNav(target);
      return;
    }
    navigate(target);
  };

  const canEdit = form.status !== 'Cancelled';

  return (
    <div className="screen-elec-form">
      <OrderBasicDetails
        mediaType="Electronic"
        form={form}
        errors={headerErrors}
        isEdit={isEdit}
        lockParties={roDeps.hasDependencies}
        clients={branchClients}
        suppliers={branchSuppliers}
        programmes={supplierProgrammes}
        executives={executives}
        onChangeField={handleFieldChange}
        onBranchChange={handleBranchChange}
        onSupplierChange={handleSupplierChange}
        onRegenerateNumber={async () => {
          if (!form.branchId) return;
          const nextNum = await electronicMediaOrderService.getNextOrderNumber({
            companyId,
            branchId: form.branchId,
            financialYearId,
          });
          setForm((p) => ({ ...p, orderNumber: nextNum }));
        }}
        onAddNewClient={() => attemptNav('/accounts/masters/accounts/new')}
        onAddNewSupplier={() => attemptNav('/accounts/masters/accounts/new')}
        onAddNewProgramme={() => attemptNav('/billing/masters/editions/new')}
      />

      {canEdit && (
        <ElectronicTelecastEntry
          draftEntry={draftEntry}
          errors={entryErrors}
          editingEntryId={editingEntryId}
          supplierAccountId={form.supplierAccountId}
          channels={supplierChannels}
          spots={filteredSpots}
          onChangeField={handleEntryFieldChange}
          onChannelChange={handleChannelChange}
          onCopyClientDuration={(secs) => {
            setDraftEntry((prev) => ({
              ...prev,
              mediaCompanyDurationSeconds: String(secs),
            }));
          }}
          onSubmitEntry={handleSubmitEntry}
          onCancelEdit={() => {
            setEditingEntryId(null);
            setDraftEntry(createEmptyTelecastEntry(defaultDate));
            setEntryErrors({});
          }}
          onAddNewChannel={() => attemptNav('/billing/masters/publications/new')}
          onAddNewSpot={() => attemptNav('/billing/masters/positions/new')}
        />
      )}

      <section className="screen-elec-form__entries">
        <h3 className="screen-elec-form__section-title">
          Queued Telecast Entries ({entries.length})
        </h3>
        <AdvertisementEntriesTable
          mediaType="Electronic"
          entries={entries}
          lockedEntryIds={roDeps.linkedEntryIds}
          hasOrderLevelRos={roDeps.hasDependencies}
          readOnly={!canEdit}
          resolveMasterName={resolveMasterName}
          onEditEntry={handleEditEntry}
          onDuplicateEntry={handleDuplicateEntry}
          onRemoveEntry={handleRemoveEntry}
        />
      </section>

      <OrderFinancialSummary mediaType="Electronic" totals={totals} />

      <OrderFormActions
        isEdit={isEdit}
        saving={saving}
        canEdit={canEdit}
        onSaveDraft={() => handlePersist('draft')}
        onConfirmOrder={() => handlePersist('confirm')}
        onSaveAndNew={() => handlePersist('saveAndNew')}
        onGoToList={() => attemptNav('/billing/order-forms/electronic')}
        onCancel={() => attemptNav('/billing/order-forms/electronic')}
      />

      <ConfirmDialog
        isOpen={Boolean(duplicateConfirmEntry)}
        onClose={() => setDuplicateConfirmEntry(null)}
        onConfirm={() => {
          const item = duplicateConfirmEntry;
          setDuplicateConfirmEntry(null);
          if (item) commitEntryToOrder(item, true);
        }}
        title="Possible Duplicate Telecast Entry"
        message="An entry with the same Channel, Telecast Date, Time, Spot, and Duration already exists. Add duplicate anyway?"
        confirmLabel="Add Anyway"
        tone="warning"
      />

      <ConfirmDialog
        isOpen={Boolean(pendingSupplierSwitch)}
        onClose={() => setPendingSupplierSwitch(null)}
        onConfirm={() => {
          const nextSup = pendingSupplierSwitch;
          setPendingSupplierSwitch(null);
          if (nextSup !== null) applySupplierSwitch(nextSup);
        }}
        title="Change Channel Account?"
        message="Switching the Media Company / Channel Account will clear incompatible Channels, Programmes, Spots, and queued entries. Continue?"
        confirmLabel="Clear & Switch"
        tone="warning"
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
        message="You have unsaved changes in this Electronic Media Order. Leave without saving?"
        confirmLabel="Discard"
        tone="warning"
      />
    </div>
  );
}

export default ElectronicOrderForm;
