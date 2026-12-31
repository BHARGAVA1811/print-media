import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCw } from 'lucide-react';
import {
  AdvertisementEntriesTable,
  Button,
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

function isAbortError(err) {
  return (
    err?.name === 'AbortError' ||
    err?.name === 'CanceledError' ||
    err?.code === 'ERR_CANCELED'
  );
}

function mapFieldErrors(rawErrors) {
  if (!rawErrors || typeof rawErrors !== 'object') return {};
  const mapped = {};
  Object.entries(rawErrors).forEach(([key, value]) => {
    const normalizedKey = key.charAt(0).toLowerCase() + key.slice(1);
    if (Array.isArray(value) && value.length > 0) {
      mapped[normalizedKey] = String(value[0]);
    } else if (typeof value === 'string' && value.trim()) {
      mapped[normalizedKey] = value.trim();
    }
  });
  return mapped;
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
  const { user, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canCreate = typeof hasPermission === 'function' ? hasPermission('create') : false;
  const canEditPerm = typeof hasPermission === 'function' ? hasPermission('edit') : false;
  const canPersistOrder = isEdit ? canEditPerm : canCreate;

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '';
  const defaultBranch = resolveDefaultBranch(activeBranch);
  const defaultDate = getDefaultOrderDateForFY(selectedFY || financialYearId);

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
  const [roDeps, setRoDeps] = useState({
    hasDependencies: false,
    linkedEntryIds: [],
    releaseOrders: [],
  });
  const [depsError, setDepsError] = useState('');

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [spots, setSpots] = useState([]);
  const [executives, setExecutives] = useState([]);
  const [masterError, setMasterError] = useState('');

  const [pageLoading, setPageLoading] = useState(isEdit);
  const [pageError, setPageError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [headerErrors, setHeaderErrors] = useState({});
  const [entryErrors, setEntryErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [duplicateConfirmEntry, setDuplicateConfirmEntry] = useState(null);
  const [pendingSupplierSwitch, setPendingSupplierSwitch] = useState(null);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setMasterError('');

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
      billingMasterService.getExecutives({
        companyId,
        branchId: defaultBranch,
        includeInactive: isEdit,
      }),
    ])
      .then(([cli, sup, chn, prg, spt, exc]) => {
        if (!active) return;
        setClients(Array.isArray(cli) ? cli : []);
        setSuppliers(Array.isArray(sup) ? sup : []);
        setChannels(Array.isArray(chn) ? chn.filter((c) => isEdit || c.status !== 'Inactive') : []);
        setProgrammes(Array.isArray(prg) ? prg : []);
        setSpots(Array.isArray(spt) ? spt : []);
        setExecutives(Array.isArray(exc) ? exc : []);
      })
      .catch((err) => {
        if (!active || isAbortError(err)) return;
        const msg = err?.message || 'Unable to load Electronic Media master dropdowns.';
        setMasterError(msg);
        addToast({ type: 'error', title: 'Master Data Error', message: msg });
      });

    if (id) {
      setPageLoading(true);
      setPageError('');
      setNotFound(false);
      setDepsError('');

      Promise.all([
        electronicMediaOrderService.getById(id, companyId, { signal: controller.signal }),
        electronicMediaOrderService
          .getReleaseDependencies(id, { signal: controller.signal })
          .catch((err) => {
            if (isAbortError(err)) throw err;
            return { __depsError: err };
          }),
      ])
        .then(([rec, deps]) => {
          if (!active) return;
          if (!rec || !rec.id) {
            setNotFound(true);
            setPageLoading(false);
            return;
          }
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

          if (deps && deps.__depsError) {
            const msg =
              deps.__depsError?.message ||
              'Unable to verify Release Order dependencies. Party changes and entry removals are locked for safety.';
            setDepsError(msg);
            // Fail closed: never assume zero dependencies on API error
            setRoDeps({
              hasDependencies: true,
              linkedEntryIds: [],
              releaseOrders: [],
            });
          } else {
            setRoDeps(
              deps || { hasDependencies: false, linkedEntryIds: [], releaseOrders: [] }
            );
          }
          setPageLoading(false);
        })
        .catch((err) => {
          if (!active || isAbortError(err)) return;
          if (Number(err?.status) === 404) {
            setNotFound(true);
          } else {
            setPageError(err?.message || 'Unable to load Electronic Media Order.');
          }
          setPageLoading(false);
        });
    } else if (defaultBranch) {
      electronicMediaOrderService
        .getNextOrderNumber(
          {
            companyId,
            branchId: defaultBranch,
            financialYearId,
          },
          { signal: controller.signal }
        )
        .then((num) => {
          if (active && num) {
            setForm((prev) => ({ ...prev, orderNumber: num }));
          }
        })
        .catch((err) => {
          if (!active || isAbortError(err)) return;
          addToast({
            type: 'warning',
            title: 'Order Number Unavailable',
            message:
              err?.message || 'Could not fetch next order number automatically. Click refresh to retry.',
          });
        });
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, companyId, financialYearId, defaultBranch, defaultDate, isEdit, reloadTick, addToast]);

  const branchClients = useMemo(
    () =>
      clients.filter((c) => {
        const isCurrent = c.id === form.clientId;
        if (c.status === 'Inactive' && !isCurrent) return false;
        const mode = c.permissionMode || 'All';
        return (
          mode === 'All' ||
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
        const mode = s.permissionMode || 'All';
        return (
          mode === 'All' ||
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
      try {
        const fetched = await electronicMediaOrderService.getNextOrderNumber({
          companyId,
          branchId: nextBranch,
          financialYearId,
        });
        if (fetched) nextNumber = fetched;
      } catch (err) {
        addToast({
          type: 'warning',
          title: 'Order Number Error',
          message: err?.message || 'Unable to generate next order number for selected branch.',
        });
      }
    }

    const nextClientAllowed = clients.some(
      (c) =>
        c.id === form.clientId &&
        ((c.permissionMode || 'All') === 'All' || (c.allowedBranches || []).includes(nextBranch))
    );
    const nextSupplierAllowed = suppliers.some(
      (s) =>
        s.id === form.supplierAccountId &&
        ((s.permissionMode || 'All') === 'All' || (s.allowedBranches || []).includes(nextBranch))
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
    if (depsError || (roDeps.linkedEntryIds || []).includes(row.id)) {
      addToast({
        type: 'error',
        title: 'Entry Protected',
        message: depsError
          ? 'Release dependencies could not be verified. Entry removal is locked until dependencies load.'
          : 'This telecast entry is referenced by an active Release Order.',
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
    } else if (!isDateWithinFinancialYear(form.orderDate, selectedFY || financialYearId)) {
      const fyLabel = selectedFY?.shortLabel || selectedFY?.yearRange || financialYearId;
      next.orderDate = `Date must fall within ${fyLabel}.`;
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
    if (saving || !canPersistOrder) return;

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
      createdBy: user?.username || user?.email || '',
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
        let nextNum = '';
        if (defaultBranch) {
          try {
            nextNum = await electronicMediaOrderService.getNextOrderNumber({
              companyId,
              branchId: defaultBranch,
              financialYearId,
            });
          } catch (err) {
            addToast({
              type: 'warning',
              title: 'Order Number Error',
              message: err?.message || 'Unable to fetch next order number. Click refresh.',
            });
          }
        }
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
        setHeaderErrors({});
        setEntryErrors({});
        setDirty(false);
        navigate('/billing/order-forms/electronic/create');
      } else {
        setDirty(false);
        navigate(`/billing/order-forms/electronic/${saved.id}`);
      }
    } catch (err) {
      const mappedFields = mapFieldErrors(err?.fieldErrors || err?.errors);
      if (Object.keys(mappedFields).length > 0) {
        setHeaderErrors((prev) => ({ ...prev, ...mappedFields }));
      }
      if (Number(err?.status) === 409) {
        addToast({
          type: 'error',
          title: 'Conflict Detected',
          message:
            err?.message ||
            'This order was modified or conflicts with an existing record. Reload and try again.',
        });
      } else {
        addToast({ type: 'error', title: 'Save Failed', message: err.message });
      }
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

  if (pageLoading) {
    return (
      <div className="screen-elec-form__state">
        Loading Electronic Media Order details...
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="screen-elec-form__state">
        <p>Electronic Media Order was not found in the active company.</p>
        <Button
          variant="outline"
          icon={ArrowLeft}
          onClick={() => navigate('/billing/order-forms/electronic')}
        >
          Back to Electronic Orders
        </Button>
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="screen-elec-form__state">
        <p>{pageError}</p>
        <div className="screen-elec-form__state-actions">
          <Button
            variant="outline"
            icon={RotateCw}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Retry
          </Button>
          <Button
            variant="outline"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/order-forms/electronic')}
          >
            Back to Electronic Orders
          </Button>
        </div>
      </div>
    );
  }

  const canEdit = form.status !== 'Cancelled' && canPersistOrder;

  return (
    <div className="screen-elec-form">
      {!canPersistOrder && (
        <div className="screen-elec-form__banner screen-elec-form__banner--danger">
          You do not have permission to {isEdit ? 'edit' : 'create'} Electronic Media Orders.
        </div>
      )}

      {masterError && (
        <div className="screen-elec-form__banner">
          Dropdown master data error: {masterError}
        </div>
      )}

      {depsError && (
        <div className="screen-elec-form__banner">
          {depsError}
        </div>
      )}

      <OrderBasicDetails
        mediaType="Electronic"
        form={form}
        errors={headerErrors}
        isEdit={isEdit}
        lockParties={roDeps.hasDependencies || !canEdit}
        clients={branchClients}
        suppliers={branchSuppliers}
        programmes={supplierProgrammes}
        executives={executives}
        onChangeField={handleFieldChange}
        onBranchChange={handleBranchChange}
        onSupplierChange={handleSupplierChange}
        onRegenerateNumber={async () => {
          if (!form.branchId) return;
          try {
            const nextNum = await electronicMediaOrderService.getNextOrderNumber({
              companyId,
              branchId: form.branchId,
              financialYearId,
            });
            if (nextNum) {
              setForm((p) => ({ ...p, orderNumber: nextNum }));
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Order Number Error',
              message: err?.message || 'Unable to refresh next order number.',
            });
          }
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
