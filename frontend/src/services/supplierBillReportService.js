import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { enrichReleaseOrder } from './releaseOrderService';
import { enrichSupplierBill } from './supplierBillService';
import { resolveDateRange } from '../utils/financialUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';

export const supplierBillReportService = {
  /**
   * 3. Print – Publisher Bills Pending: Published Print RO entries with no active Recorded Publisher Bill.
   */
  async getPublisherBillsPending({
    companyId,
    branchId = 'ALL',
    financialYearId,
    fy,
    datePreset = 'this_fy',
    customStart = '',
    customEnd = '',
    supplierId = '',
    clientId = '',
    publicationId = '',
    editionId = '',
    roNumber = '',
  }) {
    const db = mockDataService.getDatabase();
    const range = resolveDateRange({
      preset: datePreset === 'all_fy' ? 'this_fy' : datePreset,
      customStart,
      customEnd,
      fy,
    });

    const activeBilledIds = new Set();
    for (const bill of db.publisherBills || []) {
      if ((bill.lifecycleStatus || 'Recorded') !== 'Recorded') continue;
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) activeBilledIds.add(e.releaseOrderEntryId);
      }
    }

    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === 'Print')
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued')
      .filter((ro) => !supplierId || ro.supplierAccountId === supplierId || ro.supplierId === supplierId)
      .filter((ro) => !clientId || ro.clientId === clientId)
      .filter((ro) => !roNumber || String(ro.roNumber || '').toUpperCase().includes(roNumber.trim().toUpperCase()))
      .map((ro) => enrichReleaseOrder(ro, db));

    const rows = [];
    for (const ro of ros) {
      for (const entry of ro.entries || []) {
        if (entry.executionStatus !== 'Published') continue;
        if (activeBilledIds.has(entry.id) || entry.publisherBillingStatus === 'Billed') continue;
        if (publicationId && entry.publicationId !== publicationId) continue;
        if (editionId && entry.editionId !== editionId) continue;
        if (datePreset !== 'all_fy') {
          if (range.startDate && entry.publishDate < range.startDate) continue;
          if (range.endDate && entry.publishDate > range.endDate) continue;
        }

        rows.push({
          id: entry.id,
          releaseOrderEntryId: entry.id,
          roId: ro.id,
          roNumber: ro.roNumber,
          roDate: ro.roDate,
          branchId: ro.branchId,
          supplierId: ro.supplierAccountId,
          supplierName: ro.supplierName,
          clientId: ro.clientId,
          clientName: ro.clientName,
          publicationId: entry.publicationId,
          publicationName: entry.publicationName,
          editionId: entry.editionId,
          editionName: entry.editionName,
          publishDate: entry.publishDate,
          advertisementSize: `${entry.publisherWidth || entry.width || 0} Col × ${entry.publisherHeight || entry.height || 0} CM (${entry.publisherColumnCM || entry.totalColumnCM || 0} sq.cm)`,
          expectedSupplierCost: Number(entry.publisherValue || 0),
          executionStatus: entry.executionStatus,
          publisherBillingStatus: entry.publisherBillingStatus || 'Not Billed',
        });
      }
    }

    rows.sort((a, b) => (b.publishDate || '').localeCompare(a.publishDate || ''));

    const summary = {
      pendingEntries: rows.length,
      suppliersPending: new Set(rows.map((r) => r.supplierId)).size,
      estimatedUnrecordedCost: roundCurrency(rows.reduce((s, r) => s + r.expectedSupplierCost, 0)),
    };

    return mockDelay({ rows, summary, range }, 65);
  },

  /**
   * 4. Print – Publisher Bills Register (filtered by State, Branch, Publisher, Date Range).
   * Excludes Draft & Cancelled bills from active financial totals.
   */
  async getPublisherBillsRegister({
    companyId,
    state = '',
    branchId = 'ALL',
    financialYearId,
    fy,
    datePreset = 'this_fy',
    customStart = '',
    customEnd = '',
    supplierId = '',
    clientId = '',
    supplierBillNumber = '',
    internalReferenceNumber = '',
    lifecycleStatus = 'Recorded',
    paymentStatus = 'all',
  }) {
    const db = mockDataService.getDatabase();
    const range = resolveDateRange({
      preset: datePreset === 'all_fy' ? 'this_fy' : datePreset,
      customStart,
      customEnd,
      fy,
    });

    const rows = mockDataService
      .filterByScope(db.publisherBills || [], { companyId, branchId, financialYearId })
      .map((b) => enrichSupplierBill(b, db))
      .filter((b) => !state || b.supplierState === state || b.stateCode === state)
      .filter((b) => !supplierId || b.supplierId === supplierId)
      .filter((b) => !clientId || b.clientId === clientId || b.entries.some((e) => e.clientId === clientId))
      .filter((b) => !lifecycleStatus || lifecycleStatus === 'all' || b.lifecycleStatus === lifecycleStatus)
      .filter((b) => {
        if (!paymentStatus || paymentStatus === 'all') return true;
        if (paymentStatus === 'Overdue') return b.isOverdue;
        return b.paymentStatus === paymentStatus;
      })
      .filter((b) => !supplierBillNumber || b.supplierBillNumber.toUpperCase().includes(supplierBillNumber.trim().toUpperCase()))
      .filter((b) => !internalReferenceNumber || b.internalReferenceNumber.toUpperCase().includes(internalReferenceNumber.trim().toUpperCase()))
      .filter((b) => {
        if (datePreset === 'all_fy') return true;
        return (!range.startDate || b.billDate >= range.startDate) && (!range.endDate || b.billDate <= range.endDate);
      })
      .sort((a, b) => (b.billDate || '').localeCompare(a.billDate || ''));

    const active = rows.filter((r) => r.lifecycleStatus === 'Recorded');
    const summary = {
      count: active.length,
      grossAmount: roundCurrency(active.reduce((s, r) => s + Number(r.actualGrossAmount || 0), 0)),
      totalDiscounts: roundCurrency(active.reduce((s, r) => s + Number(r.discountAmount || 0), 0)),
      totalTax: roundCurrency(active.reduce((s, r) => s + Number(r.taxAmount || 0), 0)),
      netPayable: roundCurrency(active.reduce((s, r) => s + Number(r.netPayable || 0), 0)),
      paidAmount: roundCurrency(active.reduce((s, r) => s + Number(r.paidAmount || 0), 0)),
      outstandingPayable: roundCurrency(active.reduce((s, r) => s + Number(r.outstandingPayable || 0), 0)),
    };

    return mockDelay({ rows, summary, range }, 65);
  },

  /**
   * 5. Electronic – Channel Bill Pending (As On Date cutoff snapshot).
   */
  async getChannelBillsPending({
    companyId,
    branchId = 'ALL',
    financialYearId,
    supplierId = '',
    asOnDate = new Date().toISOString().slice(0, 10),
    channelId = '',
    clientId = '',
    programmeId = '',
    roNumber = '',
  }) {
    const db = mockDataService.getDatabase();
    const activeBilledIds = new Set();
    for (const bill of db.channelBills || []) {
      if ((bill.lifecycleStatus || 'Recorded') !== 'Recorded') continue;
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) activeBilledIds.add(e.releaseOrderEntryId);
      }
    }

    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === 'Electronic')
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued')
      .filter((ro) => !supplierId || ro.supplierAccountId === supplierId || ro.supplierId === supplierId)
      .filter((ro) => !clientId || ro.clientId === clientId)
      .filter((ro) => !roNumber || String(ro.roNumber || '').toUpperCase().includes(roNumber.trim().toUpperCase()))
      .map((ro) => enrichReleaseOrder(ro, db));

    const rows = [];
    for (const ro of ros) {
      if (programmeId && ro.programmeId !== programmeId) continue;
      for (const entry of ro.entries || []) {
        if (entry.executionStatus !== 'Telecast') continue;
        if (activeBilledIds.has(entry.id) || entry.publisherBillingStatus === 'Billed') continue;
        if (asOnDate && entry.telecastDate > asOnDate) continue;
        if (channelId && entry.channelId !== channelId) continue;

        rows.push({
          id: entry.id,
          releaseOrderEntryId: entry.id,
          roId: ro.id,
          roNumber: ro.roNumber,
          roDate: ro.roDate,
          branchId: ro.branchId,
          supplierId: ro.supplierAccountId,
          supplierName: ro.supplierName,
          channelId: entry.channelId,
          channelName: entry.channelName,
          clientId: ro.clientId,
          clientName: ro.clientName,
          programmeName: ro.programmeName !== '—' ? ro.programmeName : entry.category,
          telecastDate: entry.telecastDate,
          spotName: entry.spotName,
          durationSeconds: Number(entry.mediaCompanyDurationSeconds || entry.durationSeconds || 0),
          expectedSupplierCost: Number(entry.mediaCompanyValue || 0),
          publisherBillingStatus: entry.publisherBillingStatus || 'Not Billed',
        });
      }
    }

    rows.sort((a, b) => (b.telecastDate || '').localeCompare(a.telecastDate || ''));

    const summary = {
      pendingEntries: rows.length,
      suppliersPending: new Set(rows.map((r) => r.supplierId)).size,
      estimatedUnrecordedCost: roundCurrency(rows.reduce((s, r) => s + r.expectedSupplierCost, 0)),
      snapshotNote: `Current unrecorded Telecast snapshot filtered by telecast date ≤ ${asOnDate} (historical supplier invoice replay requires backend audit timestamps).`,
    };

    return mockDelay({ rows, summary, asOnDate }, 65);
  },

  /**
   * 6. Electronic – Channel Bill Register (State, Branch, Media Company, Date Range).
   */
  async getChannelBillsRegister({
    companyId,
    state = '',
    branchId = 'ALL',
    financialYearId,
    fy,
    datePreset = 'this_fy',
    customStart = '',
    customEnd = '',
    supplierId = '',
    channelId = '',
    clientId = '',
    supplierBillNumber = '',
    internalReferenceNumber = '',
    paymentStatus = 'all',
  }) {
    const db = mockDataService.getDatabase();
    const range = resolveDateRange({
      preset: datePreset === 'all_fy' ? 'this_fy' : datePreset,
      customStart,
      customEnd,
      fy,
    });

    const rows = mockDataService
      .filterByScope(db.channelBills || [], { companyId, branchId, financialYearId })
      .map((b) => enrichSupplierBill(b, db))
      .filter((b) => !state || b.supplierState === state || b.stateCode === state)
      .filter((b) => !supplierId || b.supplierId === supplierId)
      .filter((b) => !channelId || b.entries.some((e) => e.channelId === channelId))
      .filter((b) => !clientId || b.clientId === clientId || b.entries.some((e) => e.clientId === clientId))
      .filter((b) => {
        if (!paymentStatus || paymentStatus === 'all') return true;
        if (paymentStatus === 'Overdue') return b.isOverdue;
        return b.paymentStatus === paymentStatus;
      })
      .filter((b) => !supplierBillNumber || b.supplierBillNumber.toUpperCase().includes(supplierBillNumber.trim().toUpperCase()))
      .filter((b) => !internalReferenceNumber || b.internalReferenceNumber.toUpperCase().includes(internalReferenceNumber.trim().toUpperCase()))
      .filter((b) => {
        if (datePreset === 'all_fy') return true;
        return (!range.startDate || b.billDate >= range.startDate) && (!range.endDate || b.billDate <= range.endDate);
      })
      .sort((a, b) => (b.billDate || '').localeCompare(a.billDate || ''));

    const active = rows.filter((r) => r.lifecycleStatus === 'Recorded');
    const summary = {
      count: active.length,
      grossAmount: roundCurrency(active.reduce((s, r) => s + Number(r.actualGrossAmount || 0), 0)),
      totalDiscounts: roundCurrency(active.reduce((s, r) => s + Number(r.discountAmount || 0), 0)),
      totalTax: roundCurrency(active.reduce((s, r) => s + Number(r.taxAmount || 0), 0)),
      netPayable: roundCurrency(active.reduce((s, r) => s + Number(r.netPayable || 0), 0)),
      paidAmount: roundCurrency(active.reduce((s, r) => s + Number(r.paidAmount || 0), 0)),
      outstandingPayable: roundCurrency(active.reduce((s, r) => s + Number(r.outstandingPayable || 0), 0)),
    };

    return mockDelay({ rows, summary, range }, 65);
  },
};
