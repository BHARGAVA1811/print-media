import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import { orderNumberService } from './orderNumberService';
import { branchService } from './branchService';
import {
  calculateElectronicOrderTotals,
  calculatePrintOrderTotals,
  isDateWithinFinancialYear,
} from '../utils/orderCalculationUtils';

const COLLECTION = 'orderForms';

export const ORDER_STATUSES = [
  'Draft',
  'Confirmed',
  'Partially Released',
  'Released',
  'Cancelled',
];

function computeOrderTotals(mediaType, entries = []) {
  if (mediaType === 'Electronic') {
    const totals = calculateElectronicOrderTotals(entries);
    return {
      totalClientValue: totals.totalClientValue,
      totalSupplierValue: totals.totalMediaCompanyValue,
      estimatedMargin: totals.estimatedGrossMargin,
    };
  }
  const totals = calculatePrintOrderTotals(entries);
  return {
    totalClientValue: totals.totalClientValue,
    totalSupplierValue: totals.totalPublisherValue,
    estimatedMargin: totals.estimatedGrossMargin,
  };
}

export function getLinkedReleaseOrders(db, order) {
  if (!order) return [];
  const explicitlyLinkedIds = new Set(order.linkedReleaseOrderIds || []);
  return (db.releaseOrders || []).filter((ro) => {
    if (ro.sourceOrderId && ro.sourceOrderId === order.id) return true;
    if (ro.orderFormId && ro.orderFormId === order.id) return true;
    if (explicitlyLinkedIds.has(ro.id)) return true;
    return false;
  });
}

export function enrichOrderRecord(order, db) {
  const clientMap = mockDataService.getClientMap();
  const supplierMap = mockDataService.getSupplierMap();
  const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));
  const edMap = Object.fromEntries((db.editions || []).map((e) => [e.id, e]));
  const posMap = Object.fromEntries((db.positions || []).map((p) => [p.id, p]));
  const lngMap = Object.fromEntries((db.languages || []).map((l) => [l.id, l]));
  const execMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));

  const entries = (order.entries || []).map((entry) => {
    const pubId = order.mediaType === 'Electronic' ? entry.channelId : entry.publicationId;
    return {
      ...entry,
      publicationName: pubMap[pubId]?.name || entry.publicationName || '—',
      channelName: pubMap[pubId]?.name || entry.channelName || '—',
      editionName: edMap[entry.editionId]?.name || entry.editionName || '—',
      positionName: posMap[entry.positionId]?.name || entry.positionName || '—',
      spotName: posMap[entry.spotId]?.name || entry.spotName || '—',
      languageName: lngMap[entry.languageId]?.name || entry.languageName || '—',
    };
  });

  const linkedRos = getLinkedReleaseOrders(db, order);
  const firstEntry = entries[0];
  const derivedPubId =
    order.publicationId ||
    (order.mediaType === 'Electronic' ? firstEntry?.channelId : firstEntry?.publicationId) ||
    '';

  const totals = computeOrderTotals(order.mediaType, entries);

  return {
    ...order,
    orderDate: order.orderDate || order.transactionDate || '',
    transactionDate: order.orderDate || order.transactionDate || '',
    publicationId: derivedPubId,
    clientName: clientMap[order.clientId]?.name || order.clientNameSnapshot || '—',
    supplierName: supplierMap[order.supplierAccountId]?.name || order.supplierNameSnapshot || '—',
    publicationName: pubMap[derivedPubId]?.name || order.publicationNameSnapshot || '—',
    programmeName: edMap[order.programmeId]?.name || order.programmeNameSnapshot || '—',
    executiveName: execMap[order.executiveId]?.name || order.executiveNameSnapshot || '—',
    entryCount: entries.length,
    entries,
    totalClientValue: totals.totalClientValue,
    totalSupplierValue: totals.totalSupplierValue,
    estimatedMargin: totals.estimatedMargin,
    linkedReleaseOrders: linkedRos,
    hasReleaseOrders: linkedRos.length > 0,
  };
}

