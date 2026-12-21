import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CalendarClock,
  CheckCircle2,
  Edit2,
  Mail,
  MessageSquarePlus,
  PhoneCall,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  CollectionFollowUpForm,
  FollowUpActivityTimeline,
  Modal,
  PaymentReminderModal,
  RecoveryStatusBadge,
} from '../../../components';
import { collectionFollowUpService } from '../../../services/collectionFollowUpService';
import { recoveryService } from '../../../services/recoveryService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './CollectionFollowUpDetails.css';

export function CollectionFollowUpDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [followUp, setFollowUp] = useState(null);
  const [clients, setClients] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [rescheduleState, setRescheduleState] = useState({ open: false, date: '', time: '', notes: '' });
  const [noteState, setNoteState] = useState({ open: false, notes: '' });
  const [cancelState, setCancelState] = useState({ open: false, reason: '' });
  const [busy, setBusy] = useState(false);

  const requestKey = `${companyId}|${id}|${reloadTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId || !id) return undefined;
    let active = true;
    Promise.all([
      collectionFollowUpService.getCollectionFollowUpById(id, companyId),
      recoveryService.getReferenceLookups(companyId),
    ])
      .then(([res, ref]) => {
        if (!active) return;
        setFollowUp(res);
        setClients(ref.clients || []);
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [companyId, id, requestKey]);

  const runAction = async (fn, successTitle) => {
    setBusy(true);
    try {
      await fn();
      addToast({ type: 'success', title: successTitle, message: followUp?.id });
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Action Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  if (loading && !followUp) {
    return <div className="screen-rec-fudetails__state">Loading follow-up details...</div>;
  }

  if (!followUp) {
    return (
      <div className="screen-rec-fudetails__state">
        <p>Collection follow-up record was not found.</p>
        <Button variant="outline" onClick={() => navigate('/billing/recovery/follow-ups')}>
          Back to Collection Follow-ups
        </Button>
      </div>
    );
  }

  const isClosed = followUp.status === 'Completed' || followUp.status === 'Cancelled';

  return (
    <div className="screen-rec-fudetails">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Collection Follow-ups', to: '/billing/recovery/follow-ups' },
          { label: followUp.id },
        ]}
      />

      <header className="screen-rec-fudetails__header">
        <div>
          <div className="screen-rec-fudetails__title-row">
            <h1>Follow-up {followUp.id}</h1>
            <RecoveryStatusBadge
              status={followUp.status}
              isOverdue={followUp.displayState?.isOverdue}
              size="md"
            />
            <RecoveryStatusBadge status={followUp.priority} size="md" />
          </div>
          <p className="screen-rec-fudetails__meta">
            Client: <strong>{followUp.clientName}</strong> ({followUp.clientCode}) · Branch:{' '}
            <strong>{followUp.branchId}</strong>
          </p>
        </div>

        <div className="screen-rec-fudetails__acts">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/recovery/follow-ups')}
          >
            Back
          </Button>
          <Button variant="outline" size="sm" icon={Mail} onClick={() => setReminderOpen(true)}>
            Prepare Reminder
          </Button>
          {followUp.status !== 'Cancelled' ? (
            <Button variant="outline" size="sm" icon={Edit2} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
          ) : null}
          {!isClosed ? (
            <>
              <Button
                variant="outline"
                size="sm"
                icon={CalendarClock}
                onClick={() =>
                  setRescheduleState({
                    open: true,
                    date: followUp.followUpDate || getLocalTodayISO(),
                    time: followUp.followUpTime || '11:00',
                    notes: '',
                  })
                }
              >
                Reschedule
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={PhoneCall}
                loading={busy}
                onClick={() =>
                  runAction(
                    () =>
                      collectionFollowUpService.addFollowUpActivity(followUp.id, {
                        activityType: 'Client Contacted',
                        notes: 'Client contacted by recovery coordinator.',
                      }),
                    'Marked Contacted'
                  )
                }
              >
                Mark Contacted
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={CheckCircle2}
                loading={busy}
                onClick={() =>
                  runAction(
                    () => collectionFollowUpService.completeCollectionFollowUp(followUp.id),
                    'Follow-up Completed'
                  )
                }
              >
                Mark Completed
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={Ban}
                onClick={() => setCancelState({ open: true, reason: '' })}
              >
                Cancel
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <div className="screen-rec-fudetails__grid">
        <section className="screen-rec-fudetails__card">
          <h3>Client &amp; Balance Context</h3>
          <dl>
            <div>
              <dt>Client Name</dt>
              <dd>
                <button
                  type="button"
                  className="screen-rec-fudetails__link"
                  onClick={() => navigate(`/billing/recovery/clients/${followUp.clientId}`)}
                >
                  {followUp.clientName}
                </button>
              </dd>
            </div>
            <div>
              <dt>Contact Person / No.</dt>
              <dd>
                {[followUp.contactPersonSnapshot, followUp.contactNumberSnapshot]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </dd>
            </div>
            <div>
              <dt>Current Client Balance</dt>
              <dd className="tabular-nums">
                <strong>{formatCurrencyINR(followUp.clientCurrentOutstanding)}</strong>
              </dd>
            </div>
            <div>
              <dt>Assigned Employee</dt>
              <dd>{followUp.assignedUserName || followUp.assignedUserId}</dd>
            </div>
            <div>
              <dt>Follow-up Method</dt>
              <dd>{followUp.followUpMethod}</dd>
            </div>
          </dl>
        </section>

        <section className="screen-rec-fudetails__card">
          <h3>Schedule, Commitment &amp; Audit</h3>
          <dl>
            <div>
              <dt>Scheduled Date / Time</dt>
              <dd>
                {formatDateDDMMYYYY(followUp.followUpDate)} {followUp.followUpTime || ''}
              </dd>
            </div>
            <div>
              <dt>Promised Payment</dt>
              <dd className="tabular-nums">
                {followUp.promisedPaymentAmount > 0
                  ? `${formatCurrencyINR(followUp.promisedPaymentAmount)} (Expected ${
                      followUp.promisedPaymentDate
                        ? formatDateDDMMYYYY(followUp.promisedPaymentDate)
                        : '—'
                    })`
                  : 'None recorded'}
              </dd>
            </div>
            <div>
              <dt>Next Follow-up Date</dt>
              <dd>
                {followUp.nextFollowUpDate ? formatDateDDMMYYYY(followUp.nextFollowUpDate) : '—'}
              </dd>
            </div>
            <div>
              <dt>Discussion Notes</dt>
              <dd>{followUp.discussionNotes || '—'}</dd>
            </div>
            <div>
              <dt>Created / Updated</dt>
              <dd>
                {followUp.createdBy} ({formatDateDDMMYYYY(String(followUp.createdAt || '').slice(0, 10))})
                {followUp.completedAt
                  ? ` · Completed ${formatDateDDMMYYYY(String(followUp.completedAt).slice(0, 10))}`
                  : ''}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Linked Invoices */}
      <section className="screen-rec-fudetails__card">
        <h3>Linked Invoices ({followUp.linkedInvoices?.length || 0})</h3>
        {!followUp.linkedInvoices || followUp.linkedInvoices.length === 0 ? (
          <p className="screen-rec-fudetails__muted">
            General client-level follow-up (no individual invoices selected).
          </p>
        ) : (
          <div className="screen-rec-fudetails__table-wrap">
            <table className="screen-rec-fudetails__table">
              <thead>
                <tr>
                  <th>Invoice Number</th>
                  <th>Invoice Date</th>
                  <th>Due Date</th>
                  <th className="is-num">Invoice Amt</th>
                  <th className="is-num">Outstanding Amt</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {followUp.linkedInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <button
                        type="button"
                        className="screen-rec-fudetails__link is-mono"
                        onClick={() =>
                          navigate(
                            `/billing/client-bills/${
                              inv.mediaType === 'Electronic' ? 'electronic' : 'print'
                            }/${inv.id}`
                          )
                        }
                      >
                        {inv.billNumber}
                      </button>
                    </td>
                    <td>{formatDateDDMMYYYY(inv.billDate)}</td>
                    <td>{inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available'}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(inv.invoiceAmount)}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(inv.outstandingAmount)}</strong>
                    </td>
                    <td>
                      <RecoveryStatusBadge
                        status={inv.paymentStatus}
                        isOverdue={inv.isOverdue}
                        overdueDays={inv.overdueDays}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Activity Timeline */}
      <section className="screen-rec-fudetails__card">
        <div className="screen-rec-fudetails__tl-head">
          <h3>Activity Timeline</h3>
          <Button
            variant="outline"
            size="sm"
            icon={MessageSquarePlus}
            onClick={() => setNoteState({ open: true, notes: '' })}
          >
            Add Note
          </Button>
        </div>
        <FollowUpActivityTimeline activities={followUp.activities || []} />
      </section>

      <CollectionFollowUpForm
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        companyId={companyId}
        defaultBranchId={followUp.branchId}
        initialFollowUp={followUp}
        clients={clients}
        onSaved={() => {
          addToast({ type: 'success', title: 'Updated', message: followUp.id });
          setReloadTick((t) => t + 1);
        }}
      />

      <Modal
        isOpen={rescheduleState.open}
        onClose={() => setRescheduleState({ open: false, date: '', time: '', notes: '' })}
        title="Reschedule Follow-up"
        size="sm"
      >
        <div className="screen-rec-fudetails__mform">
          <label>
            <span>New Follow-up Date *</span>
            <input
              type="date"
              value={rescheduleState.date}
              onChange={(e) => setRescheduleState((p) => ({ ...p, date: e.target.value }))}
            />
          </label>
          <label>
            <span>New Time</span>
            <input
              type="time"
              value={rescheduleState.time}
              onChange={(e) => setRescheduleState((p) => ({ ...p, time: e.target.value }))}
            />
          </label>
          <label>
            <span>Reason / Notes</span>
            <textarea
              rows={3}
              value={rescheduleState.notes}
              onChange={(e) => setRescheduleState((p) => ({ ...p, notes: e.target.value }))}
            />
          </label>
          <div className="screen-rec-fudetails__macts">
            <Button
              variant="outline"
              onClick={() => setRescheduleState({ open: false, date: '', time: '', notes: '' })}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                await runAction(
                  () =>
                    collectionFollowUpService.rescheduleCollectionFollowUp(followUp.id, {
                      nextFollowUpDate: rescheduleState.date,
                      nextFollowUpTime: rescheduleState.time,
                      notes: rescheduleState.notes,
                    }),
                  'Follow-up Rescheduled'
                );
                setRescheduleState({ open: false, date: '', time: '', notes: '' });
              }}
            >
              Confirm
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={noteState.open}
        onClose={() => setNoteState({ open: false, notes: '' })}
        title="Add Discussion Note"
        size="sm"
      >
        <div className="screen-rec-fudetails__mform">
          <label>
            <span>Note *</span>
            <textarea
              rows={3}
              value={noteState.notes}
              onChange={(e) => setNoteState({ open: true, notes: e.target.value })}
            />
          </label>
          <div className="screen-rec-fudetails__macts">
            <Button variant="outline" onClick={() => setNoteState({ open: false, notes: '' })}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                await runAction(
                  () =>
                    collectionFollowUpService.addFollowUpActivity(followUp.id, {
                      activityType: 'Note Added',
                      notes: noteState.notes,
                    }),
                  'Note Added'
                );
                setNoteState({ open: false, notes: '' });
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={cancelState.open}
        onClose={() => setCancelState({ open: false, reason: '' })}
        title="Cancel Follow-up"
        size="sm"
      >
        <div className="screen-rec-fudetails__mform">
          <label>
            <span>Cancellation Reason *</span>
            <textarea
              rows={3}
              value={cancelState.reason}
              onChange={(e) => setCancelState({ open: true, reason: e.target.value })}
            />
          </label>
          <div className="screen-rec-fudetails__macts">
            <Button variant="outline" onClick={() => setCancelState({ open: false, reason: '' })}>
              Close
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                await runAction(
                  () =>
                    collectionFollowUpService.cancelCollectionFollowUp(
                      followUp.id,
                      cancelState.reason
                    ),
                  'Follow-up Cancelled'
                );
                setCancelState({ open: false, reason: '' });
              }}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>

      <PaymentReminderModal
        isOpen={reminderOpen}
        onClose={() => setReminderOpen(false)}
        companyId={companyId}
        company={selectedCompany}
        clientId={followUp.clientId}
        invoiceIds={followUp.invoiceIds || []}
        followUp={followUp}
        defaultTemplate={followUp.promisedPaymentAmount > 0 ? 'commitment' : 'overdue'}
      />
    </div>
  );
}

export default CollectionFollowUpDetails;
