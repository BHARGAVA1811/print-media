import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { clientBillReportService, triggerCsvDownload } from './clientBillReportService';
import { resolveDateRange } from '../utils/financialUtils';
import { toApiDateOnly } from '../utils/dateUtils';

function resolveApiDates({ datePreset = 'this_fy', customStart = '', customEnd = '', fy = null }) {
  if (!datePreset || datePreset === 'this_fy' || datePreset === 'all_fy') {
    return { startDate: undefined, endDate: undefined };
  }
  const range = resolveDateRange({ preset: datePreset, customStart, customEnd, fy });
  return {
    startDate: toApiDateOnly(range.startDate) || undefined,
    endDate: toApiDateOnly(range.endDate) || undefined,
  };
}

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
 * Standardized Client Bill Reports Service Gateway.
 * Dispatches to `clientBillReportService` in `mock` mode and
 * `/api/v1/client-bills/reports/*` in `api` mode.
 */
export const clientBillReportGatewayService = {
  async getBillsForClientReport(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await clientBillReportService.getBillsForClientReport(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || { count: 0, totalBilled: 0, totalOutstanding: 0 },
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const res = await apiClient.get(API_ENDPOINTS.clientBills.billsForClientReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            startDate,
            endDate,
            clientId: params.clientId,
            mediaType: params.mediaType || 'All',
            billNumber: params.billNumber,
            lifecycleStatus: params.lifecycleStatus || 'Issued',
            paymentStatus: params.paymentStatus || 'all',
            page,
            pageSize,
          }),
        });
        const rows = Array.isArray(res?.rows) ? res.rows : [];
        return {
          rows,
          allRows: rows,
          summary: res?.summary || { count: 0, totalBilled: 0, totalOutstanding: 0 },
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportBillsForClientCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Bill Number',
          'Bill Date',
          'Client',
          'Branch',
          'Media Type',
          'Due Date',
          'Total Amount',
          'Outstanding Amount',
          'Bill Status',
          'Payment Status',
        ];
        const csvRows = fallbackRows.map((r) => [
          r.billNumber,
          r.billDate,
          r.clientName,
          r.branchId,
          r.mediaType,
          r.dueDate,
          r.grandTotal,
          r.outstandingAmount,
          r.lifecycleStatus,
          r.paymentStatus,
        ]);
        triggerCsvDownload(
          `Print_Bills_For_Client_${params.companyId}_${params.financialYearId}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.clientBills.billsForClientReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              startDate,
              endDate,
              clientId: params.clientId,
              mediaType: params.mediaType || 'All',
              billNumber: params.billNumber,
              lifecycleStatus: params.lifecycleStatus || 'Issued',
              paymentStatus: params.paymentStatus || 'all',
            }),
          }
        );
        downloadBlob(
          blob,
          `Print_Bills_For_Client_${params.companyId}_${params.financialYearId}.csv`
        );
        return -1;
      },
    });
  },

  async getPendingPrintBillsReport(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await clientBillReportService.getPendingPrintBillsReport(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || {
            unbilledEntries: 0,
            clientsPending: 0,
            estimatedUnbilledValue: 0,
          },
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const res = await apiClient.get(API_ENDPOINTS.clientBills.pendingPrintReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            startDate,
            endDate,
            clientId: params.clientId,
            supplierAccountId: params.supplierAccountId,
            publicationId: params.publicationId,
            editionId: params.editionId,
            roNumber: params.roNumber,
            page,
            pageSize,
          }),
        });
        const rows = Array.isArray(res?.rows) ? res.rows : [];
        return {
          rows,
          allRows: rows,
          summary: res?.summary || {
            unbilledEntries: 0,
            clientsPending: 0,
            estimatedUnbilledValue: 0,
          },
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportPendingPrintBillsCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Client',
          'RO Number',
          'Branch',
          'Publish Date',
          'Publisher',
          'Publication',
          'Edition',
          'Advertisement Size',
          'Client Value',
          'Execution Status',
          'Billing Status',
        ];
        const csvRows = fallbackRows.map((r) => [
          r.clientName,
          r.roNumber,
          r.branchId,
          r.publishDate,
          r.supplierName,
          r.publicationName,
          r.editionName,
          r.advertisementSize,
          r.clientValue,
          r.executionStatus,
          r.billingStatus,
        ]);
        triggerCsvDownload(
          `Print_Client_Bills_Pending_${params.companyId}_${params.financialYearId}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.clientBills.pendingPrintReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              startDate,
              endDate,
              clientId: params.clientId,
              supplierAccountId: params.supplierAccountId,
              publicationId: params.publicationId,
              editionId: params.editionId,
              roNumber: params.roNumber,
            }),
          }
        );
        downloadBlob(
          blob,
          `Print_Client_Bills_Pending_${params.companyId}_${params.financialYearId}.csv`
        );
        return -1;
      },
    });
  },

  async getPendingElectronicBillsReport(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await clientBillReportService.getPendingElectronicBillsReport(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || {
            unbilledEntries: 0,
            clientsPending: 0,
            estimatedUnbilledValue: 0,
            snapshotNote: '',
          },
          asOnDate: res?.asOnDate || params.asOnDate || '',
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const asOnDate = toApiDateOnly(params.asOnDate) || undefined;
        const res = await apiClient.get(API_ENDPOINTS.clientBills.pendingElectronicReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            clientId: params.clientId,
            asOnDate,
            supplierAccountId: params.supplierAccountId,
            publicationId: params.publicationId,
            programmeId: params.programmeId,
            roNumber: params.roNumber,
            page,
            pageSize,
          }),
        });
        const rows = Array.isArray(res?.rows) ? res.rows : [];
        return {
          rows,
          allRows: rows,
          summary: res?.summary || {
            unbilledEntries: 0,
            clientsPending: 0,
            estimatedUnbilledValue: 0,
            snapshotNote: '',
          },
          asOnDate: res?.asOnDate || asOnDate || '',
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportPendingElectronicBillsCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Client',
          'RO Number',
          'Branch',
          'Telecast Date',
          'Channel',
          'Programme',
          'Spot',
          'Duration (s)',
          'Client Value',
          'Billing Status',
        ];
        const csvRows = fallbackRows.map((r) => [
          r.clientName,
          r.roNumber,
          r.branchId,
          r.telecastDate,
          r.channelName,
          r.programmeName,
          r.spotName,
          r.durationSeconds,
          r.clientValue,
          r.billingStatus,
        ]);
        triggerCsvDownload(
          `Electronic_Client_Bills_Pending_${params.companyId}_${params.asOnDate}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const asOnDate = toApiDateOnly(params.asOnDate) || undefined;
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.clientBills.pendingElectronicReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              clientId: params.clientId,
              asOnDate,
              supplierAccountId: params.supplierAccountId,
              publicationId: params.publicationId,
              programmeId: params.programmeId,
              roNumber: params.roNumber,
            }),
          }
        );
        downloadBlob(
          blob,
          `Electronic_Client_Bills_Pending_${params.companyId}_${params.asOnDate}.csv`
        );
        return -1;
      },
    });
  },
};
