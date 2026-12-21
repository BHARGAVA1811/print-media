import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import { roNumberService } from './roNumberService';
import { orderService } from './orderService';
import { branchService } from './branchService';
import {
  calculateElectronicEntry,
  calculateElectronicOrderTotals,
  calculatePrintEntry,
  calculatePrintOrderTotals,
  calculatePrintPublisherColCM,
  isDateWithinFinancialYear,
} from '../utils/orderCalculationUtils';

const COLLECTION = 'releaseOrders';

export const RO_LIFECYCLE_STATUSES = ['Draft', 'Issued', 'Cancelled'];
export const PRINT_EXECUTION_STATUSES = ['Pending', 'Published', 'Cancelled'];
export const ELECTRONIC_EXECUTION_STATUSES = ['Pending', 'Telecast', 'Not Telecast', 'Cancelled'];
export const BILLING_STATUSES = ['Not Billed', 'Partially Billed', 'Billed to Client'];

function deriveDashboardOperationalStatus(ro, entries = []) {
  const lifecycle = ro.lifecycleStatus || 'Issued';
  if (lifecycle === 'Cancelled') return 'Cancelled';
  if (lifecycle === 'Draft') return 'Draft';

  if (entries.length === 0) return ro.status || 'Pending';
  const statuses = entries.map((e) => e.executionStatus);
  if (statuses.every((s) => s === 'Cancelled')) return 'Cancelled';
  if (statuses.some((s) => s === 'Pending')) return 'Pending';
  if (ro.mediaType === 'Electronic') {
    if (statuses.some((s) => s === 'Telecast')) return 'Telecast';
    if (statuses.every((s) => s === 'Not Telecast' || s === 'Cancelled')) return 'Not Telecast';
    return 'Telecast';
  }
  const hasBilled = entries.some((e) => e.billingStatus === 'Billed to Client');
  if (hasBilled) return 'Bill to Client';
  return 'Published';
}

function computeRoTotals(mediaType, entries = []) {
  if (mediaType === 'Electronic') {
    const totals = calculateElectronicOrderTotals(entries);
    return {
      totalClientValue: totals.totalClientValue,
      totalSupplierValue: totals.totalMediaCompanyValue,
      estimatedMargin: totals.estimatedGrossMargin,
    };
  }
  const normalized = entries.map((e) =>
    calculatePrintEntry({
      ...e,
      publisherColumnCM: calculatePrintPublisherColCM(e),
    })
  );
  const totals = calculatePrintOrderTotals(normalized);
  return {
    totalClientValue: totals.totalClientValue,
    totalSupplierValue: totals.totalPublisherValue,
    estimatedMargin: totals.estimatedGrossMargin,
  };
}

