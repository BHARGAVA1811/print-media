import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { releaseOrderAdapter } from '../adapters/releaseOrderAdapter';
import { orderAdapter } from '../adapters/orderAdapter';
import { printROService } from './printROService';
import { releaseOrderService } from './releaseOrderService';
import { orderService } from './orderService';
import { toApiDateOnly } from '../utils/dateUtils';
import { exportRowsToCsv } from '../utils/exportCsv';

function computeSummary(ros = []) {
  const issued = ros.filter((r) => r.lifecycleStatus === 'Issued');
  const pendingEntries = issued.reduce(
    (sum, r) => sum + (r.entries || []).filter((e) => e.executionStatus === 'Pending').length,
    0
  );
  const completedEntries = issued.reduce(
    (sum, r) => sum + (r.entries || []).filter((e) => e.executionStatus === 'Published').length,
    0
  );
  return {
    totalROs: ros.length,
    draftROs: ros.filter((r) => r.lifecycleStatus === 'Draft').length,
    issuedROs: issued.length,
    pendingEntries,
    completedEntries,
    cancelledROs: ros.filter((r) => r.lifecycleStatus === 'Cancelled').length,
  };
}

function filterMockRos(ros = [], filters = {}) {
  const q = String(filters.search || '').trim().toLowerCase();
  const oq = String(filters.orderNumber || '').trim().toLowerCase();
  return ros.filter((r) => {
    if (filters.branchId && filters.branchId !== 'ALL' && r.branchId !== filters.branchId) return false;
    if (filters.clientId && r.clientId !== filters.clientId) return false;
    if (filters.supplierAccountId && r.supplierAccountId !== filters.supplierAccountId) return false;
    if (
      filters.publicationId &&
      r.publicationId !== filters.publicationId &&
      !(r.entries || []).some((e) => e.publicationId === filters.publicationId)
    ) {
      return false;
    }
    if (filters.executiveId && r.executiveId !== filters.executiveId) return false;
    if (filters.lifecycleStatus && filters.lifecycleStatus !== 'all' && r.lifecycleStatus !== filters.lifecycleStatus) return false;
    if (
      filters.executionStatus &&
      filters.executionStatus !== 'all' &&
      !(r.entries || []).some((e) => e.executionStatus === filters.executionStatus)
    ) {
      return false;
    }
    if (filters.roStartDate && r.roDate < filters.roStartDate) return false;
    if (filters.roEndDate && r.roDate > filters.roEndDate) return false;
    if (filters.publishStartDate || filters.publishEndDate) {
      const matches = (r.entries || []).some((e) => {
        if (filters.publishStartDate && e.publishDate < filters.publishStartDate) return false;
        if (filters.publishEndDate && e.publishDate > filters.publishEndDate) return false;
        return true;
      });
      if (!matches) return false;
    }
    if (oq && !String(r.sourceOrderNumber || '').toLowerCase().includes(oq)) return false;
    if (!q) return true;
    return (
      String(r.roNumber || '').toLowerCase().includes(q) ||
      String(r.sourceOrderNumber || '').toLowerCase().includes(q) ||
      String(r.clientName || '').toLowerCase().includes(q) ||
      String(r.supplierName || '').toLowerCase().includes(q) ||
      String(r.publicationName || '').toLowerCase().includes(q) ||
      String(r.caption || '').toLowerCase().includes(q)
    );
  });
}

function toPrintRoRequest(model = {}, lifecycleStatus = 'Draft') {
  return {
    companyId: model.companyId || undefined,
    branchId: model.branchId || undefined,
    financialYearId: model.financialYearId || undefined,
    roNumber: model.roNumber || undefined,
    roDate: toApiDateOnly(model.roDate),
    sourceType: model.sourceType || 'DIRECT',
    sourceOrderId: model.sourceOrderId || undefined,
    clientId: model.clientId || '',
    supplierAccountId: model.supplierAccountId || undefined,
    publicationId: model.publicationId || undefined,
    executiveId: model.executiveId || undefined,
    caption: model.caption ?? undefined,
    scheme: model.scheme ?? undefined,
    request: model.request ?? undefined,
    specialInstructions: model.specialInstructions ?? undefined,
    roDoneBy: model.roDoneBy || undefined,
    lifecycleStatus,
    editReason: model.editReason || undefined,
    rowVersion: model.rowVersion || undefined,
    ...(Array.isArray(model.attachmentIds) ? { attachmentIds: model.attachmentIds } : {}),
    entries: (model.entries || []).map((e) => ({
      id: e.id || undefined,
      sourceOrderEntryId: e.sourceOrderEntryId || undefined,
      publishDate: toApiDateOnly(e.publishDate),
      publicationId: e.publicationId || model.publicationId || undefined,
      editionId: e.editionId || undefined,
      positionId: e.positionId || undefined,
      languageId: e.languageId || undefined,
      material: e.material || undefined,
      width: Number(e.width ?? 0),
      height: Number(e.height ?? 0),
      clientRate: Number(e.clientRate ?? 0),
      extraPercentage: Number(e.extraPercentage ?? 0),
      designCharges: Number(e.designCharges ?? 0),
      publisherWidth: Number(e.publisherWidth ?? 0),
      publisherHeight: Number(e.publisherHeight ?? 0),
      publisherColumnCM: Number(e.publisherColumnCM ?? 0),
      publisherRate: Number(e.publisherRate ?? 0),
      originalClientValue: Number(e.originalClientValue ?? 0),
      originalPublisherValue: Number(e.originalPublisherValue ?? 0),
      executionStatus: e.executionStatus || 'Pending',
      billingStatus: e.billingStatus || 'Not Billed',
    })),
  };
}

