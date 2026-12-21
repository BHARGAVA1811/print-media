import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * Client Bills, Publisher Bills & Channel Bills DTO Adapter (Phase 13).
 */
export const invoiceAdapter = {
  fromClientBillDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.billId || '',
      billNumber: dto.billNumber || dto.billNo || '',
      billDate: toApiDateOnly(dto.billDate) || dto.billDate || '',
      dueDate: toApiDateOnly(dto.dueDate) || dto.dueDate || '',
      clientId: dto.clientId || '',
      clientName: dto.clientName || '',
      clientGstin: dto.clientGstin || '',
      releaseOrderIds: Array.isArray(dto.releaseOrderIds) ? dto.releaseOrderIds : [],
      taxableValue: Number(dto.taxableValue ?? dto.subTotal ?? 0),
      cgstAmount: Number(dto.cgstAmount ?? 0),
      sgstAmount: Number(dto.sgstAmount ?? 0),
      igstAmount: Number(dto.igstAmount ?? 0),
      roundOff: Number(dto.roundOff ?? 0),
      netAmount: Number(dto.netAmount ?? dto.totalAmount ?? 0),
      collectedAmount: Number(dto.collectedAmount ?? 0),
      balanceAmount: Number(dto.balanceAmount ?? dto.outstandingAmount ?? 0),
      status: dto.status || 'Draft',
      isPostedToLedger: Boolean(dto.isPostedToLedger),
      branch: dto.branch || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toClientBillRequest(model = {}) {
    return {
      id: model.id || undefined,
      billNumber: model.billNumber || undefined,
      billDate: toApiDateOnly(model.billDate),
      dueDate: toApiDateOnly(model.dueDate),
      clientId: model.clientId || '',
      releaseOrderIds: Array.isArray(model.releaseOrderIds) ? model.releaseOrderIds : [],
      taxableValue: Number(model.taxableValue ?? 0),
      cgstAmount: Number(model.cgstAmount ?? 0),
      sgstAmount: Number(model.sgstAmount ?? 0),
      igstAmount: Number(model.igstAmount ?? 0),
      roundOff: Number(model.roundOff ?? 0),
      netAmount: Number(model.netAmount ?? 0),
      branch: model.branch || '',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },

  fromSupplierBillDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.supplierBillId || '',
      supplierBillNumber: dto.supplierBillNumber || dto.vendorBillNo || '',
      billDate: toApiDateOnly(dto.billDate) || dto.billDate || '',
      supplierId: dto.supplierId || dto.publisherId || '',
      supplierName: dto.supplierName || dto.publisherName || '',
      mediaType: dto.mediaType || 'Print',
      releaseOrderIds: Array.isArray(dto.releaseOrderIds) ? dto.releaseOrderIds : [],
      grossAmount: Number(dto.grossAmount ?? 0),
      tdsAmount: Number(dto.tdsAmount ?? 0),
      gstAmount: Number(dto.gstAmount ?? 0),
      netPayable: Number(dto.netPayable ?? 0),
      status: dto.status || 'Draft',
      branch: dto.branch || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toSupplierBillRequest(model = {}) {
    return {
      id: model.id || undefined,
      supplierBillNumber: model.supplierBillNumber || '',
      billDate: toApiDateOnly(model.billDate),
      supplierId: model.supplierId || '',
      mediaType: model.mediaType || 'Print',
      releaseOrderIds: Array.isArray(model.releaseOrderIds) ? model.releaseOrderIds : [],
      grossAmount: Number(model.grossAmount ?? 0),
      tdsAmount: Number(model.tdsAmount ?? 0),
      gstAmount: Number(model.gstAmount ?? 0),
      netPayable: Number(model.netPayable ?? 0),
      branch: model.branch || '',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};
