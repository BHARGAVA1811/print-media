import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import {
  resolveIndianFYFromDate,
  supplierBillNumberService,
} from './supplierBillNumberService';
import { releaseOrderService, enrichReleaseOrder } from './releaseOrderService';
import { branchService } from './branchService';
import {
  DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,
  DEFAULT_PRINT_SUPPLIER_TAX_RATE,
  calculateSupplierBillTotals,
  deriveSupplierBillPaymentSummary,
  normalizeSupplierBillEntry,
  validateSupplierBillFinancials,
} from '../utils/supplierBillCalculationUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';

function getCollectionName(mediaType = 'Print') {
  return mediaType === 'Electronic' ? 'channelBills' : 'publisherBills';
}

function getAllSupplierBillsFromDb(db) {
  return [...(db.publisherBills || []), ...(db.channelBills || [])];
}

function getActiveSupplierBilledEntryIds(db, excludeBillId = null) {
  const map = new Map();
  for (const bill of getAllSupplierBillsFromDb(db)) {
    if (bill.id === excludeBillId) continue;
    if ((bill.lifecycleStatus || 'Recorded') !== 'Recorded') continue;
    for (const entry of bill.entries || []) {
      if (entry.releaseOrderEntryId) {
        map.set(entry.releaseOrderEntryId, {
          billId: bill.id,
          supplierBillNumber: bill.supplierBillNumber || bill.billNumber,
          internalReferenceNumber: bill.internalReferenceNumber || bill.id,
        });
      }
    }
  }
  return map;
}

function resolveSupplierProfile(supplierId, db) {
  const acc = (db.accounts || []).find((a) => a.id === supplierId);
  const legacy =
    (db.publishers || []).find((p) => p.id === supplierId) ||
    (db.mediaCompanies || []).find((m) => m.id === supplierId);
  const cities = Object.fromEntries((db.cities || []).map((c) => [c.id, c]));
  const states = Object.fromEntries((db.states || []).map((s) => [s.id, s]));

  const name = acc?.name || legacy?.name || '';
  const city = cities[acc?.cityId]?.name || legacy?.city || '';
  const stateObj = states[acc?.stateId];
  const supplierState = stateObj?.name || '';
  const stateCode = stateObj?.gstStateCode || (acc?.gstin ? String(acc.gstin).slice(0, 2) : '');
  const addressParts = [acc?.address1, acc?.address2, acc?.address3].filter(Boolean);
  if (city) addressParts.push(city);
  if (acc?.pinCode) addressParts.push(`PIN ${acc.pinCode}`);

  return {
    supplierNameSnapshot: name,
    supplierAddressSnapshot: addressParts.join(', '),
    supplierGstinSnapshot: acc?.gstin || '',
    supplierState,
    stateCode,
    placeOfSupply: supplierState && stateCode ? `${stateCode} - ${supplierState}` : supplierState || city,
    creditDays: Number.isFinite(Number(acc?.creditDays)) ? Number(acc.creditDays) : null,
  };
}

export function enrichSupplierBill(bill, db) {
  const supplierMap = mockDataService.getSupplierMap();
  const clientMap = mockDataService.getClientMap();
  const allocations = db.paymentAllocations || [];
  const pay = deriveSupplierBillPaymentSummary(bill, allocations);

  const entries = (bill.entries || []).map((e) => {
    const norm = normalizeSupplierBillEntry(e);
    return {
      ...norm,
      clientName: norm.clientName || clientMap[norm.clientId]?.name || norm.clientId || '—',
    };
  });
  const distinctRoNumbers = Array.from(
    new Set(entries.map((e) => e.releaseOrderNumber).filter(Boolean))
  );
  const distinctClients = Array.from(
    new Set(
      [
        bill.clientId,
        ...entries.map((e) => e.clientId),
      ]
        .filter(Boolean)
        .map((cid) => clientMap[cid]?.name || cid)
    )
  );

  return {
    ...bill,
    mediaType: bill.mediaType || 'Print',
    supplierBillNumber: bill.supplierBillNumber || bill.billNumber || '',
    billNumber: bill.supplierBillNumber || bill.billNumber || '',
    internalReferenceNumber: bill.internalReferenceNumber || bill.id,
    billDate: bill.billDate || bill.transactionDate || '',
    transactionDate: bill.billDate || bill.transactionDate || '',
    supplierName: bill.supplierNameSnapshot || supplierMap[bill.supplierId]?.name || bill.supplierId || '—',
    clientName: distinctClients.join(', ') || '—',
    lifecycleStatus: bill.lifecycleStatus || 'Recorded',
    paidAmount: pay.paidAmount,
    outstandingPayable: pay.outstandingPayable,
    paymentStatus: pay.paymentStatus,
    isOverdue: pay.isOverdue,
    overdueDays: pay.overdueDays,
    entryCount: entries.length,
    roCount: distinctRoNumbers.length,
    roNumbersLabel: distinctRoNumbers.join(', ') || '—',
    netPayable: roundCurrency(bill.netPayable ?? bill.netAmount ?? 0),
    netAmount: roundCurrency(bill.netPayable ?? bill.netAmount ?? 0),
    entries,
  };
}

