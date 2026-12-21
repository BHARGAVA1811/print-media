import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AdvertisementEntriesTable,
  ConfirmDialog,
  OrderAttachmentUpload,
  OrderBasicDetails,
  OrderFinancialSummary,
  OrderFormActions,
  PrintPublicationEntry,
} from '../../../../components';
import { buildPrintDuplicateKey, validatePrintEntry, validatePrintOrder } from '../../../../services/printOrderService';
import { printMediaOrderService } from '../../../../services/printMediaOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { attachmentService } from '../../../../services/attachmentService';
import { masterService } from '../../../../services/masterService';
import {
  calculatePrintEntry,
  calculatePrintOrderTotals,
  getDefaultOrderDateForFY,
  isDateWithinFinancialYear,
} from '../../../../utils/orderCalculationUtils';
import { useCompany } from '../../../../hooks/useCompany';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import './PrintOrderForm.css';

function resolveDefaultBranch(activeBranch) {
  if (activeBranch && activeBranch !== 'ALL') return activeBranch;
  return '';
}

function createEmptyEntry(defaultDate) {
  return {
    publishDate: defaultDate,
    editionId: '',
    positionId: '',
    material: '',
    languageId: 'LNG-01',
    width: '',
    height: '',
    clientRate: '',
    extraPercentage: '0',
    designCharges: '0',
    publisherColumnCM: '',
    publisherRate: '',
  };
}

