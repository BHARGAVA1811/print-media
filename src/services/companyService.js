import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { companyAdapter, deriveCompanyInitials } from '../adapters/companyAdapter';
import { COMPANY_TYPES, GST_REGISTRATION_STATUSES, MOCK_FINANCIAL_YEARS } from '../mock/companies';
import { createSeedBranchRecord, MOCK_BRANCHES } from '../mock/branches';
import { buildDefaultCompanyDocumentSettings } from '../mock/documentSettingsData';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { branchService, validateAndNormalizeBranchInput } from './branchService';
import { getBranchOperationalKey } from '../models/branchModel';
import { canPerformAction } from './permissionService';
import { STORAGE_KEYS } from '../storage/storageKeys';
import { storage } from '../utils/storage';
import { validateSafeImageDataUrl } from '../utils/documents/documentValidationUtils';
import {
  isRequired,
  isValidCIN,
  isValidEmail,
  isValidGSTIN,
  isValidGSTStateCode,
  isValidIndianMobile,
  isValidIndianPin,
  isValidPAN,
  isValidWebsiteUrl,
  normalizeCompanyCode,
  normalizeWhitespace,
} from '../utils/validators';

const COMPANY_KEY = STORAGE_KEYS.SELECTED_COMPANY;
const FY_KEY = STORAGE_KEYS.SELECTED_FY;
const BRANCH_KEY = STORAGE_KEYS.SELECTED_BRANCH;
const COMPANY_BRANCH_PREFS_KEY = STORAGE_KEYS.COMPANY_BRANCH_PREFS;

function generateUniqueCompanyId(code = '', shortName = '', existingCompanies = []) {
  const usedIds = new Set(existingCompanies.map((c) => String(c.id || '').toUpperCase()));
  const codeBase = normalizeCompanyCode(code).split('-')[0].replace(/[^A-Z0-9]/g, '');
  const nameBase = normalizeWhitespace(shortName)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const base = (codeBase.length >= 2 ? codeBase : nameBase || 'COMP').slice(0, 8);
  if (!usedIds.has(base)) return base;

  const fullCodeId = normalizeCompanyCode(code).replace(/[^A-Z0-9]/g, '');
  if (fullCodeId && !usedIds.has(fullCodeId)) return fullCodeId;

  let seq = 2;
  while (usedIds.has(`${base}${seq}`)) {
    seq += 1;
  }
  return `${base}${seq}`;
}

