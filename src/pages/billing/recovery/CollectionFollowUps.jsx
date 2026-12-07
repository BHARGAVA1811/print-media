import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  IndianRupee,
  Mail,
  MessageSquarePlus,
  MoreVertical,
  PhoneCall,
  Plus,
  Search,
  Table2,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  CollectionFollowUpForm,
  EmptyState,
  Modal,
  Pagination,
  PaymentReminderModal,
  RecoveryFilters,
  RecoveryStatusBadge,
  RecoverySummaryCards,
  SearchableDropdown,
} from '../../../components';
import {
  FOLLOWUP_PRIORITIES,
  FOLLOWUP_STATUSES,
  collectionFollowUpService,
} from '../../../services/collectionFollowUpService';
import { recoveryService } from '../../../services/recoveryService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { usePagination } from '../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './CollectionFollowUps.css';

export function CollectionFollowUps() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchId = branchOverride ?? (activeBranch || 'ALL');
  const [clientId, setClientId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'schedule'

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    dueToday: 0,
    overdue: 0,
    upcoming: 0,
    completed: 0,
    promisedPaymentAmount: 0,
  });
  const [lookups, setLookups] = useState({ clients: [] });
  const [executors, setExecutors] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [formModal, setFormModal] = useState({ open: false, followUp: null });
  const [rescheduleModal, setRescheduleModal] = useState({ open: false, row: null, nextDate: '', nextTime: '', notes: '' });
  const [noteModal, setNoteModal] = useState({ open: false, row: null, notes: '' });
  const [cancelModal, setCancelModal] = useState({ open: false, row: null, reason: '' });
  const [reminderModal, setReminderModal] = useState({ open: false, row: null });
  const [busy, setBusy] = useState(false);

  const requestKey = `${companyId}|${branchId}|${financialYearId}|${clientId}|${assignedUserId}|${status}|${priority}|${dateFrom}|${dateTo}|${search}|${reloadTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      collectionFollowUpService.getCollectionFollowUps({
        companyId,
        branchId,
        financialYearId,
        clientId,
        assignedUserId,
        status,
        priority,
        dateFrom,
        dateTo,
        search,
      }),
      recoveryService.getReferenceLookups(companyId),
      collectionFollowUpService.getAuthorizedExecutors(companyId),
    ])
      .then(([res, ref, execs]) => {
        if (!active) return;
        setRows(res.rows || []);
        setSummary(res.summary || {});
        setLookups(ref);
        setExecutors(execs);
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchId,
    financialYearId,
    clientId,
    assignedUserId,
    status,
    priority,
    dateFrom,
    dateTo,
    search,
    requestKey,
  ]);

  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const {
    currentPage,
    pageSize,
    totalItems,
    pagedItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(rows, 20);

  const groupedByDate = useMemo(() => {
    const groups = new Map();
    for (const row of rows) {
      const key = row.followUpDate || 'Unscheduled';
      const arr = groups.get(key) || [];
      arr.push(row);
      groups.set(key, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const handleReset = () => {
    setBranchOverride(null);
    setClientId('');
    setAssignedUserId('');
    setStatus('all');
    setPriority('all');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setReloadTick((t) => t + 1);
  };

  const handleQuickAction = async (fn, title) => {
    setBusy(true);
    try {
      await fn();
      addToast({ type: 'success', title, message: 'Follow-up timeline updated.' });
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Action Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    { id: 'today', label: 'Due Today', value: summary.dueToday || 0, icon: CalendarClock, tone: 'info', caption: 'Scheduled for today' },
    { id: 'over', label: 'Overdue Follow-ups', value: summary.overdue || 0, icon: AlertTriangle, tone: (summary.overdue || 0) > 0 ? 'danger' : 'success', caption: 'Past scheduled date' },
    { id: 'up', label: 'Upcoming Follow-ups', value: summary.upcoming || 0, icon: Clock, tone: 'warning', caption: 'Future scheduled calls' },
    { id: 'comp', label: 'Completed Follow-ups', value: summary.completed || 0, icon: CheckCircle2, tone: 'success', caption: 'Preserved activity history' },
    {
      id: 'prom',
      label: 'Promised Payment Amt',
      value: summary.promisedPaymentAmount || 0,
      isCurrency: true,
      icon: IndianRupee,
      tone: 'neutral',
      caption: 'Active commitments (informational only)',
    },
  ];

  return (
    <div className="screen-rec-fus">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Collection Follow-ups' },
        ]}
      />

      <header className="screen-rec-fus__header">
        <div>
          <h1>Collection Follow-ups</h1>
          <p>
            Manage client calls, reminders, payment commitments, and reschedules without altering receivable or receipt balances.
          </p>
        </div>

        <div className="screen-rec-fus__acts">
          <div className="screen-rec-fus__view-toggle" role="group" aria-label="View Mode">
            <button
              type="button"
              className={viewMode === 'table' ? 'is-active' : ''}
              onClick={() => setViewMode('table')}
            >
              <Table2 size={14} /> Table
            </button>
            <button
              type="button"
              className={viewMode === 'schedule' ? 'is-active' : ''}
              onClick={() => setViewMode('schedule')}
            >
              <Calendar size={14} /> Schedule View
            </button>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => setFormModal({ open: true, followUp: null })}
          >
            Add Follow-up
          </Button>
        </div>
      </header>

      <RecoverySummaryCards cards={cards} columns={5} />

      <RecoveryFilters
        onReset={handleReset}
        primaryControls={
          <>
            <label className="ui-rec-filters__ctrl">
              <span>Search</span>
              <div className="screen-rec-fus__search">
                <Search size={14} />
                <input
                  type="text"
                  placeholder="ID, Client, Contact, Notes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Branch</span>
              <select value={branchId} onChange={(e) => setBranchOverride(e.target.value)}>
                <option value="ALL">All Authorized Branches</option>
                {MOCK_BRANCHES.map((b) => (
                  <option key={b.code} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="Due Today">Due Today</option>
                <option value="Overdue">Overdue</option>
                <option value="Upcoming">Upcoming</option>
                {FOLLOWUP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Priority</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="all">All Priorities</option>
                {FOLLOWUP_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
        advancedControls={
          <>
            <div className="ui-rec-filters__ctrl">
              <SearchableDropdown
                label="Client"
                options={lookups.clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                value={clientId}
                onChange={setClientId}
                placeholder="All Clients..."
              />
            </div>

            <label className="ui-rec-filters__ctrl">
              <span>Assigned Employee</span>
              <select value={assignedUserId} onChange={(e) => setAssignedUserId(e.target.value)}>
                <option value="">All Employees</option>
                {executors.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Follow-up Date From</span>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Follow-up Date To</span>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </label>
          </>
        }
      />

      {loading ? (
        <div className="screen-rec-fus__state">Loading collection follow-ups...</div>
      ) : rows.length === 0 ? (
        <div className="screen-rec-fus__empty">
          <EmptyState
            icon={CalendarClock}
            title="No Collection Follow-ups Found"
            description="Adjust filters or create a new follow-up to manage client collections."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => setFormModal({ open: true, followUp: null })}
              >
                Add Follow-up
              </Button>
            }
          />
        </div>
      ) : viewMode === 'schedule' ? (
        <div className="screen-rec-fus__schedule">
          {groupedByDate.map(([dateKey, items]) => (
            <section key={dateKey} className="screen-rec-fus__day-group">
              <header>
                <strong>{formatDateDDMMYYYY(dateKey)}</strong>
                <span>{items.length} follow-up(s)</span>
              </header>
              <div className="screen-rec-fus__day-cards">
                {items.map((fu) => (
                  <article key={fu.id} className="screen-rec-fus__day-card">
                    <div className="screen-rec-fus__day-top">
                      <button
                        type="button"
                        className="screen-rec-fus__link"
                        onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                      >
                        {fu.clientName}
                      </button>
                      <RecoveryStatusBadge
                        status={fu.status}
                        isOverdue={fu.displayState?.isOverdue}
                      />
                    </div>
                    <div className="screen-rec-fus__day-meta">
                      {fu.followUpTime || '—'} · {fu.followUpMethod} · {fu.assignedUserName} ·{' '}
                      <strong>{formatCurrencyINR(fu.clientCurrentOutstanding)}</strong>
                    </div>
                    {fu.discussionNotes ? (
                      <p className="screen-rec-fus__day-notes">{fu.discussionNotes}</p>
                    ) : null}
                    <div className="screen-rec-fus__day-acts">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                      >
                        Open
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReminderModal({ open: true, row: fu })}
                      >
                        Reminder
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="screen-rec-fus__card">
          <div className="screen-rec-fus__table-wrap">
            <table className="screen-rec-fus__table">
              <thead>
                <tr>
                  <th>Follow-up ID</th>
                  <th>Client Name</th>
                  <th>Branch</th>
                  <th>Contact Person</th>
                  <th className="is-num">Client Outstanding</th>
                  <th>Date &amp; Time</th>
                  <th>Method</th>
                  <th>Assigned To</th>
                  <th>Priority</th>
                  <th className="is-num">Promised Amt</th>
                  <th>Promised Date</th>
                  <th>Status</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((fu) => (
                  <tr key={fu.id}>
                    <td>
                      <button
                        type="button"
                        className="screen-rec-fus__link is-mono"
                        onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                      >
                        {fu.id}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="screen-rec-fus__link"
                        onClick={() => navigate(`/billing/recovery/clients/${fu.clientId}`)}
                      >
                        {fu.clientName}
                      </button>
                    </td>
                    <td>{fu.branchId}</td>
                    <td>
                      {fu.contactPersonSnapshot || '—'}
                      {fu.contactNumberSnapshot ? (
                        <div className="screen-rec-fus__sub">{fu.contactNumberSnapshot}</div>
                      ) : null}
                    </td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(fu.clientCurrentOutstanding)}</strong>
                    </td>
                    <td>
                      {formatDateDDMMYYYY(fu.followUpDate)}
                      {fu.followUpTime ? (
                        <div className="screen-rec-fus__sub">{fu.followUpTime}</div>
                      ) : null}
                    </td>
                    <td>{fu.followUpMethod}</td>
                    <td>{fu.assignedUserName}</td>
                    <td>
                      <RecoveryStatusBadge status={fu.priority} />
                    </td>
                    <td className="is-num tabular-nums">
                      {fu.promisedPaymentAmount > 0 ? formatCurrencyINR(fu.promisedPaymentAmount) : '—'}
                    </td>
                    <td>
                      {fu.promisedPaymentDate ? formatDateDDMMYYYY(fu.promisedPaymentDate) : '—'}
                    </td>
                    <td>
                      <RecoveryStatusBadge
                        status={fu.status}
                        isOverdue={fu.displayState?.isOverdue}
                      />
                    </td>
                    <td className="is-actions">
                      <div className="screen-rec-fus__row-acts">
                        <button
                          type="button"
                          className="screen-rec-fus__ibtn"
                          title="View Follow-up"
                          onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                        >
                          <Eye size={14} />
                        </button>
                        <div
                          className="screen-rec-fus__menu-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="screen-rec-fus__ibtn"
                            aria-label="Follow-up actions"
                            onClick={() =>
                              setOpenMenuId((cur) => (cur === fu.id ? null : fu.id))
                            }
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openMenuId === fu.id ? (
                            <div className="screen-rec-fus__menu">
                              <button
                                type="button"
                                onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                              >
                                <Eye size={13} /> View Follow-up Details
                              </button>
                              {fu.status !== 'Cancelled' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setFormModal({ open: true, followUp: fu });
                                  }}
                                >
                                  <Edit2 size={13} /> Edit Follow-up
                                </button>
                              ) : null}
                              {fu.status !== 'Completed' && fu.status !== 'Cancelled' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setRescheduleModal({
                                        open: true,
                                        row: fu,
                                        nextDate: fu.followUpDate || getLocalTodayISO(),
                                        nextTime: fu.followUpTime || '11:00',
                                        notes: '',
                                      });
                                    }}
                                  >
                                    <CalendarClock size={13} /> Reschedule
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      handleQuickAction(
                                        () =>
                                          collectionFollowUpService.addFollowUpActivity(fu.id, {
                                            activityType: 'Client Contacted',
                                            notes: 'Client contacted by recovery desk.',
                                          }),
                                        'Marked Contacted'
                                      );
                                    }}
                                  >
                                    <PhoneCall size={13} /> Mark Contacted
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      handleQuickAction(
                                        () =>
                                          collectionFollowUpService.completeCollectionFollowUp(fu.id),
                                        'Follow-up Completed'
                                      );
                                    }}
                                  >
                                    <CheckCircle2 size={13} /> Mark Completed
                                  </button>
                                </>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setNoteModal({ open: true, row: fu, notes: '' });
                                }}
                              >
                                <MessageSquarePlus size={13} /> Add Discussion Note
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setReminderModal({ open: true, row: fu });
                                }}
                              >
                                <Mail size={13} /> Prepare Reminder
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(`/billing/recovery/clients/${fu.clientId}`)
                                }
                              >
                                View Client Outstanding
                              </button>
                              {fu.status !== 'Completed' && fu.status !== 'Cancelled' ? (
                                <button
                                  type="button"
                                  className="is-danger"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setCancelModal({ open: true, row: fu, reason: '' });
                                  }}
                                >
                                  <Ban size={13} /> Cancel Follow-up
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="screen-rec-fus__pager">
            <Pagination
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </section>
      )}

      {/* Add / Edit Follow-up Modal */}
      <CollectionFollowUpForm
        isOpen={formModal.open}
        onClose={() => setFormModal({ open: false, followUp: null })}
        companyId={companyId}
        defaultBranchId={branchId}
        initialFollowUp={formModal.followUp}
        clients={lookups.clients || []}
        onSaved={() => {
          addToast({
            type: 'success',
            title: formModal.followUp ? 'Follow-up Updated' : 'Follow-up Saved',
            message: 'Collection follow-up persisted cleanly.',
          });
          setReloadTick((t) => t + 1);
        }}
      />

      {/* Reschedule Modal */}
      <Modal
        isOpen={rescheduleModal.open}
        onClose={() => setRescheduleModal({ open: false, row: null, nextDate: '', nextTime: '', notes: '' })}
        title={`Reschedule Follow-up (${rescheduleModal.row?.id || ''})`}
        subtitle="Previous scheduled date is preserved in the follow-up timeline."
        size="sm"
      >
        <div className="screen-rec-fus__modal-form">
          <label>
            <span>New Follow-up Date *</span>
            <input
              type="date"
              value={rescheduleModal.nextDate}
              onChange={(e) => setRescheduleModal((p) => ({ ...p, nextDate: e.target.value }))}
            />
          </label>
          <label>
            <span>New Time</span>
            <input
              type="time"
              value={rescheduleModal.nextTime}
              onChange={(e) => setRescheduleModal((p) => ({ ...p, nextTime: e.target.value }))}
            />
          </label>
          <label>
            <span>Reschedule Reason / Notes</span>
            <textarea
              rows={3}
              value={rescheduleModal.notes}
              onChange={(e) => setRescheduleModal((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Reason for rescheduling..."
            />
          </label>
          <div className="screen-rec-fus__modal-acts">
            <Button
              variant="outline"
              onClick={() =>
                setRescheduleModal({ open: false, row: null, nextDate: '', nextTime: '', notes: '' })
              }
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                await handleQuickAction(
                  () =>
                    collectionFollowUpService.rescheduleCollectionFollowUp(
                      rescheduleModal.row.id,
                      {
                        nextFollowUpDate: rescheduleModal.nextDate,
                        nextFollowUpTime: rescheduleModal.nextTime,
                        notes: rescheduleModal.notes,
                      }
                    ),
                  'Follow-up Rescheduled'
                );
                setRescheduleModal({ open: false, row: null, nextDate: '', nextTime: '', notes: '' });
              }}
            >
              Confirm Reschedule
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Note Modal */}
      <Modal
        isOpen={noteModal.open}
        onClose={() => setNoteModal({ open: false, row: null, notes: '' })}
        title={`Add Discussion Note (${noteModal.row?.id || ''})`}
        size="sm"
      >
        <div className="screen-rec-fus__modal-form">
          <label>
            <span>Discussion Note *</span>
            <textarea
              rows={3}
              value={noteModal.notes}
              onChange={(e) => setNoteModal((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Enter call outcome or customer feedback..."
            />
          </label>
          <div className="screen-rec-fus__modal-acts">
            <Button variant="outline" onClick={() => setNoteModal({ open: false, row: null, notes: '' })}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                await handleQuickAction(
                  () =>
                    collectionFollowUpService.addFollowUpActivity(noteModal.row.id, {
                      activityType: 'Note Added',
                      notes: noteModal.notes,
                    }),
                  'Discussion Note Added'
                );
                setNoteModal({ open: false, row: null, notes: '' });
              }}
            >
              Save Note
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cancel Follow-up Modal */}
      <Modal
        isOpen={cancelModal.open}
        onClose={() => setCancelModal({ open: false, row: null, reason: '' })}
        title={`Cancel Follow-up (${cancelModal.row?.id || ''})`}
        size="sm"
      >
        <div className="screen-rec-fus__modal-form">
          <label>
            <span>Cancellation Reason *</span>
            <textarea
              rows={3}
              value={cancelModal.reason}
              onChange={(e) => setCancelModal((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Explain why this scheduled follow-up is cancelled..."
            />
          </label>
          <div className="screen-rec-fus__modal-acts">
            <Button variant="outline" onClick={() => setCancelModal({ open: false, row: null, reason: '' })}>
              Keep Active
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                await handleQuickAction(
                  () =>
                    collectionFollowUpService.cancelCollectionFollowUp(
                      cancelModal.row.id,
                      cancelModal.reason
                    ),
                  'Follow-up Cancelled'
                );
                setCancelModal({ open: false, row: null, reason: '' });
              }}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>

      <PaymentReminderModal
        isOpen={reminderModal.open}
        onClose={() => setReminderModal({ open: false, row: null })}
        companyId={companyId}
        company={selectedCompany}
        clientId={reminderModal.row?.clientId || ''}
        invoiceIds={reminderModal.row?.invoiceIds || []}
        followUp={reminderModal.row}
        defaultTemplate={
          reminderModal.row?.promisedPaymentAmount > 0 ? 'commitment' : 'overdue'
        }
      />
    </div>
  );
}

export default CollectionFollowUps;
