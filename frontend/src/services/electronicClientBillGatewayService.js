import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { electronicClientBillService } from './electronicClientBillService';
import { clientBillService } from './clientBillService';
import { triggerCsvDownload } from './clientBillReportService';
import {
  DEFAULT_ELECTRONIC_TAX_RATE,
  roundCurrency,
} from '../utils/clientBillCalculationUtils';
import { toApiDateOnly } from '../utils/dateUtils';

function computeSummary(bills = []) {
  const issued = bills.filter((b) => b.lifecycleStatus === 'Issued');
  return {
    totalBilled: roundCurrency(issued.reduce((s, b) => s + Number(b.grandTotal || 0), 0)),
    totalCollected: roundCurrency(issued.reduce((s, b) => s + Number(b.receivedAmount || 0), 0)),
    totalOutstanding: roundCurrency(issued.reduce((s, b) => s + Number(b.outstandingAmount || 0), 0)),
    totalOverdue: roundCurrency(
      issued.filter((b) => b.isOverdue).reduce((s, b) => s + Number(b.outstandingAmount || 0), 0)
    ),
    issuedCount: issued.length,
  };
}

function toBillRequest(payload = {}, lifecycleStatus = 'Draft') {
  return {
    companyId: payload.companyId || undefined,
    branchId: payload.branchId || undefined,
    financialYearId: payload.financialYearId || undefined,
    mediaType: 'Electronic',
    billNumber: payload.billNumber || undefined,
    billDate: toApiDateOnly(payload.billDate),
    dueDate: toApiDateOnly(payload.dueDate) || toApiDateOnly(payload.billDate),
    clientId: payload.clientId || undefined,
    billToClient: payload.billToClient || undefined,
    address: payload.address ?? undefined,
    city: payload.city ?? undefined,
    billingState: payload.billingState ?? undefined,
    stateCode: payload.stateCode ?? undefined,
    placeOfSupply: payload.placeOfSupply ?? undefined,
    clientGstin: payload.clientGstin ?? undefined,
    clientMobile: payload.clientMobile ?? undefined,
    clientEmail: payload.clientEmail ?? undefined,
    billDoneBy: payload.billDoneBy || undefined,
    otherCharges: Number(payload.otherCharges ?? 0),
    otherChargesDescription: payload.otherChargesDescription ?? undefined,
    discountType: payload.discountType || 'NONE',
    discountPercentage: Number(payload.discountPercentage ?? 0),
    discountAmountInput: Number(payload.discountAmountInput ?? 0),
    discountPreTax: payload.discountPreTax !== false,
    adjustmentReason: payload.adjustmentReason ?? undefined,
    taxType: payload.taxType || 'GST',
    taxPercentage: Number(payload.taxPercentage ?? DEFAULT_ELECTRONIC_TAX_RATE),
    roundOffEnabled: payload.roundOffEnabled !== false,
    previousDueSnapshot: Number(payload.previousDueSnapshot ?? 0),
    lifecycleStatus,
    rowVersion: payload.rowVersion || undefined,
    entries: (payload.entries || []).map((e) => ({
      id: e.id || undefined,
      releaseOrderEntryId: e.releaseOrderEntryId,
      releaseOrderId: e.releaseOrderId || undefined,
      releaseOrderNumber: e.releaseOrderNumber || undefined,
      advertisementBaseValue: Number(e.advertisementBaseValue ?? 0),
      extraCharges: Number(e.extraCharges ?? 0),
      designCharges: Number(e.designCharges ?? 0),
      taxRate:
        e.taxRate !== null && e.taxRate !== undefined && e.taxRate !== ''
          ? Number(e.taxRate)
          : undefined,
      taxTreatment: e.taxTreatment || undefined,
    })),
  };
}

/**
 * Standardized Electronic Media Client Bill Service Gateway.
 * Dispatches cleanly to `electronicClientBillService` / `clientBillService` in `mock` mode
 * and `/api/v1/client-bills/*` in `api` mode.
 */
