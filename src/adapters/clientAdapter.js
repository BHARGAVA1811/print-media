/**
 * Client / Advertiser Master DTO Adapter (Phase 13).
 */
export const clientAdapter = {
  fromDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.clientId || '',
      clientCode: dto.clientCode || dto.code || '',
      name: dto.name || dto.clientName || '',
      legalName: dto.legalName || dto.name || dto.clientName || '',
      gstin: dto.gstin || dto.gstNo || '',
      pan: dto.pan || dto.panNo || '',
      clientGroup: dto.clientGroup || dto.groupName || '',
      address: dto.address || '',
      city: dto.city || '',
      state: dto.state || '',
      stateCode: dto.stateCode || '',
      pincode: dto.pincode || dto.pinCode || '',
      contactPerson: dto.contactPerson || '',
      phone: dto.phone || dto.mobile || '',
      email: dto.email || '',
      creditDays: Number(dto.creditDays ?? 30),
      creditLimit: Number(dto.creditLimit ?? 0),
      openingBalance: Number(dto.openingBalance ?? 0),
      branch: dto.branch || dto.branchName || '',
      status: dto.status || 'Active',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toRequest(model = {}) {
    return {
      id: model.id || undefined,
      clientCode: String(model.clientCode || model.code || '').trim(),
      name: String(model.name || '').trim(),
      legalName: String(model.legalName || model.name || '').trim(),
      gstin: String(model.gstin || '').trim().toUpperCase(),
      pan: String(model.pan || '').trim().toUpperCase(),
      clientGroup: model.clientGroup || '',
      address: model.address || '',
      city: model.city || '',
      state: model.state || '',
      stateCode: model.stateCode || '',
      pincode: model.pincode || '',
      contactPerson: model.contactPerson || '',
      phone: model.phone || '',
      email: model.email || '',
      creditDays: Number(model.creditDays ?? 30),
      creditLimit: Number(model.creditLimit ?? 0),
      openingBalance: Number(model.openingBalance ?? 0),
      branch: model.branch || '',
      status: model.status || 'Active',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};
