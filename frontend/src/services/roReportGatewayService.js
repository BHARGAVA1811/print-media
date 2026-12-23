import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { roReportService } from './roReportService';
import { exportRowsToCsv } from '../utils/exportCsv';

/**
 * Standardized Release Order Report Service Gateway.
 * Dispatches to `roReportService` in `mock` mode and `/api/v1/release-orders/reports/*` in `api` mode.
 */
export const roReportGatewayService = {
  async generatePrintDiaryReport(filters = {}) {
    return dataProvider.dispatch({
      mockHandler: () => roReportService.generatePrintDiaryReport(filters),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.releaseOrders.printDiaryReport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executionStatus: filters.executionStatus,
            datePreset: filters.datePreset,
            startDate: filters.startDate,
            endDate: filters.endDate,
          }),
        }),
    });
  },

  async exportPrintDiaryCsv(filters = {}, columns = [], fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        exportRowsToCsv('print-ro-diary-report.csv', columns, fallbackRows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.releaseOrders.printDiaryReportExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executionStatus: filters.executionStatus,
            datePreset: filters.datePreset,
            startDate: filters.startDate,
            endDate: filters.endDate,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'print-ro-diary-report.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
      },
    });
  },

  async generateElectronicDiaryReport(filters = {}) {
    return dataProvider.dispatch({
      mockHandler: () => roReportService.generateElectronicDiaryReport(filters),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.releaseOrders.electronicDiaryReport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            programmeId: filters.programmeId,
            executionStatus: filters.executionStatus,
            datePreset: filters.datePreset,
            startDate: filters.startDate,
            endDate: filters.endDate,
          }),
        }),
    });
  },

  async exportElectronicDiaryCsv(filters = {}, columns = [], fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        exportRowsToCsv('electronic-ro-diary-report.csv', columns, fallbackRows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.releaseOrders.electronicDiaryReportExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            programmeId: filters.programmeId,
            executionStatus: filters.executionStatus,
            datePreset: filters.datePreset,
            startDate: filters.startDate,
            endDate: filters.endDate,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'electronic-ro-diary-report.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
      },
    });
  },

  async generateElectronicRORegister(filters = {}) {
    return dataProvider.dispatch({
      mockHandler: () => roReportService.generateElectronicRORegister(filters),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.releaseOrders.electronicRegisterReport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            datePreset: filters.datePreset,
            roStartDate: filters.roStartDate,
            roEndDate: filters.roEndDate,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executiveId: filters.executiveId,
            lifecycleStatus: filters.lifecycleStatus,
            roNumberSearch: filters.roNumberSearch,
          }),
        }),
    });
  },

  async exportElectronicRegisterCsv(filters = {}, columns = [], fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        exportRowsToCsv('electronic-ro-register.csv', columns, fallbackRows);
        return true;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.releaseOrders.electronicRegisterReportExport, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            datePreset: filters.datePreset,
            roStartDate: filters.roStartDate,
            roEndDate: filters.roEndDate,
            clientId: filters.clientId,
            supplierAccountId: filters.supplierAccountId,
            publicationId: filters.publicationId,
            executiveId: filters.executiveId,
            lifecycleStatus: filters.lifecycleStatus,
            roNumberSearch: filters.roNumberSearch,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'electronic-ro-register.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
      },
    });
  },
};