export function PrintOrderForm() {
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
    publicationId: '',
    executiveId: '',
    caption: '',
    scheme: '',
    request: '',
    status: 'Draft',
    rowVersion: '',
  });

  const [entries, setEntries] = useState([]);
  const [draftEntry, setDraftEntry] = useState(() => createEmptyEntry(defaultDate));
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [roDeps, setRoDeps] = useState({ hasDependencies: false, linkedEntryIds: [] });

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

  const [duplicateConfirmEntry, setDuplicateConfirmEntry] = useState(null);
  const [pendingSupplierSwitch, setPendingSupplierSwitch] = useState(null);
  const [pendingNav, setPendingNav] = useState('');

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
    ]).then(([cli, sup, pub, edt, pos, lng, exc]) => {
      if (!active) return;
      setClients(Array.isArray(cli) ? cli : []);
      setSuppliers(Array.isArray(sup) ? sup : []);
      setPublications(Array.isArray(pub) ? pub.filter((p) => isEdit || p.status !== 'Inactive') : []);
      setEditions(Array.isArray(edt) ? edt : []);
      setPositions(Array.isArray(pos) ? pos : []);
      setLanguages(Array.isArray(lng) ? lng : []);
      setExecutives(Array.isArray(exc) ? exc : []);
    });

    if (id) {
      Promise.all([
        printMediaOrderService.getById(id, companyId),
        printMediaOrderService.getReleaseDependencies(id),
      ]).then(async ([rec, deps]) => {
        if (!active || !rec) return;
        setForm({
          branchId: rec.branchId || defaultBranch,
          orderNumber: rec.orderNumber || '',
          orderDate: rec.orderDate || defaultDate,
          clientId: rec.clientId || '',
          supplierAccountId: rec.supplierAccountId || '',
          publicationId: rec.publicationId || '',
          executiveId: rec.executiveId || '',
          caption: rec.caption || '',
          scheme: rec.scheme || '',
          request: rec.request || '',
          status: rec.status || 'Draft',
          rowVersion: rec.rowVersion || '',
        });
        setEntries((rec.entries || []).map((e) => calculatePrintEntry(e)));
        setRoDeps(deps || { hasDependencies: false, linkedEntryIds: [] });
        if (rec.attachmentIds?.length) {
          const atts = await attachmentService.getAttachmentsByIds(rec.attachmentIds);
          if (active) setAttachments(atts);
        }
      });
    } else if (defaultBranch) {
      printMediaOrderService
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

  const filteredPublications = useMemo(
    () =>
      publications.filter(
        (p) =>
          p.supplierId === form.supplierAccountId &&
          (p.status === 'Active' || p.id === form.publicationId)
      ),
    [publications, form.supplierAccountId, form.publicationId]
  );

  const filteredEditions = useMemo(
    () =>
      editions.filter(
        (e) =>
          e.publicationId === form.publicationId &&
          (e.status === 'Active' || e.id === draftEntry.editionId)
      ),
    [editions, form.publicationId, draftEntry.editionId]
  );

  const filteredPositions = useMemo(
    () =>
      positions.filter(
        (p) =>
          p.publicationId === form.publicationId &&
          (p.status === 'Active' || p.id === draftEntry.positionId)
      ),
    [positions, form.publicationId, draftEntry.positionId]
  );

  const filteredLanguages = useMemo(
    () =>
      languages.filter((l) => l.status === 'Active' || l.id === draftEntry.languageId),
    [languages, draftEntry.languageId]
  );

  const totals = useMemo(() => calculatePrintOrderTotals(entries), [entries]);

  const resolveMasterName = (type, itemId) => {
    if (type === 'edition') return editions.find((e) => e.id === itemId)?.name || '—';
    if (type === 'position') return positions.find((p) => p.id === itemId)?.name || '—';
    if (type === 'language') return languages.find((l) => l.id === itemId)?.name || '—';
    return '—';
  };

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (headerErrors[key]) setHeaderErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleBranchChange = async (nextBranch) => {
    let nextNumber = form.orderNumber;
    if (!isEdit && nextBranch) {
      nextNumber = await printMediaOrderService.getNextOrderNumber({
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
      publicationId: nextSupplierAllowed ? prev.publicationId : '',
    }));
    setDirty(true);
  };

  const applySupplierSwitch = (nextSupplierId) => {
    setForm((prev) => ({
      ...prev,
      supplierAccountId: nextSupplierId,
      publicationId: '',
    }));
    setDraftEntry((prev) => ({ ...prev, editionId: '', positionId: '' }));
    if (entries.length > 0) {
      setEntries([]);
    }
    setEditingEntryId(null);
    setDirty(true);
  };

  const handleSupplierChange = (nextSupplierId) => {
    if (nextSupplierId === form.supplierAccountId) return;
    if (entries.length > 0 || form.publicationId) {
      setPendingSupplierSwitch({ type: 'supplier', value: nextSupplierId });
      return;
    }
    applySupplierSwitch(nextSupplierId);
  };

  const handlePublicationChange = (nextPubId) => {
    if (nextPubId === form.publicationId) return;
    if (entries.length > 0) {
      setPendingSupplierSwitch({ type: 'publication', value: nextPubId });
      return;
    }
    setForm((prev) => ({ ...prev, publicationId: nextPubId }));
    setDraftEntry((prev) => ({ ...prev, editionId: '', positionId: '' }));
    setDirty(true);
  };

  const handleEntryFieldChange = (key, value) => {
    setDraftEntry((prev) => ({ ...prev, [key]: value }));
    if (entryErrors[key]) setEntryErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const commitEntryToOrder = (calculated, allowDuplicate = false) => {
    const dupKey = buildPrintDuplicateKey(calculated);
    if (!allowDuplicate && !editingEntryId) {
      const hasDup = entries.some((e) => buildPrintDuplicateKey(e) === dupKey);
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
      addToast({ type: 'success', title: 'Entry Updated', message: 'Publication entry updated.' });
    } else {
      const newEntry = { ...calculated, id: masterService.generateId('OFE-P') };
      setEntries((prev) => [...prev, newEntry]);
      addToast({ type: 'success', title: 'Entry Added', message: 'Publication entry queued.' });
    }

    // Retain convenient repeated dimensions/rates/language; clear edition & position to prevent accidental dup
    setDraftEntry((prev) => ({
      ...prev,
      editionId: '',
      positionId: '',
    }));
    setEntryErrors({});
    setDirty(true);
  };

  const handleSubmitEntry = () => {
    const candidate = {
      ...draftEntry,
      publicationId: form.publicationId,
    };
    const nextErrs = {};
    if (!form.publicationId) nextErrs.editionId = 'Select a Publication in Section A first.';
    if (!candidate.publishDate) nextErrs.publishDate = 'Required.';
    if (!candidate.editionId) nextErrs.editionId = 'Required.';
    if (!candidate.positionId) nextErrs.positionId = 'Required.';
    if (!candidate.languageId) nextErrs.languageId = 'Required.';
    if (!(Number(candidate.width) > 0)) nextErrs.width = 'Must be > 0.';
    if (!(Number(candidate.height) > 0)) nextErrs.height = 'Must be > 0.';
    if (candidate.clientRate === '' || Number(candidate.clientRate) < 0) {
      nextErrs.clientRate = 'Required (≥ 0).';
    }
    setEntryErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    try {
      validatePrintEntry(candidate);
      const calculated = calculatePrintEntry(candidate);
      commitEntryToOrder(calculated, false);
    } catch (err) {
      addToast({ type: 'error', title: 'Invalid Publication Entry', message: err.message });
    }
  };

  const handleEditEntry = (row) => {
    setEditingEntryId(row.id);
    setDraftEntry({
      publishDate: row.publishDate || defaultDate,
      editionId: row.editionId || '',
      positionId: row.positionId || '',
      material: row.material || '',
      languageId: row.languageId || '',
      width: String(row.width ?? ''),
      height: String(row.height ?? ''),
      clientRate: String(row.clientRate ?? ''),
      extraPercentage: String(row.extraPercentage ?? '0'),
      designCharges: String(row.designCharges ?? '0'),
      publisherColumnCM: String(row.publisherColumnCM ?? '0'),
      publisherRate: String(row.publisherRate ?? '0'),
    });
    setEntryErrors({});
  };

  const handleDuplicateEntry = (row) => {
    const copy = calculatePrintEntry({
      ...row,
      id: masterService.generateId('OFE-P'),
    });
    setEntries((prev) => [...prev, copy]);
    setDirty(true);
    addToast({ type: 'info', title: 'Entry Duplicated', message: 'Adjust publish date or edition as needed.' });
  };

  const handleRemoveEntry = (row) => {
    if ((roDeps.linkedEntryIds || []).includes(row.id)) {
      addToast({
        type: 'error',
        title: 'Entry Protected',
        message: 'This entry is referenced by an active Release Order.',
      });
      return;
    }
    setEntries((prev) => prev.filter((e) => e.id !== row.id));
    if (editingEntryId === row.id) {
      setEditingEntryId(null);
      setDraftEntry(createEmptyEntry(defaultDate));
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
      if (!form.supplierAccountId) next.supplierAccountId = 'Publisher is required.';
      if (!form.publicationId) next.publicationId = 'Publication is required.';
      if (!form.executiveId) next.executiveId = 'Executive is required.';
    }
    setHeaderErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePersist = async (actionType) => {
    // actionType: 'draft' | 'confirm' | 'saveAndNew'
    const isDraftSave = actionType === 'draft';
    if (!validateHeader(!isDraftSave)) {
      addToast({
        type: 'error',
        title: 'Missing Required Fields',
        message: 'Review highlighted fields in Order Information.',
      });
      return;
    }

    const payload = {
      ...form,
      companyId,
      financialYearId,
      attachmentIds: attachments.map((a) => a.id),
      entries: entries.map((e) => calculatePrintEntry({ ...e, publicationId: form.publicationId })),
      createdBy: user?.username || 'admin',
    };

    if (!isDraftSave) {
      try {
        validatePrintOrder(payload);
      } catch (err) {
        addToast({ type: 'error', title: 'Validation Error', message: err.message });
        return;
      }
    }

    setSaving(true);
    try {
      const saved = isDraftSave
        ? await printMediaOrderService.saveDraft(payload, id || null)
        : await printMediaOrderService.confirmOrder(payload, id || null);

      addToast({
        type: 'success',
        title: isDraftSave ? 'Draft Saved' : 'Order Saved',
        message: `${saved.orderNumber} (${saved.status})`,
      });

      if (actionType === 'saveAndNew') {
        const nextNum = defaultBranch
          ? await printMediaOrderService.getNextOrderNumber({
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
          publicationId: '',
          executiveId: '',
          caption: '',
          scheme: '',
          request: '',
          status: 'Draft',
          rowVersion: '',
        });
        setEntries([]);
        setAttachments([]);
        setDraftEntry(createEmptyEntry(defaultDate));
        setDirty(false);
        navigate('/billing/order-forms/print/create');
      } else {
        setDirty(false);
        navigate(`/billing/order-forms/print/${saved.id}`);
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
    <div className="screen-print-form">
      <OrderBasicDetails
        mediaType="Print"
        form={form}
        errors={headerErrors}
        isEdit={isEdit}
        lockParties={roDeps.hasDependencies}
        clients={branchClients}
        suppliers={branchSuppliers}
        publications={filteredPublications}
        executives={executives}
        onChangeField={handleFieldChange}
        onBranchChange={handleBranchChange}
        onSupplierChange={handleSupplierChange}
        onPublicationChange={handlePublicationChange}
        onRegenerateNumber={async () => {
          if (!form.branchId) return;
          const nextNum = await printMediaOrderService.getNextOrderNumber({
            companyId,
            branchId: form.branchId,
            financialYearId,
          });
          setForm((p) => ({ ...p, orderNumber: nextNum }));
        }}
        onAddNewClient={() => attemptNav('/accounts/masters/accounts/new')}
        onAddNewSupplier={() => attemptNav('/accounts/masters/accounts/new')}
        onAddNewPublication={() => attemptNav('/billing/masters/publications/new')}
      />

      <OrderAttachmentUpload
        attachments={attachments}
        onAddAttachment={(att) => {
          setAttachments((prev) => [...prev, att]);
          setDirty(true);
        }}
        onRemoveAttachment={async (attId) => {
          await attachmentService.removeAttachment(attId);
          setAttachments((prev) => prev.filter((a) => a.id !== attId));
          setDirty(true);
        }}
        onError={(msg) => addToast({ type: 'error', title: 'Attachment Error', message: msg })}
        disabled={!canEdit}
      />

      {canEdit && (
        <PrintPublicationEntry
          draftEntry={draftEntry}
          errors={entryErrors}
          editingEntryId={editingEntryId}
          publicationId={form.publicationId}
          editions={filteredEditions}
          positions={filteredPositions}
          languages={filteredLanguages}
          onChangeField={handleEntryFieldChange}
          onCopyClientDimsToPublisher={(cols) => {
            setDraftEntry((prev) => ({ ...prev, publisherColumnCM: String(cols) }));
          }}
          onSubmitEntry={handleSubmitEntry}
          onCancelEdit={() => {
            setEditingEntryId(null);
            setDraftEntry(createEmptyEntry(defaultDate));
            setEntryErrors({});
          }}
          onAddNewEdition={() => attemptNav('/billing/masters/editions/new')}
          onAddNewPosition={() => attemptNav('/billing/masters/positions/new')}
        />
      )}

      <section className="screen-print-form__entries">
        <h3 className="screen-print-form__section-title">
          Queued Publication Entries ({entries.length})
        </h3>
        <AdvertisementEntriesTable
          mediaType="Print"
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

      <OrderFinancialSummary mediaType="Print" totals={totals} />

      <OrderFormActions
        isEdit={isEdit}
        saving={saving}
        canEdit={canEdit}
        onSaveDraft={() => handlePersist('draft')}
        onConfirmOrder={() => handlePersist('confirm')}
        onSaveAndNew={() => handlePersist('saveAndNew')}
        onGoToList={() => attemptNav('/billing/order-forms/print')}
        onCancel={() => attemptNav('/billing/order-forms/print')}
      />

      {/* Duplicate Entry Warning Dialog */}
      <ConfirmDialog
        isOpen={Boolean(duplicateConfirmEntry)}
        onClose={() => setDuplicateConfirmEntry(null)}
        onConfirm={() => {
          const item = duplicateConfirmEntry;
          setDuplicateConfirmEntry(null);
          if (item) commitEntryToOrder(item, true);
        }}
        title="Possible Duplicate Publication Entry"
        message="An entry with the same Publish Date, Edition, Position, Language, and Dimensions already exists in this order. Add duplicate entry anyway?"
        confirmLabel="Add Anyway"
        tone="warning"
      />

      {/* Discard Entries on Publisher / Publication Switch */}
      <ConfirmDialog
        isOpen={Boolean(pendingSupplierSwitch)}
        onClose={() => setPendingSupplierSwitch(null)}
        onConfirm={() => {
          const action = pendingSupplierSwitch;
          setPendingSupplierSwitch(null);
          if (!action) return;
          if (action.type === 'supplier') {
            applySupplierSwitch(action.value);
          } else {
            setForm((prev) => ({ ...prev, publicationId: action.value }));
            setDraftEntry((prev) => ({ ...prev, editionId: '', positionId: '' }));
            setEntries([]);
            setEditingEntryId(null);
            setDirty(true);
          }
        }}
        title="Change Publisher / Publication?"
        message="Changing Publisher or Publication will clear incompatible Edition/Position selections and queued entries. Continue?"
        confirmLabel="Clear & Switch"
        tone="warning"
      />

      {/* Unsaved Navigation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(pendingNav)}
        onClose={() => setPendingNav('')}
        onConfirm={() => {
          const target = pendingNav;
          setPendingNav('');
          navigate(target);
        }}
        title="Unsaved Changes"
        message="You have unsaved changes in this Print Media Order. Leave without saving?"
        confirmLabel="Discard"
        tone="warning"
      />
    </div>
  );
}

export default PrintOrderForm;
