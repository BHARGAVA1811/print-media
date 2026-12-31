import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { supplierBillReportService } from './supplierBillReportService';
import { triggerCsvDownload } from './clientBillReportService';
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

const EMPTY_PENDING_SUMMARY = {
  pendingEntries: 0,
  suppliersPending: 0,
  estimatedUnrecordedCost: 0,
};

const EMPTY_REGISTER_SUMMARY = {
  count: 0,
  grossAmount: 0,
  totalDiscounts: 0,
  totalTax: 0,
  netPayable: 0,
  paidAmount: 0,
  outstandingPayable: 0,
};

/**
 * Standardized Supplier Bill Reports Service Gateway (Publisher & Channel).
 * Dispatches to `supplierBillReportService` in `mock` mode and
 * `/api/v1/publisher-bills/reports/*` in `api` mode.
 */
export const supplierBillReportGatewayService = {
  async getPublisherBillsPending(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await supplierBillReportService.getPublisherBillsPending(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || EMPTY_PENDING_SUMMARY,
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const res = await apiClient.get(API_ENDPOINTS.publisherBills.pendingPrintReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            startDate,
            endDate,
            supplierId: params.supplierId,
            clientId: params.clientId,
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
          summary: res?.summary || EMPTY_PENDING_SUMMARY,
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportPublisherBillsPendingCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Publisher',
          'Client',
          'RO Number',
          'Branch',
          'Publication',
          'Edition',
          'Publish Date',
          'Advertisement Size',
          'Expected Publisher Cost',
          'Execution Status',
          'Publisher Billing Status',
        ];
        const csvRows = fallbackRows.map((r) => [
          r.supplierName,
          r.clientName,
          r.roNumber,
          r.branchId,
          r.publicationName,
          r.editionName,
          r.publishDate,
          r.advertisementSize,
          r.expectedSupplierCost,
          r.executionStatus,
          r.publisherBillingStatus,
        ]);
        triggerCsvDownload(
          `Publisher_Bills_Pending_${params.companyId}_${params.financialYearId}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.publisherBills.pendingPrintReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              startDate,
              endDate,
              supplierId: params.supplierId,
              clientId: params.clientId,
              publicationId: params.publicationId,
              editionId: params.editionId,
              roNumber: params.roNumber,
            }),
          }
        );
        downloadBlob(
          blob,
          `Publisher_Bills_Pending_${params.companyId}_${params.financialYearId}.csv`
        );
        return -1;
      },
    });
  },

  async getChannelBillsPending(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await supplierBillReportService.getChannelBillsPending(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || { ...EMPTY_PENDING_SUMMARY, snapshotNote: '' },
          asOnDate: res?.asOnDate || params.asOnDate || '',
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const asOnDate = toApiDateOnly(params.asOnDate) || undefined;
        const res = await apiClient.get(API_ENDPOINTS.publisherBills.pendingElectronicReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            supplierId: params.supplierId,
            asOnDate,
            channelId: params.channelId,
            clientId: params.clientId,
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
          summary: res?.summary || { ...EMPTY_PENDING_SUMMARY, snapshotNote: '' },
          asOnDate: res?.asOnDate || asOnDate || '',
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportChannelBillsPendingCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Media Company',
          'Channel',
          'Client',
          'RO Number',
          'Programme',
          'Telecast Date',
          'Spot',
          'Duration (s)',
          'Expected Media Cost',
          'Billing Status',
        ];
        const csvRows = fallbackRows.map((r) => [
          r.supplierName,
          r.channelName,
          r.clientName,
          r.roNumber,
          r.programmeName,
          r.telecastDate,
          r.spotName,
          r.durationSeconds,
          r.expectedSupplierCost,
          r.publisherBillingStatus,
        ]);
        triggerCsvDownload(
          `Channel_Bills_Pending_${params.companyId}_${params.asOnDate}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const asOnDate = toApiDateOnly(params.asOnDate) || undefined;
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.publisherBills.pendingElectronicReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              supplierId: params.supplierId,
              asOnDate,
              channelId: params.channelId,
              clientId: params.clientId,
              programmeId: params.programmeId,
              roNumber: params.roNumber,
            }),
          }
        );
        downloadBlob(
          blob,
          `Channel_Bills_Pending_${params.companyId}_${params.asOnDate}.csv`
        );
        return -1;
      },
    });
  },

  async getPublisherBillsRegister(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await supplierBillReportService.getPublisherBillsRegister(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || EMPTY_REGISTER_SUMMARY,
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const res = await apiClient.get(API_ENDPOINTS.publisherBills.registerPrintReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            state: params.state,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            startDate,
            endDate,
            supplierId: params.supplierId,
            clientId: params.clientId,
            supplierBillNumber: params.supplierBillNumber,
            internalReferenceNumber: params.internalReferenceNumber,
            lifecycleStatus: params.lifecycleStatus || 'Recorded',
            paymentStatus: params.paymentStatus || 'all',
            page,
            pageSize,
          }),
        });
        const rows = Array.isArray(res?.rows) ? res.rows : [];
        return {
          rows,
          allRows: rows,
          summary: res?.summary || EMPTY_REGISTER_SUMMARY,
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportPublisherBillsRegisterCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Sr No',
          'Bill Date',
          'Supplier Bill Number',
          'Reference Number',
          'Publisher',
          'Client',
          'Branch',
          'Gross Amount',
          'Trade Discount',
          'Additional Discount',
          'Box & Postage',
          'Tax Amount',
          'Net Amount',
          'Paid Amount',
          'Outstanding Payable',
          'Status',
        ];
        const csvRows = fallbackRows.map((r, idx) => [
          idx + 1,
          r.billDate,
          r.supplierBillNumber,
          r.internalReferenceNumber,
          r.supplierName,
          r.clientName,
          r.branchId,
          r.actualGrossAmount,
          r.tradeDiscountAmount,
          r.additionalDiscountAmount,
          r.boxAndPostage,
          r.taxAmount,
          r.netPayable,
          r.paidAmount,
          r.outstandingPayable,
          r.lifecycleStatus === 'Recorded' ? r.paymentStatus : r.lifecycleStatus,
        ]);
        triggerCsvDownload(
          `Publisher_Bills_Register_${params.companyId}_${params.financialYearId}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.publisherBills.registerPrintReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              state: params.state,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              startDate,
              endDate,
              supplierId: params.supplierId,
              clientId: params.clientId,
              supplierBillNumber: params.supplierBillNumber,
              internalReferenceNumber: params.internalReferenceNumber,
              lifecycleStatus: params.lifecycleStatus || 'Recorded',
              paymentStatus: params.paymentStatus || 'all',
            }),
          }
        );
        downloadBlob(
          blob,
          `Publisher_Bills_Register_${params.companyId}_${params.financialYearId}.csv`
        );
        return -1;
      },
    });
  },

  async getChannelBillsRegister(params = {}) {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Number(params.pageSize || 25));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const res = await supplierBillReportService.getChannelBillsRegister(params);
        const allRows = Array.isArray(res?.rows) ? res.rows : [];
        const start = (page - 1) * pageSize;
        return {
          rows: allRows.slice(start, start + pageSize),
          allRows,
          summary: res?.summary || EMPTY_REGISTER_SUMMARY,
          totalCount: allRows.length,
          page,
          pageSize,
        };
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const res = await apiClient.get(API_ENDPOINTS.publisherBills.registerElectronicReport, {
          params: buildQueryParams({
            companyId: params.companyId,
            state: params.state,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            startDate,
            endDate,
            supplierId: params.supplierId,
            channelId: params.channelId,
            clientId: params.clientId,
            supplierBillNumber: params.supplierBillNumber,
            internalReferenceNumber: params.internalReferenceNumber,
            lifecycleStatus: 'all',
            paymentStatus: params.paymentStatus || 'all',
            page,
            pageSize,
          }),
        });
        const rows = Array.isArray(res?.rows) ? res.rows : [];
        return {
          rows,
          allRows: rows,
          summary: res?.summary || EMPTY_REGISTER_SUMMARY,
          totalCount: Number(res?.totalCount ?? rows.length),
          page: Number(res?.page ?? page),
          pageSize: Number(res?.pageSize ?? pageSize),
        };
      },
    });
  },

  async exportChannelBillsRegisterCsv(params = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Sr No',
          'Bill Date',
          'Supplier Bill Number',
          'Reference Number',
          'Media Company',
          'Client',
          'Branch',
          'Gross Amount',
          'Discount',
          'Misc Charges',
          'Tax Amount',
          'Legacy Cess',
          'Net Amount',
          'Paid Amount',
          'Outstanding Amount',
          'Status',
        ];
        const csvRows = fallbackRows.map((r, idx) => [
          idx + 1,
          r.billDate,
          r.supplierBillNumber,
          r.internalReferenceNumber,
          r.supplierName,
          r.clientName,
          r.branchId,
          r.actualGrossAmount,
          r.discountAmount,
          r.miscellaneousCharges,
          r.taxAmount,
          r.legacyCessAmount,
          r.netPayable,
          r.paidAmount,
          r.outstandingPayable,
          r.lifecycleStatus === 'Recorded' ? r.paymentStatus : r.lifecycleStatus,
        ]);
        triggerCsvDownload(
          `Channel_Bills_Register_${params.companyId}_${params.financialYearId}.csv`,
          headers,
          csvRows
        );
        return csvRows.length;
      },
      httpHandler: async () => {
        const { startDate, endDate } = resolveApiDates(params);
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.publisherBills.registerElectronicReportExport,
          {
            params: buildQueryParams({
              companyId: params.companyId,
              state: params.state,
              branchId: params.branchId,
              financialYearId: params.financialYearId,
              startDate,
              endDate,
              supplierId: params.supplierId,
              channelId: params.channelId,
              clientId: params.clientId,
              supplierBillNumber: params.supplierBillNumber,
              internalReferenceNumber: params.internalReferenceNumber,
              lifecycleStatus: 'all',
              paymentStatus: params.paymentStatus || 'all',
            }),
          }
        );
        downloadBlob(
          blob,
          `Channel_Bills_Register_${params.companyId}_${params.financialYearId}.csv`
        );
        return -1;
      },
    });
  },
};
