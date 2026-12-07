import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { enrichReleaseOrder } from './releaseOrderService';
import { enrichClientBill } from './clientBillService';
import { resolveDateRange } from '../utils/financialUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function triggerCsvDownload(filename, headers = [], rows = []) {
  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const clientBillReportService = {
  /**
   * 3. Print Bills for Client — searches actual existing Print & Electronic Client Bills.
   */
  async getBillsForClientReport({
    companyId,
    branchId = 'ALL',
    financialYearId,
    fy,
    datePreset = 'this_fy',
    customStart = '',
    customEnd = '',
    clientId = '',
    mediaType = 'All',
    billNumber = '',
    lifecycleStatus = 'Issued',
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
      .filterByScope(db.clientBills || [], { companyId, branchId, financialYearId })
      .map((b) => enrichClientBill(b, db))
      .filter((b) => mediaType === 'All' || b.mediaType === mediaType)
      .filter((b) => !clientId || b.clientId === clientId)
      .filter((b) => !lifecycleStatus || lifecycleStatus === 'all' || b.lifecycleStatus === lifecycleStatus)
      .filter((b) => {
        if (!paymentStatus || paymentStatus === 'all') return true;
        if (paymentStatus === 'Overdue') return b.isOverdue;
        return b.paymentStatus === paymentStatus;
      })
      .filter((b) => {
        if (!billNumber) return true;
        return String(b.billNumber || '').toUpperCase().includes(billNumber.trim().toUpperCase());
      })
      .filter((b) => {
        if (datePreset === 'all_fy') return true;
        return (!range.startDate || b.billDate >= range.startDate) && (!range.endDate || b.billDate <= range.endDate);
      })
      .sort((a, b) => (b.billDate || '').localeCompare(a.billDate || ''));

    const summary = {
      count: rows.length,
      totalBilled: roundCurrency(rows.reduce((s, r) => s + Number(r.grandTotal || 0), 0)),
      totalOutstanding: roundCurrency(rows.reduce((s, r) => s + Number(r.outstandingAmount || 0), 0)),
    };

    return mockDelay({ rows, summary, range }, 70);
  },

  /**
   * 4. Print – Client Bills Pending (Print Client Bill Register).
   * Displays unbilled Published Print Media RO entries awaiting Client Billing.
   */
  async getPendingPrintBillsReport({
    companyId,
    branchId = 'ALL',
    financialYearId,
    fy,
    datePreset = 'this_fy',
    customStart = '',
    customEnd = '',
    clientId = '',
    supplierAccountId = '',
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
    for (const bill of db.clientBills || []) {
      if ((bill.lifecycleStatus || 'Issued') !== 'Issued') continue;
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) activeBilledIds.add(e.releaseOrderEntryId);
      }
    }

    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === 'Print')
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued')
      .filter((ro) => !clientId || ro.clientId === clientId)
      .filter((ro) => !supplierAccountId || ro.supplierAccountId === supplierAccountId)
      .filter((ro) => !roNumber || String(ro.roNumber || '').toUpperCase().includes(roNumber.trim().toUpperCase()))
      .map((ro) => enrichReleaseOrder(ro, db));

    const rows = [];
    for (const ro of ros) {
      for (const entry of ro.entries || []) {
        if (entry.executionStatus !== 'Published') continue;
        if (activeBilledIds.has(entry.id) || entry.billingStatus === 'Billed to Client') continue;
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
          clientId: ro.clientId,
          clientName: ro.clientName,
          supplierAccountId: ro.supplierAccountId,
          supplierName: ro.supplierName,
          publicationId: entry.publicationId,
          publicationName: entry.publicationName,
          editionId: entry.editionId,
          editionName: entry.editionName,
          positionName: entry.positionName,
          publishDate: entry.publishDate,
          advertisementSize: `${entry.width || 0} Col × ${entry.height || 0} CM (${entry.totalColumnCM || 0} sq.cm)`,
          clientValue: Number(entry.clientValue || 0),
          executionStatus: entry.executionStatus,
          billingStatus: entry.billingStatus || 'Not Billed',
        });
      }
    }

    rows.sort((a, b) => (b.publishDate || '').localeCompare(a.publishDate || ''));

    const summary = {
      unbilledEntries: rows.length,
      clientsPending: new Set(rows.map((r) => r.clientId)).size,
      estimatedUnbilledValue: roundCurrency(rows.reduce((s, r) => s + r.clientValue, 0)),
    };

    return mockDelay({ rows, summary, range }, 70);
  },

  /**
   * 5. Electronic – Client Bills Pending (As On Date snapshot).
   * Explicitly labeled as a current pending snapshot filtered by telecast date <= asOnDate.
   */
  async getPendingElectronicBillsReport({
    companyId,
    branchId = 'ALL',
    financialYearId,
    clientId = '',
    asOnDate = new Date().toISOString().slice(0, 10),
    supplierAccountId = '',
    publicationId = '',
    programmeId = '',
    roNumber = '',
  }) {
    const db = mockDataService.getDatabase();
    const activeBilledIds = new Set();
    for (const bill of db.clientBills || []) {
      if ((bill.lifecycleStatus || 'Issued') !== 'Issued') continue;
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) activeBilledIds.add(e.releaseOrderEntryId);
      }
    }

    const ros = mockDataService
      .filterByScope(db.releaseOrders || [], { companyId, branchId, financialYearId })
      .filter((ro) => ro.mediaType === 'Electronic')
      .filter((ro) => (ro.lifecycleStatus || 'Issued') === 'Issued')
      .filter((ro) => !clientId || ro.clientId === clientId)
      .filter((ro) => !supplierAccountId || ro.supplierAccountId === supplierAccountId)
      .filter((ro) => !roNumber || String(ro.roNumber || '').toUpperCase().includes(roNumber.trim().toUpperCase()))
      .map((ro) => enrichReleaseOrder(ro, db));

    const rows = [];
    for (const ro of ros) {
      if (programmeId && ro.programmeId !== programmeId) continue;
      for (const entry of ro.entries || []) {
        if (entry.executionStatus !== 'Telecast') continue;
        if (activeBilledIds.has(entry.id) || entry.billingStatus === 'Billed to Client') continue;
        if (asOnDate && entry.telecastDate > asOnDate) continue;
        if (publicationId && entry.channelId !== publicationId) continue;

        rows.push({
          id: entry.id,
          releaseOrderEntryId: entry.id,
          roId: ro.id,
          roNumber: ro.roNumber,
          roDate: ro.roDate,
          branchId: ro.branchId,
          clientId: ro.clientId,
          clientName: ro.clientName,
          supplierAccountId: ro.supplierAccountId,
          supplierName: ro.supplierName,
          channelId: entry.channelId,
          channelName: entry.channelName,
          programmeName: ro.programmeName !== '—' ? ro.programmeName : entry.category,
          spotName: entry.spotName,
          telecastDate: entry.telecastDate,
          durationSeconds: Number(entry.durationSeconds || 0),
          clientValue: Number(entry.clientValue || 0),
          executionStatus: entry.executionStatus,
          billingStatus: entry.billingStatus || 'Not Billed',
        });
      }
    }

    rows.sort((a, b) => (b.telecastDate || '').localeCompare(a.telecastDate || ''));

    const summary = {
      unbilledEntries: rows.length,
      clientsPending: new Set(rows.map((r) => r.clientId)).size,
      estimatedUnbilledValue: roundCurrency(rows.reduce((s, r) => s + r.clientValue, 0)),
      isHistoricalSnapshotLimited: true,
      snapshotNote: `Current unbilled Telecast snapshot filtered by telecast date ≤ ${asOnDate} (historical point-in-time invoice ledger reconstruction requires backend event audit logs).`,
    };

    return mockDelay({ rows, summary, asOnDate }, 70);
  },
};
