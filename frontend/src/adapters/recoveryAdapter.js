import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * Recovery, Outstanding Ranges & Payment Receipt DTO Adapter (Phase 13).
 */
export const recoveryAdapter = {
  fromReceiptDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.receiptId || '',
      receiptNumber: dto.receiptNumber || dto.receiptNo || '',
      receiptDate: toApiDateOnly(dto.receiptDate) || dto.receiptDate || '',
      clientId: dto.clientId || '',
      clientName: dto.clientName || '',
      paymentMode: dto.paymentMode || 'NEFT',
      instrumentNumber: dto.instrumentNumber || dto.chequeNo || '',
      bankName: dto.bankName || '',
      receivedAmount: Number(dto.receivedAmount ?? 0),
      tdsDeducted: Number(dto.tdsDeducted ?? 0),
      totalSettled: Number(dto.totalSettled ?? 0),
      allocations: Array.isArray(dto.allocations) ? dto.allocations : [],
      status: dto.status || 'Recorded',
      branch: dto.branch || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toReceiptRequest(model = {}) {
    return {
      id: model.id || undefined,
      receiptNumber: model.receiptNumber || undefined,
      receiptDate: toApiDateOnly(model.receiptDate),
      clientId: model.clientId || '',
      paymentMode: model.paymentMode || 'NEFT',
      instrumentNumber: model.instrumentNumber || '',
      bankName: model.bankName || '',
      receivedAmount: Number(model.receivedAmount ?? 0),
      tdsDeducted: Number(model.tdsDeducted ?? 0),
      allocations: Array.isArray(model.allocations)
        ? model.allocations.map((a) => ({
            billId: a.billId,
            billNumber: a.billNumber,
            allocatedAmount: Number(a.allocatedAmount ?? 0),
          }))
        : [],
      branch: model.branch || '',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },

  toRangeQueryRequest(filters = {}) {
    return {
      asOnDate: toApiDateOnly(filters.asOnDate) || undefined,
      clientId: filters.clientId || undefined,
      branch: filters.branch && filters.branch !== 'All' ? filters.branch : undefined,
      minDays: filters.minDays !== undefined ? Number(filters.minDays) : undefined,
      maxDays: filters.maxDays !== undefined ? Number(filters.maxDays) : undefined,
    };
  },
};
