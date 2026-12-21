import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import { clientBillNumberService } from './clientBillNumberService';
import { releaseOrderService, enrichReleaseOrder } from './releaseOrderService';
import { branchService } from './branchService';
import { isDateWithinFinancialYear } from '../utils/orderCalculationUtils';
import {
  DEFAULT_ELECTRONIC_TAX_RATE,
  DEFAULT_PRINT_TAX_RATE,
  calculateClientBillTotals,
  deriveClientBillPaymentSummary,
  normalizeClientBillEntry,
  roundCurrency,
  validateClientBillFinancials,
} from '../utils/clientBillCalculationUtils';

const COLLECTION = 'clientBills';

export const BILL_LIFECYCLE_STATUSES = ['Draft', 'Issued', 'Cancelled'];
export const BILL_PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Paid', 'Overdue'];

function getActiveBilledEntryIds(db, excludeBillId = null) {
  const map = new Map();
  for (const bill of db[COLLECTION] || []) {
    if (bill.id === excludeBillId) continue;
    if ((bill.lifecycleStatus || 'Issued') !== 'Issued') continue;
    for (const entry of bill.entries || []) {
      if (entry.releaseOrderEntryId) {
        map.set(entry.releaseOrderEntryId, { billId: bill.id, billNumber: bill.billNumber });
      }
    }
  }
  return map;
}

function resolveClientSnapshot(clientId, db) {
  const acc = (db.accounts || []).find((a) => a.id === clientId);
  const legacy = (db.clients || []).find((c) => c.id === clientId);
  const cities = Object.fromEntries((db.cities || []).map((c) => [c.id, c]));
  const states = Object.fromEntries((db.states || []).map((s) => [s.id, s]));

  const name = acc?.name || legacy?.name || '';
  const city = cities[acc?.cityId]?.name || legacy?.city || '';
  const stateObj = states[acc?.stateId];
  const billingState = stateObj?.name || '';
  const stateCode = stateObj?.gstStateCode || (acc?.gstin ? String(acc.gstin).slice(0, 2) : '');
  const addressParts = [acc?.address1, acc?.address2, acc?.address3].filter(Boolean);
  if (acc?.pinCode) addressParts.push(`PIN ${acc.pinCode}`);

  return {
    billingNameSnapshot: name,
    billingAddressSnapshot: addressParts.join(', '),
    city,
    billingState,
    stateCode,
    placeOfSupply: billingState && stateCode ? `${stateCode} - ${billingState}` : billingState || city,
    clientGstinSnapshot: acc?.gstin || legacy?.gstin || '',
    clientMobileSnapshot: acc?.mobile || acc?.phone || '',
    clientEmailSnapshot: acc?.email || '',
    creditDays: Number.isFinite(Number(acc?.creditDays)) ? Number(acc.creditDays) : null,
  };
}

export function enrichClientBill(bill, db) {
  const clientMap = mockDataService.getClientMap();
  const allocations = db.receiptAllocations || [];
  const summary = deriveClientBillPaymentSummary(bill, allocations);

  const entries = (bill.entries || []).map((e) => normalizeClientBillEntry(e));
  const distinctRoNumbers = Array.from(
    new Set(entries.map((e) => e.releaseOrderNumber).filter(Boolean))
  );

  return {
    ...bill,
    billDate: bill.billDate || bill.transactionDate || '',
    transactionDate: bill.billDate || bill.transactionDate || '',
    clientName: bill.billingNameSnapshot || clientMap[bill.clientId]?.name || bill.clientId || '—',
    billToClient: bill.billToClient || bill.billingNameSnapshot || clientMap[bill.clientId]?.name || '—',
    lifecycleStatus: bill.lifecycleStatus || 'Issued',
    receivedAmount: summary.receivedAmount,
    outstandingAmount: summary.outstandingAmount,
    paymentStatus: summary.paymentStatus,
    isOverdue: summary.isOverdue,
    overdueDays: summary.overdueDays,
    entryCount: entries.length,
    roCount: distinctRoNumbers.length,
    roNumbersLabel: distinctRoNumbers.join(', ') || '—',
    grandTotal: roundCurrency(bill.grandTotal ?? bill.totalAmount ?? 0),
    totalAmount: roundCurrency(bill.grandTotal ?? bill.totalAmount ?? 0),
    entries,
  };
}

