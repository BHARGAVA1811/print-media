import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { branchAdapter } from '../adapters/branchAdapter';
import {
  BRANCH_GST_STATUSES,
  BRANCH_TYPES,
  getBranchOperationalKey,
} from '../models/branchModel';
import { MOCK_BRANCHES } from '../mock/branches';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { canPerformAction, isUserAuthorizedForCompanyScope } from './permissionService';
import {
  isRequired,
  isValidEmail,
  isValidGSTIN,
  isValidGSTStateCode,
  isValidIndianMobile,
  isValidIndianPin,
  isValidPAN,
  normalizeCompanyCode,
  normalizeWhitespace,
} from '../utils/validators';

function emitBranchesChanged(companyId = '') {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-branches-changed', { detail: { companyId } }));
  }
}

function generateUniqueBranchId(companyId = '', code = '', existingBranches = []) {
  const usedIds = new Set(existingBranches.map((b) => String(b.id || '').toUpperCase()));
  const compSlug = String(companyId || 'CMP').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const codeSlug = normalizeCompanyCode(code).replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const base = `BR-${compSlug}-${codeSlug || '01'}`;
  if (!usedIds.has(base)) return base;

  let seq = 2;
  while (usedIds.has(`${base}-${seq}`)) {
    seq += 1;
  }
  return `${base}-${seq}`;
}

