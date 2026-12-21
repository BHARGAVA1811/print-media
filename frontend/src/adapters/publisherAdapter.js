/**
 * Publisher, Newspaper, Publication & Channel Supplier DTO Adapter (Phase 13).
 */
export const publisherAdapter = {
  fromDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.supplierId || dto.publisherId || '',
      code: dto.code || dto.supplierCode || '',
      name: dto.name || dto.publisherName || dto.channelName || '',
      mediaType: dto.mediaType || 'Print',
      edition: dto.edition || '',
      language: dto.language || '',
      gstin: dto.gstin || dto.gstNo || '',
      pan: dto.pan || '',
      defaultCommissionPct: Number(dto.defaultCommissionPct ?? dto.commissionPct ?? 15),
      bankAccountNumber: dto.bankAccountNumber || '',
      ifscCode: dto.ifscCode || '',
      branch: dto.branch || '',
      status: dto.status || 'Active',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toRequest(model = {}) {
    return {
      id: model.id || undefined,
      code: String(model.code || '').trim(),
      name: String(model.name || '').trim(),
      mediaType: model.mediaType || 'Print',
      edition: model.edition || '',
      language: model.language || '',
      gstin: String(model.gstin || '').trim().toUpperCase(),
      pan: String(model.pan || '').trim().toUpperCase(),
      defaultCommissionPct: Number(model.defaultCommissionPct ?? 15),
      bankAccountNumber: model.bankAccountNumber || '',
      ifscCode: String(model.ifscCode || '').trim().toUpperCase(),
      branch: model.branch || '',
      status: model.status || 'Active',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};
