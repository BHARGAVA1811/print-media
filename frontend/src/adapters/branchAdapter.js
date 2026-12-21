import { toApiDateOnly } from '../utils/dateUtils.js';
import { normalizeCompanyCode, normalizeWhitespace } from '../utils/validators.js';
import { BRANCH_GST_STATUSES, BRANCH_TYPES } from '../models/branchModel.js';

/**
 * Branch DTO Adapter (Phase 15: Dynamic Company-wise Branch Management).
 * Bridges frontend canonical branch records with proposed ASP.NET Core Web API contracts.
 */
export const branchAdapter = {
  fromDto(dto = {}) {
    if (!dto) return null;
    const id = dto.id || dto.branchId || '';
    const companyId = dto.companyId || '';
    const code = normalizeCompanyCode(dto.code || dto.branchCode || '');
    const name = normalizeWhitespace(dto.name || dto.branchName || '');
    const shortName = normalizeWhitespace(dto.shortName || dto.alias || '');
    const branchType = BRANCH_TYPES.includes(dto.branchType)
      ? dto.branchType
      : dto.isHeadOffice
        ? 'Head Office'
        : 'Branch Office';
    const isHeadOffice = Boolean(dto.isHeadOffice || branchType === 'Head Office');
    const isDefault = Boolean(dto.isDefault);
    const city = normalizeWhitespace(dto.city || dto.cityName || '');
    const state = normalizeWhitespace(dto.state || dto.stateName || '');
    const country = normalizeWhitespace(dto.country || dto.countryName || '');
    const location =
      normalizeWhitespace(dto.location || '') ||
      [city, state].filter(Boolean).join(', ') ||
      country ||
      '';
    const status = dto.status || (dto.isActive === false ? 'Inactive' : 'Active');
    const gstRegistrationStatus = BRANCH_GST_STATUSES.includes(dto.gstRegistrationStatus)
      ? dto.gstRegistrationStatus
      : dto.gstin
        ? 'Same as Company'
        : 'Unregistered';

    return {
      id,
      companyId,
      code,
      name,
      shortName,
      branchType,
      isHeadOffice,
      isDefault,
      managerName: normalizeWhitespace(dto.managerName || ''),
      contactPerson: normalizeWhitespace(dto.contactPerson || ''),
      mobile: String(dto.mobile || '').trim(),
      alternateMobile: String(dto.alternateMobile || '').trim(),
      email: String(dto.email || '').trim().toLowerCase(),
      landline: String(dto.landline || dto.phone || '').trim(),
      addressLine1: normalizeWhitespace(dto.addressLine1 || ''),
      addressLine2: normalizeWhitespace(dto.addressLine2 || ''),
      countryId: dto.countryId || '',
      country,
      stateId: dto.stateId || '',
      state,
      stateCode: String(dto.stateCode || '').trim(),
      districtId: dto.districtId || '',
      district: normalizeWhitespace(dto.district || dto.districtName || ''),
      cityId: dto.cityId || '',
      city,
      pinCode: String(dto.pinCode || '').trim(),
      location,
      gstRegistrationStatus,
      gstin: String(dto.gstin || '').trim().toUpperCase(),
      pan: String(dto.pan || '').trim().toUpperCase(),
      openingDate: toApiDateOnly(dto.openingDate) || dto.openingDate || '',
      status,
      isActive: status !== 'Inactive',
      remarks: normalizeWhitespace(dto.remarks || ''),
      legacyBranchKey: dto.legacyBranchKey || '',
      createdAt: dto.createdAt || '',
      updatedAt: dto.updatedAt || '',
      createdBy: dto.createdBy || '',
      updatedBy: dto.updatedBy || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toCreateRequest(data = {}) {
    const branchType = BRANCH_TYPES.includes(data.branchType) ? data.branchType : 'Branch Office';
    const isHeadOffice = Boolean(data.isHeadOffice || branchType === 'Head Office');
    const status = data.status === 'Inactive' ? 'Inactive' : 'Active';

    return {
      companyId: data.companyId || '',
      branchCode: normalizeCompanyCode(data.code || data.branchCode || ''),
      branchName: normalizeWhitespace(data.name || data.branchName || ''),
      shortName: normalizeWhitespace(data.shortName || ''),
      branchType,
      isHeadOffice,
      isDefault: status === 'Active' ? Boolean(data.isDefault) : false,
      managerName: normalizeWhitespace(data.managerName || ''),
      contactPerson: normalizeWhitespace(data.contactPerson || ''),
      mobile: String(data.mobile || '').trim(),
      alternateMobile: String(data.alternateMobile || '').trim(),
      email: String(data.email || '').trim().toLowerCase(),
      landline: String(data.landline || '').trim(),
      addressLine1: normalizeWhitespace(data.addressLine1 || ''),
      addressLine2: normalizeWhitespace(data.addressLine2 || ''),
      countryId: data.countryId || '',
      country: normalizeWhitespace(data.country || ''),
      stateId: data.stateId || '',
      state: normalizeWhitespace(data.state || ''),
      stateCode: String(data.stateCode || '').trim(),
      districtId: data.districtId || '',
      district: normalizeWhitespace(data.district || ''),
      cityId: data.cityId || '',
      city: normalizeWhitespace(data.city || ''),
      pinCode: String(data.pinCode || '').trim(),
      location: normalizeWhitespace(data.location || ''),
      gstRegistrationStatus: data.gstRegistrationStatus || 'Unregistered',
      gstin: String(data.gstin || '').trim().toUpperCase(),
      pan: String(data.pan || '').trim().toUpperCase(),
      openingDate: toApiDateOnly(data.openingDate) || '',
      status,
      isActive: status === 'Active',
      remarks: normalizeWhitespace(data.remarks || ''),
    };
  },

  toUpdateRequest(data = {}) {
    return {
      ...this.toCreateRequest(data),
      branchId: data.id || data.branchId || '',
      ...(data.rowVersion ? { rowVersion: data.rowVersion } : {}),
    };
  },

  toStatusPatchRequest(status, options = {}) {
    return {
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      isActive: status !== 'Inactive',
      ...(options.replacementBranchId ? { replacementBranchId: options.replacementBranchId } : {}),
      ...(options.confirmReassignDefault ? { confirmReassignDefault: true } : {}),
    };
  },
};