export function enrichReleaseOrder(ro, db) {
  const clientMap = mockDataService.getClientMap();
  const supplierMap = mockDataService.getSupplierMap();
  const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));
  const edMap = Object.fromEntries((db.editions || []).map((e) => [e.id, e]));
  const posMap = Object.fromEntries((db.positions || []).map((p) => [p.id, p]));
  const lngMap = Object.fromEntries((db.languages || []).map((l) => [l.id, l]));
  const execMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
  const orderMap = Object.fromEntries((db.orderForms || []).map((o) => [o.id, o]));

  const isElectronic = ro.mediaType === 'Electronic';
  const sourceOrder = ro.sourceOrderId ? orderMap[ro.sourceOrderId] || null : null;

  const entries = (ro.entries || []).map((entry) => {
    const pubId = isElectronic ? entry.channelId : entry.publicationId;
    return {
      ...entry,
      publicationName: pubMap[pubId]?.name || entry.publicationName || '—',
      channelName: pubMap[pubId]?.name || entry.channelName || '—',
      editionName: edMap[entry.editionId]?.name || entry.editionName || '—',
      positionName: posMap[entry.positionId]?.name || entry.positionName || '—',
      spotName: posMap[entry.spotId]?.name || entry.spotName || '—',
      languageName: lngMap[entry.languageId]?.name || entry.languageName || '—',
      executionStatus: entry.executionStatus || 'Pending',
      billingStatus: entry.billingStatus || 'Not Billed',
    };
  });

  const firstEntry = entries[0];
  const derivedPubId =
    ro.publicationId ||
    (isElectronic ? firstEntry?.channelId : firstEntry?.publicationId) ||
    '';

  const dateList = entries
    .map((e) => (isElectronic ? e.telecastDate : e.publishDate))
    .filter(Boolean)
    .sort();

  const dateRangeLabel =
    dateList.length === 0
      ? '—'
      : dateList.length === 1 || dateList[0] === dateList[dateList.length - 1]
        ? dateList[0]
        : `${dateList[0]} → ${dateList[dateList.length - 1]}`;

  const totals = entries.length > 0
    ? computeRoTotals(ro.mediaType, entries)
    : {
        totalClientValue: Number(ro.totalClientValue ?? ro.amount ?? 0),
        totalSupplierValue: Number(ro.totalSupplierValue ?? 0),
        estimatedMargin: Number(ro.estimatedMargin ?? 0),
      };

  const activeBillNumberById = new Map(
    (db.clientBills || [])
      .filter((b) => (b.lifecycleStatus || 'Issued') === 'Issued')
      .map((b) => [b.id, b.billNumber])
  );

  const billableEntries = entries.filter((e) => e.executionStatus !== 'Cancelled');
  const billedEntryCount = billableEntries.filter(
    (e) => e.billingStatus === 'Billed to Client' || Boolean(e.clientBillId && activeBillNumberById.has(e.clientBillId))
  ).length;
  const billingStatus =
    billableEntries.length > 0 && billedEntryCount === billableEntries.length
      ? 'Billed to Client'
      : billedEntryCount > 0
        ? 'Partially Billed'
        : 'Not Billed';

  const derivedStatus = deriveDashboardOperationalStatus(ro, entries);
  const billedToClient = billingStatus === 'Billed to Client';
  const linkedClientBills = Array.from(
    new Map(
      entries
        .filter((e) => e.clientBillId && activeBillNumberById.has(e.clientBillId))
        .map((e) => [e.clientBillId, { id: e.clientBillId, billNumber: activeBillNumberById.get(e.clientBillId) }])
    ).values()
  );
  const activeSupBillMap = new Map(
    [...(db.publisherBills || []), ...(db.channelBills || [])]
      .filter((b) => (b.lifecycleStatus || 'Recorded') === 'Recorded')
      .map((b) => [
        b.id,
        {
          id: b.id,
          billNumber: b.supplierBillNumber || b.billNumber,
          internalReferenceNumber: b.internalReferenceNumber || b.id,
        },
      ])
  );

  const supBilledCount = billableEntries.filter(
    (e) =>
      e.publisherBillingStatus === 'Billed' ||
      Boolean(e.publisherBillId && activeSupBillMap.has(e.publisherBillId))
  ).length;

  const publisherBillingStatus =
    billableEntries.length > 0 && supBilledCount === billableEntries.length
      ? 'Fully Billed'
      : supBilledCount > 0
        ? 'Partially Billed'
        : 'Not Billed';

  const linkedSupplierBills = Array.from(
    new Map(
      entries
        .filter((e) => e.publisherBillId && activeSupBillMap.has(e.publisherBillId))
        .map((e) => [e.publisherBillId, activeSupBillMap.get(e.publisherBillId)])
    ).values()
  );

  const publisherBillLogged =
    publisherBillingStatus === 'Fully Billed' ||
    (entries.length === 0 && Boolean(ro.publisherBillLogged));

  const pendingEntriesCount = entries.filter((e) => e.executionStatus === 'Pending').length;
  const completedEntriesCount = entries.filter((e) =>
    isElectronic ? e.executionStatus === 'Telecast' : e.executionStatus === 'Published'
  ).length;
  const hasExecutedOrBilledEntries = entries.some(
    (e) =>
      e.executionStatus === 'Published' ||
      e.executionStatus === 'Telecast' ||
      e.billingStatus === 'Billed to Client' ||
      e.billingStatus === 'Partially Billed' ||
      Boolean(e.clientBillId) ||
      Boolean(e.publisherBillId)
  );

  return {
    ...ro,
    roDate: ro.roDate || ro.transactionDate || '',
    transactionDate: ro.roDate || ro.transactionDate || '',
    scheduleDate: dateList[0] || ro.scheduleDate || ro.transactionDate || '',
    telecastTime: isElectronic ? firstEntry?.telecastTimeFrom || ro.telecastTime || '' : null,
    supplierId: ro.supplierAccountId || ro.supplierId || '',
    supplierAccountId: ro.supplierAccountId || ro.supplierId || '',
    publicationId: derivedPubId,
    publicationOrChannel:
      pubMap[derivedPubId]?.name || ro.publicationOrChannel || '—',
    editionOrProgramme:
      edMap[ro.programmeId]?.name ||
      edMap[firstEntry?.editionId]?.name ||
      ro.editionOrProgramme ||
      '—',
    clientName: clientMap[ro.clientId]?.name || ro.clientNameSnapshot || ro.clientId || '—',
    supplierName:
      supplierMap[ro.supplierAccountId || ro.supplierId]?.name ||
      ro.supplierNameSnapshot ||
      '—',
    publicationName:
      pubMap[derivedPubId]?.name || ro.publicationOrChannel || '—',
    programmeName: edMap[ro.programmeId]?.name || ro.programmeNameSnapshot || '—',
    executiveName: execMap[ro.executiveId]?.name || ro.executiveNameSnapshot || '—',
    sourceOrderNumber: sourceOrder?.orderNumber || ro.sourceOrderNumberSnapshot || '',
    sourceType: ro.sourceType || (ro.sourceOrderId ? 'ORDER_FORM' : 'DIRECT'),
    lifecycleStatus: ro.lifecycleStatus || (ro.status === 'Cancelled' ? 'Cancelled' : 'Issued'),
    status: derivedStatus,
    billingStatus,
    billedToClient,
    linkedClientBills,
    publisherBillingStatus,
    linkedSupplierBills,
    publisherBillLogged,
    amount: totals.totalClientValue,
    totalClientValue: totals.totalClientValue,
    totalSupplierValue: totals.totalSupplierValue,
    estimatedMargin: totals.estimatedMargin,
    entryCount: entries.length,
    pendingEntriesCount,
    completedEntriesCount,
    dateRangeLabel,
    firstPublishDate: dateList[0] || '',
    lastPublishDate: dateList[dateList.length - 1] || '',
    hasExecutedOrBilledEntries,
    entries,
  };
}