export const orderService = {
  async getExecutives({ companyId = '', branchId = '', includeInactive = false } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/executives', { params: { companyId, branchId } });
    }
    const db = mockDataService.getDatabase();
    const list = (db.executives || [])
      .filter((e) => !companyId || e.companyId === companyId)
      .filter((e) => includeInactive || e.status === 'Active')
      .sort((a, b) => {
        const aBranchMatch = branchId && a.branchId === branchId ? 0 : 1;
        const bBranchMatch = branchId && b.branchId === branchId ? 0 : 1;
        if (aBranchMatch !== bBranchMatch) return aBranchMatch - bBranchMatch;
        return a.name.localeCompare(b.name);
      });
    return mockDelay(list, 40);
  },

  async getOrderForms(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/order-forms', { params: scope });
    }
    const db = mockDataService.getDatabase();
    const filtered = mockDataService
      .filterByScope(db[COLLECTION] || [], {
        companyId: scope.companyId,
        branchId: scope.branchId,
        financialYearId: scope.financialYearId,
      })
      .filter((o) => !scope.mediaType || o.mediaType === scope.mediaType)
      .filter((o) => !scope.status || scope.status === 'all' || o.status === scope.status)
      .filter((o) => !scope.clientId || o.clientId === scope.clientId)
      .filter((o) => !scope.supplierAccountId || o.supplierAccountId === scope.supplierAccountId)
      .filter((o) => !scope.executiveId || o.executiveId === scope.executiveId)
      .filter((o) => {
        if (!scope.startDate && !scope.endDate) return true;
        const d = o.orderDate || o.transactionDate || '';
        if (scope.startDate && d < scope.startDate) return false;
        if (scope.endDate && d > scope.endDate) return false;
        return true;
      })
      .map((o) => enrichOrderRecord(o, db))
      .filter((o) => !scope.publicationId || o.publicationId === scope.publicationId || o.entries.some((e) => (e.publicationId || e.channelId) === scope.publicationId))
      .sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || '') || b.orderNumber.localeCompare(a.orderNumber));

    return mockDelay(filtered, 70);
  },

  async getOrderById(id, companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/order-forms/${id}`, { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const match = (db[COLLECTION] || []).find(
      (o) => o.id === id && (!companyId || o.companyId === companyId)
    );
    return mockDelay(match ? enrichOrderRecord(match, db) : null, 60);
  },

  async checkReleaseOrderDependencies(orderId) {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/order-forms/${orderId}/release-dependencies`);
    }
    const db = mockDataService.getDatabase();
    const order = (db[COLLECTION] || []).find((o) => o.id === orderId);
    if (!order) return { hasDependencies: false, releaseOrders: [], linkedEntryIds: [] };
    const linked = getLinkedReleaseOrders(db, order);
    const activeLinked = linked.filter(
      (r) => (r.lifecycleStatus || 'Issued') === 'Issued' && r.status !== 'Cancelled'
    );
    const linkedEntryIds = Array.from(
      new Set(
        activeLinked.flatMap((r) => [
          ...(r.orderEntryIds || []),
          ...(r.entries || []).map((e) => e.sourceOrderEntryId).filter(Boolean),
        ])
      )
    );
    return {
      hasDependencies:
        activeLinked.length > 0 ||
        order.status === 'Released' ||
        order.status === 'Partially Released',
      releaseOrders: activeLinked,
      linkedEntryIds,
    };
  },

  async generateOrderNumber(params) {
    return orderNumberService.previewNextOrderNumber(params);
  },

  async saveDraft(payload, existingId = null) {
    if (!payload.companyId || !payload.branchId || !payload.financialYearId) {
      throw new Error('Company, Branch, and Financial Year are required even for Draft orders.');
    }
    if (!payload.orderDate) {
      throw new Error('Order Date is required.');
    }
    if (!isDateWithinFinancialYear(payload.orderDate, payload.financialYearId)) {
      throw new Error(`Order Date must fall within Financial Year ${payload.financialYearId}.`);
    }
    return this._persistOrder({ ...payload, status: 'Draft' }, existingId);
  },

  async confirmOrder(payload, existingId = null, validatorFn = null) {
    if (typeof validatorFn === 'function') {
      validatorFn(payload);
    }
    if (!Array.isArray(payload.entries) || payload.entries.length === 0) {
      throw new Error('Add at least one valid advertisement entry before confirming the order.');
    }
    if (!isDateWithinFinancialYear(payload.orderDate, payload.financialYearId)) {
      throw new Error(`Order Date must fall within Financial Year ${payload.financialYearId}.`);
    }

    const db = mockDataService.getDatabase();
    let nextStatus = 'Confirmed';
    if (existingId) {
      const existing = (db[COLLECTION] || []).find((o) => o.id === existingId);
      if (existing && (existing.status === 'Partially Released' || existing.status === 'Released')) {
        nextStatus = existing.status;
      }
    }

    return this._persistOrder({ ...payload, status: nextStatus }, existingId);
  },

  async _persistOrder(payload, existingId = null) {
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const now = new Date().toISOString();
    const mediaType = payload.mediaType || 'Print';
    const orderId = existingId || masterService.generateId('OF');
    if (!existingId) {
      branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
    }

    const normalizedEntries = (payload.entries || []).map((entry) => ({
      ...entry,
      id: entry.id || masterService.generateId(mediaType === 'Electronic' ? 'OFE-E' : 'OFE-P'),
      orderId,
    }));

    const totals = computeOrderTotals(mediaType, normalizedEntries);

    const clientMap = mockDataService.getClientMap();
    const supplierMap = mockDataService.getSupplierMap();
    const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));
    const edMap = Object.fromEntries((db.editions || []).map((e) => [e.id, e]));
    const execMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));

    if (existingId) {
      const existing = list.find((o) => o.id === existingId);
      if (!existing) throw new Error('Order record not found.');
      if (existing.branchId !== payload.branchId) {
        branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
      }
      if (existing.status === 'Cancelled') {
        throw new Error('Cancelled orders cannot be modified. Duplicate the order instead.');
      }

      const deps = await this.checkReleaseOrderDependencies(existingId);
      if (deps.hasDependencies) {
        if (
          existing.clientId !== payload.clientId ||
          existing.supplierAccountId !== payload.supplierAccountId ||
          existing.branchId !== payload.branchId
        ) {
          throw new Error(
            'Branch, Client, and Supplier cannot be changed because Release Order(s) reference this order.'
          );
        }
        const remainingIds = new Set(normalizedEntries.map((e) => e.id));
        const removedLinked = (existing.entries || []).filter(
          (e) =>
            !remainingIds.has(e.id) &&
            (deps.linkedEntryIds.includes(e.id) || deps.releaseOrders.length > 0)
        );
        if (deps.linkedEntryIds.some((lid) => !remainingIds.has(lid))) {
          throw new Error('Cannot delete advertisement entries already linked to active Release Orders.');
        }
        if (removedLinked.length > 0 && normalizedEntries.length === 0) {
          throw new Error('Cannot remove all entries from an order referenced by Release Orders.');
        }
      }

      const candidateNo = String(payload.orderNumber || existing.orderNumber).trim().toUpperCase();
      if (
        !orderNumberService.isOrderNumberUnique({
          companyId: existing.companyId,
          financialYearId: existing.financialYearId,
          orderNumber: candidateNo,
          excludeId: existingId,
        })
      ) {
        throw new Error(`Order Number "${candidateNo}" already exists in this Financial Year.`);
      }

      const updated = {
        ...existing,
        ...payload,
        id: existingId,
        orderNumber: candidateNo,
        transactionDate: payload.orderDate,
        entries: normalizedEntries,
        totalClientValue: totals.totalClientValue,
        totalSupplierValue: totals.totalSupplierValue,
        estimatedMargin: totals.estimatedMargin,
        clientNameSnapshot: clientMap[payload.clientId]?.name || existing.clientNameSnapshot || '',
        supplierNameSnapshot: supplierMap[payload.supplierAccountId]?.name || existing.supplierNameSnapshot || '',
        publicationNameSnapshot: pubMap[payload.publicationId]?.name || existing.publicationNameSnapshot || '',
        programmeNameSnapshot: edMap[payload.programmeId]?.name || existing.programmeNameSnapshot || '',
        executiveNameSnapshot: execMap[payload.executiveId]?.name || existing.executiveNameSnapshot || '',
        updatedAt: now,
      };

      mockDataService.saveCollection(
        COLLECTION,
        list.map((o) => (o.id === existingId ? updated : o))
      );
      return mockDelay(enrichOrderRecord(updated, mockDataService.getDatabase()), 90);
    }

    const assignedNumber = orderNumberService.reserveOrderNumber({
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      mediaType,
      candidateNumber: payload.orderNumber,
    });

    const record = {
      id: orderId,
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      orderNumber: assignedNumber,
      orderDate: payload.orderDate,
      transactionDate: payload.orderDate,
      mediaType,
      clientId: payload.clientId || '',
      supplierAccountId: payload.supplierAccountId || '',
      publicationId: payload.publicationId || '',
      executiveId: payload.executiveId || '',
      caption: (payload.caption || '').trim(),
      scheme: (payload.scheme || '').trim(),
      request: (payload.request || '').trim(),
      product: (payload.product || '').trim(),
      programmeId: payload.programmeId || '',
      keyNumber: (payload.keyNumber || '').trim(),
      status: payload.status || 'Draft',
      attachmentIds: payload.attachmentIds || [],
      linkedReleaseOrderIds: [],
      totalClientValue: totals.totalClientValue,
      totalSupplierValue: totals.totalSupplierValue,
      estimatedMargin: totals.estimatedMargin,
      clientNameSnapshot: clientMap[payload.clientId]?.name || '',
      supplierNameSnapshot: supplierMap[payload.supplierAccountId]?.name || '',
      publicationNameSnapshot: pubMap[payload.publicationId]?.name || '',
      programmeNameSnapshot: edMap[payload.programmeId]?.name || '',
      executiveNameSnapshot: execMap[payload.executiveId]?.name || '',
      createdBy: payload.createdBy || 'admin',
      createdAt: now,
      updatedAt: now,
      cancelledAt: null,
      cancellationReason: '',
      entries: normalizedEntries,
    };

    mockDataService.saveCollection(COLLECTION, [...list, record]);
    return mockDelay(enrichOrderRecord(record, mockDataService.getDatabase()), 90);
  },

  async duplicateOrder(sourceId, { companyId, branchId, financialYearId, createdBy = 'admin' }) {
    const db = mockDataService.getDatabase();
    const source = (db[COLLECTION] || []).find((o) => o.id === sourceId);
    if (!source) throw new Error('Source order not found.');

    const targetCompany = companyId || source.companyId;
    const targetBranch = branchId || source.branchId;
    const targetFy = financialYearId || source.financialYearId;

    const nextNumber = await orderNumberService.previewNextOrderNumber({
      companyId: targetCompany,
      branchId: targetBranch,
      financialYearId: targetFy,
      mediaType: source.mediaType,
    });

    const today = new Date().toISOString().slice(0, 10);
    const defaultDate = isDateWithinFinancialYear(today, targetFy)
      ? today
      : source.orderDate;

    const newEntries = (source.entries || []).map((e) => ({
      ...e,
      id: masterService.generateId(source.mediaType === 'Electronic' ? 'OFE-E' : 'OFE-P'),
      orderId: '',
    }));

    return this._persistOrder({
      ...source,
      id: undefined,
      companyId: targetCompany,
      branchId: targetBranch,
      financialYearId: targetFy,
      orderNumber: nextNumber,
      orderDate: defaultDate,
      status: 'Draft',
      linkedReleaseOrderIds: [],
      attachmentIds: [],
      cancelledAt: null,
      cancellationReason: '',
      createdBy,
      entries: newEntries,
    });
  },

  async cancelOrder(orderId, reason = '') {
    if (!USE_MOCK_API) {
      return apiClient.post(`/billing/order-forms/${orderId}/cancel`, { reason });
    }
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((o) => o.id === orderId);
    if (!existing) throw new Error('Order not found.');
    if (existing.status === 'Cancelled') throw new Error('Order is already cancelled.');

    const deps = await this.checkReleaseOrderDependencies(orderId);
    if (deps.hasDependencies) {
      throw new Error(
        `Cannot cancel: ${deps.releaseOrders.length || 1} active Release Order(s) reference this order.`
      );
    }

    if (existing.status !== 'Draft' && !String(reason || '').trim()) {
      throw new Error('Cancellation reason is required to cancel a confirmed order.');
    }

    const updated = {
      ...existing,
      status: 'Cancelled',
      cancelledAt: new Date().toISOString(),
      cancellationReason: String(reason || '').trim() || 'Cancelled by user.',
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      COLLECTION,
      list.map((o) => (o.id === orderId ? updated : o))
    );
    return mockDelay(enrichOrderRecord(updated, mockDataService.getDatabase()), 80);
  },

  async deleteDraft(orderId) {
    if (!USE_MOCK_API) {
      return apiClient.delete(`/billing/order-forms/${orderId}`);
    }
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((o) => o.id === orderId);
    if (!existing) throw new Error('Order not found.');
    if (existing.status !== 'Draft') {
      throw new Error(
        `Only Draft orders can be deleted. Current status is "${existing.status}" — use Cancel Order instead.`
      );
    }

    const deps = await this.checkReleaseOrderDependencies(orderId);
    if (deps.hasDependencies) {
      throw new Error('Cannot delete draft because release order references exist.');
    }

    mockDataService.saveCollection(
      COLLECTION,
      list.filter((o) => o.id !== orderId)
    );
    return mockDelay({ deleted: true }, 70);
  },

  /**
   * Recalculates source Order Form status dynamically from actual active Issued Release Orders.
   * Never allows manual status override for Partially Released / Released.
   */
  recalculateOrderReleaseProgress(orderId) {
    if (!orderId) return null;
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const order = list.find((o) => o.id === orderId);
    if (!order || order.status === 'Draft' || order.status === 'Cancelled') {
      return null;
    }

    const activeRos = (db.releaseOrders || []).filter(
      (ro) =>
        (ro.sourceOrderId === orderId || ro.orderFormId === orderId) &&
        (ro.lifecycleStatus || 'Issued') === 'Issued' &&
        ro.status !== 'Cancelled'
    );

    const activeReleasedEntryIds = new Set(
      activeRos.flatMap((ro) =>
        (ro.entries || [])
          .filter((e) => e.executionStatus !== 'Cancelled')
          .map((e) => e.sourceOrderEntryId)
          .filter(Boolean)
      )
    );

    const totalEntries = (order.entries || []).length;
    const releasedCount = (order.entries || []).filter((e) =>
      activeReleasedEntryIds.has(e.id)
    ).length;

    let nextStatus = 'Confirmed';
    if (totalEntries > 0 && releasedCount >= totalEntries) {
      nextStatus = 'Released';
    } else if (releasedCount > 0) {
      nextStatus = 'Partially Released';
    }

    const updatedOrder = {
      ...order,
      status: nextStatus,
      linkedReleaseOrderIds: activeRos.map((r) => r.id),
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      COLLECTION,
      list.map((o) => (o.id === orderId ? updatedOrder : o))
    );
    return updatedOrder;
  },

  /**
   * Phase 6 integration endpoint: returns Confirmed / Partially Released orders with released/available entry counts.
   */
  async getEligibleOrdersForRelease({ companyId, branchId = '', financialYearId = '', mediaType = '' } = {}) {
    const orders = await this.getOrderForms({ companyId, branchId, financialYearId, mediaType });
    const db = mockDataService.getDatabase();
    const activeReleasedSet = new Set(
      (db.releaseOrders || [])
        .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued' && ro.status !== 'Cancelled')
        .flatMap((ro) =>
          (ro.entries || [])
            .filter((e) => e.executionStatus !== 'Cancelled')
            .map((e) => e.sourceOrderEntryId)
            .filter(Boolean)
        )
    );

    return orders
      .filter((o) => o.status === 'Confirmed' || o.status === 'Partially Released')
      .map((order) => {
        const releasedEntryIds = (order.entries || [])
          .filter((e) => activeReleasedSet.has(e.id))
          .map((e) => e.id);
        const availableCount = (order.entries || []).length - releasedEntryIds.length;
        return {
          ...order,
          totalEntries: (order.entries || []).length,
          releasedEntryIds,
          releasedCount: releasedEntryIds.length,
          availableCount,
        };
      })
      .filter((o) => o.availableCount > 0);
  },

  /**
   * Phase 6 integration endpoint: returns eligible Confirmed/Partially Released entries
   * not yet linked to active Issued Release Orders.
   */
  async getEligibleConfirmedEntries({ companyId, branchId = '', financialYearId = '', mediaType = '' } = {}) {
    const eligibleOrders = await this.getEligibleOrdersForRelease({
      companyId,
      branchId,
      financialYearId,
      mediaType,
    });
    return eligibleOrders.flatMap((order) => {
      const releasedSet = new Set(order.releasedEntryIds || []);
      return (order.entries || [])
        .filter((e) => !releasedSet.has(e.id))
        .map((entry) => ({
          ...entry,
          orderNumber: order.orderNumber,
          orderDate: order.orderDate,
          clientId: order.clientId,
          clientName: order.clientName,
          supplierAccountId: order.supplierAccountId,
          supplierName: order.supplierName,
          mediaType: order.mediaType,
        }));
    });
  },
};