export function validateAndNormalizeBranchInput(
  rawInput = {},
  company = null,
  companyBranches = [],
  excludeBranchId = null
) {
  if (!company || !company.id) {
    throw new Error('A valid owning Company is required to manage branches.');
  }

  const companyId = company.id;
  const name = normalizeWhitespace(rawInput.name || rawInput.branchName || '');
  const shortName = normalizeWhitespace(rawInput.shortName || '');
  const code = normalizeCompanyCode(rawInput.code || rawInput.branchCode || '');
  const branchType = normalizeWhitespace(rawInput.branchType || '');
  const isHeadOffice = Boolean(rawInput.isHeadOffice || branchType === 'Head Office');
  const status = rawInput.status === 'Inactive' ? 'Inactive' : 'Active';
  const isDefault = status === 'Active' ? Boolean(rawInput.isDefault) : false;

  if (!isRequired(name)) throw new Error('Branch Name is required.');
  if (!isRequired(code)) throw new Error('Branch Code is required.');
  if (!BRANCH_TYPES.includes(branchType)) {
    throw new Error('Please select a valid Branch Type (Head Office, Regional Office, or Branch Office).');
  }

  if (
    rawInput.status === 'Inactive' &&
    Boolean(rawInput.isDefault)
  ) {
    throw new Error('An Inactive branch cannot be set as the Default Branch.');
  }

  // Unique branch code within the same company (case-insensitive & space-trimmed)
  const duplicateCode = companyBranches.find(
    (b) => b.id !== excludeBranchId && normalizeCompanyCode(b.code) === code
  );
  if (duplicateCode) {
    throw new Error(`Branch Code "${code}" already exists under ${company.shortName || company.name}.`);
  }

  // Only one Head Office per company
  if (isHeadOffice) {
    const existingHo = companyBranches.find(
      (b) =>
        b.id !== excludeBranchId &&
        (b.isHeadOffice || b.branchType === 'Head Office')
    );
    if (existingHo && !rawInput.replaceHeadOffice) {
      throw new Error(
        `"${existingHo.name}" (${existingHo.code}) is already designated as the Head Office for ${company.shortName || company.name}. Only one Head Office is allowed per company.`
      );
    }
  }

  const managerName = normalizeWhitespace(rawInput.managerName || '');
  const contactPerson = normalizeWhitespace(rawInput.contactPerson || '');
  const mobile = String(rawInput.mobile || '').trim();
  const alternateMobile = String(rawInput.alternateMobile || '').trim();
  const email = String(rawInput.email || '').trim().toLowerCase();
  const landline = String(rawInput.landline || rawInput.phone || '').trim();

  const addressLine1 = normalizeWhitespace(rawInput.addressLine1 || '');
  const addressLine2 = normalizeWhitespace(rawInput.addressLine2 || '');
  const countryId = String(rawInput.countryId || '').trim();
  const country = normalizeWhitespace(rawInput.country || rawInput.countryName || '');
  const stateId = String(rawInput.stateId || '').trim();
  const state = normalizeWhitespace(rawInput.state || rawInput.stateName || '');
  const districtId = String(rawInput.districtId || '').trim();
  const district = normalizeWhitespace(rawInput.district || rawInput.districtName || '');
  const cityId = String(rawInput.cityId || '').trim();
  const city = normalizeWhitespace(rawInput.city || rawInput.cityName || '');
  const pinCode = String(rawInput.pinCode || '').trim();
  const location =
    normalizeWhitespace(rawInput.location || '') ||
    [city, state].filter(Boolean).join(', ') ||
    country ||
    '';

  const isIndia = !countryId || countryId === 'CTR-IN' || country.toLowerCase() === 'india';

  if (email && !isValidEmail(email)) {
    throw new Error('Please enter a valid Email Address.');
  }
  if (mobile && (isIndia || mobile.startsWith('+91')) && !isValidIndianMobile(mobile)) {
    throw new Error('Mobile Number must be a valid 10-digit Indian mobile number.');
  }
  if (
    alternateMobile &&
    (isIndia || alternateMobile.startsWith('+91')) &&
    !isValidIndianMobile(alternateMobile)
  ) {
    throw new Error('Alternate Mobile Number must be a valid 10-digit Indian mobile number.');
  }
  if (pinCode && isIndia && !isValidIndianPin(pinCode)) {
    throw new Error('Indian PIN Code must be a valid 6-digit number.');
  }

  const gstRegistrationStatus = BRANCH_GST_STATUSES.includes(rawInput.gstRegistrationStatus)
    ? rawInput.gstRegistrationStatus
    : 'Unregistered';
  let gstin = String(rawInput.gstin || '').trim().toUpperCase();
  if (gstRegistrationStatus === 'Same as Company' && !gstin && company.gstin) {
    gstin = String(company.gstin).trim().toUpperCase();
  }
  const pan = String(rawInput.pan || company.pan || '').trim().toUpperCase();
  let stateCode = String(rawInput.stateCode || '').trim();

  if (stateCode && !isValidGSTStateCode(stateCode)) {
    throw new Error('State Code must be a valid 2-digit GST state code (e.g., 37, 36).');
  }
  if (gstRegistrationStatus === 'Separate Registration' && !gstin) {
    throw new Error('Applicable GSTIN is required for a branch with Separate Registration.');
  }
  if (gstRegistrationStatus === 'Same as Company' && !gstin && company.isGstRegistered) {
    throw new Error('Applicable GSTIN is required when sharing company GST registration.');
  }
  if (gstin && gstRegistrationStatus !== 'Unregistered') {
    if (!isValidGSTIN(gstin)) {
      throw new Error('GSTIN must be a valid 15-character GST Identification Number.');
    }
    const paddedStateCode = stateCode ? stateCode.padStart(2, '0') : '';
    if (paddedStateCode && gstin.slice(0, 2) !== paddedStateCode) {
      throw new Error(
        `GSTIN state prefix (${gstin.slice(0, 2)}) does not match the branch State Code (${paddedStateCode}).`
      );
    }
    if (!stateCode) {
      stateCode = gstin.slice(0, 2);
    }
  } else if (gstRegistrationStatus === 'Unregistered' && gstin) {
    if (!isValidGSTIN(gstin)) {
      throw new Error('GSTIN must be a valid 15-character GST Identification Number.');
    }
  }

  if (pan && !isValidPAN(pan)) {
    throw new Error('PAN Number must be a valid 10-character PAN (e.g., AABCK1234F).');
  }

  const openingDate = String(rawInput.openingDate || '').trim();
  if (openingDate && !/^\d{4}-\d{2}-\d{2}$/.test(openingDate)) {
    throw new Error('Branch Opening Date must be in YYYY-MM-DD format.');
  }

  const remarks = normalizeWhitespace(rawInput.remarks || '');

  return {
    companyId,
    code,
    name,
    shortName,
    branchType: isHeadOffice ? 'Head Office' : branchType,
    isHeadOffice,
    isDefault,
    managerName,
    contactPerson,
    mobile,
    alternateMobile,
    email,
    landline,
    addressLine1,
    addressLine2,
    countryId,
    country,
    stateId,
    state,
    stateCode: stateCode ? stateCode.padStart(2, '0') : '',
    districtId,
    district,
    cityId,
    city,
    pinCode,
    location,
    gstRegistrationStatus,
    gstin: gstRegistrationStatus === 'Unregistered' ? '' : gstin,
    pan: pan || (gstin ? gstin.slice(2, 12) : ''),
    openingDate,
    status,
    isActive: status === 'Active',
    remarks,
  };
}

