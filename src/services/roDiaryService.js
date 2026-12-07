import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { enrichReleaseOrder } from './releaseOrderService';
import { orderService } from './orderService';
import { validateTelecastTimeRange } from '../utils/orderCalculationUtils';

const REFERENCE_TODAY = new Date().toISOString().slice(0, 10);

export function resolveDiaryDateRange(preset = 'this_fy', customStart = '', customEnd = '', fy = null) {
  const anchor = new Date(`${REFERENCE_TODAY}T00:00:00`);
  const fmt = (d) => d.toISOString().slice(0, 10);

  if (preset === 'today') {
    return { startDate: REFERENCE_TODAY, endDate: REFERENCE_TODAY };
  }
  if (preset === 'yesterday') {
    const d = new Date(anchor);
    d.setDate(d.getDate() - 1);
    const iso = fmt(d);
    return { startDate: iso, endDate: iso };
  }
  if (preset === 'tomorrow') {
    const d = new Date(anchor);
    d.setDate(d.getDate() + 1);
    const iso = fmt(d);
    return { startDate: iso, endDate: iso };
  }
  if (preset === 'this_week') {
    const day = anchor.getDay();
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - (day === 0 ? 6 : day - 1));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { startDate: fmt(start), endDate: fmt(end) };
  }
  if (preset === 'this_month') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return { startDate: fmt(start), endDate: fmt(end) };
  }
  if (preset === 'custom') {
    return { startDate: customStart || '', endDate: customEnd || '' };
  }
  if (fy?.startDate && fy?.endDate) {
    return { startDate: fy.startDate, endDate: fy.endDate };
  }
  return { startDate: '', endDate: '' };
}

