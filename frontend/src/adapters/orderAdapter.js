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
      attachmentIds: Array.isArray(dto.attachmentIds) ? dto.attachmentIds : [],
      insertions: Array.isArray(dto.insertions)
        ? dto.insertions.map((item) => ({
            ...item,
            insertionDate: toApiDateOnly(item.insertionDate) || item.insertionDate || '',
          }))
        : [],
      rowVersion: dto.rowVersion || dto.etag || '',
      createdAt: dto.createdAt || dto.createdAtUtc || '',
      updatedAt: dto.updatedAt || dto.updatedAtUtc || '',
      cancelledAt: dto.cancelledAt || dto.cancelledAtUtc || '',
      entries: Array.isArray(dto.entries)
        ? dto.entries.map((item) => ({
            ...item,
            ...(item.publishDate
              ? { publishDate: toApiDateOnly(item.publishDate) || item.publishDate }
              : {}),
            ...(item.telecastDate
              ? { telecastDate: toApiDateOnly(item.telecastDate) || item.telecastDate }
              : {}),
          }))
        : undefined,
    };
  },

  toRequest(model = {}) {
    const isElectronic = String(model.mediaCategory || model.mediaType || '').toLowerCase() === 'electronic';
    const entries = Array.isArray(model.entries)
      ? model.entries.map((item) =>
          isElectronic
            ? {
                id: item.id || undefined,
                telecastDate: toApiDateOnly(item.telecastDate),
                telecastTime: item.telecastTime || '20:00',
                channelId: item.channelId || undefined,
                spotId: item.spotId || undefined,
                category: item.category || undefined,
                durationSeconds: Number(item.durationSeconds ?? 0),
                clientRateBasis: item.clientRateBasis || 'Per 10 Seconds',
                clientRate: Number(item.clientRate ?? 0),
                designCharges: Number(item.designCharges ?? 0),
                mediaCompanyDurationSeconds: Number(item.mediaCompanyDurationSeconds ?? 0),
                mediaCompanyRateBasis: item.mediaCompanyRateBasis || item.clientRateBasis || 'Per 10 Seconds',
                mediaCompanyRate: Number(item.mediaCompanyRate ?? 0),
              }
            : {
                id: item.id || undefined,
                publishDate: toApiDateOnly(item.publishDate),
                publicationId: item.publicationId || model.publicationId || undefined,
                editionId: item.editionId || undefined,
                positionId: item.positionId || undefined,
                languageId: item.languageId || undefined,
                material: item.material || undefined,
                width: Number(item.width ?? 0),
                height: Number(item.height ?? 0),
                clientRate: Number(item.clientRate ?? 0),
                extraPercentage: Number(item.extraPercentage ?? 0),
                designCharges: Number(item.designCharges ?? 0),
                publisherColumnCM: Number(item.publisherColumnCM ?? 0),
                publisherRate: Number(item.publisherRate ?? 0),
              }
        )
      : undefined;

    return {
      id: model.id || undefined,
      companyId: model.companyId || undefined,
      branchId: model.branchId || undefined,
      financialYearId: model.financialYearId || undefined,
      orderNumber: model.orderNumber || undefined,
      orderDate: toApiDateOnly(model.orderDate),
      mediaCategory: model.mediaCategory || model.mediaType || 'Print',
      clientId: model.clientId || '',
      supplierAccountId: model.supplierAccountId || undefined,
      publicationId: model.publicationId || undefined,
      programmeId: model.programmeId || undefined,
      brandId: model.brandId || undefined,
      executiveId: model.executiveId || undefined,
      branch: model.branch || '',
      caption: model.caption ?? undefined,
      scheme: model.scheme ?? undefined,
      request: model.request ?? undefined,
      product: model.product ?? undefined,
      keyNumber: model.keyNumber ?? undefined,
      grossAmount: Number(model.grossAmount ?? 0),
      discountAmount: Number(model.discountAmount ?? 0),
      commissionAmount: Number(model.commissionAmount ?? 0),
      taxAmount: Number(model.taxAmount ?? 0),
      netAmount: Number(model.netAmount ?? 0),
      status: model.status || 'Draft',
      ...(Array.isArray(model.attachmentIds) ? { attachmentIds: model.attachmentIds } : {}),
      ...(entries ? { entries } : {}),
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
