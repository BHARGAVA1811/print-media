import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import SearchableDropdown from './SearchableDropdown';
import {
  FOLLOWUP_METHODS,
  FOLLOWUP_PRIORITIES,
  FOLLOWUP_STATUSES,
  collectionFollowUpService,
} from '../services/collectionFollowUpService';
import { clientOutstandingService } from '../services/clientOutstandingService';
import { useCompany } from '../hooks/useCompany';
import { getBranchOperationalKey } from '../models/branchModel';
import { formatCurrencyINR } from '../utils/formatters';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { getLocalTodayISO } from '../utils/recoveryCalculationUtils';
import './CollectionFollowUpForm.css';

export function CollectionFollowUpForm({
  isOpen,
  onClose,
  companyId,
  defaultBranchId = '',
  initialFollowUp = null,
  initialClientId = '',
  initialInvoiceIds = [],
  clients = [],
  onSaved,
}) {
  const { activeCompanyBranches } = useCompany();
  const fallbackBranchKey = activeCompanyBranches[0]
    ? getBranchOperationalKey(activeCompanyBranches[0])
    : '';
  const resolvedDefault =
    defaultBranchId && defaultBranchId !== 'ALL' ? defaultBranchId : fallbackBranchKey;
  const isEdit = Boolean(initialFollowUp?.id);

  const [form, setForm] = useState({
    clientId: '',
    branchId: resolvedDefault,
    contactPersonSnapshot: '',
    contactNumberSnapshot: '',
    invoiceIds: [],
    followUpDate: getLocalTodayISO(),
    followUpTime: '11:00',
    followUpMethod: 'Phone Call',
    assignedUserId: '',
    priority: 'Medium',
    status: 'Scheduled',
    discussionNotes: '',
    promisedPaymentAmount: '',
    promisedPaymentDate: '',
    nextFollowUpDate: '',
    remarks: '',
  });

  const [executors, setExecutors] = useState([]);
  const [clientInvoices, setClientInvoices] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !companyId) return undefined;
    let active = true;
    collectionFollowUpService.getAuthorizedExecutors(companyId).then((list) => {
      if (!active) return;
      setExecutors(list);
      setForm({
        clientId: initialFollowUp?.clientId || initialClientId || '',
        branchId:
          initialFollowUp?.branchId ||
          (defaultBranchId && defaultBranchId !== 'ALL' ? defaultBranchId : fallbackBranchKey),
        contactPersonSnapshot: initialFollowUp?.contactPersonSnapshot || '',
        contactNumberSnapshot: initialFollowUp?.contactNumberSnapshot || '',
        invoiceIds: initialFollowUp?.invoiceIds || initialInvoiceIds || [],
        followUpDate: initialFollowUp?.followUpDate || getLocalTodayISO(),
        followUpTime: initialFollowUp?.followUpTime || '11:00',
        followUpMethod: initialFollowUp?.followUpMethod || 'Phone Call',
        assignedUserId: initialFollowUp?.assignedUserId || list[0]?.id || '',
        priority: initialFollowUp?.priority || 'Medium',
        status: initialFollowUp?.status || 'Scheduled',
        discussionNotes: initialFollowUp?.discussionNotes || '',
        promisedPaymentAmount:
          initialFollowUp?.promisedPaymentAmount > 0
            ? String(initialFollowUp.promisedPaymentAmount)
            : '',
        promisedPaymentDate: initialFollowUp?.promisedPaymentDate || '',
        nextFollowUpDate: initialFollowUp?.nextFollowUpDate || '',
        remarks: initialFollowUp?.remarks || '',
      });
      setErrorMsg('');
    });
    return () => {
      active = false;
    };
  }, [
    isOpen,
    companyId,
    defaultBranchId,
    fallbackBranchKey,
    initialFollowUp,
    initialClientId,
    initialInvoiceIds,
  ]);

  useEffect(() => {
    if (!isOpen || !companyId || !form.clientId) return undefined;
    let active = true;
    clientOutstandingService
      .getOutstandingInvoices({
        companyId,
        clientId: form.clientId,
        branchId: 'ALL',
        includeSettled: false,
      })
      .then((invs) => {
        if (!active) return;
        setClientInvoices(invs);
      });
    return () => {
      active = false;
    };
  }, [isOpen, companyId, form.clientId]);

  const handleClientChange = (clientId) => {
    const matched = clients.find((c) => c.id === clientId);
    setClientInvoices([]);
    setForm((prev) => ({
      ...prev,
      clientId,
      branchId: matched?.branchId || prev.branchId,
      contactPersonSnapshot: matched?.personName || '',
      contactNumberSnapshot: matched?.mobile || matched?.phone || '',
      invoiceIds: [],
    }));
  };

  const toggleInvoice = (invId) => {
    setForm((prev) => {
      const exists = prev.invoiceIds.includes(invId);
      return {
        ...prev,
        invoiceIds: exists
          ? prev.invoiceIds.filter((id) => id !== invId)
          : [...prev.invoiceIds, invId],
      };
    });
  };

  const clientCurrentOutstanding = useMemo(
    () => clientInvoices.reduce((s, inv) => s + Number(inv.outstandingAmount || 0), 0),
    [clientInvoices]
  );

  const selectedInvoiceOutstanding = useMemo(() => {
    if (form.invoiceIds.length === 0) return clientCurrentOutstanding;
    return clientInvoices
      .filter((i) => form.invoiceIds.includes(i.id))
      .reduce((s, i) => s + Number(i.outstandingAmount || 0), 0);
  }, [clientInvoices, form.invoiceIds, clientCurrentOutstanding]);

  const promisedNum = Number(form.promisedPaymentAmount || 0);
  const promiseExceedsBalance =
    promisedNum > 0 && selectedInvoiceOutstanding > 0 && promisedNum > selectedInvoiceOutstanding + 0.01;

  const submitSave = async (statusOverride = null) => {
    setErrorMsg('');
    if (!form.clientId) {
      setErrorMsg('Please select a Client.');
      return;
    }
    if (!form.followUpDate) {
      setErrorMsg('Please select a Follow-up Date.');
      return;
    }
    if (!form.assignedUserId) {
      setErrorMsg('Please assign an Employee / User.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        companyId,
        status: statusOverride || form.status,
        promisedPaymentAmount: promisedNum || 0,
      };
      const saved = isEdit
        ? await collectionFollowUpService.updateCollectionFollowUp(initialFollowUp.id, payload)
        : await collectionFollowUpService.createCollectionFollowUp(payload);
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      setErrorMsg(err.message || 'Unable to save follow-up.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Collection Follow-up (${initialFollowUp.id})` : 'Add Collection Follow-up'}
      subtitle="Track client payment follow-ups and commitments (never alters accounting or cash receipts)"
      size="lg"
    >
      <div className="ui-rec-fu-form">
        {errorMsg ? (
          <div className="ui-rec-fu-form__error" role="alert">
            <AlertTriangle size={15} />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <div className="ui-rec-fu-form__grid">
          <div className="ui-rec-fu-form__field">
            <SearchableDropdown
              label="Client *"
              options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
              value={form.clientId}
              onChange={handleClientChange}
              placeholder="Select client..."
              disabled={isEdit}
            />
          </div>

          <label className="ui-rec-fu-form__field">
            <span>Branch *</span>
            <select
              value={form.branchId || ''}
              onChange={(e) => setForm((p) => ({ ...p, branchId: e.target.value }))}
              disabled={activeCompanyBranches.length === 0}
            >
              {activeCompanyBranches.length === 0 ? (
                <option value="">-- No Active Branch --</option>
              ) : (
                activeCompanyBranches.map((b) => {
                  const val = getBranchOperationalKey(b);
                  return (
                    <option key={b.id} value={val}>
                      {b.name} ({b.code})
                    </option>
                  );
                })
              )}
            </select>
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Contact Person</span>
            <input
              type="text"
              value={form.contactPersonSnapshot}
              onChange={(e) => setForm((p) => ({ ...p, contactPersonSnapshot: e.target.value }))}
              placeholder="Client contact person"
            />
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Contact Number</span>
            <input
              type="text"
              value={form.contactNumberSnapshot}
              onChange={(e) => setForm((p) => ({ ...p, contactNumberSnapshot: e.target.value }))}
              placeholder="Phone / Mobile"
            />
          </label>

          <div className="ui-rec-fu-form__field">
            <span>Current Client Outstanding (Read-Only)</span>
            <input
              type="text"
              readOnly
              value={formatCurrencyINR(clientCurrentOutstanding)}
              className="is-readonly tabular-nums"
            />
          </div>

          <label className="ui-rec-fu-form__field">
            <span>Assigned Employee *</span>
            <select
              value={form.assignedUserId}
              onChange={(e) => setForm((p) => ({ ...p, assignedUserId: e.target.value }))}
            >
              <option value="">Select Employee...</option>
              {executors.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.role})
                </option>
              ))}
            </select>
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Follow-up Date *</span>
            <input
              type="date"
              value={form.followUpDate}
              onChange={(e) => setForm((p) => ({ ...p, followUpDate: e.target.value }))}
            />
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Follow-up Time</span>
            <input
              type="time"
              value={form.followUpTime}
              onChange={(e) => setForm((p) => ({ ...p, followUpTime: e.target.value }))}
            />
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Follow-up Method *</span>
            <select
              value={form.followUpMethod}
              onChange={(e) => setForm((p) => ({ ...p, followUpMethod: e.target.value }))}
            >
              {FOLLOWUP_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Priority</span>
            <select
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
            >
              {FOLLOWUP_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Follow-up Status</span>
            <select
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            >
              {FOLLOWUP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Next Follow-up Date</span>
            <input
              type="date"
              value={form.nextFollowUpDate}
              onChange={(e) => setForm((p) => ({ ...p, nextFollowUpDate: e.target.value }))}
            />
          </label>
        </div>

        {/* Linked Invoices Multi-select restricted to selected client */}
        {form.clientId ? (
          <div className="ui-rec-fu-form__invoices">
            <div className="ui-rec-fu-form__inv-head">
              <strong>Related Outstanding Invoices ({clientInvoices.length} available)</strong>
              <span>
                Selected balance: <strong className="tabular-nums">{formatCurrencyINR(selectedInvoiceOutstanding)}</strong>
              </span>
            </div>
            {clientInvoices.length === 0 ? (
              <p className="ui-rec-fu-form__muted">No open unpaid invoices found for this client.</p>
            ) : (
              <div className="ui-rec-fu-form__inv-list">
                {clientInvoices.map((inv) => {
                  const checked = form.invoiceIds.includes(inv.id);
                  return (
                    <label key={inv.id} className={`ui-rec-fu-form__inv-chip ${checked ? 'is-checked' : ''}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleInvoice(inv.id)}
                      />
                      <span>
                        <strong>{inv.billNumber}</strong> · Due:{' '}
                        {inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'N/A'} ·{' '}
                        <span className="tabular-nums">{formatCurrencyINR(inv.outstandingAmount)}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        <div className="ui-rec-fu-form__grid">
          <label className="ui-rec-fu-form__field">
            <span>Promised Payment Amount (₹)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.promisedPaymentAmount}
              onChange={(e) => setForm((p) => ({ ...p, promisedPaymentAmount: e.target.value }))}
              placeholder="0.00"
            />
          </label>

          <label className="ui-rec-fu-form__field">
            <span>Promised Payment Date</span>
            <input
              type="date"
              value={form.promisedPaymentDate}
              onChange={(e) => setForm((p) => ({ ...p, promisedPaymentDate: e.target.value }))}
            />
          </label>
        </div>

        {promiseExceedsBalance ? (
          <div className="ui-rec-fu-form__warn">
            <AlertTriangle size={15} />
            <span>
              Promised amount ({formatCurrencyINR(promisedNum)}) exceeds selected outstanding balance (
              {formatCurrencyINR(selectedInvoiceOutstanding)}). Promises remain informational and do not alter ledger balances.
            </span>
          </div>
        ) : null}

        <label className="ui-rec-fu-form__field">
          <span>Discussion Notes</span>
          <textarea
            rows={2}
            value={form.discussionNotes}
            onChange={(e) => setForm((p) => ({ ...p, discussionNotes: e.target.value }))}
            placeholder="Record client conversation summary, payment commitment, or dispute details..."
          />
        </label>

        <label className="ui-rec-fu-form__field">
          <span>Internal Remarks</span>
          <input
            type="text"
            value={form.remarks}
            onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
            placeholder="Internal notes for recovery & accounts team..."
          />
        </label>

        <div className="ui-rec-fu-form__footer">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          {isEdit && form.status !== 'Completed' ? (
            <Button
              variant="outline"
              onClick={() => submitSave('Completed')}
              disabled={saving}
            >
              Mark Completed
            </Button>
          ) : null}
          <Button
            variant="primary"
            icon={Save}
            loading={saving}
            onClick={() => submitSave(null)}
          >
            {isEdit ? 'Update Follow-up' : 'Save Follow-up'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default CollectionFollowUpForm;
