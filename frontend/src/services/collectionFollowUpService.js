import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { buildScopedRecoveryContext } from './recoveryService';
import { branchService } from './branchService';
import { getBranchOperationalKey } from '../models/branchModel';
import {
  deriveFollowUpDisplayState,
  getLocalTodayISO,
} from '../utils/recoveryCalculationUtils';
import { roundCurrency, toPaise, fromPaise } from '../utils/clientBillCalculationUtils';

const FOLLOWUPS_COL = 'collectionFollowUps';
const ACTIVITIES_COL = 'followUpActivities';

export const FOLLOWUP_METHODS = ['Phone Call', 'Email', 'WhatsApp', 'In-person Meeting', 'Other'];
export const FOLLOWUP_PRIORITIES = ['Low', 'Medium', 'High'];
export const FOLLOWUP_STATUSES = [
  'Scheduled',
  'Contacted',
  'Payment Promised',
  'Rescheduled',
  'Completed',
  'Cancelled',
];

function getCurrentActor() {
  const session = authService.getStoredSession();
  return session?.username || session?.fullName || 'admin';
}

function generateId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export const collectionFollowUpService = {
  async getAuthorizedExecutors(companyId = '') {
    const db = mockDataService.getDatabase();
    const session = authService.getStoredSession();
    const executives = (db.executives || [])
      .filter((ex) => (!companyId || ex.companyId === companyId) && ex.status !== 'Inactive')
      .map((ex) => ({
        id: ex.id,
        name: ex.name,
        role: ex.designation || 'Media Executive',
        branchId: ex.branchId || '',
      }));

    if (session && !executives.some((e) => e.id === session.id)) {
      executives.unshift({
        id: session.id || '',
        name: session.fullName || session.username || 'Current User',
        role: session.role || 'User',
        branchId: session.defaultBranchId || session.defaultBranch || '',
      });
    }
    return mockDelay(executives, 25);
  },

  async getCollectionFollowUps({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    clientId = '',
    assignedUserId = '',
    status = 'all',
    priority = 'all',
    dateFrom = '',
    dateTo = '',
    search = '',
    referenceDate = getLocalTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/follow-ups', {
        params: { companyId, branchId, clientId, assignedUserId, status, priority },
      });
    }

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate: referenceDate,
    });

    const invMap = new Map(ctx.evaluatedInvoices.map((i) => [i.id, i]));
    const execMap = Object.fromEntries((ctx.db.executives || []).map((e) => [e.id, e]));
    const session = authService.getStoredSession();

    const q = String(search || '').trim().toLowerCase();

    const rows = (ctx.db[FOLLOWUPS_COL] || [])
      .filter((fu) => !companyId || fu.companyId === companyId)
      .filter((fu) => !branchId || branchId === 'ALL' || fu.branchId === branchId)
      .filter((fu) => !clientId || fu.clientId === clientId)
      .filter((fu) => !assignedUserId || fu.assignedUserId === assignedUserId)
      .filter((fu) => !priority || priority === 'all' || fu.priority === priority)
      .filter((fu) => !dateFrom || !fu.followUpDate || fu.followUpDate >= dateFrom)
      .filter((fu) => !dateTo || !fu.followUpDate || fu.followUpDate <= dateTo)
      .map((fu) => {
        const client = ctx.accountLookup[fu.clientId] || {};
        const displayState = deriveFollowUpDisplayState(fu, referenceDate);
        const linkedInvoices = (fu.invoiceIds || [])
          .map((id) => invMap.get(id))
          .filter(Boolean);
        const linkedOutstanding = roundCurrency(
          linkedInvoices.reduce((s, inv) => s + Number(inv.outstandingAmount || 0), 0)
        );
        const clientCurrentOutstanding = roundCurrency(
          ctx.evaluatedInvoices
            .filter((i) => i.clientId === fu.clientId && i.isActiveReceivable)
            .reduce((s, i) => s + Number(i.outstandingAmount || 0), 0)
        );
        const assigneeName =
          fu.assignedUserName ||
          execMap[fu.assignedUserId]?.name ||
          (session?.id === fu.assignedUserId ? session.fullName : fu.assignedUserId) ||
          '—';

        return {
          ...fu,
          clientName: client.name || fu.clientId,
          clientCode: client.code || fu.clientId,
          assignedUserName: assigneeName,
          linkedInvoices,
          linkedOutstanding,
          clientCurrentOutstanding,
          displayState,
        };
      })
      .filter((fu) => {
        if (!status || status === 'all') return true;
        if (status === 'Overdue') return fu.displayState.isOverdue;
        if (status === 'Due Today') return fu.displayState.isDueToday;
        if (status === 'Upcoming') return fu.displayState.category === 'Upcoming';
        return fu.status === status;
      })
      .filter((fu) => {
        if (!q) return true;
        return (
          String(fu.id || '').toLowerCase().includes(q) ||
          String(fu.clientName || '').toLowerCase().includes(q) ||
          String(fu.clientCode || '').toLowerCase().includes(q) ||
          String(fu.contactPersonSnapshot || '').toLowerCase().includes(q) ||
          String(fu.discussionNotes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.followUpDate || '').localeCompare(b.followUpDate || ''));

    // Summary counters computed on unfiltered status set for company/branch scope
    let dueToday = 0;
    let overdue = 0;
    let upcoming = 0;
    let completed = 0;
    let promisedPaise = 0;

    for (const fu of rows) {
      if (fu.displayState.category === 'Due Today') dueToday += 1;
      else if (fu.displayState.category === 'Overdue') overdue += 1;
      else if (fu.displayState.category === 'Upcoming') upcoming += 1;
      else if (fu.displayState.category === 'Completed') completed += 1;

      if (fu.status !== 'Completed' && fu.status !== 'Cancelled' && Number(fu.promisedPaymentAmount || 0) > 0) {
        promisedPaise += toPaise(fu.promisedPaymentAmount);
      }
    }

    return mockDelay(
      {
        rows,
        summary: {
          dueToday,
          overdue,
          upcoming,
          completed,
          promisedPaymentAmount: fromPaise(promisedPaise),
          total: rows.length,
        },
      },
      60
    );
  },

  async getCollectionFollowUpById(id, companyId = '', referenceDate = getLocalTodayISO()) {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/recovery/follow-ups/${id}`, { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const match = (db[FOLLOWUPS_COL] || []).find(
      (f) => f.id === id && (!companyId || f.companyId === companyId)
    );
    if (!match) return mockDelay(null, 30);

    const ctx = buildScopedRecoveryContext({
      companyId: match.companyId,
      branchId: 'ALL',
      asOnDate: referenceDate,
    });
    const client = ctx.accountLookup[match.clientId] || {};
    const linkedInvoices = ctx.evaluatedInvoices.filter((i) =>
      (match.invoiceIds || []).includes(i.id)
    );
    const clientCurrentOutstanding = roundCurrency(
      ctx.evaluatedInvoices
        .filter((i) => i.clientId === match.clientId && i.isActiveReceivable)
        .reduce((s, i) => s + Number(i.outstandingAmount || 0), 0)
    );
    const activities = (db[ACTIVITIES_COL] || [])
      .filter((a) => a.followUpId === match.id)
      .sort((a, b) => String(b.performedAt || '').localeCompare(String(a.performedAt || '')));

    return mockDelay(
      {
        ...match,
        client,
        clientName: client.name || match.clientId,
        clientCode: client.code || match.clientId,
        linkedInvoices,
        clientCurrentOutstanding,
        displayState: deriveFollowUpDisplayState(match, referenceDate),
        activities,
      },
      50
    );
  },

  async createCollectionFollowUp(payload) {
    if (!USE_MOCK_API) {
      return apiClient.post('/billing/recovery/follow-ups', payload);
    }

    const ctx = buildScopedRecoveryContext({
      companyId: payload.companyId,
      branchId: 'ALL',
      asOnDate: getLocalTodayISO(),
    });

    const client = ctx.accountLookup[payload.clientId];
    if (!client) {
      throw new Error('Selected client is invalid or belongs to another company.');
    }
    if (!payload.followUpDate) {
      throw new Error('Follow-up Date is required.');
    }
    if (!payload.assignedUserId) {
      throw new Error('Assigned Employee is required.');
    }
    const promised = Number(payload.promisedPaymentAmount || 0);
    if (!Number.isFinite(promised) || promised < 0) {
      throw new Error('Promised Payment Amount cannot be negative.');
    }
    if (promised > 0 && !payload.promisedPaymentDate) {
      throw new Error('Promised Payment Date is required when entering a promised payment amount.');
    }

    const invoiceIds = Array.from(new Set(payload.invoiceIds || [])).filter(Boolean);
    for (const invId of invoiceIds) {
      const inv = ctx.evaluatedInvoices.find((i) => i.id === invId);
      if (!inv || inv.clientId !== payload.clientId) {
        throw new Error('All linked invoices must belong to the selected client in the active company.');
      }
    }

    const actor = getCurrentActor();
    const nowIso = new Date().toISOString();
    const execs = await this.getAuthorizedExecutors(payload.companyId);
    const assignee = execs.find((e) => e.id === payload.assignedUserId);

    const defaultCompBranch = branchService.getBranchesSync(payload.companyId, { activeOnly: true })[0];
    const resolvedBranchId =
      payload.branchId ||
      client.branchId ||
      (defaultCompBranch ? getBranchOperationalKey(defaultCompBranch) : '');

    const record = {
      id: generateId('FU'),
      companyId: payload.companyId,
      branchId: resolvedBranchId,
      clientId: payload.clientId,
      invoiceIds,
      assignedUserId: payload.assignedUserId,
      assignedUserName: payload.assignedUserName || assignee?.name || actor,
      followUpDate: payload.followUpDate,
      followUpTime: payload.followUpTime || '11:00',
      followUpMethod: FOLLOWUP_METHODS.includes(payload.followUpMethod)
        ? payload.followUpMethod
        : 'Phone Call',
      priority: FOLLOWUP_PRIORITIES.includes(payload.priority) ? payload.priority : 'Medium',
      status: FOLLOWUP_STATUSES.includes(payload.status) ? payload.status : 'Scheduled',
      contactPersonSnapshot: String(payload.contactPersonSnapshot || client.personName || '').trim(),
      contactNumberSnapshot: String(
        payload.contactNumberSnapshot || client.mobile || client.phone || ''
      ).trim(),
      discussionNotes: String(payload.discussionNotes || '').trim(),
      promisedPaymentAmount: roundCurrency(promised),
      promisedPaymentDate: payload.promisedPaymentDate || '',
      nextFollowUpDate: payload.nextFollowUpDate || '',
      remarks: String(payload.remarks || '').trim(),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
      completedBy: payload.status === 'Completed' ? actor : '',
      completedAt: payload.status === 'Completed' ? nowIso : null,
      cancelledAt: null,
      cancellationReason: '',
    };

    const activity = {
      id: generateId('FUA'),
      followUpId: record.id,
      activityType:
        record.status === 'Payment Promised'
          ? 'Payment Promised'
          : record.status === 'Contacted'
            ? 'Client Contacted'
            : 'Follow-up Created',
      previousStatus: '',
      newStatus: record.status,
      previousFollowUpDate: '',
      newFollowUpDate: record.followUpDate,
      notes:
        record.discussionNotes ||
        `Scheduled ${record.followUpMethod} follow-up with ${record.contactPersonSnapshot || client.name}.`,
      performedBy: actor,
      performedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [FOLLOWUPS_COL]: [record, ...(cur[FOLLOWUPS_COL] || [])],
      [ACTIVITIES_COL]: [activity, ...(cur[ACTIVITIES_COL] || [])],
    }));

    return mockDelay(record, 60);
  },

  async updateCollectionFollowUp(id, patch = {}) {
    if (!USE_MOCK_API) {
      return apiClient.put(`/billing/recovery/follow-ups/${id}`, patch);
    }

    const db = mockDataService.getDatabase();
    const existing = (db[FOLLOWUPS_COL] || []).find((f) => f.id === id);
    if (!existing) throw new Error('Follow-up record not found.');
    if (existing.status === 'Cancelled') {
      throw new Error('Cancelled follow-ups cannot be edited.');
    }

    const ctx = buildScopedRecoveryContext({
      companyId: existing.companyId,
      branchId: 'ALL',
      asOnDate: getLocalTodayISO(),
    });

    const nextClientId = patch.clientId || existing.clientId;
    const invoiceIds = Array.from(new Set(patch.invoiceIds ?? existing.invoiceIds ?? [])).filter(Boolean);
    for (const invId of invoiceIds) {
      const inv = ctx.evaluatedInvoices.find((i) => i.id === invId);
      if (!inv || inv.clientId !== nextClientId) {
        throw new Error('Linked invoices must belong strictly to the selected client.');
      }
    }

    const promised = Number(
      patch.promisedPaymentAmount ?? existing.promisedPaymentAmount ?? 0
    );
    if (!Number.isFinite(promised) || promised < 0) {
      throw new Error('Promised Payment Amount cannot be negative.');
    }
    if (promised > 0 && !(patch.promisedPaymentDate || existing.promisedPaymentDate)) {
      throw new Error('Promised Payment Date is required when entering a promised payment amount.');
    }

    const actor = getCurrentActor();
    const nowIso = new Date().toISOString();
    const nextStatus = patch.status || existing.status;

    const updated = {
      ...existing,
      ...patch,
      clientId: nextClientId,
      invoiceIds,
      promisedPaymentAmount: roundCurrency(promised),
      status: nextStatus,
      updatedBy: actor,
      updatedAt: nowIso,
      completedBy: nextStatus === 'Completed' ? existing.completedBy || actor : existing.completedBy,
      completedAt: nextStatus === 'Completed' ? existing.completedAt || nowIso : existing.completedAt,
    };

    const activityType =
      nextStatus !== existing.status
        ? nextStatus === 'Payment Promised'
          ? 'Payment Promised'
          : nextStatus === 'Contacted'
            ? 'Client Contacted'
            : nextStatus === 'Completed'
              ? 'Follow-up Completed'
              : 'Note Added'
        : 'Note Added';

    const activity = {
      id: generateId('FUA'),
      followUpId: existing.id,
      activityType,
      previousStatus: existing.status,
      newStatus: nextStatus,
      previousFollowUpDate: existing.followUpDate,
      newFollowUpDate: updated.followUpDate,
      notes: patch.activityNote || patch.discussionNotes || 'Follow-up record updated.',
      performedBy: actor,
      performedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [FOLLOWUPS_COL]: (cur[FOLLOWUPS_COL] || []).map((f) => (f.id === id ? updated : f)),
      [ACTIVITIES_COL]: [activity, ...(cur[ACTIVITIES_COL] || [])],
    }));

    return mockDelay(updated, 60);
  },

  async rescheduleCollectionFollowUp(id, { nextFollowUpDate, nextFollowUpTime = '', notes = '' }) {
    if (!nextFollowUpDate) {
      throw new Error('Please choose a new Follow-up Date to reschedule.');
    }
    const db = mockDataService.getDatabase();
    const existing = (db[FOLLOWUPS_COL] || []).find((f) => f.id === id);
    if (!existing) throw new Error('Follow-up record not found.');
    if (existing.status === 'Completed' || existing.status === 'Cancelled') {
      throw new Error(`Cannot reschedule a ${existing.status} follow-up.`);
    }

    const actor = getCurrentActor();
    const nowIso = new Date().toISOString();

    const updated = {
      ...existing,
      followUpDate: nextFollowUpDate,
      followUpTime: nextFollowUpTime || existing.followUpTime,
      status: 'Rescheduled',
      previousScheduledDates: [
        ...(existing.previousScheduledDates || []),
        existing.followUpDate,
      ].filter(Boolean),
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const activity = {
      id: generateId('FUA'),
      followUpId: id,
      activityType: 'Follow-up Rescheduled',
      previousStatus: existing.status,
      newStatus: 'Rescheduled',
      previousFollowUpDate: existing.followUpDate,
      newFollowUpDate: nextFollowUpDate,
      notes: String(notes || '').trim() || `Rescheduled from ${existing.followUpDate} to ${nextFollowUpDate}.`,
      performedBy: actor,
      performedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [FOLLOWUPS_COL]: (cur[FOLLOWUPS_COL] || []).map((f) => (f.id === id ? updated : f)),
      [ACTIVITIES_COL]: [activity, ...(cur[ACTIVITIES_COL] || [])],
    }));

    return mockDelay(updated, 50);
  },

  async completeCollectionFollowUp(id, notes = '') {
    const db = mockDataService.getDatabase();
    const existing = (db[FOLLOWUPS_COL] || []).find((f) => f.id === id);
    if (!existing) throw new Error('Follow-up record not found.');
    if (existing.status === 'Cancelled') {
      throw new Error('Cannot complete a cancelled follow-up.');
    }

    const actor = getCurrentActor();
    const nowIso = new Date().toISOString();
    const updated = {
      ...existing,
      status: 'Completed',
      completedBy: actor,
      completedAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const activity = {
      id: generateId('FUA'),
      followUpId: id,
      activityType: 'Follow-up Completed',
      previousStatus: existing.status,
      newStatus: 'Completed',
      previousFollowUpDate: existing.followUpDate,
      newFollowUpDate: existing.followUpDate,
      notes:
        String(notes || '').trim() ||
        'Follow-up marked Completed (receivable balances unchanged pending official Accounts receipt voucher).',
      performedBy: actor,
      performedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [FOLLOWUPS_COL]: (cur[FOLLOWUPS_COL] || []).map((f) => (f.id === id ? updated : f)),
      [ACTIVITIES_COL]: [activity, ...(cur[ACTIVITIES_COL] || [])],
    }));

    return mockDelay(updated, 50);
  },

  async cancelCollectionFollowUp(id, reason = '') {
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new Error('Please provide a reason before cancelling a follow-up.');
    }
    const db = mockDataService.getDatabase();
    const existing = (db[FOLLOWUPS_COL] || []).find((f) => f.id === id);
    if (!existing) throw new Error('Follow-up record not found.');
    if (existing.status === 'Completed') {
      throw new Error('Completed follow-up history cannot be deleted or cancelled.');
    }

    const actor = getCurrentActor();
    const nowIso = new Date().toISOString();
    const updated = {
      ...existing,
      status: 'Cancelled',
      cancelledAt: nowIso,
      cancellationReason: cleanReason,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const activity = {
      id: generateId('FUA'),
      followUpId: id,
      activityType: 'Follow-up Cancelled',
      previousStatus: existing.status,
      newStatus: 'Cancelled',
      previousFollowUpDate: existing.followUpDate,
      newFollowUpDate: existing.followUpDate,
      notes: cleanReason,
      performedBy: actor,
      performedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [FOLLOWUPS_COL]: (cur[FOLLOWUPS_COL] || []).map((f) => (f.id === id ? updated : f)),
      [ACTIVITIES_COL]: [activity, ...(cur[ACTIVITIES_COL] || [])],
    }));

    return mockDelay(updated, 50);
  },

  async addFollowUpActivity(followUpId, { activityType = 'Note Added', notes = '' }) {
    const cleanNotes = String(notes || '').trim();
    if (!cleanNotes) throw new Error('Please enter discussion or activity notes.');

    const db = mockDataService.getDatabase();
    const existing = (db[FOLLOWUPS_COL] || []).find((f) => f.id === followUpId);
    if (!existing) throw new Error('Follow-up record not found.');

    const actor = getCurrentActor();
    const nowIso = new Date().toISOString();
    const nextStatus =
      activityType === 'Client Contacted' && existing.status === 'Scheduled'
        ? 'Contacted'
        : existing.status;

    const activity = {
      id: generateId('FUA'),
      followUpId,
      activityType,
      previousStatus: existing.status,
      newStatus: nextStatus,
      previousFollowUpDate: existing.followUpDate,
      newFollowUpDate: existing.followUpDate,
      notes: cleanNotes,
      performedBy: actor,
      performedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [FOLLOWUPS_COL]: (cur[FOLLOWUPS_COL] || []).map((f) =>
        f.id === followUpId ? { ...f, status: nextStatus, updatedBy: actor, updatedAt: nowIso } : f
      ),
      [ACTIVITIES_COL]: [activity, ...(cur[ACTIVITIES_COL] || [])],
    }));

    return mockDelay(activity, 40);
  },
};
