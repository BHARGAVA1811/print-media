import { releaseOrderService } from './releaseOrderService';
import { roDiaryService } from './roDiaryService';

export const roReportService = {
  async generatePrintDiaryReport(filters = {}) {
    const entries = await roDiaryService.getDiaryEntries({
      ...filters,
      mediaType: 'Print',
      showStatus: filters.executionStatus || 'All',
    });

    const summary = {
      totalEntries: entries.length,
      pendingCount: entries.filter((e) => e.executionStatus === 'Pending').length,
      publishedCount: entries.filter((e) => e.executionStatus === 'Published').length,
      cancelledCount: entries.filter((e) => e.executionStatus === 'Cancelled').length,
      totalClientValue: entries
        .filter((e) => e.executionStatus !== 'Cancelled')
        .reduce((s, e) => s + Number(e.clientValue || 0), 0),
      totalPublisherValue: entries
        .filter((e) => e.executionStatus !== 'Cancelled')
        .reduce((s, e) => s + Number(e.publisherValue || 0), 0),
    };

    const groupedByDate = groupEntriesByDate(entries, 'publishDate');

    return {
      generatedAt: new Date().toISOString(),
      entries,
      groupedByDate,
      summary,
    };
  },

  async generateElectronicDiaryReport(filters = {}) {
    let entries = await roDiaryService.getDiaryEntries({
      ...filters,
      mediaType: 'Electronic',
      showStatus: filters.executionStatus || 'All',
    });

    if (filters.programmeId) {
      const dbRos = await releaseOrderService.getReleaseOrders({
        companyId: filters.companyId,
        branchId: filters.branchId,
        financialYearId: filters.financialYearId,
        mediaType: 'Electronic',
      });
      const validRoIds = new Set(
        dbRos.filter((r) => r.programmeId === filters.programmeId).map((r) => r.id)
      );
      entries = entries.filter((e) => validRoIds.has(e.roId));
    }

    const summary = {
      totalEntries: entries.length,
      pendingCount: entries.filter((e) => e.executionStatus === 'Pending').length,
      telecastCount: entries.filter((e) => e.executionStatus === 'Telecast').length,
      notTelecastCount: entries.filter((e) => e.executionStatus === 'Not Telecast').length,
      cancelledCount: entries.filter((e) => e.executionStatus === 'Cancelled').length,
      totalClientValue: entries
        .filter((e) => e.executionStatus !== 'Cancelled')
        .reduce((s, e) => s + Number(e.clientValue || 0), 0),
      totalMediaCompanyValue: entries
        .filter((e) => e.executionStatus !== 'Cancelled')
        .reduce((s, e) => s + Number(e.mediaCompanyValue || 0), 0),
    };

    const groupedByDate = groupEntriesByDate(entries, 'telecastDate');

    return {
      generatedAt: new Date().toISOString(),
      entries,
      groupedByDate,
      summary,
    };
  },

  async generateElectronicRORegister({
    companyId,
    branchId = '',
    financialYearId = '',
    roStartDate = '',
    roEndDate = '',
    clientId = '',
    supplierAccountId = '',
    publicationId = '',
    executiveId = '',
    lifecycleStatus = 'all',
    roNumberSearch = '',
  } = {}) {
    let ros = await releaseOrderService.getReleaseOrders({
      companyId,
      branchId,
      financialYearId,
      mediaType: 'Electronic',
      roStartDate,
      roEndDate,
      clientId,
      supplierAccountId,
      publicationId,
      executiveId,
      lifecycleStatus,
    });

    if (roNumberSearch.trim()) {
      const q = roNumberSearch.trim().toLowerCase();
      ros = ros.filter((r) => r.roNumber.toLowerCase().includes(q));
    }

    // Never double count expanded entries — summarize strictly at header level
    const activeForTotals = ros.filter((r) => r.lifecycleStatus !== 'Cancelled');
    const summary = {
      totalROs: ros.length,
      issuedROs: ros.filter((r) => r.lifecycleStatus === 'Issued').length,
      draftROs: ros.filter((r) => r.lifecycleStatus === 'Draft').length,
      cancelledROs: ros.filter((r) => r.lifecycleStatus === 'Cancelled').length,
      totalEntries: ros.reduce((s, r) => s + Number(r.entryCount || 0), 0),
      totalClientValue: activeForTotals.reduce((s, r) => s + Number(r.totalClientValue || 0), 0),
      totalMediaCompanyValue: activeForTotals.reduce(
        (s, r) => s + Number(r.totalSupplierValue || 0),
        0
      ),
      totalEstimatedMargin: activeForTotals.reduce(
        (s, r) => s + Number(r.estimatedMargin || 0),
        0
      ),
    };

    return {
      generatedAt: new Date().toISOString(),
      rows: ros,
      summary,
    };
  },
};

function groupEntriesByDate(entries, dateField) {
  const map = new Map();
  for (const item of entries) {
    const key = item[dateField] || 'Unscheduled';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items }));
}