function getTargetCompanyBranchesSync(companyId = '') {
  return mockDataService.getBranches(companyId);
}

export const branchService = {
  assertActiveCompanyBranch(branchKey, companyId = '') {
    if (!companyId) {
      throw new Error('Please select an active Company first.');
    }
    const company = mockDataService.getCompanies().find((c) => c.id === companyId);
    if (!company) {
      throw new Error('Selected company no longer exists. Please select an active company.');
    }
    if (company.status === 'Inactive' || company.isActive === false) {
      throw new Error(
        `Company "${company.name}" (${company.code}) is currently Inactive and cannot be used for new transactions.`
      );
    }
    if (!branchKey || branchKey === 'ALL') {
      throw new Error('Please select a specific active Branch before recording transactions.');
    }
    const companyBranches = mockDataService.getBranches(companyId);
    if (companyBranches.length === 0) {
      throw new Error(
        'The selected company has no branches configured. Add an active branch in Administration -> Branch Master first.'
      );
    }
    const match = this.resolveBranchByKey(branchKey, companyId);
    if (!match) {
      throw new Error(`Branch "${branchKey}" does not belong to the selected company.`);
    }
    if (match.status !== 'Active') {
      throw new Error(
        `Branch "${match.name}" (${match.code}) is currently Inactive and cannot be used for new transactions.`
      );
    }
    const activeUser = authService.getStoredSession();
    if (activeUser) {
      if (!isUserAuthorizedForCompanyScope(activeUser, companyId)) {
        throw new Error('Unauthorized: You do not have access to this company.');
      }
      const allowed = authService.filterBranchesForUser(activeUser, companyId, [match]);
      if (allowed.length === 0) {
        throw new Error(
          `Unauthorized: You do not have access to branch "${match.name}" (${match.code}).`
        );
      }
    }
    return match;
  },

  getBranchesSync(companyId = '', { activeOnly = false } = {}) {
    return mockDataService.getBranches(companyId, { activeOnly });
  },

  resolveBranchByKey(branchKey, companyId = '') {
    if (!branchKey || branchKey === 'ALL') return null;
    const list = getTargetCompanyBranchesSync(companyId);
    const upper = String(branchKey).trim().toUpperCase();
    return (
      list.find(
        (b) =>
          String(b.id || '').toUpperCase() === upper ||
          String(b.legacyBranchKey || '').toUpperCase() === upper ||
          String(b.name || '').toUpperCase() === upper ||
          String(b.code || '').toUpperCase() === upper
      ) || null
    );
  },

  resolveBranchLabel(branchKey, companyId = '') {
    if (!branchKey) return '—';
    if (branchKey === 'ALL') return 'All Branches';
    const match = this.resolveBranchByKey(branchKey, companyId);
    return match?.name || branchKey;
  },

  resolveBranchCode(branchKey, companyId = '') {
    if (!branchKey || branchKey === 'ALL') return 'HO';
    const match = this.resolveBranchByKey(branchKey, companyId);
    if (match?.code) return match.code;
    const upper = String(branchKey).trim().toUpperCase();
    const legacy = MOCK_BRANCHES.find(
      (b) => b.name.toUpperCase() === upper || b.code.toUpperCase() === upper
    );
    if (legacy?.code) return legacy.code;
    return String(branchKey).replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'BR';
  },

  matchesBranchScope(recordBranchId, filterBranchId, companyId = '') {
    if (!filterBranchId || filterBranchId === 'ALL') return true;
    if (!recordBranchId) return false;
    if (recordBranchId === filterBranchId) return true;
    const aliases = mockDataService.resolveBranchAliases(filterBranchId, companyId);
    return aliases ? aliases.has(recordBranchId) : false;
  },

  hasBusinessReferences(branchId, companyId = '') {
    const db = mockDataService.getDatabase();
    const branch = this.resolveBranchByKey(branchId, companyId);
    if (!branch) return { hasReferences: false, count: 0 };
    const compId = companyId || branch.companyId;
    const aliases = new Set(
      [branch.id, branch.legacyBranchKey, branch.name].filter(Boolean)
    );
    const collections = [
      'clients',
      'orderForms',
      'releaseOrders',
      'clientBills',
      'publisherBills',
      'channelBills',
      'cashReceipts',
      'bankPayments',
      'vouchers',
      'executives',
      'accountBranchPermissions',
      'accountOpeningBalances',
      'collectionFollowUps',
    ];
    let count = 0;
    for (const col of collections) {
      for (const rec of db[col] || []) {
        if (rec.companyId && compId && rec.companyId !== compId) continue;
        if (rec.branchId && aliases.has(rec.branchId)) count += 1;
      }
    }
    return { hasReferences: count > 0, count };
  },

  async getBranches(companyId, filters = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        if (!companyId) return mockDelay([], 40);
        const q = String(filters.search || '').trim().toLowerCase();
        const rows = mockDataService
          .getBranches(companyId)
          .filter((b) => !filters.status || filters.status === 'all' || b.status === filters.status)
          .filter(
            (b) =>
              !filters.branchType ||
              filters.branchType === 'all' ||
              b.branchType === filters.branchType
          )
          .filter((b) => !filters.state || b.state === filters.state || b.stateId === filters.state)
          .filter((b) => !filters.city || b.city === filters.city || b.cityId === filters.city)
          .filter((b) => {
            if (!q) return true;
            return (
              String(b.name || '').toLowerCase().includes(q) ||
              String(b.code || '').toLowerCase().includes(q) ||
              String(b.city || '').toLowerCase().includes(q) ||
              String(b.state || '').toLowerCase().includes(q) ||
              String(b.location || '').toLowerCase().includes(q) ||
              String(b.managerName || '').toLowerCase().includes(q)
            );
          })
          .sort((a, b) => {
            if (Boolean(b.isDefault) !== Boolean(a.isDefault)) return b.isDefault ? 1 : -1;
            if (Boolean(b.isHeadOffice) !== Boolean(a.isHeadOffice)) return b.isHeadOffice ? 1 : -1;
            return String(a.name || '').localeCompare(String(b.name || ''));
          });
        return mockDelay(rows, 50);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.branches.byCompany(companyId), {
          params: filters,
        });
        return Array.isArray(res) ? res.map((b) => branchAdapter.fromDto(b)) : res;
      },
    });
  },

  async getActiveBranches(companyId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        if (!companyId) return mockDelay([], 30);
        return mockDelay(mockDataService.getBranches(companyId, { activeOnly: true }), 40);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.branches.byCompany(companyId), {
          params: { status: 'Active' },
        });
        const mapped = Array.isArray(res) ? res.map((b) => branchAdapter.fromDto(b)) : [];
        return mapped.filter((b) => b.status === 'Active');
      },
    });
  },

  async getBranchById(branchId, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => {
        const list = mockDataService.getBranches(companyId);
        const match =
          list.find((b) => b.id === branchId) ||
          this.resolveBranchByKey(branchId, companyId);
        if (!match) return mockDelay(null, 30);
        if (companyId && match.companyId !== companyId) return mockDelay(null, 30);
        return mockDelay(match, 40);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.branches.byId(companyId, branchId));
        return branchAdapter.fromDto(res);
      },
    });
  },

  async getDefaultBranch(companyId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        if (!companyId) return mockDelay(null, 20);
        const active = mockDataService.getBranches(companyId, { activeOnly: true });
        const found =
          active.find((b) => b.isDefault) ||
          active.find((b) => b.isHeadOffice || b.branchType === 'Head Office') ||
          active[0] ||
          null;
        return mockDelay(found, 30);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.branches.byCompany(companyId), {
          params: { status: 'Active' },
        });
        const list = Array.isArray(res) ? res.map((b) => branchAdapter.fromDto(b)) : [];
        return (
          list.find((b) => b.isDefault && b.status === 'Active') ||
          list.find((b) => b.isHeadOffice && b.status === 'Active') ||
          list.find((b) => b.status === 'Active') ||
          null
        );
      },
    });
  },

  async createBranch(branchData = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Please sign in as an administrator to create a branch.');
        }
        if (!canPerformAction(activeUser, 'manageBranches')) {
          throw new Error('Unauthorized: You do not have permission to create or manage branches.');
        }

        let createdBranch = null;
        mockDataService.updateDatabase((db) => {
          const companies = Array.isArray(db.companies) ? db.companies : [];
          const company = companies.find((c) => c.id === branchData.companyId);
          const existingAll = Array.isArray(db.branches) ? db.branches : [];
          const companyBranches = existingAll.filter((b) => b.companyId === branchData.companyId);

          const normalized = validateAndNormalizeBranchInput(
            branchData,
            company,
            companyBranches,
            null
          );

          // If first active branch of this company and none is marked default, auto-promote as default
          const hasExistingDefault = companyBranches.some(
            (b) => b.status === 'Active' && b.isDefault
          );
          const effectiveIsDefault =
            normalized.status === 'Active' && (normalized.isDefault || !hasExistingDefault);

          const id = generateUniqueBranchId(company.id, normalized.code, existingAll);
          const nowIso = new Date().toISOString();

          createdBranch = {
            id,
            ...normalized,
            isDefault: effectiveIsDefault,
            legacyBranchKey: '',
            createdBy: activeUser.username || 'admin',
            createdAt: nowIso,
            updatedBy: activeUser.username || 'admin',
            updatedAt: nowIso,
          };

          const updatedAll = existingAll.map((b) => {
            if (b.companyId !== company.id) return b;
            let next = b;
            if (effectiveIsDefault && b.isDefault) {
              next = { ...next, isDefault: false, updatedAt: nowIso };
            }
            if (normalized.isHeadOffice && branchData.replaceHeadOffice && b.isHeadOffice) {
              next = {
                ...next,
                isHeadOffice: false,
                branchType: next.branchType === 'Head Office' ? 'Branch Office' : next.branchType,
                updatedAt: nowIso,
              };
            }
            return next;
          });

          const nextCompanies = effectiveIsDefault
            ? companies.map((c) =>
                c.id === company.id
                  ? { ...c, defaultBranch: getBranchOperationalKey(createdBranch), updatedAt: nowIso }
                  : c
              )
            : companies;

          return {
            ...db,
            branches: [...updatedAll, createdBranch],
            companies: nextCompanies,
          };
        });

        emitBranchesChanged(createdBranch?.companyId || branchData.companyId);
        return mockDelay(createdBranch, 100);
      },
      httpHandler: async () => {
        const dto = branchAdapter.toCreateRequest(branchData);
        const res = await apiClient.post(
          API_ENDPOINTS.branches.byCompany(branchData.companyId),
          dto,
          { idempotencyPrefix: 'branch-create' }
        );
        const mapped = branchAdapter.fromDto(res);
        emitBranchesChanged(branchData.companyId);
        return mapped;
      },
    });
  },

  async updateBranch(branchId, branchData = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Please sign in as an administrator to update a branch.');
        }
        if (!canPerformAction(activeUser, 'manageBranches')) {
          throw new Error('Unauthorized: You do not have permission to edit branches.');
        }

        let updatedBranch = null;
        mockDataService.updateDatabase((db) => {
          const companies = Array.isArray(db.companies) ? db.companies : [];
          const existingAll = Array.isArray(db.branches) ? db.branches : [];
          const target = existingAll.find((b) => b.id === branchId);
          if (!target) {
            throw new Error('Branch record not found.');
          }
          if (branchData.companyId && branchData.companyId !== target.companyId) {
            throw new Error('Transferring an existing branch to another company is not allowed.');
          }

          const company = companies.find((c) => c.id === target.companyId);
          const companyBranches = existingAll.filter((b) => b.companyId === target.companyId);

          const normalized = validateAndNormalizeBranchInput(
            { ...target, ...branchData, companyId: target.companyId },
            company,
            companyBranches,
            target.id
          );

          const nowIso = new Date().toISOString();
          updatedBranch = {
            ...target,
            ...normalized,
            id: target.id,
            companyId: target.companyId,
            legacyBranchKey: target.legacyBranchKey || '',
            updatedBy: activeUser.username || 'admin',
            updatedAt: nowIso,
          };

          const updatedAll = existingAll.map((b) => {
            if (b.id === target.id) return updatedBranch;
            if (b.companyId !== target.companyId) return b;
            let next = b;
            if (updatedBranch.isDefault && b.isDefault) {
              next = { ...next, isDefault: false, updatedAt: nowIso };
            }
            if (updatedBranch.isHeadOffice && branchData.replaceHeadOffice && b.isHeadOffice) {
              next = {
                ...next,
                isHeadOffice: false,
                branchType: next.branchType === 'Head Office' ? 'Branch Office' : next.branchType,
                updatedAt: nowIso,
              };
            }
            return next;
          });

          const nextDefaultOpKey = updatedBranch.isDefault
            ? getBranchOperationalKey(updatedBranch)
            : target.isDefault && !updatedBranch.isDefault
              ? ''
              : undefined;

          const nextCompanies =
            nextDefaultOpKey !== undefined
              ? companies.map((c) =>
                  c.id === target.companyId
                    ? { ...c, defaultBranch: nextDefaultOpKey, updatedAt: nowIso }
                    : c
                )
              : companies;

          return {
            ...db,
            branches: updatedAll,
            companies: nextCompanies,
          };
        });

        emitBranchesChanged(updatedBranch?.companyId || '');
        return mockDelay(updatedBranch, 100);
      },
      httpHandler: async () => {
        const dto = branchAdapter.toUpdateRequest({ ...branchData, id: branchId });
        const res = await apiClient.put(
          API_ENDPOINTS.branches.byId(branchData.companyId, branchId),
          dto
        );
        const mapped = branchAdapter.fromDto(res);
        emitBranchesChanged(branchData.companyId);
        return mapped;
      },
    });
  },

  async activateBranch(branchId, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser || !canPerformAction(activeUser, 'manageBranches')) {
          throw new Error('Unauthorized: Only administrators can activate branches.');
        }

        let updatedBranch = null;
        mockDataService.updateDatabase((db) => {
          const companies = Array.isArray(db.companies) ? db.companies : [];
          const existingAll = Array.isArray(db.branches) ? db.branches : [];
          const target = existingAll.find((b) => b.id === branchId);
          if (!target || (companyId && target.companyId !== companyId)) {
            throw new Error('Branch not found for the selected company.');
          }
          const companyBranches = existingAll.filter((b) => b.companyId === target.companyId);
          const hasAnyOtherActive = companyBranches.some(
            (b) => b.id !== target.id && b.status === 'Active'
          );
          const nowIso = new Date().toISOString();
          const shouldBeDefault = !hasAnyOtherActive ? true : Boolean(target.isDefault);

          updatedBranch = {
            ...target,
            status: 'Active',
            isActive: true,
            isDefault: shouldBeDefault,
            updatedBy: activeUser.username || 'admin',
            updatedAt: nowIso,
          };

          const nextCompanies = shouldBeDefault
            ? companies.map((c) =>
                c.id === target.companyId
                  ? { ...c, defaultBranch: getBranchOperationalKey(updatedBranch), updatedAt: nowIso }
                    : c
              )
            : companies;

          return {
            ...db,
            branches: existingAll.map((b) => (b.id === target.id ? updatedBranch : b)),
            companies: nextCompanies,
          };
        });

        emitBranchesChanged(updatedBranch?.companyId || companyId);
        return mockDelay(updatedBranch, 80);
      },
      httpHandler: async () => {
        const res = await apiClient.patch(
          API_ENDPOINTS.branches.status(companyId, branchId),
          branchAdapter.toStatusPatchRequest('Active')
        );
        const mapped = branchAdapter.fromDto(res);
        emitBranchesChanged(companyId);
        return mapped;
      },
    });
  },

  async deactivateBranch(
    branchId,
    companyId = '',
    { confirmReassignDefault = false, replacementBranchId = '' } = {}
  ) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser || !canPerformAction(activeUser, 'manageBranches')) {
          throw new Error('Unauthorized: Only administrators can deactivate branches.');
        }

        let updatedBranch = null;
        mockDataService.updateDatabase((db) => {
          const companies = Array.isArray(db.companies) ? db.companies : [];
          const existingAll = Array.isArray(db.branches) ? db.branches : [];
          const target = existingAll.find((b) => b.id === branchId);
          if (!target || (companyId && target.companyId !== companyId)) {
            throw new Error('Branch not found for the selected company.');
          }
          if (target.status === 'Inactive') {
            updatedBranch = target;
            return db;
          }

          if ((target.isDefault || target.isHeadOffice) && !confirmReassignDefault) {
            throw new Error(
              `"${target.name}" is currently marked as ${
                target.isHeadOffice ? 'Head Office' : 'Default Branch'
              }. Confirm reassignment before deactivating.`
            );
          }

          const nowIso = new Date().toISOString();
          const otherActive = existingAll.filter(
            (b) => b.companyId === target.companyId && b.id !== target.id && b.status === 'Active'
          );
          let replacement = replacementBranchId
            ? otherActive.find((b) => b.id === replacementBranchId)
            : otherActive[0] || null;

          updatedBranch = {
            ...target,
            status: 'Inactive',
            isActive: false,
            isDefault: false,
            updatedBy: activeUser.username || 'admin',
            updatedAt: nowIso,
          };

          const updatedAll = existingAll.map((b) => {
            if (b.id === target.id) return updatedBranch;
            if (replacement && b.id === replacement.id && target.isDefault) {
              return { ...b, isDefault: true, updatedAt: nowIso };
            }
            return b;
          });

          const nextDefaultOpKey = replacement
            ? getBranchOperationalKey(replacement)
            : '';
          const nextCompanies =
            target.isDefault || !replacement
              ? companies.map((c) =>
                  c.id === target.companyId
                    ? { ...c, defaultBranch: nextDefaultOpKey, updatedAt: nowIso }
                    : c
                )
              : companies;

          return {
            ...db,
            branches: updatedAll,
            companies: nextCompanies,
          };
        });

        emitBranchesChanged(updatedBranch?.companyId || companyId);
        return mockDelay(updatedBranch, 80);
      },
      httpHandler: async () => {
        const res = await apiClient.patch(
          API_ENDPOINTS.branches.status(companyId, branchId),
          branchAdapter.toStatusPatchRequest('Inactive', {
            confirmReassignDefault,
            replacementBranchId,
          })
        );
        const mapped = branchAdapter.fromDto(res);
        emitBranchesChanged(companyId);
        return mapped;
      },
    });
  },

  async setDefaultBranch(branchId, companyId = '') {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser || !canPerformAction(activeUser, 'manageBranches')) {
          throw new Error('Unauthorized: Only administrators can set the default branch.');
        }

        let updatedBranch = null;
        mockDataService.updateDatabase((db) => {
          const companies = Array.isArray(db.companies) ? db.companies : [];
          const existingAll = Array.isArray(db.branches) ? db.branches : [];
          const target = existingAll.find((b) => b.id === branchId);
          if (!target || (companyId && target.companyId !== companyId)) {
            throw new Error('Branch not found for the selected company.');
          }
          if (target.status !== 'Active') {
            throw new Error('Only an Active branch can be set as the Default Branch.');
          }

          const nowIso = new Date().toISOString();
          updatedBranch = {
            ...target,
            isDefault: true,
            updatedBy: activeUser.username || 'admin',
            updatedAt: nowIso,
          };

          const updatedAll = existingAll.map((b) => {
            if (b.companyId !== target.companyId) return b;
            if (b.id === target.id) return updatedBranch;
            return b.isDefault ? { ...b, isDefault: false, updatedAt: nowIso } : b;
          });

          const nextCompanies = companies.map((c) =>
            c.id === target.companyId
              ? { ...c, defaultBranch: getBranchOperationalKey(updatedBranch), updatedAt: nowIso }
              : c
          );

          return {
            ...db,
            branches: updatedAll,
            companies: nextCompanies,
          };
        });

        emitBranchesChanged(updatedBranch?.companyId || companyId);
        return mockDelay(updatedBranch, 70);
      },
      httpHandler: async () => {
        const res = await apiClient.put(API_ENDPOINTS.branches.byId(companyId, branchId), {
          isDefault: true,
        });
        const mapped = branchAdapter.fromDto(res);
        emitBranchesChanged(companyId);
        return mapped;
      },
    });
  },
};