export const roDiaryService = {
  async getDiaryEntries({
    companyId,
    branchId = '',
    financialYearId = '',
    mediaType = 'Print',
    supplierAccountId = '',
    publicationId = '',
    startDate = '',
    endDate = '',
    showStatus = 'All',
  } = {}) {
    const db = mockDataService.getDatabase();
    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === mediaType)
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued' || showStatus === 'Cancelled' || showStatus === 'All')
      .filter((ro) => (ro.lifecycleStatus || 'Issued') !== 'Draft')
      .map((ro) => enrichReleaseOrder(ro, db))
      .filter((ro) => !supplierAccountId || ro.supplierAccountId === supplierAccountId);

    const rows = [];
    for (const ro of ros) {
      for (const entry of ro.entries || []) {
        const execDate = mediaType === 'Electronic' ? entry.telecastDate : entry.publishDate;
        if (startDate && execDate < startDate) continue;
        if (endDate && execDate > endDate) continue;
        if (publicationId && (entry.publicationId || entry.channelId) !== publicationId) continue;

        if (showStatus && showStatus !== 'All') {
          if (showStatus === 'Bill To Client') {
            if (entry.billingStatus !== 'Billed to Client') continue;
          } else if (entry.executionStatus !== showStatus) {
            continue;
          }
        }

        rows.push({
          ...entry,
          roId: ro.id,
          roNumber: ro.roNumber,
          roDate: ro.roDate,
          roLifecycleStatus: ro.lifecycleStatus,
          sourceOrderId: ro.sourceOrderId,
          sourceOrderNumber: ro.sourceOrderNumber,
          branchId: ro.branchId,
          clientId: ro.clientId,
          clientName: ro.clientName,
          supplierAccountId: ro.supplierAccountId,
          supplierName: ro.supplierName,
          programmeName: ro.programmeName,
          scheduledDate: execDate,
        });
      }
    }

    rows.sort((a, b) => (b.scheduledDate || '').localeCompare(a.scheduledDate || ''));
    return mockDelay(rows, 70);
  },

  async updateEntryExecution({
    roId,
    entryIds = [],
    nextExecutionStatus,
    actualExecutionDate = '',
    actualExecutionTime = '',
    actualDurationSeconds = 0,
    remarks = '',
    reason = '',
    proofAttachmentIds = [],
    rescheduleDate = '',
    rescheduleTimeFrom = '',
    rescheduleTimeTo = '',
    rescheduleIsNextDay = false,
  }) {
    const db = mockDataService.getDatabase();
    const list = db.releaseOrders || [];
    const ro = list.find((r) => r.id === roId);
    if (!ro) throw new Error('Release Order not found.');
    if ((ro.lifecycleStatus || 'Issued') !== 'Issued') {
      throw new Error('Only entries belonging to active Issued Release Orders can be updated in Diary.');
    }

    const targetSet = new Set(entryIds);
    const affectedSourceOrders = new Set();

    const nextEntries = (ro.entries || []).map((entry) => {
      if (!targetSet.has(entry.id)) return entry;

      if (nextExecutionStatus === 'Cancelled') {
        if (
          entry.executionStatus === 'Published' ||
          entry.executionStatus === 'Telecast' ||
          entry.billingStatus === 'Billed to Client'
        ) {
          throw new Error(
            'Cannot cancel an entry that has already been Published/Telecast or Billed to Client.'
          );
        }
        if (!String(reason || '').trim()) {
          throw new Error('Cancellation reason is required to cancel an advertisement entry.');
        }
        if (ro.sourceOrderId) affectedSourceOrders.add(ro.sourceOrderId);
        return {
          ...entry,
          executionStatus: 'Cancelled',
          cancellationReason: String(reason).trim(),
          executionRemarks: remarks || String(reason).trim(),
        };
      }

      if (nextExecutionStatus === 'Not Telecast') {
        if (entry.billingStatus === 'Billed to Client') {
          throw new Error('Cannot mark billed advertisement as Not Telecast.');
        }
        if (!String(reason || '').trim()) {
          throw new Error('Reason is required when marking a telecast as Not Telecast.');
        }
        return {
          ...entry,
          executionStatus: 'Not Telecast',
          executionRemarks: String(reason).trim(),
        };
      }

      if (nextExecutionStatus === 'Reschedule') {
        if (entry.executionStatus !== 'Not Telecast' && entry.executionStatus !== 'Pending') {
          throw new Error('Only Pending or Not Telecast entries can be rescheduled.');
        }
        if (entry.billingStatus === 'Billed to Client') {
          throw new Error('Cannot reschedule an already billed entry.');
        }
        if (!rescheduleDate) throw new Error('New scheduled date is required.');
        const tErr = validateTelecastTimeRange(rescheduleTimeFrom, rescheduleTimeTo, rescheduleIsNextDay);
        if (tErr) throw new Error(tErr);
        if (!String(reason || '').trim()) {
          throw new Error('Provide a reschedule reason to preserve audit history.');
        }

        const history = [
          ...(entry.rescheduleHistory || []),
          {
            previousDate: entry.telecastDate,
            previousTimeFrom: entry.telecastTimeFrom,
            previousTimeTo: entry.telecastTimeTo,
            reason: String(reason).trim(),
            rescheduledAt: new Date().toISOString(),
          },
        ];

        return {
          ...entry,
          telecastDate: rescheduleDate,
          telecastTimeFrom: rescheduleTimeFrom,
          telecastTimeTo: rescheduleTimeTo,
          isNextDay: Boolean(rescheduleIsNextDay),
          executionStatus: 'Pending',
          executionRemarks: `Rescheduled: ${String(reason).trim()}`,
          rescheduleHistory: history,
        };
      }

      if (nextExecutionStatus === 'RemarksOnly') {
        return {
          ...entry,
          executionRemarks: remarks,
          proofAttachmentIds:
            proofAttachmentIds.length > 0
              ? Array.from(new Set([...(entry.proofAttachmentIds || []), ...proofAttachmentIds]))
              : entry.proofAttachmentIds || [],
        };
      }

      // Mark as Published or Telecast
      if (entry.executionStatus === 'Cancelled') {
        throw new Error('Cancelled entries cannot be marked as Published or Telecast.');
      }

      return {
        ...entry,
        executionStatus: nextExecutionStatus,
        actualExecutionDate:
          actualExecutionDate ||
          (ro.mediaType === 'Electronic' ? entry.telecastDate : entry.publishDate),
        actualExecutionTime: actualExecutionTime || entry.actualExecutionTime || entry.telecastTimeFrom || '',
        actualDurationSeconds: Number(actualDurationSeconds || entry.durationSeconds || 0),
        executionRemarks: remarks || entry.executionRemarks || '',
        proofAttachmentIds:
          proofAttachmentIds.length > 0
            ? Array.from(new Set([...(entry.proofAttachmentIds || []), ...proofAttachmentIds]))
            : entry.proofAttachmentIds || [],
      };
    });

    const updatedRo = {
      ...ro,
      entries: nextEntries,
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      'releaseOrders',
      list.map((r) => (r.id === roId ? updatedRo : r))
    );

    affectedSourceOrders.forEach((orderId) => {
      orderService.recalculateOrderReleaseProgress(orderId);
    });

    return mockDelay(enrichReleaseOrder(updatedRo, mockDataService.getDatabase()), 70);
  },

  async bulkMarkPublished(selectedRows = [], details = {}) {
    const groupedByRo = new Map();
    for (const row of selectedRows) {
      if (row.executionStatus !== 'Pending') continue;
      if (!groupedByRo.has(row.roId)) groupedByRo.set(row.roId, []);
      groupedByRo.get(row.roId).push(row.id);
    }

    for (const [roId, entryIds] of groupedByRo.entries()) {
      await this.updateEntryExecution({
        roId,
        entryIds,
        nextExecutionStatus: 'Published',
        actualExecutionDate: details.actualExecutionDate,
        remarks: details.remarks,
        proofAttachmentIds: details.proofAttachmentIds || [],
      });
    }
    return { updatedCount: selectedRows.filter((r) => r.executionStatus === 'Pending').length };
  },

  /**
   * Prepares eligible Published / Telecast entries for Client Bills workflow.
   * Groups entries by Client + Branch cleanly without mutating billingStatus prematurely.
   */
  prepareBillToClientHandoff(rows = [], mediaType = 'Print') {
    const requiredExec = mediaType === 'Electronic' ? 'Telecast' : 'Published';
    const eligible = rows.filter(
      (r) =>
        r.executionStatus === requiredExec &&
        r.billingStatus !== 'Billed to Client' &&
        !r.clientBillId
    );
    const totalClientValue = eligible.reduce((s, r) => s + Number(r.clientValue || 0), 0);

    const groupMap = new Map();
    for (const item of eligible) {
      const key = `${item.clientId}::${item.branchId}`;
      const existing = groupMap.get(key) || {
        key,
        clientId: item.clientId,
        clientName: item.clientName,
        branchId: item.branchId,
        entries: [],
        totalValue: 0,
      };
      existing.entries.push(item);
      existing.totalValue += Number(item.clientValue || 0);
      groupMap.set(key, existing);
    }

    return {
      eligibleCount: eligible.length,
      entries: eligible,
      totalClientValue,
      clientGroups: Array.from(groupMap.values()),
    };
  },

  /**
   * Prepares eligible Published / Telecast entries for Publisher / Channel Bills workflow.
   * Groups entries by Supplier + Branch cleanly without mutating publisherBillingStatus prematurely.
   */
  prepareSupplierBillHandoff(rows = [], mediaType = 'Print') {
    const requiredExec = mediaType === 'Electronic' ? 'Telecast' : 'Published';
    const eligible = rows.filter(
      (r) =>
        r.executionStatus === requiredExec &&
        r.publisherBillingStatus !== 'Billed' &&
        !r.publisherBillId
    );
    const totalSupplierCost = eligible.reduce(
      (s, r) => s + Number(r.netSupplierCost ?? r.netCost ?? 0),
      0
    );

    const groupMap = new Map();
    for (const item of eligible) {
      const key = `${item.supplierAccountId}::${item.branchId}`;
      const existing = groupMap.get(key) || {
        key,
        supplierId: item.supplierAccountId,
        supplierName: item.supplierName,
        branchId: item.branchId,
        clientIds: new Set(),
        entries: [],
        totalCost: 0,
      };
      if (item.clientId) existing.clientIds.add(item.clientId);
      existing.entries.push(item);
      existing.totalCost += Number(item.netSupplierCost ?? item.netCost ?? 0);
      groupMap.set(key, existing);
    }

    const supplierGroups = Array.from(groupMap.values()).map((grp) => ({
      ...grp,
      clientId: grp.clientIds.size === 1 ? Array.from(grp.clientIds)[0] : '',
      clientIds: undefined,
    }));

    return {
      eligibleCount: eligible.length,
      entries: eligible,
      totalSupplierCost,
      supplierGroups,
    };
  },
};