export const clientBillService = {
  async getClientBills(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/client-bills', { params: scope });
    }

    const db = mockDataService.getDatabase();
    const list = mockDataService
      .filterByScope(db[COLLECTION] || [], {
        companyId: scope.companyId,
        branchId: scope.branchId,
        financialYearId: scope.financialYearId,
      })
      .filter((b) => !scope.mediaType || b.mediaType === scope.mediaType)
      .filter((b) => !scope.clientId || b.clientId === scope.clientId)
      .map((b) => enrichClientBill(b, db))
      .filter((b) => !scope.lifecycleStatus || scope.lifecycleStatus === 'all' || b.lifecycleStatus === scope.lifecycleStatus)
      .filter((b) => {
        if (!scope.paymentStatus || scope.paymentStatus === 'all') return true;
        if (scope.paymentStatus === 'Overdue') return b.isOverdue;
        return b.paymentStatus === scope.paymentStatus;
      })
      .filter((b) => {
        if (!scope.billStartDate && !scope.billEndDate) return true;
        if (scope.billStartDate && b.billDate < scope.billStartDate) return false;
        if (scope.billEndDate && b.billDate > scope.billEndDate) return false;
        return true;
      })
      .filter((b) => {
        if (!scope.dueStartDate && !scope.dueEndDate) return true;
        if (scope.dueStartDate && b.dueDate < scope.dueStartDate) return false;
        if (scope.dueEndDate && b.dueDate > scope.dueEndDate) return false;
        return true;
      })
      .filter((b) => {
        if (!scope.roNumber) return true;
        const q = scope.roNumber.trim().toUpperCase();
        return b.roNumbersLabel.toUpperCase().includes(q);
      })
      .filter((b) => {
        if (!scope.billDoneBy) return true;
        const q = scope.billDoneBy.trim().toLowerCase();
        return String(b.billDoneBy || '').toLowerCase().includes(q);
      })
      .sort((a, b) => (b.billDate || '').localeCompare(a.billDate || '') || b.billNumber.localeCompare(a.billNumber));

    return mockDelay(list, 60);
  },

  async getClientBillById(id, companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/client-bills/${id}`, { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const match = (db[COLLECTION] || []).find(
      (b) => b.id === id && (!companyId || b.companyId === companyId)
    );
    return mockDelay(match ? enrichClientBill(match, db) : null, 50);
  },

  async getReceiptAllocations() {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/receipt-allocations');
    }
    const db = mockDataService.getDatabase();
    return mockDelay(db.receiptAllocations || [], 50);
  },

  async getClientProfile(clientId, companyId = '') {
    const db = mockDataService.getDatabase();
    const acc = (db.accounts || []).find(
      (a) => a.id === clientId && (!companyId || a.companyId === companyId)
    );
    if (!acc && !(db.clients || []).some((c) => c.id === clientId)) return null;
    return mockDelay(resolveClientSnapshot(clientId, db), 30);
  },

  async getClientPreviousDue({
    clientId,
    companyId,
    branchId = '',
    excludeBillId = '',
    asOnDate = new Date().toISOString().slice(0, 10),
  }) {
    if (!clientId || !companyId) {
      return mockDelay({ previousDue: 0, openInvoiceCount: 0, asOnDate }, 20);
    }
    const db = mockDataService.getDatabase();
    const allocations = db.receiptAllocations || [];
    const activeBills = (db[COLLECTION] || []).filter(
      (b) =>
        b.companyId === companyId &&
        b.clientId === clientId &&
        (!branchId ||
          branchId === 'ALL' ||
          branchService.matchesBranchScope(b.branchId, branchId, companyId)) &&
        b.id !== excludeBillId &&
        (b.lifecycleStatus || 'Issued') === 'Issued'
    );

    let previousDue = 0;
    let openInvoiceCount = 0;
    for (const bill of activeBills) {
      const summary = deriveClientBillPaymentSummary(bill, allocations, asOnDate);
      if (summary.outstandingAmount > 0) {
        previousDue = roundCurrency(previousDue + summary.outstandingAmount);
        openInvoiceCount += 1;
      }
    }
    return mockDelay({ previousDue, openInvoiceCount, asOnDate }, 30);
  },

  /**
   * Returns eligible RO advertisement entries for billing.
   * Defaults to strictly requiring Published / Telecast execution (allowPreExecution = false).
   */
  async getEligibleROEntries({
    companyId,
    branchId,
    financialYearId,
    clientId,
    mediaType = 'Print',
    excludeBillId = null,
    allowPreExecution = false,
    filters = {},
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/client-bills/eligible-ro-entries', {
        params: { companyId, branchId, financialYearId, clientId, mediaType },
      });
    }
    if (!companyId || !clientId) return mockDelay([], 30);

    const db = mockDataService.getDatabase();
    const activeBilledMap = getActiveBilledEntryIds(db, excludeBillId);
    const isElectronic = mediaType === 'Electronic';
    const requiredExecStatus = isElectronic ? 'Telecast' : 'Published';

    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === mediaType)
      .filter((ro) => ro.clientId === clientId)
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued')
      .map((ro) => enrichReleaseOrder(ro, db));

    const results = [];
    for (const ro of ros) {
      if (filters.supplierAccountId && ro.supplierAccountId !== filters.supplierAccountId) continue;
      if (
        filters.roNumber &&
        !String(ro.roNumber || '').toUpperCase().includes(filters.roNumber.trim().toUpperCase())
      ) {
        continue;
      }
      if (
        filters.sourceOrderNumber &&
        !String(ro.sourceOrderNumber || '').toUpperCase().includes(filters.sourceOrderNumber.trim().toUpperCase())
      ) {
        continue;
      }

      for (const entry of ro.entries || []) {
        if (entry.executionStatus === 'Cancelled') continue;
        if (!allowPreExecution && entry.executionStatus !== requiredExecStatus) continue;
        if (allowPreExecution && entry.executionStatus === 'Not Telecast') continue;

        // Prevent duplicate billing via both entry link and active Issued bills map
        if (activeBilledMap.has(entry.id)) continue;
        if (entry.clientBillId && entry.clientBillId !== excludeBillId && entry.billingStatus === 'Billed to Client') {
          continue;
        }

        const execDate = isElectronic ? entry.telecastDate : entry.publishDate;
        if (filters.startDate && execDate < filters.startDate) continue;
        if (filters.endDate && execDate > filters.endDate) continue;
        if (
          filters.publicationId &&
          (isElectronic ? entry.channelId : entry.publicationId) !== filters.publicationId
        ) {
          continue;
        }
        if (filters.editionId && entry.editionId !== filters.editionId && ro.programmeId !== filters.editionId) {
          continue;
        }

        const designCharges = Number(entry.designCharges || 0);
        const extraCharges = Number(entry.extraAmount || 0);
        const advBase = Number(
          entry.baseValue ?? Math.max(0, Number(entry.clientValue || 0) - designCharges - extraCharges)
        );

        results.push({
          releaseOrderEntryId: entry.id,
          releaseOrderId: ro.id,
          releaseOrderNumber: ro.roNumber,
          roDate: ro.roDate,
          sourceOrderId: ro.sourceOrderId || '',
          sourceOrderNumber: ro.sourceOrderNumber || '',
          companyId: ro.companyId,
          branchId: ro.branchId,
          financialYearId: ro.financialYearId,
          clientId: ro.clientId,
          clientName: ro.clientName,
          supplierAccountId: ro.supplierAccountId,
          supplierName: ro.supplierName,
          mediaType: ro.mediaType,
          publicationOrChannelSnapshot: isElectronic ? entry.channelName : entry.publicationName,
          editionOrProgrammeSnapshot: isElectronic
            ? (ro.programmeName !== '—' ? ro.programmeName : entry.category)
            : entry.editionName,
          positionOrSpotSnapshot: isElectronic ? entry.spotName : entry.positionName,
          advertisementDescription:
            ro.caption || entry.material || entry.category || `${isElectronic ? entry.channelName : entry.publicationName} Ad`,
          executionDate: execDate,
          timeFrom: entry.telecastTimeFrom || '',
          timeTo: entry.telecastTimeTo || '',
          isNextDay: Boolean(entry.isNextDay),
          category: entry.category || '',
          advertisementDimensions: isElectronic
            ? ''
            : `${entry.width || 0} Col × ${entry.height || 0} CM (${entry.totalColumnCM || 0} sq.cm)`,
          duration: isElectronic ? Number(entry.durationSeconds || 0) : 0,
          rateBasis: isElectronic ? entry.clientRateBasis || 'Per 10 Seconds' : 'Per Sq.CM',
          rate: Number(entry.clientRate || 0),
          advertisementBaseValue: advBase,
          extraCharges,
          designCharges,
          lineValue: roundCurrency(advBase + extraCharges + designCharges),
          executionStatus: entry.executionStatus,
          applicableTaxConfiguration: isElectronic ? DEFAULT_ELECTRONIC_TAX_RATE : DEFAULT_PRINT_TAX_RATE,
          taxTreatment: '',
        });
      }
    }

    results.sort((a, b) => (b.executionDate || '').localeCompare(a.executionDate || ''));
    return mockDelay(results, 60);
  },

  async checkEntriesAvailability(releaseOrderEntryIds = [], excludeBillId = null) {
    const db = mockDataService.getDatabase();
    const activeMap = getActiveBilledEntryIds(db, excludeBillId);
    const conflicts = [];
    for (const entryId of releaseOrderEntryIds) {
      const hit = activeMap.get(entryId);
      if (hit) {
        conflicts.push({ releaseOrderEntryId: entryId, ...hit });
      }
    }
    return conflicts;
  },

  async saveDraft(payload, existingId = null) {
    if (!payload.companyId || !payload.branchId || !payload.financialYearId) {
      throw new Error('Company, Branch, and Financial Year are required even for Draft invoices.');
    }
    if (!payload.billDate) {
      throw new Error('Bill Date is required.');
    }
    if (!isDateWithinFinancialYear(payload.billDate, payload.financialYearId)) {
      throw new Error(`Bill Date must fall within Financial Year ${payload.financialYearId}.`);
    }
    return this._persistBill({ ...payload, lifecycleStatus: 'Draft' }, existingId);
  },

  async issueClientBill(payload, existingId = null, mediaValidatorFn = null) {
    if (!payload.companyId || !payload.branchId || !payload.financialYearId) {
      throw new Error('Company, Branch, and Financial Year are required.');
    }
    if (!payload.clientId) {
      throw new Error('Select an active Client before issuing an invoice.');
    }
    if (!payload.billDate || !isDateWithinFinancialYear(payload.billDate, payload.financialYearId)) {
      throw new Error(`Bill Date must fall within Financial Year ${payload.financialYearId}.`);
    }
    if (payload.dueDate && payload.dueDate < payload.billDate) {
      throw new Error('Due Date cannot be earlier than Bill Date.');
    }
    if (typeof mediaValidatorFn === 'function') {
      mediaValidatorFn(payload);
    }
    if (!Array.isArray(payload.entries) || payload.entries.length === 0) {
      throw new Error('Select at least one eligible executed Release Order entry before issuing.');
    }

    const finValidation = validateClientBillFinancials({
      entries: payload.entries,
      otherCharges: payload.otherCharges,
      otherChargesDescription: payload.otherChargesDescription,
      discountType: payload.discountType,
      discountPercentage: payload.discountPercentage,
      discountAmountInput: payload.discountAmountInput,
      adjustmentReason: payload.adjustmentReason,
      taxType: payload.taxType,
      taxPercentage: payload.taxPercentage,
      overrideBillValue: payload.overrideBillValue,
    });
    if (!finValidation.valid) {
      throw new Error(finValidation.errors[0]);
    }

    // Revalidate source RO entries at Issue time to block stale Drafts or duplicate billing
    const db = mockDataService.getDatabase();
    const roEntryMap = new Map();
    for (const ro of db.releaseOrders || []) {
      for (const e of ro.entries || []) {
        roEntryMap.set(e.id, { ro, entry: e });
      }
    }

    const requiredExecStatus = payload.mediaType === 'Electronic' ? 'Telecast' : 'Published';
    for (const line of payload.entries) {
      const match = roEntryMap.get(line.releaseOrderEntryId);
      if (!match) {
        throw new Error(`Source RO entry ${line.releaseOrderNumber || line.releaseOrderEntryId} no longer exists.`);
      }
      if ((match.ro.lifecycleStatus || 'Issued') !== 'Issued') {
        throw new Error(`Release Order ${match.ro.roNumber} is not active Issued.`);
      }
      if (
        match.ro.companyId !== payload.companyId ||
        !branchService.matchesBranchScope(match.ro.branchId, payload.branchId, payload.companyId)
      ) {
        throw new Error(`RO ${match.ro.roNumber} does not belong to selected Company/Branch scope.`);
      }
      if (match.ro.clientId !== payload.clientId) {
        throw new Error(`RO ${match.ro.roNumber} belongs to a different client.`);
      }
      if (match.entry.executionStatus !== requiredExecStatus) {
        throw new Error(
          `RO ${match.ro.roNumber} entry is "${match.entry.executionStatus}". Only "${requiredExecStatus}" entries can be billed.`
        );
      }
    }

    const conflicts = await this.checkEntriesAvailability(
      payload.entries.map((e) => e.releaseOrderEntryId),
      existingId
    );
    if (conflicts.length > 0) {
      throw new Error(
        `Entry already billed under active invoice ${conflicts[0].billNumber}. Duplicate billing blocked.`
      );
    }

    const issuedBill = await this._persistBill({ ...payload, lifecycleStatus: 'Issued' }, existingId);
    releaseOrderService.syncClientBillingRelationships({
      entryIds: issuedBill.entries.map((e) => e.releaseOrderEntryId),
      clientBillId: issuedBill.id,
      action: 'LINK',
    });

    return issuedBill;
  },

  async _persistBill(payload, existingId = null) {
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const now = new Date().toISOString();
    const existing = existingId ? list.find((b) => b.id === existingId) : null;

    if (existingId && !existing) {
      throw new Error('Client Bill not found.');
    }
    if (existing && (existing.lifecycleStatus || 'Issued') !== 'Draft') {
      throw new Error(
        `Issued or Cancelled invoices cannot be edited directly. Current status: ${existing.lifecycleStatus}.`
      );
    }
    if (!existing || existing.branchId !== payload.branchId) {
      branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
    }

    const billId = existingId || masterService.generateId('CB');
    const mediaType = payload.mediaType || 'Print';
    const isIssuing = payload.lifecycleStatus === 'Issued';

    let billNumber = String(payload.billNumber || '').trim();
    if (isIssuing) {
      billNumber = clientBillNumberService.reserveIssuedBillNumber({
        companyId: payload.companyId,
        branchId: payload.branchId,
        financialYearId: payload.financialYearId,
        mediaType,
        candidateNumber: billNumber,
        excludeId: billId,
      });
    } else if (!billNumber) {
      billNumber = await clientBillNumberService.previewNextBillNumber({
        companyId: payload.companyId,
        branchId: payload.branchId,
        financialYearId: payload.financialYearId,
        mediaType,
        isDraft: true,
      });
    } else {
      const unique = clientBillNumberService.isBillNumberUnique({
        companyId: payload.companyId,
        financialYearId: payload.financialYearId,
        billNumber,
        excludeId: billId,
      });
      if (!unique) {
        throw new Error(`Bill Number "${billNumber}" already exists in active financial year.`);
      }
    }

    const clientSnap = payload.clientId ? resolveClientSnapshot(payload.clientId, db) : {};
    const calc = calculateClientBillTotals({
      entries: payload.entries || [],
      otherCharges: payload.otherCharges,
      discountType: payload.discountType,
      discountPercentage: payload.discountPercentage,
      discountAmountInput: payload.discountAmountInput,
      discountPreTax: payload.discountPreTax !== false,
      taxType: payload.taxType,
      taxPercentage: payload.taxPercentage,
      roundOffEnabled: payload.roundOffEnabled !== false,
    });

    const billEntries = (payload.entries || []).map((e, i) => ({
      ...normalizeClientBillEntry(e),
      id: e.id || `${billId}-E${i + 1}`,
      clientBillId: billId,
      mediaType,
    }));

    const record = {
      id: billId,
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      mediaType,
      billNumber,
      billDate: payload.billDate,
      transactionDate: payload.billDate,
      dueDate: payload.dueDate || payload.billDate,
      clientId: payload.clientId || '',
      billToClient: payload.billToClient || clientSnap.billingNameSnapshot || '',
      billingNameSnapshot: clientSnap.billingNameSnapshot || '',
      billingAddressSnapshot: payload.address ?? clientSnap.billingAddressSnapshot ?? '',
      city: payload.city ?? clientSnap.city ?? '',
      billingState: payload.billingState ?? clientSnap.billingState ?? '',
      stateCode: payload.stateCode ?? clientSnap.stateCode ?? '',
      placeOfSupply: payload.placeOfSupply ?? clientSnap.placeOfSupply ?? '',
      clientGstinSnapshot: payload.clientGstin ?? clientSnap.clientGstinSnapshot ?? '',
      clientMobileSnapshot: payload.clientMobile ?? clientSnap.clientMobileSnapshot ?? '',
      clientEmailSnapshot: payload.clientEmail ?? clientSnap.clientEmailSnapshot ?? '',
      advertisementBaseValue: calc.advertisementBaseValue,
      extraCharges: calc.extraCharges,
      billValue: calc.billValue,
      designCharges: calc.designCharges,
      otherCharges: calc.otherCharges,
      otherChargesDescription: String(payload.otherChargesDescription || '').trim(),
      grossAmount: calc.grossAmount,
      discountType: calc.discountType,
      discountPercentage: calc.discountPercentage,
      discountAmount: calc.discountAmount,
      discountPreTax: calc.discountPreTax,
      adjustmentReason: String(payload.adjustmentReason || '').trim(),
      taxableValue: calc.taxableValue,
      taxType: calc.taxType,
      taxPercentage: calc.taxPercentage,
      taxBreakdown: calc.taxBreakdown,
      taxAmount: calc.taxAmount,
      roundOffEnabled: payload.roundOffEnabled !== false,
      roundOff: calc.roundOff,
      grandTotal: calc.grandTotal,
      totalAmount: calc.grandTotal,
      previousDueSnapshot: roundCurrency(payload.previousDueSnapshot || 0),
      lifecycleStatus: isIssuing ? 'Issued' : 'Draft',
      status: isIssuing ? 'Billed' : 'Draft',
      billDoneBy: payload.billDoneBy || existing?.billDoneBy || 'admin',
      createdBy: existing?.createdBy || payload.createdBy || payload.billDoneBy || 'admin',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      issuedBy: isIssuing ? payload.billDoneBy || 'admin' : '',
      issuedAt: isIssuing ? now : null,
      cancelledAt: null,
      cancellationReason: '',
      entries: billEntries,
    };

    const nextList = existing
      ? list.map((b) => (b.id === billId ? record : b))
      : [...list, record];
    mockDataService.saveCollection(COLLECTION, nextList);

    const updatedDb = mockDataService.getDatabase();
    return mockDelay(enrichClientBill(record, updatedDb), 70);
  },

  async checkBillingDependencies(billId) {
    const db = mockDataService.getDatabase();
    const allocations = (db.receiptAllocations || []).filter((a) => a.clientBillId === billId);
    const allocatedTotal = roundCurrency(
      allocations.reduce((s, a) => s + Number(a.amount || 0), 0)
    );
    return {
      hasAllocatedPayments: allocatedTotal > 0,
      allocatedTotal,
      allocationCount: allocations.length,
    };
  },

  async cancelClientBill(billId, reason = '', { allowRebillingOnCancel = true } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.post(`/billing/client-bills/${billId}/cancel`, { reason });
    }
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((b) => b.id === billId);
    if (!existing) throw new Error('Client Bill not found.');
    if ((existing.lifecycleStatus || 'Issued') === 'Cancelled') {
      throw new Error('This invoice is already cancelled.');
    }
    if (existing.lifecycleStatus === 'Draft') {
      throw new Error('Draft invoices cannot be cancelled; delete the draft instead.');
    }

    const deps = await this.checkBillingDependencies(billId);
    if (deps.hasAllocatedPayments) {
      throw new Error(
        `Cannot cancel ${existing.billNumber}: ₹${deps.allocatedTotal.toLocaleString('en-IN')} has already been allocated via ${deps.allocationCount} receipt(s). Reverse receipt allocations first.`
      );
    }
    if (!String(reason || '').trim()) {
      throw new Error('Cancellation reason is required to cancel an issued invoice.');
    }

    const updated = {
      ...existing,
      lifecycleStatus: 'Cancelled',
      status: 'Cancelled',
      cancelledAt: new Date().toISOString(),
      cancellationReason: String(reason).trim(),
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      COLLECTION,
      list.map((b) => (b.id === billId ? updated : b))
    );

    if (allowRebillingOnCancel) {
      releaseOrderService.syncClientBillingRelationships({
        entryIds: (existing.entries || []).map((e) => e.releaseOrderEntryId),
        clientBillId: billId,
        action: 'UNLINK',
      });
    }

    return mockDelay(enrichClientBill(updated, mockDataService.getDatabase()), 70);
  },

  async deleteDraft(billId) {
    if (!USE_MOCK_API) {
      return apiClient.delete(`/billing/client-bills/${billId}`);
    }
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((b) => b.id === billId);
    if (!existing) throw new Error('Client Bill not found.');
    if ((existing.lifecycleStatus || 'Issued') !== 'Draft') {
      throw new Error('Only Draft invoices can be deleted. Issued invoices must follow Cancellation workflow.');
    }

    mockDataService.saveCollection(
      COLLECTION,
      list.filter((b) => b.id !== billId)
    );
    return mockDelay({ deleted: true }, 60);
  },
};
