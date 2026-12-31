import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { orderAdapter } from '../adapters/orderAdapter';
import { releaseOrderAdapter } from '../adapters/releaseOrderAdapter';
import { electronicROService } from './electronicROService';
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
    (sum, r) => sum + (r.entries || []).filter((e) => e.executionStatus === 'Telecast').length,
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
      filters.channelId &&
      r.publicationId !== filters.channelId &&
      !(r.entries || []).some((e) => e.channelId === filters.channelId)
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
    if (filters.telecastStartDate || filters.telecastEndDate) {
      const matches = (r.entries || []).some((e) => {
        if (filters.telecastStartDate && e.telecastDate < filters.telecastStartDate) return false;
        if (filters.telecastEndDate && e.telecastDate > filters.telecastEndDate) return false;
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
      String(r.programmeName || '').toLowerCase().includes(q)
    );
  });
}

function toElectronicRoRequest(model = {}, lifecycleStatus = 'Draft') {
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
    programmeId: model.programmeId || undefined,
    executiveId: model.executiveId || undefined,
    product: model.product ?? undefined,
    caption: model.caption ?? undefined,
    keyNumber: model.keyNumber ?? undefined,
    specialInstructions: model.specialInstructions ?? undefined,
    roDoneBy: model.roDoneBy || undefined,
    lifecycleStatus,
    editReason: model.editReason || undefined,
    rowVersion: model.rowVersion || undefined,
    entries: (model.entries || []).map((e) => ({
      id: e.id || undefined,
      sourceOrderEntryId: e.sourceOrderEntryId || undefined,
      telecastDate: toApiDateOnly(e.telecastDate),
      telecastTimeFrom: e.telecastTimeFrom || '19:00',
      telecastTimeTo: e.telecastTimeTo || '20:00',
      isNextDay: Boolean(e.isNextDay),
      channelId: e.channelId || undefined,
      spotId: e.spotId || undefined,
      category: e.category || undefined,
      durationSeconds: Number(e.durationSeconds ?? 0),
      clientRateBasis: e.clientRateBasis || 'Per 10 Seconds',
      clientRate: Number(e.clientRate ?? 0),
      designCharges: Number(e.designCharges ?? 0),
      mediaCompanyDurationSeconds: Number(e.mediaCompanyDurationSeconds ?? 0),
      mediaCompanyRateBasis: e.mediaCompanyRateBasis || e.clientRateBasis || 'Per 10 Seconds',
      mediaCompanyRate: Number(e.mediaCompanyRate ?? 0),
      originalClientValue: Number(e.originalClientValue ?? 0),
      originalMediaCompanyValue: Number(e.originalMediaCompanyValue ?? 0),
      executionStatus: e.executionStatus || 'Pending',
      billingStatus: e.billingStatus || 'Not Billed',
    })),
  };
}

function mapRoDto(dto = {}) {
  const base = releaseOrderAdapter.fromDto(dto);
  return {
    ...base,
    entries: Array.isArray(dto.entries)
      ? dto.entries.map((e) => ({
          ...e,
          telecastDate: toApiDateOnly(e.telecastDate) || e.telecastDate || '',
        }))
      : [],
  };
}

/**
 * Standardized Electronic Media Release Order Service Gateway.
 * Routes cleanly to mock services in `mock` mode and `/api/v1/release-orders/electronic-media*` in `api` mode.
 */
