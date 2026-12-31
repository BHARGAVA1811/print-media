import { normalizeCompanyCode, normalizeWhitespace } from '../utils/validators.js';
import { normalizeFinancialYear } from '../models/financialYearModel.js';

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
      defaultFinancialYearId: dto.defaultFinancialYearId || '',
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

    const payload = {
      companyCode,
      code: companyCode,
      companyName,
      name: companyName,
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
      countryName: normalizeWhitespace(data.countryName || ''),
      stateId: data.stateId || '',
      stateName: normalizeWhitespace(data.stateName || ''),
      districtId: data.districtId || '',
      districtName: normalizeWhitespace(data.districtName || ''),
      cityId: data.cityId || '',
      cityName: normalizeWhitespace(data.cityName || ''),
      pinCode: String(data.pinCode || '').trim(),
      location: normalizeWhitespace(data.location || ''),
      gstRegistrationStatus,
      isGstRegistered,
      gstin: String(data.gstin || '').trim().toUpperCase(),
      pan: String(data.pan || '').trim().toUpperCase(),
      cin: String(data.cin || '').trim().toUpperCase(),
      stateCode: String(data.stateCode || '').trim(),
      defaultFinancialYearId: data.defaultFinancialYearId || '',
      defaultBranch: data.defaultBranch || '',
      status,
      isActive: status === 'Active',
      remarks: normalizeWhitespace(data.remarks || ''),
    };

    if (typeof data.createInitialHeadOffice === 'boolean') {
      payload.createInitialHeadOffice = data.createInitialHeadOffice;
    }
    if (data.createInitialHeadOffice && data.initialHeadOffice && typeof data.initialHeadOffice === 'object') {
      payload.initialHeadOffice = {
        name: normalizeWhitespace(data.initialHeadOffice.name || ''),
        code: normalizeCompanyCode(data.initialHeadOffice.code || ''),
        shortName: normalizeWhitespace(data.initialHeadOffice.shortName || ''),
        branchType: normalizeWhitespace(data.initialHeadOffice.branchType || 'Head Office'),
        isHeadOffice: data.initialHeadOffice.isHeadOffice !== false,
        isDefault: data.initialHeadOffice.isDefault !== false,
        status: data.initialHeadOffice.status === 'Inactive' ? 'Inactive' : 'Active',
      };
    }

    return payload;
  },

  toUpdateCompanyRequest(companyId, data = {}) {
    const createPayload = this.toCreateCompanyRequest(data);
    delete createPayload.createInitialHeadOffice;
    delete createPayload.initialHeadOffice;
    return {
      companyId: companyId || data.id || '',
      ...createPayload,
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
    const rawDeps = dto.dependencies ?? dto.Dependencies;
    const dependencies = Array.isArray(rawDeps)
      ? rawDeps.map((d) => ({
          key: String(d?.key ?? d?.Key ?? d?.label ?? ''),
          label: String(d?.label ?? d?.Label ?? d?.key ?? ''),
          count: Number(d?.count ?? d?.Count ?? 0),
          category: String(d?.category ?? d?.Category ?? ''),
        }))
      : [];
    const totalBlockingRecords = Number(
      dto.totalBlockingRecords ??
        dto.TotalBlockingRecords ??
        dependencies.reduce((s, d) => s + Number(d.count || 0), 0)
    );
    const isCurrentlySelected = Boolean(dto.isCurrentlySelected ?? dto.IsCurrentlySelected);
    const hasAmbiguousOwnership = Boolean(dto.hasAmbiguousOwnership ?? dto.HasAmbiguousOwnership);
    const rawAmbiguous = dto.ambiguousCollections ?? dto.AmbiguousCollections;
    const rawAutoCleanup = dto.autoCleanupItems ?? dto.AutoCleanupItems;
    return {
      companyId: String(dto.companyId ?? dto.CompanyId ?? ''),
      canDelete:
        Boolean(dto.canDelete ?? dto.CanDelete) &&
        totalBlockingRecords === 0 &&
        !isCurrentlySelected &&
        !hasAmbiguousOwnership,
      isCurrentlySelected,
      hasAmbiguousOwnership,
      ambiguousCollections: Array.isArray(rawAmbiguous) ? rawAmbiguous : [],
      totalBlockingRecords: Number.isFinite(totalBlockingRecords) ? totalBlockingRecords : 0,
      dependencies,
      autoCleanupItems: Array.isArray(rawAutoCleanup) ? rawAutoCleanup : [],
      recommendedAction:
        dto.recommendedAction ??
        dto.RecommendedAction ??
        (totalBlockingRecords > 0 ? 'deactivate' : 'delete'),
      reason: String(dto.reason ?? dto.Reason ?? ''),
    };
  },

  fromFinancialYearDto(dto = {}) {
    return normalizeFinancialYear(dto);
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
