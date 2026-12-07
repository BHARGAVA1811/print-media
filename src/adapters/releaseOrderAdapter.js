import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * Release Order (RO) DTO Adapter (Phase 13).
 */
export const releaseOrderAdapter = {
  fromDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.roId || '',
      roNumber: dto.roNumber || dto.roNo || '',
      roDate: toApiDateOnly(dto.roDate) || dto.roDate || '',
      mediaType: dto.mediaType || 'Print',
      orderId: dto.orderId || '',
      orderNumber: dto.orderNumber || '',
      clientId: dto.clientId || '',
      clientName: dto.clientName || '',
      supplierId: dto.supplierId || dto.publisherId || '',
      supplierName: dto.supplierName || dto.publisherName || '',
      edition: dto.edition || '',
      sizeOrDuration: dto.sizeOrDuration || '',
      scheduledDate: toApiDateOnly(dto.scheduledDate || dto.publishDate) || dto.scheduledDate || '',
      grossAmount: Number(dto.grossAmount ?? 0),
      agencyDiscountAmount: Number(dto.agencyDiscountAmount ?? 0),
      netPayableToSupplier: Number(dto.netPayableToSupplier ?? 0),
      billableAmount: Number(dto.billableAmount ?? 0),
      executionStatus: dto.executionStatus || dto.status || 'Issued',
      isClientBilled: Boolean(dto.isClientBilled),
      isSupplierBilled: Boolean(dto.isSupplierBilled),
      cancellationReason: dto.cancellationReason || '',
      branch: dto.branch || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toRequest(model = {}) {
    return {
      id: model.id || undefined,
      roNumber: model.roNumber || undefined,
      roDate: toApiDateOnly(model.roDate),
      mediaType: model.mediaType || 'Print',
      orderId: model.orderId || undefined,
      clientId: model.clientId || '',
      supplierId: model.supplierId || '',
      edition: model.edition || '',
      sizeOrDuration: model.sizeOrDuration || '',
      scheduledDate: toApiDateOnly(model.scheduledDate),
      grossAmount: Number(model.grossAmount ?? 0),
      agencyDiscountAmount: Number(model.agencyDiscountAmount ?? 0),
      netPayableToSupplier: Number(model.netPayableToSupplier ?? 0),
      billableAmount: Number(model.billableAmount ?? 0),
      executionStatus: model.executionStatus || 'Issued',
      branch: model.branch || '',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};