export const releaseOrderService = {
  async getReleaseOrders(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/release-orders', { params: scope });
    }
    const db = mockDataService.getDatabase();
    const list = mockDataService
      .filterByScope(db[COLLECTION] || [], {
        companyId: scope.companyId,
        branchId: scope.branchId,
        financialYearId: scope.financialYearId,
      })
      .filter((ro) => !scope.mediaType || ro.mediaType === scope.mediaType)
      .map((ro) => enrichReleaseOrder(ro, db))
      .filter((ro) => !scope.lifecycleStatus || scope.lifecycleStatus === 'all' || ro.lifecycleStatus === scope.lifecycleStatus)
      .filter((ro) => !scope.clientId || ro.clientId === scope.clientId)
      .filter((ro) => !scope.supplierAccountId || ro.supplierAccountId === scope.supplierAccountId)
      .filter(
        (ro) =>
          !scope.publicationId ||
          ro.publicationId === scope.publicationId ||
          ro.entries.some((e) => (e.publicationId || e.channelId) === scope.publicationId)
      )
      .filter((ro) => !scope.executiveId || ro.executiveId === scope.executiveId)
      .filter((ro) => !scope.executionStatus || scope.executionStatus === 'all' || ro.entries.some((e) => e.executionStatus === scope.executionStatus))
      .filter((ro) => {
        if (!scope.roStartDate && !scope.roEndDate) return true;
        if (scope.roStartDate && ro.roDate < scope.roStartDate) return false;
        if (scope.roEndDate && ro.roDate > scope.roEndDate) return false;
        return true;
      })
      .filter((ro) => {
        if (!scope.execStartDate && !scope.execEndDate) return true;
        return ro.entries.some((e) => {
          const dt = ro.mediaType === 'Electronic' ? e.telecastDate : e.publishDate;
          if (scope.execStartDate && dt < scope.execStartDate) return false;
          if (scope.execEndDate && dt > scope.execEndDate) return false;
          return true;
        });
      })
      .sort((a, b) => (b.roDate || '').localeCompare(a.roDate || '') || b.roNumber.localeCompare(a.roNumber));

    return mockDelay(list, 60);
  },

  async getReleaseOrderById(id, companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/release-orders/${id}`, { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const match = (db[COLLECTION] || []).find(
      (r) => r.id === id && (!companyId || r.companyId === companyId)
    );
    return mockDelay(match ? enrichReleaseOrder(match, db) : null, 50);
  },

  async generateRONumber(params) {
    return roNumberService.previewNextRONumber(params);
  },

  async checkSourceEntriesAvailability(sourceEntryIds = [], excludeRoId = null) {
    const db = mockDataService.getDatabase();
    const cleanIds = (sourceEntryIds || []).filter(Boolean);
    if (cleanIds.length === 0) return [];

    const conflicts = [];
    for (const ro of db[COLLECTION] || []) {
      if (ro.id === excludeRoId) continue;
      if ((ro.lifecycleStatus || 'Issued') !== 'Issued') continue;
      for (const entry of ro.entries || []) {
        if (
          entry.executionStatus !== 'Cancelled' &&
          cleanIds.includes(entry.sourceOrderEntryId)
        ) {
          conflicts.push({
            sourceOrderEntryId: entry.sourceOrderEntryId,
            roId: ro.id,
            roNumber: ro.roNumber,
          });
        }
      }
    }
    return conflicts;
  },

  async saveDraft(payload, existingId = null) {
    if (!payload.companyId || !payload.branchId || !payload.financialYearId) {
      throw new Error('Company, Branch, and Financial Year are required even for Draft ROs.');
    }
    if (!payload.roDate) {
      throw new Error('RO Date is required.');
    }
    if (!isDateWithinFinancialYear(payload.roDate, payload.financialYearId)) {
      throw new Error(`RO Date must fall within Financial Year ${payload.financialYearId}.`);
    }
    return this._persistRO({ ...payload, lifecycleStatus: 'Draft' }, existingId);
  },

  async issueReleaseOrder(payload, existingId = null, validatorFn = null) {
    if (typeof validatorFn === 'function') {
      validatorFn(payload);
    }
    if (!isDateWithinFinancialYear(payload.roDate, payload.financialYearId)) {
      throw new Error(`RO Date must fall within Financial Year ${payload.financialYearId}.`);
    }
    if (!Array.isArray(payload.entries) || payload.entries.length === 0) {
      throw new Error('Add at least one advertisement entry before issuing this Release Order.');
    }

    const sourceIds = payload.entries.map((e) => e.sourceOrderEntryId).filter(Boolean);
    const conflicts = await this.checkSourceEntriesAvailability(sourceIds, existingId);
    if (conflicts.length > 0) {
      throw new Error(
        `Source advertisement entry already released under RO ${conflicts[0].roNumber}. Duplicate active release is blocked.`
      );
    }

    const saved = await this._persistRO({ ...payload, lifecycleStatus: 'Issued' }, existingId);
    if (saved.sourceOrderId) {
      orderService.recalculateOrderReleaseProgress(saved.sourceOrderId);
    }
    return saved;
  },

  async _persistRO(payload, existingId = null) {
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const now = new Date().toISOString();
    const mediaType = payload.mediaType || 'Print';
    const isElectronic = mediaType === 'Electronic';
    const roId = existingId || masterService.generateId('RO');

    const existing = existingId ? list.find((r) => r.id === existingId) : null;
    if (existingId && !existing) {
      throw new Error('Release Order not found.');
    }
    if (existing && (existing.lifecycleStatus || 'Issued') === 'Cancelled') {
      throw new Error('Cancelled Release Orders cannot be modified. Duplicate as Draft instead.');
    }

    const normalizedEntries = (payload.entries || []).map((entry) => {
      const calculated = isElectronic
        ? calculateElectronicEntry(entry)
        : calculatePrintEntry({
            ...entry,
            publisherColumnCM: calculatePrintPublisherColCM(entry),
          });
      return {
        ...calculated,
        id: entry.id || masterService.generateId(isElectronic ? 'ROE-E' : 'ROE-P'),
        releaseOrderId: roId,
        sourceOrderEntryId: entry.sourceOrderEntryId || '',
        executionStatus: entry.executionStatus || 'Pending',
        billingStatus: entry.billingStatus || 'Not Billed',
        actualExecutionDate: entry.actualExecutionDate || '',
        actualExecutionTime: entry.actualExecutionTime || '',
        actualDurationSeconds: Number(entry.actualDurationSeconds || 0),
        executionRemarks: entry.executionRemarks || '',
        proofAttachmentIds: entry.proofAttachmentIds || [],
        clientBillId: entry.clientBillId || '',
        publisherBillId: entry.publisherBillId || '',
      };
    });

    if (!existing) {
      branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
    } else if (existing.branchId !== payload.branchId) {
      branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
    }

    if (existing && existing.lifecycleStatus === 'Issued') {
      const remainingIds = new Set(normalizedEntries.map((e) => e.id));
      for (const oldEntry of existing.entries || []) {
        const wasLocked =
          oldEntry.executionStatus === 'Published' ||
          oldEntry.executionStatus === 'Telecast' ||
          oldEntry.billingStatus === 'Billed to Client' ||
          Boolean(oldEntry.clientBillId);
        if (wasLocked && !remainingIds.has(oldEntry.id)) {
          throw new Error('Cannot remove already executed or billed advertisement entries.');
        }
      }
      if (
        (existing.entries || []).some(
          (e) => e.executionStatus === 'Published' || e.executionStatus === 'Telecast' || e.billingStatus === 'Billed to Client'
        ) &&
        (existing.clientId !== payload.clientId ||
          existing.supplierAccountId !== payload.supplierAccountId ||
          existing.branchId !== payload.branchId)
      ) {
        throw new Error(
          'Branch, Client, and Supplier cannot be changed after advertisements have been executed or billed.'
        );
      }
    }

    const clientMap = mockDataService.getClientMap();
    const supplierMap = mockDataService.getSupplierMap();
    const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));
    const edMap = Object.fromEntries((db.editions || []).map((e) => [e.id, e]));
    const execMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const orderMap = Object.fromEntries((db.orderForms || []).map((o) => [o.id, o]));

    const totals = computeRoTotals(mediaType, normalizedEntries);
    const derivedPubId =
      payload.publicationId ||
      (isElectronic ? normalizedEntries[0]?.channelId : normalizedEntries[0]?.publicationId) ||
      '';

    if (existing) {
      const candidateNo = String(payload.roNumber || existing.roNumber).trim().toUpperCase();
      if (
        !roNumberService.isRONumberUnique({
          companyId: existing.companyId,
          financialYearId: existing.financialYearId,
          roNumber: candidateNo,
          excludeId: existingId,
        })
      ) {
        throw new Error(`RO Number "${candidateNo}" already exists in this Financial Year.`);
      }

      const isBecomingIssued =
        existing.lifecycleStatus !== 'Issued' && payload.lifecycleStatus === 'Issued';

      const auditLog = [...(existing.auditHistory || [])];
      if (existing.lifecycleStatus === 'Issued' && payload.editReason) {
        auditLog.push({
          editedAt: now,
          editedBy: payload.updatedBy || 'admin',
          reason: payload.editReason,
          previousClientValue: existing.totalClientValue,
          previousSupplierValue: existing.totalSupplierValue,
        });
      }

      const updated = {
        ...existing,
        ...payload,
        id: existingId,
        roNumber: candidateNo,
        transactionDate: payload.roDate,
        publicationId: derivedPubId,
        supplierId: payload.supplierAccountId,
        entries: normalizedEntries,
        amount: totals.totalClientValue,
        totalClientValue: totals.totalClientValue,
        totalSupplierValue: totals.totalSupplierValue,
        estimatedMargin: totals.estimatedMargin,
        issuedBy: isBecomingIssued ? payload.roDoneBy || 'admin' : existing.issuedBy,
        issuedAt: isBecomingIssued ? now : existing.issuedAt,
        clientNameSnapshot: clientMap[payload.clientId]?.name || existing.clientNameSnapshot || '',
        supplierNameSnapshot: supplierMap[payload.supplierAccountId]?.name || existing.supplierNameSnapshot || '',
        publicationOrChannel: pubMap[derivedPubId]?.name || existing.publicationOrChannel || '',
        programmeNameSnapshot: edMap[payload.programmeId]?.name || existing.programmeNameSnapshot || '',
        executiveNameSnapshot: execMap[payload.executiveId]?.name || existing.executiveNameSnapshot || '',
        sourceOrderNumberSnapshot:
          orderMap[payload.sourceOrderId]?.orderNumber || existing.sourceOrderNumberSnapshot || '',
        auditHistory: auditLog,
        updatedAt: now,
      };

      mockDataService.saveCollection(
        COLLECTION,
        list.map((r) => (r.id === existingId ? updated : r))
      );

      const finalDb = mockDataService.getDatabase();
      return mockDelay(enrichReleaseOrder(updated, finalDb), 80);
    }

    const assignedNo = roNumberService.reserveRONumber({
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      mediaType,
      candidateNumber: payload.roNumber,
    });

    const isIssuedNow = payload.lifecycleStatus === 'Issued';
    const record = {
      id: roId,
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      roNumber: assignedNo,
      roDate: payload.roDate,
      transactionDate: payload.roDate,
      mediaType,
      sourceType: payload.sourceType || (payload.sourceOrderId ? 'ORDER_FORM' : 'DIRECT'),
      sourceOrderId: payload.sourceOrderId || '',
      sourceOrderNumberSnapshot: orderMap[payload.sourceOrderId]?.orderNumber || '',
      clientId: payload.clientId || '',
      supplierId: payload.supplierAccountId || '',
      supplierAccountId: payload.supplierAccountId || '',
      publicationId: derivedPubId,
      publicationOrChannel: pubMap[derivedPubId]?.name || '',
      executiveId: payload.executiveId || '',
      caption: (payload.caption || '').trim(),
      scheme: (payload.scheme || '').trim(),
      request: (payload.request || '').trim(),
      specialInstructions: (payload.specialInstructions || '').trim(),
      roDoneBy: (payload.roDoneBy || 'admin').trim(),
      programmeId: payload.programmeId || '',
      product: (payload.product || '').trim(),
      keyNumber: (payload.keyNumber || '').trim(),
      attachmentIds: payload.attachmentIds || [],
      lifecycleStatus: payload.lifecycleStatus || 'Draft',
      amount: totals.totalClientValue,
      totalClientValue: totals.totalClientValue,
      totalSupplierValue: totals.totalSupplierValue,
      estimatedMargin: totals.estimatedMargin,
      clientNameSnapshot: clientMap[payload.clientId]?.name || '',
      supplierNameSnapshot: supplierMap[payload.supplierAccountId]?.name || '',
      programmeNameSnapshot: edMap[payload.programmeId]?.name || '',
      executiveNameSnapshot: execMap[payload.executiveId]?.name || '',
      auditHistory: [],
      createdBy: payload.createdBy || 'admin',
      createdAt: now,
      updatedAt: now,
      issuedBy: isIssuedNow ? payload.roDoneBy || 'admin' : '',
      issuedAt: isIssuedNow ? now : null,
      cancelledAt: null,
      cancellationReason: '',
      entries: normalizedEntries,
    };

    mockDataService.saveCollection(COLLECTION, [...list, record]);
    const finalDb = mockDataService.getDatabase();
    return mockDelay(enrichReleaseOrder(record, finalDb), 80);
  },

  async duplicateReleaseOrder(sourceId, { companyId, branchId, financialYearId, createdBy = 'admin' }) {
    const db = mockDataService.getDatabase();
    const source = (db[COLLECTION] || []).find((r) => r.id === sourceId);
    if (!source) throw new Error('Source Release Order not found.');

    const targetCompany = companyId || source.companyId;
    const targetBranch = branchId || source.branchId;
    const targetFy = financialYearId || source.financialYearId;

    const nextNumber = await roNumberService.previewNextRONumber({
      companyId: targetCompany,
      branchId: targetBranch,
      financialYearId: targetFy,
      mediaType: source.mediaType,
    });

    const today = new Date().toISOString().slice(0, 10);
    const roDate = isDateWithinFinancialYear(today, targetFy) ? today : source.roDate;

    const clonedEntries = (source.entries || []).map((e) => ({
      ...e,
      id: masterService.generateId(source.mediaType === 'Electronic' ? 'ROE-E' : 'ROE-P'),
      releaseOrderId: '',
      sourceOrderEntryId: '', // Never duplicate active Order Form release relationships
      executionStatus: 'Pending',
      billingStatus: 'Not Billed',
      actualExecutionDate: '',
      actualExecutionTime: '',
      actualDurationSeconds: 0,
      executionRemarks: '',
      proofAttachmentIds: [],
      clientBillId: '',
      publisherBillId: '',
    }));

    return this._persistRO({
      ...source,
      id: undefined,
      companyId: targetCompany,
      branchId: targetBranch,
      financialYearId: targetFy,
      roNumber: nextNumber,
      roDate,
      sourceType: 'DIRECT',
      sourceOrderId: '',
      lifecycleStatus: 'Draft',
      issuedBy: '',
      issuedAt: null,
      cancelledAt: null,
      cancellationReason: '',
      createdBy,
      entries: clonedEntries,
    });
  },

  async cancelReleaseOrder(roId, reason = '') {
    if (!USE_MOCK_API) {
      return apiClient.post(`/billing/release-orders/${roId}/cancel`, { reason });
    }
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((r) => r.id === roId);
    if (!existing) throw new Error('Release Order not found.');
    if ((existing.lifecycleStatus || 'Issued') === 'Cancelled') {
      throw new Error('Release Order is already cancelled.');
    }

    const enriched = enrichReleaseOrder(existing, db);
    if (enriched.hasExecutedOrBilledEntries) {
      throw new Error(
        'Cannot cancel: this Release Order already has Published/Telecast or Billed entries. Use formal reversal/credit-note correction workflow in Phase 7.'
      );
    }

    if (!String(reason || '').trim()) {
      throw new Error('Cancellation reason is required to cancel a Release Order.');
    }

    const updatedEntries = (existing.entries || []).map((e) => ({
      ...e,
      executionStatus: 'Cancelled',
      cancellationReason: String(reason).trim(),
    }));

    const updated = {
      ...existing,
      lifecycleStatus: 'Cancelled',
      status: 'Cancelled',
      cancelledAt: new Date().toISOString(),
      cancellationReason: String(reason).trim(),
      updatedAt: new Date().toISOString(),
      entries: updatedEntries,
    };

    mockDataService.saveCollection(
      COLLECTION,
      list.map((r) => (r.id === roId ? updated : r))
    );

    if (existing.sourceOrderId) {
      orderService.recalculateOrderReleaseProgress(existing.sourceOrderId);
    }

    return mockDelay(enrichReleaseOrder(updated, mockDataService.getDatabase()), 70);
  },

  async deleteDraft(roId) {
    if (!USE_MOCK_API) {
      return apiClient.delete(`/billing/release-orders/${roId}`);
    }
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((r) => r.id === roId);
    if (!existing) throw new Error('Release Order not found.');
    if ((existing.lifecycleStatus || 'Issued') !== 'Draft') {
      throw new Error(
        `Only Draft Release Orders can be deleted. Current status is "${existing.lifecycleStatus}". Use Cancel RO instead.`
      );
    }
    mockDataService.saveCollection(
      COLLECTION,
      list.filter((r) => r.id !== roId)
    );
    return mockDelay({ deleted: true }, 60);
  },

  /**
   * Future Phase 7 Client/Publisher billing readiness hooks.
   */
  async getEligibleClientBillingEntries({ companyId, branchId = '', financialYearId = '', mediaType = '' } = {}) {
    const ros = await this.getReleaseOrders({
      companyId,
      branchId,
      financialYearId,
      mediaType,
      lifecycleStatus: 'Issued',
    });
    return ros.flatMap((ro) =>
      (ro.entries || [])
        .filter(
          (e) =>
            (e.executionStatus === 'Published' || e.executionStatus === 'Telecast') &&
            e.billingStatus !== 'Billed to Client'
        )
        .map((e) => ({ ...e, roNumber: ro.roNumber, clientId: ro.clientId, clientName: ro.clientName }))
    );
  },

  async getEligiblePublisherBillingEntries({ companyId, branchId = '', financialYearId = '', mediaType = '' } = {}) {
    const ros = await this.getReleaseOrders({
      companyId,
      branchId,
      financialYearId,
      mediaType,
      lifecycleStatus: 'Issued',
    });
    return ros.flatMap((ro) =>
      (ro.entries || [])
        .filter(
          (e) =>
            (e.executionStatus === 'Published' || e.executionStatus === 'Telecast') &&
            !e.publisherBillId
        )
        .map((e) => ({
          ...e,
          roNumber: ro.roNumber,
          supplierAccountId: ro.supplierAccountId,
          supplierName: ro.supplierName,
        }))
    );
  },

  /**
   * Synchronizes entry-level and header-level Client Billing statuses independently
   * from Execution Status and Publisher Billing Status.
   * Does not mark an entire RO as billed if only a subset of its eligible entries are billed.
   */
  syncClientBillingRelationships({ entryIds = [], clientBillId = '', action = 'LINK' }) {
    const targetSet = new Set((entryIds || []).filter(Boolean));
    if (targetSet.size === 0) return;

    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const activeIssuedBills = (db.clientBills || []).filter(
      (b) => (b.lifecycleStatus || 'Issued') === 'Issued'
    );
    const activeEntryBillMap = new Map();
    for (const bill of activeIssuedBills) {
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) {
          activeEntryBillMap.set(e.releaseOrderEntryId, bill.id);
        }
      }
    }

    const updatedList = list.map((ro) => {
      const touchesRo = (ro.entries || []).some((e) => targetSet.has(e.id));
      if (!touchesRo) return ro;

      const nextEntries = (ro.entries || []).map((entry) => {
        if (!targetSet.has(entry.id)) return entry;
        if (action === 'LINK') {
          return {
            ...entry,
            billingStatus: 'Billed to Client',
            clientBillId,
          };
        }
        // UNLINK on valid unallocated cancellation: restore Not Billed if no other active bill owns entry
        const remainingBillId = activeEntryBillMap.get(entry.id) || '';
        return {
          ...entry,
          billingStatus: remainingBillId ? 'Billed to Client' : 'Not Billed',
          clientBillId: remainingBillId,
        };
      });

      const billableEntries = nextEntries.filter((e) => e.executionStatus !== 'Cancelled');
      const billedCount = billableEntries.filter(
        (e) => e.billingStatus === 'Billed to Client' || Boolean(e.clientBillId)
      ).length;

      let roBillingStatus = 'Not Billed';
      if (billableEntries.length > 0 && billedCount === billableEntries.length) {
        roBillingStatus = 'Billed to Client';
      } else if (billedCount > 0) {
        roBillingStatus = 'Partially Billed';
      }

      return {
        ...ro,
        billingStatus: roBillingStatus,
        billedToClient: roBillingStatus === 'Billed to Client',
        updatedAt: new Date().toISOString(),
        entries: nextEntries,
      };
    });

    mockDataService.saveCollection(COLLECTION, updatedList);
  },

  /**
   * Synchronizes entry-level and header-level Supplier Billing statuses independently
   * from Execution Status and Client Billing Status.
   */
  syncSupplierBillingRelationships({
    entryIds = [],
    supplierBillId = '',
    mediaType = 'Print',
    action = 'LINK',
  }) {
    const targetSet = new Set((entryIds || []).filter(Boolean));
    if (targetSet.size === 0) return;

    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const activeSupBills = (
      mediaType === 'Electronic' ? db.channelBills || [] : db.publisherBills || []
    ).filter((b) => (b.lifecycleStatus || 'Recorded') === 'Recorded');

    const activeEntrySupMap = new Map();
    for (const bill of activeSupBills) {
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) activeEntrySupMap.set(e.releaseOrderEntryId, bill.id);
      }
    }

    const updatedList = list.map((ro) => {
      const touchesRo = (ro.entries || []).some((e) => targetSet.has(e.id));
      if (!touchesRo) return ro;

      const nextEntries = (ro.entries || []).map((entry) => {
        if (!targetSet.has(entry.id)) return entry;
        if (action === 'LINK') {
          return {
            ...entry,
            publisherBillingStatus: 'Billed',
            publisherBillId: supplierBillId,
          };
        }
        const remainingId = activeEntrySupMap.get(entry.id) || '';
        return {
          ...entry,
          publisherBillingStatus: remainingId ? 'Billed' : 'Not Billed',
          publisherBillId: remainingId,
        };
      });

      const billableEntries = nextEntries.filter((e) => e.executionStatus !== 'Cancelled');
      const billedCount = billableEntries.filter(
        (e) => e.publisherBillingStatus === 'Billed' || Boolean(e.publisherBillId)
      ).length;

      let roSupStatus = 'Not Billed';
      if (billableEntries.length > 0 && billedCount === billableEntries.length) {
        roSupStatus = 'Fully Billed';
      } else if (billedCount > 0) {
        roSupStatus = 'Partially Billed';
      }

      return {
        ...ro,
        publisherBillingStatus: roSupStatus,
        publisherBillLogged: roSupStatus === 'Fully Billed',
        updatedAt: new Date().toISOString(),
        entries: nextEntries,
      };
    });

    mockDataService.saveCollection(COLLECTION, updatedList);
  },
};