export const electronicReleaseOrderService = {
  async listPaged(filters = {}) {
    const page = Math.max(1, Number(filters.page || 1));
    const pageSize = Math.max(1, Number(filters.pageSize || 10));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const all = await electronicROService.getElectronicROs({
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
        const response = await apiClient.raw.get(API_ENDPOINTS.releaseOrders.electronic, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            orderNumber: filters.orderNumber,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            channelId: filters.channelId,
            executiveId: filters.executiveId,
            lifecycleStatus: filters.lifecycleStatus,
            executionStatus: filters.executionStatus,
            roStartDate: filters.roStartDate,
            roEndDate: filters.roEndDate,
            telecastStartDate: filters.telecastStartDate,
            telecastEndDate: filters.telecastEndDate,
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
              await electronicROService.getElectronicROs({
                companyId: filters.companyId,
                financialYearId: filters.financialYearId,
              }),
              filters
            );
        exportRowsToCsv('electronic-release-orders.csv', columns, rows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.releaseOrders.electronicExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            search: filters.search,
            orderNumber: filters.orderNumber,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            channelId: filters.channelId,
            executiveId: filters.executiveId,
            lifecycleStatus: filters.lifecycleStatus,
            executionStatus: filters.executionStatus,
            roStartDate: filters.roStartDate,
            roEndDate: filters.roEndDate,
            telecastStartDate: filters.telecastStartDate,
            telecastEndDate: filters.telecastEndDate,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'electronic-release-orders.csv';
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
          mediaType: 'Electronic',
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.releaseOrders.nextNumber, {
          params: buildQueryParams({ companyId, branchId, financialYearId, mediaType: 'Electronic' }),
        });
        return typeof res === 'string' ? res : res?.roNumber || '';
      },
    });
  },

  async getEligibleElectronicOrders({ companyId = '', branchId = '', financialYearId = '' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () =>
        orderService.getEligibleOrdersForRelease({
          companyId,
          branchId,
          financialYearId,
          mediaType: 'Electronic',
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.orders.electronicEligibleForRelease, {
          params: buildQueryParams({ companyId, branchId, financialYearId }),
        });
        return Array.isArray(res)
          ? res.map((item) => orderAdapter.fromEligibleElectronicOrderDto(item)).filter(Boolean)
          : [];
      },
    });
  },

  async getById(id, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => electronicROService.getById(id, companyId),
      httpHandler: async () => {
        const dto = await apiClient.get(API_ENDPOINTS.releaseOrders.electronicById(id), {
          params: buildQueryParams({ companyId }),
        });
        return mapRoDto(dto);
      },
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => electronicROService.saveDraft(payload, existingId),
      httpHandler: async () => {
        const body = toElectronicRoRequest(payload, 'Draft');
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.releaseOrders.electronicById(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : await apiClient.post(
              API_ENDPOINTS.releaseOrders.electronic,
              body,
              withIdempotencyConfig({}, 'ero_draft')
            );
        return mapRoDto(dto);
      },
    });
  },

  async issueRO(payload, existingId = null, programmesList = []) {
    return dataProvider.dispatch({
      mockHandler: () => electronicROService.issueRO(payload, existingId, programmesList),
      httpHandler: async () => {
        const body = toElectronicRoRequest(payload, 'Issued');
        const dto = existingId
          ? await apiClient.put(
              API_ENDPOINTS.releaseOrders.electronicIssue(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'ero_issue')
            )
          : await apiClient.post(
              API_ENDPOINTS.releaseOrders.electronic,
              body,
              withIdempotencyConfig({}, 'ero_issue')
            );
        return mapRoDto(dto);
      },
    });
  },

  async duplicateRO(roId, payload = {}) {
    return dataProvider.dispatch({
      mockHandler: () => electronicROService.duplicateRO(roId, payload),
      httpHandler: async () => {
        const dto = await apiClient.post(
          API_ENDPOINTS.releaseOrders.electronicDuplicate(roId),
          {
            companyId: payload.companyId || undefined,
            branchId: payload.branchId || undefined,
            financialYearId: payload.financialYearId || undefined,
          },
          withIdempotencyConfig({}, 'ero_dup')
        );
        return mapRoDto(dto);
      },
    });
  },

  async cancelRO(roId, reason = '') {
    return dataProvider.dispatch({
      mockHandler: () => electronicROService.cancelRO(roId, reason),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.releaseOrders.cancel(roId),
          { reason },
          withIdempotencyConfig({}, 'ero_cancel')
        ),
    });
  },

  async deleteDraft(roId) {
    return dataProvider.dispatch({
      mockHandler: () => electronicROService.deleteDraft(roId),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.releaseOrders.byId(roId)),
    });
  },
};
