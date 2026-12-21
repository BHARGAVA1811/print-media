import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * Print & Electronic Media Order DTO Adapter (Phase 13).
 * Preserves historical calculated gross/discount/tax/net amounts cleanly.
 */
export const orderAdapter = {
  fromDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.orderId || '',
      orderNumber: dto.orderNumber || dto.orderNo || '',
      orderDate: toApiDateOnly(dto.orderDate) || dto.orderDate || '',
      mediaCategory: dto.mediaCategory || dto.mediaType || 'Print',
      clientId: dto.clientId || '',
      clientName: dto.clientName || '',
      brandName: dto.brandName || '',
      executiveName: dto.executiveName || '',
      branch: dto.branch || '',
      financialYear: dto.financialYear || '',
      grossAmount: Number(dto.grossAmount ?? 0),
      discountAmount: Number(dto.discountAmount ?? 0),
      commissionAmount: Number(dto.commissionAmount ?? 0),
      taxAmount: Number(dto.taxAmount ?? dto.gstAmount ?? 0),
      netAmount: Number(dto.netAmount ?? 0),
      status: dto.status || 'Draft',
      insertions: Array.isArray(dto.insertions)
        ? dto.insertions.map((item) => ({
            ...item,
            insertionDate: toApiDateOnly(item.insertionDate) || item.insertionDate || '',
          }))
        : [],
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toRequest(model = {}) {
    return {
      id: model.id || undefined,
      orderNumber: model.orderNumber || undefined,
      orderDate: toApiDateOnly(model.orderDate),
      mediaCategory: model.mediaCategory || model.mediaType || 'Print',
      clientId: model.clientId || '',
      brandId: model.brandId || undefined,
      executiveId: model.executiveId || undefined,
      branch: model.branch || '',
      grossAmount: Number(model.grossAmount ?? 0),
      discountAmount: Number(model.discountAmount ?? 0),
      commissionAmount: Number(model.commissionAmount ?? 0),
      taxAmount: Number(model.taxAmount ?? 0),
      netAmount: Number(model.netAmount ?? 0),
      status: model.status || 'Draft',
      insertions: Array.isArray(model.insertions)
        ? model.insertions.map((item) => ({
            ...item,
            insertionDate: toApiDateOnly(item.insertionDate),
          }))
        : [],
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};
