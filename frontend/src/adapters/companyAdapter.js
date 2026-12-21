import { toApiDateOnly } from '../utils/dateUtils.js';
import { normalizeCompanyCode, normalizeWhitespace } from '../utils/validators.js';

export function deriveCompanyInitials(name = '', shortName = '') {
  const source = normalizeWhitespace(shortName || name);
  if (!source) return 'CO';
  const stopWords = new Set(['private', 'pvt', 'limited', 'ltd', 'llp', 'co', 'company', 'and', '&', 'the', 'of']);
  const words = source
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = words.filter((w) => !stopWords.has(w.toLowerCase()));
  const pool = meaningful.length >= 2 ? meaningful : words;
  if (pool.length >= 2) {
    return `${pool[0][0]}${pool[1][0]}`.toUpperCase();
  }
  return pool[0].slice(0, 2).toUpperCase();
}

/**
 * Company, Financial Year & Branch DTO Adapter (Phase 13+).
 */
export const companyAdapter = {
  fromCompanyDto(dto = {}) {
    if (!dto) return null;
    const name = normalizeWhitespace(dto.name || dto.companyName || '');
    const shortName = normalizeWhitespace(dto.shortName || dto.alias || name);
    const code = normalizeCompanyCode(dto.code || dto.companyCode || '');
    const initials = (dto.initials || deriveCompanyInitials(name, shortName)).trim().toUpperCase();
    const cityName = dto.cityName || dto.city || '';
    const stateName = dto.stateName || dto.state || '';
    const location =
      dto.location ||
      [cityName, stateName].filter(Boolean).join(', ') ||
      dto.countryName ||
      '';
    const gstRegistrationStatus =
      dto.gstRegistrationStatus ||
      (dto.isGstRegistered === false ? 'Unregistered' : dto.gstin ? 'Registered' : 'Unregistered');
    const status = dto.status || (dto.isActive === false ? 'Inactive' : 'Active');

    return {
      id: dto.id || dto.companyId || '',
      code,
      name,
      shortName,
      initials,
      companyType: dto.companyType || 'Private Limited',
      logoDataUrl: dto.logoDataUrl || '',
      location,
      contactPerson: dto.contactPerson || '',
      mobile: dto.mobile || dto.phone || '',
      alternateMobile: dto.alternateMobile || '',
      phone: dto.phone || dto.mobile || '',
      email: dto.email || '',
      website: dto.website || '',
      addressLine1: dto.addressLine1 || dto.address || '',
      addressLine2: dto.addressLine2 || '',
      address:
        dto.address ||
        [dto.addressLine1, dto.addressLine2, cityName, stateName, dto.pinCode ? `PIN ${dto.pinCode}` : '']
          .filter(Boolean)
          .join(', '),
      countryId: dto.countryId || '',
      countryName: dto.countryName || '',
      stateId: dto.stateId || '',
      stateName,
      districtId: dto.districtId || '',
      districtName: dto.districtName || '',
      cityId: dto.cityId || '',
      cityName,
      pinCode: dto.pinCode || '',
      gstRegistrationStatus,
      isGstRegistered: gstRegistrationStatus !== 'Unregistered',
      gstin: String(dto.gstin || '').trim().toUpperCase(),
      pan: String(dto.pan || '').trim().toUpperCase(),
      cin: String(dto.cin || '').trim().toUpperCase(),
      stateCode: String(dto.stateCode || '').trim(),
      defaultFinancialYearId: dto.defaultFinancialYearId || '2026-2027',
      defaultBranch: dto.defaultBranch || '',
      status,
      isActive: status !== 'Inactive',
      remarks: dto.remarks || '',
      createdAt: dto.createdAt || '',
      createdBy: dto.createdBy || '',
      updatedAt: dto.updatedAt || '',
      updatedBy: dto.updatedBy || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toCreateCompanyRequest(data = {}) {
    const companyName = normalizeWhitespace(data.name || data.companyName || '');
    const shortName = normalizeWhitespace(data.shortName || '');
    const companyCode = normalizeCompanyCode(data.code || data.companyCode || '');
    const initials = normalizeWhitespace(data.initials || deriveCompanyInitials(companyName, shortName))
      .replace(/\s+/g, '')
      .toUpperCase();
    const gstRegistrationStatus =
      data.gstRegistrationStatus || (data.isGstRegistered === false ? 'Unregistered' : 'Registered');
    const isGstRegistered = gstRegistrationStatus !== 'Unregistered';
    const status = data.status === 'Inactive' ? 'Inactive' : 'Active';

    return {
      companyCode,
      companyName,
      shortName,
      initials,
      companyType: data.companyType || 'Private Limited',
      logoDataUrl: data.logoDataUrl || '',
      contactPerson: normalizeWhitespace(data.contactPerson || ''),
      mobile: String(data.mobile || '').trim(),
      alternateMobile: String(data.alternateMobile || '').trim(),
      email: String(data.email || '').trim().toLowerCase(),
      website: String(data.website || '').trim(),
      addressLine1: normalizeWhitespace(data.addressLine1 || ''),
      addressLine2: normalizeWhitespace(data.addressLine2 || ''),
      countryId: data.countryId || '',
      stateId: data.stateId || '',
      districtId: data.districtId || '',
      cityId: data.cityId || '',
      pinCode: String(data.pinCode || '').trim(),
      location: normalizeWhitespace(data.location || ''),
      gstRegistrationStatus,
      isGstRegistered,
      gstin: isGstRegistered ? String(data.gstin || '').trim().toUpperCase() : String(data.gstin || '').trim().toUpperCase(),
      pan: String(data.pan || '').trim().toUpperCase(),
      cin: String(data.cin || '').trim().toUpperCase(),
      stateCode: String(data.stateCode || '').trim(),
      defaultFinancialYearId: data.defaultFinancialYearId || '',
      defaultBranch: data.defaultBranch || '',
      status,
      isActive: status === 'Active',
      remarks: normalizeWhitespace(data.remarks || ''),
    };
  },

  toUpdateCompanyRequest(companyId, data = {}) {
    return {
      companyId: companyId || data.id || '',
      ...this.toCreateCompanyRequest(data),
      ...(data.rowVersion ? { rowVersion: data.rowVersion } : {}),
    };
  },

  toCompanyStatusRequest(status, { confirmLeaveActiveWorkspace = false } = {}) {
    const normalized = status === 'Inactive' ? 'Inactive' : 'Active';
    return {
      status: normalized,
      isActive: normalized === 'Active',
      ...(confirmLeaveActiveWorkspace ? { confirmLeaveActiveWorkspace: true } : {}),
    };
  },

  fromCompanyDependenciesDto(dto = {}) {
    if (!dto) return null;
    const dependencies = Array.isArray(dto.dependencies) ? dto.dependencies : [];
    const totalBlockingRecords = Number(dto.totalBlockingRecords ?? dependencies.reduce((s, d) => s + Number(d.count || 0), 0));
    return {
      companyId: dto.companyId || '',
      canDelete: Boolean(dto.canDelete) && totalBlockingRecords === 0 && !dto.isCurrentlySelected && !dto.hasAmbiguousOwnership,
      isCurrentlySelected: Boolean(dto.isCurrentlySelected),
      hasAmbiguousOwnership: Boolean(dto.hasAmbiguousOwnership),
      ambiguousCollections: Array.isArray(dto.ambiguousCollections) ? dto.ambiguousCollections : [],
      totalBlockingRecords,
      dependencies,
      autoCleanupItems: Array.isArray(dto.autoCleanupItems) ? dto.autoCleanupItems : [],
      recommendedAction: dto.recommendedAction || (totalBlockingRecords > 0 ? 'deactivate' : 'delete'),
      reason: dto.reason || '',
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
