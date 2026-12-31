import apiClient, { withConcurrencyConfig, withIdempotencyConfig } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { publisherBillService } from './publisherBillService';
import { supplierBillService } from './supplierBillService';
import { triggerCsvDownload } from './clientBillReportService';
import { DEFAULT_PRINT_SUPPLIER_TAX_RATE } from '../utils/supplierBillCalculationUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';
import { toApiDateOnly } from '../utils/dateUtils';

function computeSummary(bills = []) {
  const recorded = bills.filter((b) => b.lifecycleStatus === 'Recorded');
  return {
    totalBills: roundCurrency(recorded.reduce((s, b) => s + Number(b.netPayable || 0), 0)),
    totalPaid: roundCurrency(recorded.reduce((s, b) => s + Number(b.paidAmount || 0), 0)),
    totalOutstanding: roundCurrency(recorded.reduce((s, b) => s + Number(b.outstandingPayable || 0), 0)),
    totalOverdue: roundCurrency(
      recorded.filter((b) => b.isOverdue).reduce((s, b) => s + Number(b.outstandingPayable || 0), 0)
    ),
    recordedCount: recorded.length,
  };
}

function toNullableNumber(val) {
  if (val === null || val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function toSupplierBillRequest(payload = {}, lifecycleStatus = 'Draft', mediaType = 'Print') {
  return {
    companyId: payload.companyId || undefined,
    branchId: payload.branchId || undefined,
    financialYearId: payload.financialYearId || undefined,
    mediaType,
    supplierId: payload.supplierId || undefined,
    clientId: payload.clientId || undefined,
    supplierBillNumber: payload.supplierBillNumber || undefined,
    supplierReferenceNumber: payload.supplierReferenceNumber || undefined,
    internalReferenceNumber: payload.internalReferenceNumber || undefined,
    billDate: toApiDateOnly(payload.billDate),
    dueDate: toApiDateOnly(payload.dueDate) || toApiDateOnly(payload.billDate),
    billReceivedDate: toApiDateOnly(payload.billReceivedDate) || toApiDateOnly(payload.billDate),
    supplierGstin: payload.supplierGstin ?? undefined,
    supplierAddress: payload.supplierAddress ?? undefined,
    supplierState: payload.supplierState ?? undefined,
    stateCode: payload.stateCode ?? undefined,
    placeOfSupply: payload.placeOfSupply ?? undefined,
    remarks: payload.remarks ?? undefined,
    boldTickFlag: payload.boldTickFlag ?? undefined,
    tradeDiscountType: payload.tradeDiscountType || 'NONE',
    tradeDiscountPercentage: Number(payload.tradeDiscountPercentage ?? 0),
    tradeDiscountAmountInput: Number(payload.tradeDiscountAmountInput ?? 0),
    additionalDiscountType: payload.additionalDiscountType || 'NONE',
    additionalDiscountPercentage: Number(payload.additionalDiscountPercentage ?? 0),
    additionalDiscountAmountInput: Number(payload.additionalDiscountAmountInput ?? 0),
    addlDiscountBase: payload.addlDiscountBase || 'AFTER_TRADE',
    boxAndPostage: Number(payload.boxAndPostage ?? 0),
    miscellaneousCharges: Number(payload.miscellaneousCharges ?? 0),
    otherCharges: Number(payload.otherCharges ?? 0),
    taxType: payload.taxType || 'GST',
    taxPercentage: Number(payload.taxPercentage ?? DEFAULT_PRINT_SUPPLIER_TAX_RATE),
    legacyCessEnabled: Boolean(payload.legacyCessEnabled),
    legacyCessRate: Number(payload.legacyCessRate ?? 0),
    legacyCessAmountInput: toNullableNumber(payload.legacyCessAmountInput),
    roundOffEnabled: payload.roundOffEnabled !== false,
    supplierInvoiceStatedTotal: toNullableNumber(payload.supplierInvoiceStatedTotal),
    supplierStatedTaxAmount: toNullableNumber(payload.supplierStatedTaxAmount),
    reconciliationReason: payload.reconciliationReason ?? undefined,
    attachmentIds: Array.isArray(payload.attachmentIds) ? payload.attachmentIds : [],
    lifecycleStatus,
    rowVersion: payload.rowVersion || undefined,
    entries: (payload.entries || []).map((e) => ({
      id: e.id || undefined,
      releaseOrderEntryId: e.releaseOrderEntryId,
      releaseOrderId: e.releaseOrderId || undefined,
      releaseOrderNumber: e.releaseOrderNumber || undefined,
      actualSupplierCost: toNullableNumber(e.actualSupplierCost),
      varianceReason: e.varianceReason || undefined,
      taxRate: toNullableNumber(e.taxRate),
      taxTreatment: e.taxTreatment || undefined,
    })),
  };
}

/**
 * Standardized Print Media Publisher Bill Service Gateway.
 * Dispatches cleanly to `publisherBillService` / `supplierBillService` in `mock` mode
 * and `/api/v1/publisher-bills/*` in `api` mode.
 */
export const publisherBillGatewayService = {
  async listPaged(filters = {}) {
    const page = Math.max(1, Number(filters.page || 1));
    const pageSize = Math.max(1, Number(filters.pageSize || 10));

    return dataProvider.dispatch({
      mockHandler: async () => {
        const list = await publisherBillService.list({
          companyId: filters.companyId,
          branchId: filters.branchId,
          financialYearId: filters.financialYearId,
          supplierId: filters.supplierId,
          clientId: filters.clientId,
          state: filters.state,
          supplierBillNumber: filters.supplierBillNumber,
          internalReferenceNumber: filters.internalReferenceNumber,
          roNumber: filters.roNumber,
          billStartDate: filters.billStartDate,
          billEndDate: filters.billEndDate,
          dueStartDate: filters.dueStartDate,
          dueEndDate: filters.dueEndDate,
          lifecycleStatus: filters.lifecycleStatus,
          paymentStatus: filters.paymentStatus,
        });

        const q = String(filters.search || '').trim().toLowerCase();
        const searched = !q
          ? list
          : list.filter(
              (b) =>
                String(b.internalReferenceNumber || '').toLowerCase().includes(q) ||
                String(b.supplierBillNumber || '').toLowerCase().includes(q) ||
                String(b.supplierName || '').toLowerCase().includes(q) ||
                String(b.clientName || '').toLowerCase().includes(q) ||
                String(b.roNumbersLabel || '').toLowerCase().includes(q)
            );

        const sortBy = filters.sortBy || 'billDate';
        const mult = filters.sortDir === 'asc' ? 1 : -1;
        const sorted = [...searched].sort((a, b) => {
          if (sortBy === 'netPayable' || sortBy === 'outstandingPayable') {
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
        const response = await apiClient.raw.get(API_ENDPOINTS.publisherBills.base, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            mediaType: 'Print',
            search: filters.search,
            supplierId: filters.supplierId,
            clientId: filters.clientId,
            state: filters.state,
            supplierBillNumber: filters.supplierBillNumber,
            internalReferenceNumber: filters.internalReferenceNumber,
            roNumber: filters.roNumber,
            billStartDate: filters.billStartDate,
            billEndDate: filters.billEndDate,
            dueStartDate: filters.dueStartDate,
            dueEndDate: filters.dueEndDate,
            lifecycleStatus: filters.lifecycleStatus,
            paymentStatus: filters.paymentStatus,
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
          'Internal Ref',
          'Supplier Bill No',
          'Publisher',
          'Client',
          'Branch',
          'Bill Date',
          'Due Date',
          'RO Entries',
          'Gross Amount',
          'Tax Amount',
          'Net Amount',
          'Paid Amount',
          'Outstanding Payable',
          'Bill Status',
          'Payment Status',
        ];
        const rows = fallbackRows.map((b) => [
          b.internalReferenceNumber,
          b.supplierBillNumber,
          b.supplierName,
          b.clientName,
          b.branchId,
          b.billDate,
          b.dueDate,
          b.entryCount,
          b.actualGrossAmount,
          b.taxAmount,
          b.netPayable,
          b.paidAmount,
          b.outstandingPayable,
          b.lifecycleStatus,
          b.isOverdue ? `${b.paymentStatus} (Overdue)` : b.paymentStatus,
        ]);
        triggerCsvDownload(
          `Publisher_Bills_${filters.companyId}_${filters.financialYearId}.csv`,
          headers,
          rows
        );
        return rows.length;
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.publisherBills.export, {
          params: buildQueryParams({
            companyId: filters.companyId,
            branchId: filters.branchId,
            financialYearId: filters.financialYearId,
            mediaType: 'Print',
            search: filters.search,
            supplierId: filters.supplierId,
            clientId: filters.clientId,
            state: filters.state,
            supplierBillNumber: filters.supplierBillNumber,
            internalReferenceNumber: filters.internalReferenceNumber,
            roNumber: filters.roNumber,
            billStartDate: filters.billStartDate,
            billEndDate: filters.billEndDate,
            dueStartDate: filters.dueStartDate,
            dueEndDate: filters.dueEndDate,
            lifecycleStatus: filters.lifecycleStatus,
            paymentStatus: filters.paymentStatus,
          }),
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Publisher_Bills_${filters.companyId}_${filters.financialYearId}.csv`;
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
      mockHandler: () => publisherBillService.getById(id, companyId),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.publisherBills.byId(id), {
          params: buildQueryParams({ companyId, mediaType: 'Print' }),
        }),
    });
  },

  async previewNextRef({ companyId, financialYearId, isDraft = false }) {
    return dataProvider.dispatch({
      mockHandler: () =>
        publisherBillService.previewNextRef({ companyId, financialYearId, isDraft }),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.publisherBills.nextRef, {
          params: buildQueryParams({
            companyId,
            financialYearId,
            mediaType: 'Print',
            isDraft,
          }),
        });
        return typeof res === 'string' ? res : res?.internalReferenceNumber || '';
      },
    });
  },

  async getSupplierProfile(supplierId, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => supplierBillService.getSupplierProfile(supplierId, companyId),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.publisherBills.supplierProfile(supplierId), {
          params: buildQueryParams({ companyId }),
        }),
    });
  },

  async getEligibleEntries(params = {}) {
    const mediaType = params.mediaType || 'Print';
    return dataProvider.dispatch({
      mockHandler: () => supplierBillService.getEligibleROEntries({ ...params, mediaType }),
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.publisherBills.eligibleRoEntries, {
          params: buildQueryParams({
            companyId: params.companyId,
            branchId: params.branchId,
            financialYearId: params.financialYearId,
            supplierId: params.supplierId,
            clientId: params.clientId,
            mediaType,
            excludeBillId: params.excludeBillId,
            allowPreExecution: params.allowPreExecution ? true : undefined,
            ...(params.filters || {}),
          }),
        }),
    });
  },

  async saveDraft(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => publisherBillService.saveDraft(payload, existingId),
      httpHandler: () => {
        const body = toSupplierBillRequest(payload, 'Draft', 'Print');
        return existingId
          ? apiClient.put(
              API_ENDPOINTS.publisherBills.byId(existingId),
              body,
              withConcurrencyConfig({}, payload.rowVersion)
            )
          : apiClient.post(
              API_ENDPOINTS.publisherBills.base,
              body,
              withIdempotencyConfig({}, 'pb_draft')
            );
      },
    });
  },

  async record(payload, existingId = null) {
    return dataProvider.dispatch({
      mockHandler: () => publisherBillService.record(payload, existingId),
      httpHandler: () => {
        const body = toSupplierBillRequest(payload, 'Recorded', 'Print');
        return existingId
          ? apiClient.put(
              API_ENDPOINTS.publisherBills.record(existingId),
              body,
              withIdempotencyConfig(withConcurrencyConfig({}, payload.rowVersion), 'pb_record')
            )
          : apiClient.post(
              API_ENDPOINTS.publisherBills.base,
              body,
              withIdempotencyConfig({}, 'pb_record')
            );
      },
    });
  },

  async cancel(id, reason = '') {
    return dataProvider.dispatch({
      mockHandler: () => publisherBillService.cancel(id, reason),
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.publisherBills.cancel(id),
          { reason },
          withIdempotencyConfig({}, 'pb_cancel')
        ),
    });
  },

  async deleteDraft(id) {
    return dataProvider.dispatch({
      mockHandler: () => publisherBillService.deleteDraft(id),
      httpHandler: () => apiClient.delete(API_ENDPOINTS.publisherBills.byId(id)),
    });
  },
};
