import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { recoveryService } from './recoveryService';
import { outstandingStatementService } from './outstandingStatementService';
import { clientOutstandingService } from './clientOutstandingService';
import { ageingReportService } from './ageingReportService';
import {
  FOLLOWUP_METHODS,
  FOLLOWUP_PRIORITIES,
  FOLLOWUP_STATUSES,
  collectionFollowUpService,
} from './collectionFollowUpService';
import { collectionHistoryService } from './collectionHistoryService';

export { FOLLOWUP_METHODS, FOLLOWUP_PRIORITIES, FOLLOWUP_STATUSES };

function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

/**
 * Standardized Recovery Service Gateway.
 * Dispatches to existing mock services in `mock` mode and `/api/v1/recovery/*` in `api` mode.
 */
export const recoveryGatewayService = {
  async getReferenceLookups(companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => recoveryService.getReferenceLookups(companyId),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.lookups, {
          params: buildQueryParams({ companyId }),
        }),
    });
  },

  async getAuthorizedExecutors(companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.getAuthorizedExecutors(companyId),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.executors, {
          params: buildQueryParams({ companyId }),
        }),
    });
  },

  async getRecoveryDashboardSummary(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => recoveryService.getRecoveryDashboardSummary(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.dashboard, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
          }),
        }),
    });
  },

  async getMonthlyCollections(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => recoveryService.getMonthlyCollections(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.monthlyCollections, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            asOnDate: params.asOnDate,
            months: params.months,
          }),
        }),
    });
  },

  async getOutstandingStatement(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => outstandingStatementService.getOutstandingStatement(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.outstandingStatement, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
            reportMode: params.reportMode,
            clientId: params.clientId,
            stateId: params.stateId,
            cityId: params.cityId,
            mediaType: params.mediaType,
            invoiceDateFrom: params.invoiceDateFrom,
            invoiceDateTo: params.invoiceDateTo,
            dueDateFrom: params.dueDateFrom,
            dueDateTo: params.dueDateTo,
            minOutstanding: params.minOutstanding === '' ? undefined : params.minOutstanding,
            maxOutstanding: params.maxOutstanding === '' ? undefined : params.maxOutstanding,
            ageingRange: params.ageingRange,
            paymentStatus: params.paymentStatus,
            clientCategory: params.clientCategory,
            includeSettled: params.includeSettled || undefined,
          }),
        }),
    });
  },

  async exportOutstandingStatement(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => outstandingStatementService.exportOutstandingStatement(params),
      httpHandler: async () => {
        const blob = await apiClient.get(API_ENDPOINTS.recovery.outstandingStatementExport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
            reportMode: params.reportMode || params.mode || 'client',
            clientId: params.clientId,
            stateId: params.stateId,
            cityId: params.cityId,
            mediaType: params.mediaType,
            invoiceDateFrom: params.invoiceDateFrom,
            invoiceDateTo: params.invoiceDateTo,
            dueDateFrom: params.dueDateFrom,
            dueDateTo: params.dueDateTo,
            minOutstanding: params.minOutstanding === '' ? undefined : params.minOutstanding,
            maxOutstanding: params.maxOutstanding === '' ? undefined : params.maxOutstanding,
            ageingRange: params.ageingRange,
            paymentStatus: params.paymentStatus,
            clientCategory: params.clientCategory,
            includeSettled: params.includeSettled || undefined,
          }),
          responseType: 'blob',
        });
        const suffix = (params.reportMode || params.mode) === 'invoice' ? 'invoices' : 'clients';
        downloadBlob(blob, `outstanding-statement-${suffix}.csv`);
      },
    });
  },

  async getClientOutstandingList(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => clientOutstandingService.getClientOutstandingList(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.clients, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
            stateId: params.stateId,
            minOutstanding: params.minOutstanding === '' ? undefined : params.minOutstanding,
            ageingRange: params.ageingRange,
            paymentStatus: params.paymentStatus,
            search: params.search,
            includeZeroBalance: params.includeZeroBalance || undefined,
          }),
        }),
    });
  },

  async getClientOutstandingDetails(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => clientOutstandingService.getClientOutstandingDetails(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.clientDetails(params.clientId), {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
          }),
        }),
    });
  },

  async getOutstandingInvoices(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => clientOutstandingService.getOutstandingInvoices(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.clientInvoices(params.clientId), {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            asOnDate: params.asOnDate,
            includeSettled: params.includeSettled || undefined,
          }),
        }),
    });
  },

  async getAgeingReport(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => ageingReportService.getAgeingReport(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.ageingReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
            ageingBasis: params.ageingBasis,
            clientId: params.clientId,
            mediaType: params.mediaType,
            stateId: params.stateId,
            ageingRange: params.ageingRange,
            minOutstanding: params.minOutstanding === '' ? undefined : params.minOutstanding,
            d1End: params.customRanges?.d1End ?? params.d1End,
            d2End: params.customRanges?.d2End ?? params.d2End,
            d3End: params.customRanges?.d3End ?? params.d3End,
          }),
        }),
    });
  },

  async exportAgeingReport(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => ageingReportService.exportAgeingReport(params),
      httpHandler: async () => {
        const mode = params.mode || 'client';
        const blob = await apiClient.get(API_ENDPOINTS.recovery.ageingReportExport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            asOnDate: params.asOnDate,
            ageingBasis: params.ageingBasis,
            clientId: params.clientId,
            mediaType: params.mediaType,
            stateId: params.stateId,
            ageingRange: params.ageingRange,
            minOutstanding: params.minOutstanding === '' ? undefined : params.minOutstanding,
            d1End: params.customRanges?.d1End ?? params.d1End,
            d2End: params.customRanges?.d2End ?? params.d2End,
            d3End: params.customRanges?.d3End ?? params.d3End,
            mode,
          }),
          responseType: 'blob',
        });
        const suffix = mode === 'invoice' ? 'detailed' : 'clients';
        downloadBlob(blob, `invoice-ageing-${suffix}.csv`);
      },
    });
  },

  async getCollectionFollowUps(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.getCollectionFollowUps(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.followUps, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            clientId: params.clientId,
            assignedUserId: params.assignedUserId,
            status: params.status,
            priority: params.priority,
            dateFrom: params.dateFrom,
            dateTo: params.dateTo,
            search: params.search,
            referenceDate: params.referenceDate,
          }),
        }),
    });
  },

  async getCollectionFollowUpById(id, companyId = '', referenceDate = '') {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.getCollectionFollowUpById(id, companyId, referenceDate || undefined),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.followUpById(id), {
          params: buildQueryParams({ companyId, referenceDate: referenceDate || undefined }),
        }),
    });
  },

  async createCollectionFollowUp(payload) {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.createCollectionFollowUp(payload),
      httpHandler: () => apiClient.post(API_ENDPOINTS.recovery.followUps, payload),
    });
  },

  async updateCollectionFollowUp(id, payload) {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.updateCollectionFollowUp(id, payload),
      httpHandler: () => apiClient.put(API_ENDPOINTS.recovery.followUpById(id), payload),
    });
  },

  async rescheduleCollectionFollowUp(id, payload) {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.rescheduleCollectionFollowUp(id, payload),
      httpHandler: () => apiClient.post(API_ENDPOINTS.recovery.rescheduleFollowUp(id), payload),
    });
  },

  async completeCollectionFollowUp(id, notes = '') {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.completeCollectionFollowUp(id, notes),
      httpHandler: () => apiClient.post(API_ENDPOINTS.recovery.completeFollowUp(id), { notes }),
    });
  },

  async cancelCollectionFollowUp(id, reason = '') {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.cancelCollectionFollowUp(id, reason),
      httpHandler: () => apiClient.post(API_ENDPOINTS.recovery.cancelFollowUp(id), { reason }),
    });
  },

  async addFollowUpActivity(id, payload) {
    return dataProvider.dispatch({
      mockHandler: () => collectionFollowUpService.addFollowUpActivity(id, payload),
      httpHandler: () => apiClient.post(API_ENDPOINTS.recovery.followUpActivities(id), payload),
    });
  },

  async getCollectionHistory(params = {}) {
    return dataProvider.dispatch({
      mockHandler: () => collectionHistoryService.getCollectionHistory(params),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.recovery.collectionHistory, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            clientId: params.clientId,
            dateFrom: params.dateFrom,
            dateTo: params.dateTo,
            receiptNumber: params.receiptNumber,
            invoiceNumber: params.invoiceNumber,
            paymentMethod: params.paymentMethod,
            status: params.status,
          }),
        }),
    });
  },

  async exportCollectionHistory(rowsOrParams = [], filterParams = null) {
    return dataProvider.dispatch({
      mockHandler: () => collectionHistoryService.exportCollectionHistory(Array.isArray(rowsOrParams) ? rowsOrParams : []),
      httpHandler: async () => {
        const params = filterParams || (Array.isArray(rowsOrParams) ? {} : rowsOrParams);
        const blob = await apiClient.get(API_ENDPOINTS.recovery.collectionHistoryExport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            clientId: params.clientId,
            dateFrom: params.dateFrom,
            dateTo: params.dateTo,
            receiptNumber: params.receiptNumber,
            invoiceNumber: params.invoiceNumber,
            paymentMethod: params.paymentMethod,
            status: params.status,
          }),
          responseType: 'blob',
        });
        downloadBlob(blob, 'collection-history.csv');
      },
    });
  },
};