export function validateAndNormalizeCompanyInput(
  rawInput = {},
  existingCompanies = [],
  { financialYears = MOCK_FINANCIAL_YEARS } = {}
) {
  const name = normalizeWhitespace(rawInput.name || rawInput.companyName || '');
  const shortName = normalizeWhitespace(rawInput.shortName || '');
  const code = normalizeCompanyCode(rawInput.code || rawInput.companyCode || '');
  const initials = normalizeWhitespace(
    rawInput.initials || deriveCompanyInitials(name, shortName)
  )
    .replace(/\s+/g, '')
    .toUpperCase()
    .slice(0, 6);
  const companyType = normalizeWhitespace(rawInput.companyType || '');
  const contactPerson = normalizeWhitespace(rawInput.contactPerson || '');
  const mobile = String(rawInput.mobile || '').trim();
  const alternateMobile = String(rawInput.alternateMobile || '').trim();
  const email = String(rawInput.email || '').trim();
  const website = String(rawInput.website || '').trim();
  const addressLine1 = normalizeWhitespace(rawInput.addressLine1 || '');
  const addressLine2 = normalizeWhitespace(rawInput.addressLine2 || '');
  const countryId = String(rawInput.countryId || '').trim();
  const countryName = normalizeWhitespace(rawInput.countryName || '');
  const stateId = String(rawInput.stateId || '').trim();
  const stateName = normalizeWhitespace(rawInput.stateName || '');
  const districtId = String(rawInput.districtId || '').trim();
  const districtName = normalizeWhitespace(rawInput.districtName || '');
  const cityId = String(rawInput.cityId || '').trim();
  const cityName = normalizeWhitespace(rawInput.cityName || '');
  const pinCode = String(rawInput.pinCode || '').trim();
  const location =
    normalizeWhitespace(rawInput.location || '') ||
    [cityName, stateName].filter(Boolean).join(', ') ||
    countryName ||
    '';

  const gstRegistrationStatus = GST_REGISTRATION_STATUSES.includes(rawInput.gstRegistrationStatus)
    ? rawInput.gstRegistrationStatus
    : rawInput.isGstRegistered === false
      ? 'Unregistered'
      : 'Registered';
  const isGstRegistered = gstRegistrationStatus !== 'Unregistered';
  const gstin = String(rawInput.gstin || '').trim().toUpperCase();
  const pan = String(rawInput.pan || '').trim().toUpperCase();
  const cin = String(rawInput.cin || '').trim().toUpperCase();
  const stateCode = String(rawInput.stateCode || '').trim();

  const defaultFinancialYearId = String(rawInput.defaultFinancialYearId || '').trim();
  const defaultBranch = String(rawInput.defaultBranch || '').trim();
  const status = rawInput.status === 'Inactive' ? 'Inactive' : 'Active';
  const remarks = normalizeWhitespace(rawInput.remarks || '');

  let logoDataUrl = '';
  if (rawInput.logoDataUrl) {
    logoDataUrl = validateSafeImageDataUrl(rawInput.logoDataUrl);
    if (!logoDataUrl) {
      throw new Error('Company Logo must be a valid PNG, JPEG, or WebP image.');
    }
  }

  if (!isRequired(name)) throw new Error('Company Name is required.');
  if (!isRequired(shortName)) throw new Error('Company Short Name is required.');
  if (!isRequired(code)) throw new Error('Company Code is required.');
  if (!isRequired(companyType) || !COMPANY_TYPES.includes(companyType)) {
    throw new Error('Please select a valid Company Type.');
  }
  if (!isRequired(defaultFinancialYearId)) {
    throw new Error('Default Financial Year is required.');
  }
  if (!financialYears.some((fy) => fy.id === defaultFinancialYearId)) {
    throw new Error('Selected Default Financial Year is invalid.');
  }

  if (existingCompanies.some((c) => normalizeCompanyCode(c.code) === code)) {
    throw new Error(`Company Code "${code}" already exists. Please use a unique code.`);
  }
  const normalizedTargetName = name.toLowerCase();
  if (existingCompanies.some((c) => normalizeWhitespace(c.name).toLowerCase() === normalizedTargetName)) {
    throw new Error(`A company named "${name}" already exists.`);
  }

  if (email && !isValidEmail(email)) {
    throw new Error('Please enter a valid Email Address.');
  }
  const isIndia = !countryId || countryId === 'CTR-IN';
  if (mobile) {
    const looksIndian = isIndia || mobile.startsWith('+91');
    if (looksIndian && !isValidIndianMobile(mobile)) {
      throw new Error('Mobile Number must be a valid 10-digit Indian mobile number.');
    }
  }
  if (alternateMobile) {
    const looksIndian = isIndia || alternateMobile.startsWith('+91');
    if (looksIndian && !isValidIndianMobile(alternateMobile)) {
      throw new Error('Alternate Mobile Number must be a valid 10-digit Indian mobile number.');
    }
  }
  if (website && !isValidWebsiteUrl(website)) {
    throw new Error('Please enter a valid Website URL (e.g., https://www.company.com).');
  }
  if (pinCode && isIndia && !isValidIndianPin(pinCode)) {
    throw new Error('Indian PIN Code must be a valid 6-digit number (cannot start with 0).');
  }

  if (stateCode && !isValidGSTStateCode(stateCode)) {
    throw new Error('State Code must be a valid 2-digit GST state code (e.g., 37, 36).');
  }
  if (isGstRegistered && !gstin) {
    throw new Error('GSTIN is mandatory when the company is marked as GST Registered.');
  }
  if (gstin) {
    if (!isValidGSTIN(gstin)) {
      throw new Error('GSTIN must be a valid 15-character GST Identification Number.');
    }
    if (existingCompanies.some((c) => String(c.gstin || '').trim().toUpperCase() === gstin)) {
      throw new Error(`GSTIN "${gstin}" is already assigned to another company.`);
    }
    const effectiveStateCode = stateCode ? stateCode.padStart(2, '0') : '';
    if (effectiveStateCode && gstin.slice(0, 2) !== effectiveStateCode) {
      throw new Error(
        `GSTIN state prefix (${gstin.slice(0, 2)}) does not match the selected State Code (${effectiveStateCode}).`
      );
    }
    if (pan && gstin.slice(2, 12) !== pan) {
      throw new Error('GSTIN characters 3–12 must match the entered PAN Number.');
    }
  }
  if (pan) {
    if (!isValidPAN(pan)) {
      throw new Error('PAN Number must be a valid 10-character PAN (e.g., AABCK1234F).');
    }
    if (existingCompanies.some((c) => String(c.pan || '').trim().toUpperCase() === pan)) {
      throw new Error(`A company with PAN "${pan}" already exists.`);
    }
  }
  if (cin && !isValidCIN(cin, companyType)) {
    throw new Error(
      companyType === 'LLP'
        ? 'Enter a valid LLPIN (e.g., AAA-1234) or 21-character CIN.'
        : 'CIN must be a valid 21-character Corporate Identity Number.'
    );
  }

  const address = [
    addressLine1,
    addressLine2,
    cityName,
    stateName,
    pinCode ? `PIN ${pinCode}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return {
    code,
    name,
    shortName,
    initials,
    companyType,
    logoDataUrl,
    contactPerson,
    mobile,
    alternateMobile,
    phone: mobile,
    email: email.toLowerCase(),
    website,
    addressLine1,
    addressLine2,
    address,
    countryId,
    countryName,
    stateId,
    stateName,
    districtId,
    districtName,
    cityId,
    cityName,
    pinCode,
    location,
    gstRegistrationStatus,
    isGstRegistered,
    gstin,
    pan: pan || (gstin ? gstin.slice(2, 12) : ''),
    cin,
    stateCode: stateCode ? stateCode.padStart(2, '0') : gstin ? gstin.slice(0, 2) : '',
    defaultFinancialYearId,
    defaultBranch,
    status,
    isActive: status === 'Active',
    remarks,
  };
}

export const companyService = {
  getStoredCompany() {
    return storage.get(COMPANY_KEY, null);
  },

  saveCompany(company) {
    if (company) {
      storage.set(COMPANY_KEY, company);
    } else {
      storage.remove(COMPANY_KEY);
    }
  },

  getStoredFinancialYear() {
    return storage.get(FY_KEY, null);
  },

  saveFinancialYear(fy) {
    if (fy) {
      storage.set(FY_KEY, fy);
    } else {
      storage.remove(FY_KEY);
    }
  },

  getStoredBranch(companyId = '') {
    const targetCompanyId = companyId || this.getStoredCompany()?.id || '';
    if (!targetCompanyId) {
      return storage.get(BRANCH_KEY, '');
    }
    const activeBranches = mockDataService.getBranches(targetCompanyId, { activeOnly: true });
    if (activeBranches.length === 0) {
      return '';
    }
    const prefs = storage.get(COMPANY_BRANCH_PREFS_KEY, {});
    const savedForCompany = prefs && typeof prefs === 'object' ? prefs[targetCompanyId] : '';
    const legacyStored = storage.get(BRANCH_KEY, '');
    const candidate = savedForCompany || (targetCompanyId === this.getStoredCompany()?.id ? legacyStored : '');
    if (candidate) {
      const matched = branchService.resolveBranchByKey(candidate, targetCompanyId);
      if (matched && matched.status === 'Active') {
        return getBranchOperationalKey(matched);
      }
    }
    const defBranch =
      activeBranches.find((b) => b.isDefault) ||
      activeBranches.find((b) => b.isHeadOffice || b.branchType === 'Head Office') ||
      activeBranches[0];
    return defBranch ? getBranchOperationalKey(defBranch) : '';
  },

  saveBranch(branchKey, companyId = '') {
    const cleanKey = branchKey || '';
    storage.set(BRANCH_KEY, cleanKey);
    const targetCompanyId = companyId || this.getStoredCompany()?.id || '';
    if (targetCompanyId) {
      const prefs = storage.get(COMPANY_BRANCH_PREFS_KEY, {});
      const nextPrefs = prefs && typeof prefs === 'object' ? { ...prefs } : {};
      nextPrefs[targetCompanyId] = cleanKey;
      storage.set(COMPANY_BRANCH_PREFS_KEY, nextPrefs);
    }
  },

  clearContext() {
    storage.remove(COMPANY_KEY);
    storage.remove(FY_KEY);
  },

  async getCompanies() {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(mockDataService.getCompanies(), 100),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.companies);
        return Array.isArray(res) ? res.map((c) => companyAdapter.fromCompanyDto(c)) : res;
      },
    });
  },

  async getCompanyById(id) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const match = mockDataService.getCompanies().find((c) => c.id === id) || null;
        return mockDelay(match, 60);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.companyById(id));
        return companyAdapter.fromCompanyDto(res);
      },
    });
  },

  async createCompany(companyData) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Sign in as an authorized administrator to create a company.');
        }
        if (!canPerformAction(activeUser, 'manageCompanies')) {
          throw new Error('Unauthorized: You do not have permission to create a company.');
        }

        let createdCompany = null;
        let createdHeadOffice = null;
        mockDataService.updateDatabase((db) => {
          const existing = Array.isArray(db.companies) ? db.companies : [];
          const existingBranches = Array.isArray(db.branches) ? db.branches : [];
          const normalized = validateAndNormalizeCompanyInput(companyData, existing, {
            financialYears: MOCK_FINANCIAL_YEARS,
          });
          const id = generateUniqueCompanyId(normalized.code, normalized.shortName, existing);
          const nowIso = new Date().toISOString();

          createdCompany = {
            id,
            ...normalized,
            defaultBranch: '',
            createdBy: activeUser.username || 'admin',
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          const shouldCreateHeadOffice = companyData.createInitialHeadOffice !== false;
          const hoInput =
            companyData.initialHeadOffice && typeof companyData.initialHeadOffice === 'object'
              ? companyData.initialHeadOffice
              : null;

          if (shouldCreateHeadOffice && hoInput && (hoInput.name || hoInput.code)) {
            const normalizedHo = validateAndNormalizeBranchInput(
              {
                ...hoInput,
                branchType: 'Head Office',
                isHeadOffice: true,
                isDefault: true,
                status: 'Active',
                countryId: hoInput.countryId || createdCompany.countryId || 'CTR-IN',
                country: hoInput.country || createdCompany.countryName || 'India',
                stateId: hoInput.stateId || createdCompany.stateId || '',
                state: hoInput.state || createdCompany.stateName || '',
                districtId: hoInput.districtId || createdCompany.districtId || '',
                district: hoInput.district || createdCompany.districtName || '',
                cityId: hoInput.cityId || createdCompany.cityId || '',
                city: hoInput.city || createdCompany.cityName || '',
                pinCode: hoInput.pinCode || createdCompany.pinCode || '',
                addressLine1: hoInput.addressLine1 || createdCompany.addressLine1 || '',
                addressLine2: hoInput.addressLine2 || createdCompany.addressLine2 || '',
                gstRegistrationStatus:
                  hoInput.gstRegistrationStatus ||
                  (createdCompany.isGstRegistered ? 'Same as Company' : 'Unregistered'),
                gstin: hoInput.gstin || (createdCompany.isGstRegistered ? createdCompany.gstin : ''),
                pan: hoInput.pan || createdCompany.pan || '',
                stateCode: hoInput.stateCode || createdCompany.stateCode || '',
                contactPerson: hoInput.contactPerson || createdCompany.contactPerson || '',
                mobile: hoInput.mobile || createdCompany.mobile || '',
                email: hoInput.email || createdCompany.email || '',
              },
              createdCompany,
              []
            );
            const hoId = `BR-${id}-${normalizedHo.code.replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'HO'}`;
            createdHeadOffice = {
              id: hoId,
              ...normalizedHo,
              createdBy: activeUser.username || 'admin',
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            createdCompany.defaultBranch = getBranchOperationalKey(createdHeadOffice);
          } else if (shouldCreateHeadOffice && normalized.defaultBranch) {
            const legacyHint = normalized.defaultBranch;
            const legacyPreset = MOCK_BRANCHES.find(
              (b) =>
                b.name.toUpperCase() === legacyHint.toUpperCase() ||
                b.code.toUpperCase() === legacyHint.toUpperCase()
            );
            const seedHo = createSeedBranchRecord({
              companyId: id,
              name: legacyPreset?.name || legacyHint,
              code: legacyPreset?.code || legacyHint.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase(),
              branchType: 'Head Office',
              isHeadOffice: true,
              isDefault: true,
              companyGstin: createdCompany.gstin,
              companyPan: createdCompany.pan,
              companyStateCode: createdCompany.stateCode,
              legacyBranchKey: '',
            });
            createdHeadOffice = {
              ...seedHo,
              legacyBranchKey: '',
              remarks: 'Initial Head Office configured during company setup',
              createdBy: activeUser.username || 'admin',
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            createdCompany.defaultBranch = getBranchOperationalKey(createdHeadOffice);
          }

          const nextBranches = createdHeadOffice
            ? [...existingBranches, createdHeadOffice]
            : existingBranches;

          const defaultDocSettings = buildDefaultCompanyDocumentSettings(createdCompany);
          const existingDocSettings = Array.isArray(db.documentSettings) ? db.documentSettings : [];
          const nextDocSettings = existingDocSettings.some((s) => s.companyId === id)
            ? existingDocSettings
            : [...existingDocSettings, defaultDocSettings];

          return {
            ...db,
            companies: [...existing, createdCompany],
            branches: nextBranches,
            documentSettings: nextDocSettings,
          };
        });

        if (createdHeadOffice && typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('app-branches-changed', { detail: { companyId: createdCompany?.id || '' } })
          );
        }

        return mockDelay(createdCompany, 150);
      },
      httpHandler: async () => {
        const dto = companyAdapter.toCreateCompanyRequest(companyData);
        const res = await apiClient.post(API_ENDPOINTS.context.companies, dto, {
          idempotencyPrefix: 'company-create',
        });
        return companyAdapter.fromCompanyDto(res);
      },
    });
  },

  async getFinancialYears() {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_FINANCIAL_YEARS, 100),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.financialYears);
        return Array.isArray(res) ? res.map((fy) => companyAdapter.fromFinancialYearDto(fy)) : res;
      },
    });
  },

  async getBranches(companyId = '') {
    const targetCompanyId = companyId || this.getStoredCompany()?.id || '';
    return branchService.getActiveBranches(targetCompanyId);
  },

  async selectCompanyAndYear({ companyId, fyId, branchId }) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const companies = mockDataService.getCompanies();
        const company = companies.find((c) => c.id === companyId);
        const fy = MOCK_FINANCIAL_YEARS.find((f) => f.id === fyId);
        if (!company || !fy) {
          throw new Error('Please select both a valid Company and Financial Year.');
        }
        if (company.status === 'Inactive' || company.isActive === false) {
          throw new Error('Inactive companies cannot be selected for business operations.');
        }
        this.saveCompany(company);
        this.saveFinancialYear(fy);
        const activeBranches = mockDataService.getBranches(company.id, { activeOnly: true });
        let nextBranchKey = '';
        if (activeBranches.length > 0) {
          if (branchId) {
            const explicit = branchService.resolveBranchByKey(branchId, company.id);
            if (explicit && explicit.status === 'Active') {
              nextBranchKey = getBranchOperationalKey(explicit);
            }
          }
          if (!nextBranchKey) {
            nextBranchKey = this.getStoredBranch(company.id);
          }
        }
        this.saveBranch(nextBranchKey, company.id);
        return mockDelay({ company, fy, branchKey: nextBranchKey, branches: activeBranches }, 220);
      },
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.context.selectContext,
          companyAdapter.toSelectContextRequest({ companyId, fyId, branchId })
        ),
    });
  },
};
