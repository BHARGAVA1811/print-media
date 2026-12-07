import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * Company, Financial Year & Branch DTO Adapter (Phase 13).
 */
export const companyAdapter = {
  fromCompanyDto(dto = {}) {
    if (!dto) return null;
    return {
      id: dto.id || dto.companyId || '',
      code: dto.code || dto.companyCode || '',
      name: dto.name || dto.companyName || '',
      shortName: dto.shortName || dto.alias || '',
      gstin: dto.gstin || '',
      pan: dto.pan || '',
      address: dto.address || '',
      city: dto.city || '',
      state: dto.state || '',
      stateCode: dto.stateCode || '',
      phone: dto.phone || '',
      email: dto.email || '',
      isActive: dto.isActive ?? true,
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  fromFinancialYearDto(dto = {}) {
    if (!dto) return null;
    return {
      id: dto.id || dto.fyId || '',
      label: dto.label || dto.yearCode || dto.name || '',
      startDate: toApiDateOnly(dto.startDate) || dto.startDate || '',
      endDate: toApiDateOnly(dto.endDate) || dto.endDate || '',
      isClosed: Boolean(dto.isClosed),
      isDefault: Boolean(dto.isDefault),
    };
  },

  fromBranchDto(dto = {}) {
    if (!dto) return null;
    return {
      id: dto.id || dto.branchId || '',
      code: dto.code || dto.branchCode || '',
      name: dto.name || dto.branchName || '',
      city: dto.city || '',
      state: dto.state || '',
      stateCode: dto.stateCode || '',
      isHeadOffice: Boolean(dto.isHeadOffice),
      status: dto.status || 'Active',
    };
  },

  toSelectContextRequest({ companyId, fyId, branchId }) {
    return {
      companyId: companyId || '',
      fyId: fyId || '',
      ...(branchId ? { branchId } : {}),
    };
  },
};