function mapRoDto(dto = {}) {
  const base = releaseOrderAdapter.fromDto(dto);
  return {
    ...base,
    attachmentIds: Array.isArray(dto.attachmentIds) ? dto.attachmentIds : [],
    entries: Array.isArray(dto.entries)
      ? dto.entries.map((e) => ({
          ...e,
          publishDate: toApiDateOnly(e.publishDate) || e.publishDate || '',
        }))
      : [],
  };
}

/**
 * Standardized Print Media Release Order Service Gateway.
 * Routes cleanly to mock services in `mock` mode and `/api/v1/release-orders/*` in `api` mode.
 */
export const printReleaseOrderService = {
  async listPaged(filters = {}) {
    const page = Math.max(1, Number(filters.page || 1));
    const pageSize = Math.max(1, Number(filters.pageSize || 10));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const all = await printROService.getPrintROs({
          companyId: filters.companyId,
          financialYearId: filters.financialYearId,
        });
        const filtered = filterMockRos(all, filters);
        const start = (page - 1) * pageSize;
        return {
          items: filtered.slice(start, start + pageSize),
          allFiltered: filtered,
          totalCount: filtered.length,
          page,
          pageSize,
          summary: computeSummary(filtered),
        };
      },
      httpHandler: async () => {
        const response = await apiClient.raw.get(API_ENDPOINTS.releaseOrders.print, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            orderNumber: filters.orderNumber,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executiveId: filters.executiveId,
            lifecycleStatus: filters.lifecycleStatus,
            executionStatus: filters.executionStatus,
            roStartDate: filters.roStartDate,
            roEndDate: filters.roEndDate,
            publishStartDate: filters.publishStartDate,
            publishEndDate: filters.publishEndDate,
            sortBy: filters.sortBy,
            sortDir: filters.sortDir,
            page,
            pageSize,
          }),
        });
        const dto = response?.data || {};
        const items = Array.isArray(dto.items) ? dto.items.map(mapRoDto) : [];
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

  async exportCsv(filters = {}, columns = [], fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const rows = fallbackRows.length > 0
          ? fallbackRows
          : filterMockRos(
              await printROService.getPrintROs({
                companyId: filters.companyId,
                financialYearId: filters.financialYearId,
              }),
              filters
            );
        exportRowsToCsv('print-release-orders.csv', columns, rows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.releaseOrders.printExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            orderNumber: filters.orderNumber,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executiveId: filters.executiveId,
            lifecycleStatus: filters.lifecycleStatus,
            executionStatus: filters.executionStatus,
            roStartDate: filters.roStartDate,
            roEndDate: filters.roEndDate,
            publishStartDate: filters.publishStartDate,
            publishEndDate: filters.publishEndDate,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'print-release-orders.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
      },
    });
  },

  async getNextRONumber({ companyId = '', branchId = '', financialYearId = '' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () =>
        releaseOrderService.generateRONumber({
          companyId,
          branchId,
          financialYearId,
          mediaType: 'Print',
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.releaseOrders.nextNumber, {
          params: buildQueryParams({ companyId, branchId, financialYearId, mediaType: 'Print' }),
        });
        return typeof res === 'string' ? res : res?.roNumber || '';
      },
    });
  },

  async getEligiblePrintOrders({ companyId = '', branchId = '', financialYearId = '' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () =>
        orderService.getEligibleOrdersForRelease({
          companyId,
          branchId,
          financialYearId,
          mediaType: 'Print',
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.printEligibleForRelease, {
          params: buildQueryParams({ companyId, branchId, financialYearId }),
        });
        return Array.isArray(res)
          ? res.map((item) => orderAdapter.fromEligiblePrintOrderDto(item)).filter(Boolean)
          : [];
      },
    });
  },

  async getById(id, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => printROService.getById(id, companyId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.releaseOrders.byId(id), {
          params: buildQueryParams({ companyId }),
        });
        return mapRoDto(dto);
      },
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => printROService.saveDraft(payload, existingId),
      httpHandler: async () => {
        const body = toPrintRoRequest(payload, 'Draft');
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.releaseOrders.byId(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : await apiClient.post(
              API_ENDPOINTS.releaseOrders.print,
              body,
              withIdempotencyConfig({}, 'pro_draft')
            );
        return mapRoDto(dto);
      },
    });
  },

  async issueRO(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => printROService.issueRO(payload, existingId),
      httpHandler: async () => {
        const body = toPrintRoRequest(payload, 'Issued');
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.releaseOrders.issue(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'pro_issue')
            )
          : await apiClient.post(
              API_ENDPOINTS.releaseOrders.print,
              body,
              withIdempotencyConfig({}, 'pro_issue')
            );
        return mapRoDto(dto);
      },
    });
  },

  async duplicateRO(roId, payload = {}) {
    return dataProvider.dispatch({
      mockHandler: () => printROService.duplicateRO(roId, payload),
      httpHandler: async () => {
        const dto = await apiClient.post(
          API_ENDPOINTS.releaseOrders.duplicate(roId),
          {
            companyId: payload.companyId || undefined,
            branchId: payload.branchId || undefined,
            financialYearId: payload.financialYearId || undefined,
          },
          withIdempotencyConfig({}, 'pro_dup')
        );
        return mapRoDto(dto);
      },
    });
  },

  async cancelRO(roId, reason = '') {
    return dataProvider.dispatch({
      mockHandler: () => printROService.cancelRO(roId, reason),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.releaseOrders.cancel(roId),
          { reason },
          withIdempotencyConfig({}, 'pro_cancel')
        ),
    });
  },

  async deleteDraft(roId) {
    return dataProvider.dispatch({
      mockHandler: () => printROService.deleteDraft(roId),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.releaseOrders.byId(roId)),
    });
  },
};