export const supplierBillService = {
  async getSupplierBills(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/supplier-bills', { params: scope });
    }
    const db = mockDataService.getDatabase();
    const raw =
      scope.mediaType === 'Print'
        ? db.publisherBills || []
        : scope.mediaType === 'Electronic'
          ? db.channelBills || []
          : getAllSupplierBillsFromDb(db);

    const list = mockDataService
      .filterByScope(raw, {
        companyId: scope.companyId,
        branchId: scope.branchId,
        financialYearId: scope.financialYearId,
      })
      .map((b) => enrichSupplierBill(b, db))
      .filter((b) => !scope.supplierId || b.supplierId === scope.supplierId)
      .filter(
        (b) =>
          !scope.clientId ||
          b.clientId === scope.clientId ||
          b.entries.some((e) => e.clientId === scope.clientId)
      )
      .filter((b) => !scope.state || b.supplierState === scope.state || b.stateCode === scope.state)
      .filter((b) => !scope.channelId || b.entries.some((e) => e.channelId === scope.channelId || e.channelSnapshot === scope.channelName))
      .filter(
        (b) =>
          !scope.lifecycleStatus ||
          scope.lifecycleStatus === 'all' ||
          b.lifecycleStatus === scope.lifecycleStatus
      )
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
        if (!scope.supplierBillNumber) return true;
        return String(b.supplierBillNumber || '').toUpperCase().includes(scope.supplierBillNumber.trim().toUpperCase());
      })
      .filter((b) => {
        if (!scope.internalReferenceNumber) return true;
        return String(b.internalReferenceNumber || '').toUpperCase().includes(scope.internalReferenceNumber.trim().toUpperCase());
      })
      .filter((b) => {
        if (!scope.roNumber) return true;
        return b.roNumbersLabel.toUpperCase().includes(scope.roNumber.trim().toUpperCase());
      })
      .sort((a, b) => (b.billDate || '').localeCompare(a.billDate || '') || b.internalReferenceNumber.localeCompare(a.internalReferenceNumber));

    return mockDelay(list, 60);
  },

  async getSupplierBillById(id, companyId = '', mediaType = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/supplier-bills/${id}`, { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const list =
      mediaType === 'Print'
        ? db.publisherBills || []
        : mediaType === 'Electronic'
          ? db.channelBills || []
          : getAllSupplierBillsFromDb(db);
    const match = list.find((b) => b.id === id && (!companyId || b.companyId === companyId));
    return mockDelay(match ? enrichSupplierBill(match, db) : null, 45);
  },

  async getSupplierProfile(supplierId, companyId = '') {
    const db = mockDataService.getDatabase();
    const exists =
      (db.accounts || []).some((a) => a.id === supplierId && (!companyId || a.companyId === companyId)) ||
      (db.publishers || []).some((p) => p.id === supplierId) ||
      (db.mediaCompanies || []).some((m) => m.id === supplierId);
    if (!exists) return null;
    return mockDelay(resolveSupplierProfile(supplierId, db), 25);
  },

  /**
   * Fetches eligible executed Print or Electronic RO entries for supplier billing.
   * Defaults to strictly requiring Published / Telecast execution (allowPreExecution = false).
   * Strictly uses saved Expected Supplier Cost (never client selling rates).
   */
  async getEligibleROEntries({
    companyId,
    branchId,
    financialYearId,
    supplierId,
    clientId = '',
    mediaType = 'Print',
    excludeBillId = null,
    allowPreExecution = false,
    filters = {},
  }) {
    if (!companyId || !supplierId) return mockDelay([], 25);
    const db = mockDataService.getDatabase();
    const activeBilledMap = getActiveSupplierBilledEntryIds(db, excludeBillId);
    const isElectronic = mediaType === 'Electronic';
    const requiredExec = isElectronic ? 'Telecast' : 'Published';

    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === mediaType)
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued')
      .filter((ro) => ro.supplierAccountId === supplierId || ro.supplierId === supplierId)
      .filter((ro) => !clientId || ro.clientId === clientId)
      .map((ro) => enrichReleaseOrder(ro, db));

    const results = [];
    for (const ro of ros) {
      if (filters.clientId && ro.clientId !== filters.clientId) continue;
      if (filters.roNumber && !String(ro.roNumber || '').toUpperCase().includes(filters.roNumber.trim().toUpperCase())) continue;
      if (filters.sourceOrderNumber && !String(ro.sourceOrderNumber || '').toUpperCase().includes(filters.sourceOrderNumber.trim().toUpperCase())) continue;

      for (const entry of ro.entries || []) {
        if (entry.executionStatus === 'Cancelled') continue;
        if (!allowPreExecution && entry.executionStatus !== requiredExec) continue;
        if (allowPreExecution && entry.executionStatus === 'Not Telecast') continue;

        if (activeBilledMap.has(entry.id)) continue;
        if (entry.publisherBillId && entry.publisherBillId !== excludeBillId && entry.publisherBillingStatus === 'Billed') {
          continue;
        }

        const execDate = isElectronic ? entry.telecastDate : entry.publishDate;
        if (filters.startDate && execDate < filters.startDate) continue;
        if (filters.endDate && execDate > filters.endDate) continue;
        if (filters.publicationId && (isElectronic ? entry.channelId : entry.publicationId) !== filters.publicationId) continue;
        if (filters.editionId && entry.editionId !== filters.editionId && ro.programmeId !== filters.editionId) continue;

        const expectedCost = Number((isElectronic ? entry.mediaCompanyValue : entry.publisherValue) || 0);
        const expectedRate = Number((isElectronic ? entry.mediaCompanyRate : entry.publisherRate) || 0);

        results.push({
          releaseOrderEntryId: entry.id,
          releaseOrderId: ro.id,
          releaseOrderNumber: ro.roNumber,
          roDate: ro.roDate,
          sourceOrderId: ro.sourceOrderId || '',
          sourceOrderNumber: ro.sourceOrderNumber || '',
          clientId: ro.clientId,
          clientName: ro.clientName,
          mediaType: ro.mediaType,
          publisherId: isElectronic ? '' : supplierId,
          mediaCompanyId: isElectronic ? supplierId : '',
          channelId: entry.channelId || '',
          publicationId: entry.publicationId || '',
          publicationSnapshot: isElectronic ? '' : entry.publicationName,
          editionSnapshot: isElectronic ? '' : entry.editionName,
          channelSnapshot: isElectronic ? entry.channelName : '',
          programmeSnapshot: isElectronic ? (ro.programmeName !== '—' ? ro.programmeName : entry.category) : '',
          positionSnapshot: isElectronic ? entry.spotName : entry.positionName,
          executionDate: execDate,
          timeFrom: entry.telecastTimeFrom || '',
          timeTo: entry.telecastTimeTo || '',
          isNextDay: Boolean(entry.isNextDay),
          advertisementSize: isElectronic
            ? ''
            : `${entry.publisherWidth || entry.width || 0} Col × ${entry.publisherHeight || entry.height || 0} CM (${entry.publisherColumnCM || entry.totalColumnCM || 0} sq.cm)`,
          duration: isElectronic ? Number(entry.mediaCompanyDurationSeconds || entry.durationSeconds || 0) : 0,
          rateBasis: isElectronic ? entry.mediaCompanyRateBasis || 'Per 10 Seconds' : 'Per Sq.CM',
          expectedSupplierRate: expectedRate,
          expectedSupplierCost: expectedCost,
          actualSupplierCost: expectedCost,
          costVariance: 0,
          varianceReason: '',
          executionStatus: entry.executionStatus,
          publisherBillingStatus: entry.publisherBillingStatus || 'Not Billed',
          applicableTaxConfiguration: isElectronic ? DEFAULT_CHANNEL_SUPPLIER_TAX_RATE : DEFAULT_PRINT_SUPPLIER_TAX_RATE,
          taxTreatment: '',
        });
      }
    }

    results.sort((a, b) => (b.executionDate || '').localeCompare(a.executionDate || ''));
    return mockDelay(results, 60);
  },

  async checkEntriesAvailability(releaseOrderEntryIds = [], excludeBillId = null) {
    const db = mockDataService.getDatabase();
    const activeMap = getActiveSupplierBilledEntryIds(db, excludeBillId);
    const conflicts = [];
    for (const entryId of releaseOrderEntryIds) {
      const hit = activeMap.get(entryId);
      if (hit) conflicts.push({ releaseOrderEntryId: entryId, ...hit });
    }
    return conflicts;
  },

  async saveDraft(payload, existingId = null) {
    if (!payload.companyId || !payload.branchId || !payload.financialYearId) {
      throw new Error('Company, Branch, and Financial Year are required even for Draft supplier bills.');
    }
    if (!payload.billDate) {
      throw new Error('Supplier Bill Date is required.');
    }
    return this._persistSupplierBill({ ...payload, lifecycleStatus: 'Draft' }, existingId);
  },

  async recordSupplierBill(payload, existingId = null, mediaValidatorFn = null) {
    if (!payload.companyId || !payload.branchId || !payload.financialYearId) {
      throw new Error('Company, Branch, and Financial Year are required.');
    }
    if (!payload.supplierId) {
      throw new Error(`Select an active ${payload.mediaType === 'Electronic' ? 'Media Company' : 'Publisher'} before recording.`);
    }
    if (!String(payload.supplierBillNumber || '').trim()) {
      throw new Error('Supplier Invoice / Bill Number is mandatory.');
    }
    if (!payload.billDate) {
      throw new Error('Supplier Bill Date is required.');
    }
    if (payload.dueDate && payload.dueDate < payload.billDate) {
      throw new Error('Due Date cannot be earlier than Bill Date.');
    }

    const supplierInvoiceFY = resolveIndianFYFromDate(payload.billDate, payload.financialYearId);
    const unique = supplierBillNumberService.isSupplierInvoiceUnique({
      companyId: payload.companyId,
      supplierId: payload.supplierId,
      supplierBillNumber: payload.supplierBillNumber,
      supplierInvoiceFY,
      excludeId: existingId,
    });
    if (!unique) {
      throw new Error(
        `Duplicate supplier invoice: "${payload.supplierBillNumber}" is already active for this supplier in FY ${supplierInvoiceFY}.`
      );
    }

    if (typeof mediaValidatorFn === 'function') {
      mediaValidatorFn(payload);
    }

    if (!Array.isArray(payload.entries) || payload.entries.length === 0) {
      throw new Error('Select at least one eligible Release Order entry before recording this supplier bill.');
    }

    const finCheck = validateSupplierBillFinancials({
      mediaType: payload.mediaType,
      entries: payload.entries,
      tradeDiscountType: payload.tradeDiscountType,
      tradeDiscountPercentage: payload.tradeDiscountPercentage,
      tradeDiscountAmountInput: payload.tradeDiscountAmountInput,
      additionalDiscountType: payload.additionalDiscountType,
      additionalDiscountPercentage: payload.additionalDiscountPercentage,
      additionalDiscountAmountInput: payload.additionalDiscountAmountInput,
      addlDiscountBase: payload.addlDiscountBase,
      boxAndPostage: payload.boxAndPostage,
      miscellaneousCharges: payload.miscellaneousCharges,
      otherCharges: payload.otherCharges,
      taxType: payload.taxType,
      taxPercentage: payload.taxPercentage,
      legacyCessEnabled: payload.legacyCessEnabled,
      legacyCessRate: payload.legacyCessRate,
      legacyCessAmountInput: payload.legacyCessAmountInput,
      roundOffEnabled: payload.roundOffEnabled,
      supplierInvoiceStatedTotal: payload.supplierInvoiceStatedTotal,
      reconciliationReason: payload.reconciliationReason,
    });
    if (!finCheck.valid) {
      throw new Error(finCheck.errors[0]);
    }

    // Revalidate live RO eligibility (blocks stale Drafts referencing cancelled or already-billed entries)
    const db = mockDataService.getDatabase();
    const roEntryMap = new Map();
    for (const ro of db.releaseOrders || []) {
      for (const e of ro.entries || []) {
        roEntryMap.set(e.id, { ro, entry: e });
      }
    }

    const requiredExec = payload.mediaType === 'Electronic' ? 'Telecast' : 'Published';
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
      if (match.ro.supplierAccountId !== payload.supplierId && match.ro.supplierId !== payload.supplierId) {
        throw new Error(`RO ${match.ro.roNumber} belongs to a different supplier.`);
      }
      if (match.entry.executionStatus !== requiredExec) {
        throw new Error(
          `RO ${match.ro.roNumber} entry is "${match.entry.executionStatus}". Only "${requiredExec}" entries can be billed.`
        );
      }
    }

    const conflicts = await this.checkEntriesAvailability(
      payload.entries.map((e) => e.releaseOrderEntryId),
      existingId
    );
    if (conflicts.length > 0) {
      throw new Error(
        `RO entry already linked to recorded supplier bill ${conflicts[0].internalReferenceNumber} (${conflicts[0].supplierBillNumber}). Duplicate active billing blocked.`
      );
    }

    const recorded = await this._persistSupplierBill(
      { ...payload, lifecycleStatus: 'Recorded' },
      existingId
    );

    releaseOrderService.syncSupplierBillingRelationships({
      entryIds: recorded.entries.map((e) => e.releaseOrderEntryId),
      supplierBillId: recorded.id,
      mediaType: recorded.mediaType,
      action: 'LINK',
    });

    return recorded;
  },

  async _persistSupplierBill(payload, existingId = null) {
    const db = mockDataService.getDatabase();
    const mediaType = payload.mediaType === 'Electronic' ? 'Electronic' : 'Print';
    const isElectronic = mediaType === 'Electronic';
    const collectionKey = getCollectionName(mediaType);
    const list = db[collectionKey] || [];
    const now = new Date().toISOString();

    const existing = existingId ? list.find((b) => b.id === existingId) : null;
    if (existingId && !existing) {
      throw new Error('Supplier Bill not found.');
    }
    if (existing && (existing.lifecycleStatus || 'Recorded') !== 'Draft') {
      throw new Error(`Recorded or Cancelled bills cannot be edited directly. Status: ${existing.lifecycleStatus}.`);
    }
    if (!existing || existing.branchId !== payload.branchId) {
      branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
    }

    const billId = existingId || masterService.generateId(isElectronic ? 'CHB' : 'PB');
    const isRecording = payload.lifecycleStatus === 'Recorded';

    let internalRef = String(payload.internalReferenceNumber || '').trim();
    if (isRecording) {
      internalRef = supplierBillNumberService.reserveInternalReference({
        companyId: payload.companyId,
        financialYearId: payload.financialYearId,
        mediaType,
        candidateRef: internalRef,
        excludeId: billId,
      });
    } else if (!internalRef) {
      internalRef = await supplierBillNumberService.previewNextInternalReference({
        companyId: payload.companyId,
        financialYearId: payload.financialYearId,
        mediaType,
        isDraft: true,
      });
    }

    const profile = payload.supplierId ? resolveSupplierProfile(payload.supplierId, db) : {};
    const calc = calculateSupplierBillTotals({
      mediaType,
      entries: payload.entries || [],
      tradeDiscountType: payload.tradeDiscountType,
      tradeDiscountPercentage: payload.tradeDiscountPercentage,
      tradeDiscountAmountInput: payload.tradeDiscountAmountInput,
      additionalDiscountType: payload.additionalDiscountType,
      additionalDiscountPercentage: payload.additionalDiscountPercentage,
      additionalDiscountAmountInput: payload.additionalDiscountAmountInput,
      addlDiscountBase: payload.addlDiscountBase,
      boxAndPostage: payload.boxAndPostage,
      miscellaneousCharges: payload.miscellaneousCharges,
      otherCharges: payload.otherCharges,
      taxType: payload.taxType,
      taxPercentage: payload.taxPercentage,
      legacyCessEnabled: payload.legacyCessEnabled,
      legacyCessRate: payload.legacyCessRate,
      legacyCessAmountInput: payload.legacyCessAmountInput,
      roundOffEnabled: payload.roundOffEnabled !== false,
      supplierInvoiceStatedTotal: payload.supplierInvoiceStatedTotal,
      supplierStatedTaxAmount: payload.supplierStatedTaxAmount,
    });

    const billEntries = (payload.entries || []).map((e, i) => ({
      ...normalizeSupplierBillEntry(e),
      id: e.id || `${billId}-E${i + 1}`,
      supplierBillId: billId,
      mediaType,
    }));

    const supplierBillNumber = String(payload.supplierBillNumber || payload.billNumber || '').trim();

    const record = {
      id: billId,
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      supplierInvoiceFinancialYear: resolveIndianFYFromDate(payload.billDate, payload.financialYearId),
      mediaType,
      supplierType: isElectronic ? 'Media Company' : 'Publisher',
      supplierId: payload.supplierId || '',
      publisherId: isElectronic ? '' : payload.supplierId || '',
      mediaCompanyId: isElectronic ? payload.supplierId || '' : '',
      clientId: payload.clientId || '',
      billNumber: supplierBillNumber || internalRef,
      supplierBillNumber,
      supplierReferenceNumber: String(payload.supplierReferenceNumber || '').trim(),
      internalReferenceNumber: internalRef,
      billDate: payload.billDate,
      transactionDate: payload.billDate,
      dueDate: payload.dueDate || payload.billDate,
      billReceivedDate: payload.billReceivedDate || payload.billDate,
      supplierNameSnapshot: profile.supplierNameSnapshot || '',
      supplierAddressSnapshot: payload.supplierAddress ?? profile.supplierAddressSnapshot ?? '',
      supplierGstinSnapshot: payload.supplierGstin ?? profile.supplierGstinSnapshot ?? '',
      supplierState: payload.supplierState ?? profile.supplierState ?? '',
      stateCode: payload.stateCode ?? profile.stateCode ?? '',
      placeOfSupply: payload.placeOfSupply ?? profile.placeOfSupply ?? '',
      expectedCost: calc.expectedCost,
      actualGrossAmount: calc.actualGrossAmount,
      costVariance: calc.costVariance,
      tradeDiscountType: calc.tradeDiscountType,
      tradeDiscountPercentage: calc.tradeDiscountPercentage,
      tradeDiscountAmount: calc.tradeDiscountAmount,
      additionalDiscountType: calc.additionalDiscountType,
      additionalDiscountPercentage: calc.additionalDiscountPercentage,
      additionalDiscountAmount: calc.additionalDiscountAmount,
      addlDiscountBase: calc.addlDiscountBase,
      discountAmount: calc.discountAmount,
      boxAndPostage: calc.boxAndPostage,
      miscellaneousCharges: calc.miscellaneousCharges,
      otherCharges: calc.otherCharges,
      boldTickFlag: String(payload.boldTickFlag || '').trim(),
      taxableAmount: calc.taxableAmount,
      taxType: calc.taxType,
      taxPercentage: calc.taxPercentage,
      taxBreakdown: calc.taxBreakdown,
      taxAmount: calc.taxAmount,
      legacyCessEnabled: calc.legacyCessEnabled,
      legacyCessAmount: calc.legacyCessAmount,
      roundOffEnabled: payload.roundOffEnabled !== false,
      roundOff: calc.roundOff,
      netPayable: calc.netPayable,
      netAmount: calc.netPayable,
      supplierInvoiceStatedTotal: calc.supplierInvoiceStatedTotal,
      reconciliationDifference: calc.reconciliationDifference,
      reconciliationStatus: calc.reconciliationStatus,
      reconciliationReason: String(payload.reconciliationReason || '').trim(),
      lifecycleStatus: isRecording ? 'Recorded' : 'Draft',
      status: isRecording ? 'Recorded' : 'Draft',
      attachmentIds: Array.isArray(payload.attachmentIds) ? payload.attachmentIds : [],
      remarks: String(payload.remarks || '').trim(),
      createdBy: existing?.createdBy || payload.createdBy || 'admin',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      recordedBy: isRecording ? payload.recordedBy || payload.createdBy || 'admin' : '',
      recordedAt: isRecording ? now : null,
      cancelledAt: null,
      cancellationReason: '',
      entries: billEntries,
    };

    const nextList = existing
      ? list.map((b) => (b.id === billId ? record : b))
      : [...list, record];
    mockDataService.saveCollection(collectionKey, nextList);

    const updatedDb = mockDataService.getDatabase();
    return mockDelay(enrichSupplierBill(record, updatedDb), 70);
  },

  async checkPaymentDependencies(billId) {
    const db = mockDataService.getDatabase();
    const allocations = (db.paymentAllocations || []).filter((a) => a.supplierBillId === billId);
    const allocatedTotal = roundCurrency(allocations.reduce((s, a) => s + Number(a.amount || 0), 0));
    return {
      hasAllocatedPayments: allocatedTotal > 0,
      allocatedTotal,
      allocationCount: allocations.length,
    };
  },

  async cancelSupplierBill(billId, mediaType = 'Print', reason = '', { allowRebillingOnCancel = true } = {}) {
    const db = mockDataService.getDatabase();
    const collectionKey = getCollectionName(mediaType);
    const list = db[collectionKey] || [];
    const existing = list.find((b) => b.id === billId);
    if (!existing) throw new Error('Supplier Bill not found.');
    if ((existing.lifecycleStatus || 'Recorded') === 'Cancelled') {
      throw new Error('This supplier bill is already cancelled.');
    }
    if (existing.lifecycleStatus === 'Draft') {
      throw new Error('Draft supplier bills cannot be cancelled; delete the draft instead.');
    }

    const deps = await this.checkPaymentDependencies(billId);
    if (deps.hasAllocatedPayments) {
      throw new Error(
        `Cannot cancel ${existing.internalReferenceNumber || existing.billNumber}: ₹${deps.allocatedTotal.toLocaleString('en-IN')} has already been paid via ${deps.allocationCount} bank payment allocation(s). Reverse payment vouchers first.`
      );
    }
    if (!String(reason || '').trim()) {
      throw new Error('Cancellation reason is required to cancel a recorded supplier bill.');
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
      collectionKey,
      list.map((b) => (b.id === billId ? updated : b))
    );

    if (allowRebillingOnCancel) {
      releaseOrderService.syncSupplierBillingRelationships({
        entryIds: (existing.entries || []).map((e) => e.releaseOrderEntryId),
        supplierBillId: billId,
        mediaType,
        action: 'UNLINK',
      });
    }

    return mockDelay(enrichSupplierBill(updated, mockDataService.getDatabase()), 65);
  },

  async deleteDraft(billId, mediaType = 'Print') {
    const db = mockDataService.getDatabase();
    const collectionKey = getCollectionName(mediaType);
    const list = db[collectionKey] || [];
    const existing = list.find((b) => b.id === billId);
    if (!existing) throw new Error('Supplier Bill not found.');
    if ((existing.lifecycleStatus || 'Recorded') !== 'Draft') {
      throw new Error('Only Draft supplier bills can be deleted. Recorded bills require Cancellation workflow.');
    }
    mockDataService.saveCollection(
      collectionKey,
      list.filter((b) => b.id !== billId)
    );
    return mockDelay({ deleted: true }, 55);
  },
};
