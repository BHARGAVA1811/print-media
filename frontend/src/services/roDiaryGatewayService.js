import apiClient, { withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { roDiaryService } from './roDiaryService';
import { toApiDateOnly } from '../utils/dateUtils';

function computeSummary(entries = []) {
  return {
    scheduled: entries.length,
    pending: entries.filter((e) => e.executionStatus === 'Pending').length,
    published: entries.filter((e) => e.executionStatus === 'Published').length,
    telecast: entries.filter((e) => e.executionStatus === 'Telecast').length,
    notTelecast: entries.filter((e) => e.executionStatus === 'Not Telecast').length,
    cancelled: entries.filter((e) => e.executionStatus === 'Cancelled').length,
    readyForBilling: entries.filter(
      (e) =>
        (e.executionStatus === 'Published' || e.executionStatus === 'Telecast') &&
        e.billingStatus !== 'Billed to Client' &&
        !e.clientBillId
    ).length,
  };
}

/**
 * Standardized Print Media Diary Execution Service Gateway.
 * Dispatches to `roDiaryService` in `mock` mode and `/api/v1/release-orders/diary/*` in `api` mode.
 */
export const roDiaryGatewayService = {
  async listEntriesPaged(filters = {}) {
    const page = Math.max(1, Number(filters.page || 1));
    const pageSize = Math.max(1, Number(filters.pageSize || 25));
    const mediaType = filters.mediaType || 'Print';
    const showStatus = filters.showStatus || 'Pending';

    return dataProvider.dispatch({
      mockHandler: async () => {
        const [allScoped, visibleList] = await Promise.all([
          roDiaryService.getDiaryEntries({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            mediaType,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            startDate: filters.startDate,
            endDate: filters.endDate,
            showStatus: 'All',
          }),
          showStatus === 'All'
            ? null
            : roDiaryService.getDiaryEntries({
                companyId: filters.companyId,
                branchId: filters.branchId,
                financialYearId: filters.financialYearId,
                mediaType,
                supplierAccountId: filters.supplierAccountId,
                publicationId: filters.publicationId,
                startDate: filters.startDate,
                endDate: filters.endDate,
                showStatus,
              }),
        ]);

        const rows = visibleList ?? allScoped;
        const start = (page - 1) * pageSize;
        return {
          items: rows.slice(start, start + pageSize),
          allFiltered: rows,
          totalCount: rows.length,
          page,
          pageSize,
          summary: computeSummary(allScoped),
        };
      },
      httpHandler: async () => {
        const response = await apiClient.raw.get(API_ENDPOINTS.releaseOrders.diary, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            mediaType,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            datePreset: filters.datePreset,
            startDate: filters.startDate,
            endDate: filters.endDate,
            showStatus,
            page,
            pageSize,
          }),
        });
        const dto = response?.data || {};
        const items = Array.isArray(dto.items) ? dto.items : [];
        return {
          items,
          allFiltered: items,
          totalCount: Number(dto.totalCount ?? items.length),
          page: Number(dto.page ?? page),
          pageSize: Number(dto.pageSize ?? pageSize),
          summary: dto.summary || computeSummary(items),
        };
      },
    });
  },

  async updateEntryExecution(payload = {}) {
    return dataProvider.dispatch({
      mockHandler: () => roDiaryService.updateEntryExecution(payload),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.releaseOrders.diaryExecution,
          {
            roId: payload.roId,
            entryIds: payload.entryIds || [],
            nextExecutionStatus: payload.nextExecutionStatus,
            actualExecutionDate: toApiDateOnly(payload.actualExecutionDate) || undefined,
            actualExecutionTime: payload.actualExecutionTime || undefined,
            actualDurationSeconds: Number(payload.actualDurationSeconds || 0),
            remarks: payload.remarks || undefined,
            reason: payload.reason || undefined,
            proofAttachmentIds: payload.proofAttachmentIds || [],
            rescheduleDate: toApiDateOnly(payload.rescheduleDate) || undefined,
            rescheduleTimeFrom: payload.rescheduleTimeFrom || undefined,
            rescheduleTimeTo: payload.rescheduleTimeTo || undefined,
            rescheduleIsNextDay: Boolean(payload.rescheduleIsNextDay),
          },
          withIdempotencyConfig({}, 'diary_exec')
        ),
    });
  },

  async bulkMarkPublished(selectedRows = [], details = {}) {
    return dataProvider.dispatch({
      mockHandler: () => roDiaryService.bulkMarkPublished(selectedRows, details),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.releaseOrders.diaryBulkPublish,
          {
            entries: selectedRows
              .filter((r) => r.executionStatus === 'Pending')
              .map((r) => ({ roId: r.roId, entryId: r.id })),
            entryIds: selectedRows
              .filter((r) => r.executionStatus === 'Pending')
              .map((r) => r.id),
            actualExecutionDate: toApiDateOnly(details.actualExecutionDate) || undefined,
            remarks: details.remarks || undefined,
            proofAttachmentIds: details.proofAttachmentIds || [],
          },
          withIdempotencyConfig({}, 'diary_bulk_pub')
        ),
    });
  },

  async prepareBillToClientHandoff(targetRows = [], filterContext = {}, isSelection = false) {
    return dataProvider.dispatch({
      mockHandler: () =>
        roDiaryService.prepareBillToClientHandoff(targetRows, filterContext.mediaType || 'Print'),
      httpHandler: () =>
        apiClient.post(API_ENDPOINTS.releaseOrders.diaryClientBillHandoff, {
          entryIds: isSelection ? targetRows.map((r) => r.id) : undefined,
          companyId: filterContext.companyId || undefined,
          branchId:
            filterContext.branchId && filterContext.branchId !== 'ALL'
              ? filterContext.branchId
              : undefined,
          financialYearId: filterContext.financialYearId || undefined,
          mediaType: filterContext.mediaType || 'Print',
          supplierAccountId: filterContext.supplierAccountId || undefined,
          publicationId: filterContext.publicationId || undefined,
          startDate: filterContext.startDate || undefined,
          endDate: filterContext.endDate || undefined,
          showStatus: filterContext.showStatus || 'All',
        }),
    });
  },

  async prepareSupplierBillHandoff(targetRows = [], filterContext = {}, isSelection = false) {
    return dataProvider.dispatch({
      mockHandler: () =>
        roDiaryService.prepareSupplierBillHandoff(targetRows, filterContext.mediaType || 'Print'),
      httpHandler: () =>
        apiClient.post(API_ENDPOINTS.releaseOrders.diaryPublisherBillHandoff, {
          entryIds: isSelection ? targetRows.map((r) => r.id) : undefined,
          companyId: filterContext.companyId || undefined,
          branchId:
            filterContext.branchId && filterContext.branchId !== 'ALL'
              ? filterContext.branchId
              : undefined,
          financialYearId: filterContext.financialYearId || undefined,
          mediaType: filterContext.mediaType || 'Print',
          supplierAccountId: filterContext.supplierAccountId || undefined,
          publicationId: filterContext.publicationId || undefined,
          startDate: filterContext.startDate || undefined,
          endDate: filterContext.endDate || undefined,
          showStatus: filterContext.showStatus || 'All',
        }),
    });
  },
};