export const electronicClientBillGatewayService = {
  async listPaged(filters = {}) {
    const page = Math.max(1, Number(filters.page || 1));
    const pageSize = Math.max(1, Number(filters.pageSize || 10));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const list = await electronicClientBillService.list({
          companyId: filters.companyId,
          branchId: filters.branchId,
          financialYearId: filters.financialYearId,
          clientId: filters.clientId,
          lifecycleStatus: filters.lifecycleStatus,
          paymentStatus: filters.paymentStatus,
          billStartDate: filters.billStartDate,
          billEndDate: filters.billEndDate,
          dueStartDate: filters.dueStartDate,
          dueEndDate: filters.dueEndDate,
          roNumber: filters.roNumber,
          billDoneBy: filters.billDoneBy,
        });

        const q = String(filters.search || '').trim().toLowerCase();
        const searched = !q
          ? list
          : list.filter(
              (b) =>
                String(b.billNumber || '').toLowerCase().includes(q) ||
                String(b.clientName || '').toLowerCase().includes(q) ||
                String(b.roNumbersLabel || '').toLowerCase().includes(q)
            );

        const sortBy = filters.sortBy || 'billDate';
        const mult = filters.sortDir === 'asc' ? 1 : -1;
        const sorted = [...searched].sort((a, b) => {
          if (sortBy === 'grandTotal' || sortBy === 'outstandingAmount') {
            return (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * mult;
          }
          return String(a[sortBy] || '').localeCompare(String(b[sortBy] || '')) * mult;
        });

        const start = (page - 1) * pageSize;
        return {
          items: sorted.slice(start, start + pageSize),
          allFiltered: sorted,
          totalCount: sorted.length,
          page,
          pageSize,
          summary: computeSummary(sorted),
        };
      },
      httpHandler: async () => {
        const response = await apiClient.raw.get(API_ENDPOINTS.clientBills.base, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            mediaType: 'Electronic',
            search: filters.search,
            clientId: filters.clientId,
            lifecycleStatus: filters.lifecycleStatus,
            paymentStatus: filters.paymentStatus,
            billStartDate: filters.billStartDate,
            billEndDate: filters.billEndDate,
            dueStartDate: filters.dueStartDate,
            dueEndDate: filters.dueEndDate,
            roNumber: filters.roNumber,
            billDoneBy: filters.billDoneBy,
            sortBy: filters.sortBy,
            sortDir: filters.sortDir,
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

  async exportCsv(filters = {}, fallbackRows = []) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const headers = [
          'Bill Number',
          'Bill Date',
          'Client',
          'Branch',
          'Telecast Entries',
          'Due Date',
          'Taxable Value',
          'Tax Amount',
          'Total Amount',
          'Received Amount',
          'Outstanding Amount',
          'Bill Status',
          'Payment Status',
        ];
        const rows = fallbackRows.map((b) => [
          b.billNumber,
          b.billDate,
          b.clientName,
          b.branchId,
          b.entryCount,
          b.dueDate,
          b.taxableValue,
          b.taxAmount,
          b.grandTotal,
          b.receivedAmount,
          b.outstandingAmount,
          b.lifecycleStatus,
          b.isOverdue ? `${b.paymentStatus} (Overdue)` : b.paymentStatus,
        ]);
        triggerCsvDownload(
          `Electronic_Client_Bills_${filters.companyId}_${filters.financialYearId}.csv`,
          headers,
          rows
        );
        return rows.length;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.clientBills.export, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            mediaType: 'Electronic',
            search: filters.search,
            clientId: filters.clientId,
            lifecycleStatus: filters.lifecycleStatus,
            paymentStatus: filters.paymentStatus,
            billStartDate: filters.billStartDate,
            billEndDate: filters.billEndDate,
            dueStartDate: filters.dueStartDate,
            dueEndDate: filters.dueEndDate,
            roNumber: filters.roNumber,
            billDoneBy: filters.billDoneBy,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Electronic_Client_Bills_${filters.companyId}_${filters.financialYearId}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return -1;
      },
    });
  },

  async getById(id, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => electronicClientBillService.getById(id, companyId),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.clientBills.byId(id), {
          params: buildQueryParams({ companyId }),
        }),
    });
  },

  async previewNextNumber({ companyId, branchId, financialYearId, isDraft = false }) {
    return dataProvider.dispatch({
      mockHandler: () =>
        electronicClientBillService.previewNextNumber({
          companyId,
          branchId,
          financialYearId,
          isDraft,
        }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.clientBills.nextNumber, {
          params: buildQueryParams({
            companyId,
            branchId,
            financialYearId,
            mediaType: 'Electronic',
            isDraft,
          }),
        });
        return typeof res === 'string' ? res : res?.billNumber || '';
      },
    });
  },

  async getClientProfile(clientId, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.getClientProfile(clientId, companyId),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.clientBills.clientProfile(clientId), {
          params: buildQueryParams({ companyId }),
        }),
    });
  },

  async getClientPreviousDue({
    clientId,
    companyId,
    branchId = '',
    excludeBillId = '',
    asOnDate = '',
  }) {
    return dataProvider.dispatch({
      mockHandler: () =>
        clientBillService.getClientPreviousDue({
          clientId,
          companyId,
          branchId,
          excludeBillId,
          asOnDate,
        }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.clientBills.previousDue, {
          params: buildQueryParams({
            clientId,
            companyId,
            branchId,
            excludeBillId,
            asOnDate: toApiDateOnly(asOnDate),
          }),
        }),
    });
  },

  async getEligibleEntries(params = {}) {
    const mediaType = params.mediaType || 'Electronic';
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.getEligibleROEntries({ ...params, mediaType }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.clientBills.eligibleRoEntries, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            clientId: params.clientId,
            mediaType,
            excludeBillId: params.excludeBillId,
            ...(params.filters || {}),
          }),
        }),
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => electronicClientBillService.saveDraft(payload, existingId),
      httpHandler: () => {
        const body = toBillRequest(payload, 'Draft');
        return existingId
          ? apiClient.put(
              API_ENDPOINTS.clientBills.byId(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : apiClient.post(
              API_ENDPOINTS.clientBills.base,
              body,
              withIdempotencyConfig({}, 'ecb_draft')
            );
      },
    });
  },

  async issue(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => electronicClientBillService.issue(payload, existingId),
      httpHandler: () => {
        const body = toBillRequest(payload, 'Issued');
        return existingId
          ? apiClient.put(
              API_ENDPOINTS.clientBills.issue(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'ecb_issue')
            )
          : apiClient.post(
              API_ENDPOINTS.clientBills.base,
              body,
              withIdempotencyConfig({}, 'ecb_issue')
            );
      },
    });
  },

  async cancel(id, reason = '') {
    return dataProvider.dispatch({
      mockHandler: () => clientBillService.cancelClientBill(id, reason),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.clientBills.cancel(id),
          { reason },
          withIdempotencyConfig({}, 'ecb_cancel')
        ),
    });
  },

  async deleteDraft(id) {
    return dataProvider.dispatch({
      mockHandler: () => electronicClientBillService.deleteDraft(id),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.clientBills.byId(id)),
    });
  },
};
