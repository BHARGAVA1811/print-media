import apiClient, {
  mockDelay,
  withConcurrencyConfig,
  withIdempotencyConfig,
} from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { companyAdapter, deriveCompanyInitials } from '../adapters/companyAdapter';
import { COMPANY_TYPES, GST_REGISTRATION_STATUSES } from '../mock/companies';
import { financialYearService } from './financialYearService';
import { findFinancialYearRecord } from '../models/financialYearModel';
import { createSeedBranchRecord, MOCK_BRANCHES } from '../mock/branches';
import { buildDefaultCompanyDocumentSettings } from '../mock/documentSettingsData';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { branchService, validateAndNormalizeBranchInput } from './branchService';
import { getBranchOperationalKey } from '../models/branchModel';
import { canPerformAction, isUserAuthorizedForCompanyScope } from './permissionService';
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

function emitCompaniesChanged(detail = {}) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-companies-changed', { detail }));
  }
}

export function isUserAuthorizedForCompany(user, companyId) {
  return isUserAuthorizedForCompanyScope(user, companyId);
}

function isCustomizedDocumentSettings(settings = null) {
  if (!settings || typeof settings !== 'object') return false;
  if (settings.updatedBy && settings.updatedBy !== 'system') return true;
  if (settings.branding?.signatureDataUrl) return true;
  const bank = settings.branding?.bankDetails || {};
  if (bank.bankName || bank.accountNumber || bank.ifsc) return true;
  return false;
}

function evaluateCompanyDependenciesFromDb(db, companyId, storedCompanyId = '') {
  const companies = Array.isArray(db.companies) ? db.companies : [];
  const company = companies.find((c) => c.id === companyId) || null;
  const dependencies = [];
  const ambiguousCollections = [];
  const autoCleanupItems = [];

  const pushDep = (key, label, count, category = 'Business Data') => {
    if (count > 0) dependencies.push({ key, label, count, category });
  };

  const directCollections = [
    { key: 'branches', label: 'Branches', category: 'Organization' },
    { key: 'accountGroups', label: 'Account Groups', category: 'Accounts Masters' },
    { key: 'accounts', label: 'Account Masters (Clients / Suppliers / Ledgers)', category: 'Accounts Masters' },
    { key: 'clients', label: 'Customer Accounts', category: 'Accounts Masters' },
    { key: 'accountBranchPermissions', label: 'Account Branch Permissions', category: 'Accounts Masters' },
    { key: 'accountOpeningBalances', label: 'Opening Balances', category: 'Accounting' },
    { key: 'publications', label: 'Publications / Channels', category: 'Billing Masters' },
    { key: 'positions', label: 'Ad Positions', category: 'Billing Masters' },
    { key: 'editions', label: 'Editions', category: 'Billing Masters' },
    { key: 'orderForms', label: 'Print & Electronic Media Orders', category: 'Billing' },
    { key: 'releaseOrders', label: 'Release Orders & Media Diaries', category: 'Billing' },
    { key: 'clientBills', label: 'Client Bills', category: 'Billing' },
    { key: 'publisherBills', label: 'Publisher Bills', category: 'Billing' },
    { key: 'channelBills', label: 'Channel Bills', category: 'Billing' },
    { key: 'cashReceipts', label: 'Recovery / Cash Receipts', category: 'Recovery' },
    { key: 'bankPayments', label: 'Bank Payments', category: 'Accounting' },
    { key: 'collectionFollowUps', label: 'Collection Follow-ups', category: 'Recovery' },
    { key: 'creditAdjustments', label: 'Credit Adjustments', category: 'Recovery' },
    { key: 'vouchers', label: 'Accounting Vouchers', category: 'Accounting' },
    { key: 'journalEntries', label: 'Journal Entries', category: 'Accounting' },
    { key: 'bankDeposits', label: 'Bank Deposits', category: 'Accounting' },
    { key: 'cashPayments', label: 'Cash Payments', category: 'Accounting' },
    { key: 'bankReconciliationRecords', label: 'Bank Reconciliation Records', category: 'Accounting' },
    { key: 'gstinUpdateHistory', label: 'GSTIN Update History', category: 'Accounting' },
    { key: 'financialPeriodLocks', label: 'Financial Period Locks', category: 'Accounting' },
    { key: 'accountingMappings', label: 'Accounting Mappings', category: 'Accounting' },
    { key: 'accountingActivity', label: 'Accounting Activity Logs', category: 'Accounting' },
    { key: 'executives', label: 'Employees / Executives', category: 'Payroll & HR' },
    { key: 'departments', label: 'Departments', category: 'Payroll & HR' },
    { key: 'designations', label: 'Designations', category: 'Payroll & HR' },
    { key: 'workShifts', label: 'Work Shifts', category: 'Payroll & HR' },
    { key: 'attendanceRecords', label: 'Attendance Records', category: 'Payroll & HR' },
    { key: 'holidayCalendar', label: 'Holiday Calendar', category: 'Payroll & HR' },
    { key: 'leavePolicies', label: 'Leave Policies', category: 'Payroll & HR' },
    { key: 'leaveLedger', label: 'Leave Ledger', category: 'Payroll & HR' },
    { key: 'leaveApplications', label: 'Leave Applications', category: 'Payroll & HR' },
    { key: 'optionalHolidayLedger', label: 'Optional Holiday Ledger', category: 'Payroll & HR' },
    { key: 'optionalHolidayApplications', label: 'Optional Holiday Applications', category: 'Payroll & HR' },
    { key: 'salaryStructures', label: 'Salary Structures', category: 'Payroll & HR' },
    { key: 'salaryAssignments', label: 'Salary Assignments', category: 'Payroll & HR' },
    { key: 'payrollBatches', label: 'Payroll Batches', category: 'Payroll & HR' },
    { key: 'payrollActivity', label: 'Payroll Activity Logs', category: 'Payroll & HR' },
  ];

  for (const col of directCollections) {
    const rows = Array.isArray(db[col.key]) ? db[col.key] : [];
    let matchCount = 0;
    let missingOwnerCount = 0;
    for (const rec of rows) {
      if (!rec || typeof rec !== 'object') continue;
      if (!rec.companyId) {
        missingOwnerCount += 1;
      } else if (rec.companyId === companyId) {
        matchCount += 1;
      }
    }
    pushDep(col.key, col.label, matchCount, col.category);
    if (missingOwnerCount > 0) {
      ambiguousCollections.push({
        key: col.key,
        label: col.label,
        unownedCount: missingOwnerCount,
      });
    }
  }

  // Child / relational collections without direct companyId column
  const buildIdMap = (colKey) => {
    const map = new Map();
    for (const rec of Array.isArray(db[colKey]) ? db[colKey] : []) {
      if (rec?.id) map.set(rec.id, rec.companyId || '');
    }
    return map;
  };
  const receiptCompMap = buildIdMap('cashReceipts');
  const clientBillCompMap = buildIdMap('clientBills');
  const bankPayCompMap = buildIdMap('bankPayments');
  const pubBillCompMap = buildIdMap('publisherBills');
  const chBillCompMap = buildIdMap('channelBills');
  const followUpCompMap = buildIdMap('collectionFollowUps');
  const leaveAppCompMap = buildIdMap('leaveApplications');
  const voucherCompMap = buildIdMap('vouchers');
  const orderCompMap = buildIdMap('orderForms');
  const roCompMap = buildIdMap('releaseOrders');

  const checkChildCollection = (key, label, category, resolveOwnerCompanyId) => {
    const rows = Array.isArray(db[key]) ? db[key] : [];
    let matchCount = 0;
    let unknownCount = 0;
    for (const rec of rows) {
      if (!rec || typeof rec !== 'object') continue;
      const ownerId = rec.companyId || resolveOwnerCompanyId(rec);
      if (!ownerId) {
        unknownCount += 1;
      } else if (ownerId === companyId) {
        matchCount += 1;
      }
    }
    pushDep(key, label, matchCount, category);
    if (unknownCount > 0) {
      ambiguousCollections.push({ key, label, unownedCount: unknownCount });
    }
  };

  checkChildCollection(
    'receiptAllocations',
    'Receipt Allocations',
    'Recovery',
    (r) => receiptCompMap.get(r.receiptId) || clientBillCompMap.get(r.clientBillId) || ''
  );
  checkChildCollection(
    'paymentAllocations',
    'Payment Allocations',
    'Accounting',
    (r) =>
      bankPayCompMap.get(r.paymentId) ||
      pubBillCompMap.get(r.supplierBillId) ||
      chBillCompMap.get(r.supplierBillId) ||
      ''
  );
  checkChildCollection(
    'followUpActivities',
    'Follow-up Activities',
    'Recovery',
    (r) => followUpCompMap.get(r.followUpId) || ''
  );
  checkChildCollection(
    'leaveApprovalHistory',
    'Leave Approval History',
    'Payroll & HR',
    (r) => leaveAppCompMap.get(r.applicationId) || ''
  );
  checkChildCollection(
    'voucherRows',
    'Voucher Line Items',
    'Accounting',
    (r) => voucherCompMap.get(r.voucherId) || ''
  );

  // Attachment ownership map derived from orderForms, releaseOrders, publisherBills, channelBills
  const attachmentOwnerMap = new Map();
  const indexAttachments = (rows) => {
    for (const rec of Array.isArray(rows) ? rows : []) {
      const owner = rec?.companyId || '';
      const ids = Array.isArray(rec?.attachmentIds) ? rec.attachmentIds : [];
      for (const attId of ids) {
        if (attId && owner && !attachmentOwnerMap.has(attId)) {
          attachmentOwnerMap.set(attId, owner);
        }
      }
    }
  };
  indexAttachments(db.orderForms);
  indexAttachments(db.releaseOrders);
  indexAttachments(db.publisherBills);
  indexAttachments(db.channelBills);

  checkChildCollection(
    'orderAttachments',
    'Uploaded Order / RO Attachments',
    'Documents & Files',
    (att) =>
      att.companyId ||
      orderCompMap.get(att.orderId) ||
      roCompMap.get(att.releaseOrderId) ||
      attachmentOwnerMap.get(att.id) ||
      ''
  );
  checkChildCollection(
    'supplierAttachments',
    'Uploaded Supplier Bill Attachments',
    'Documents & Files',
    (att) =>
      att.companyId ||
      pubBillCompMap.get(att.supplierBillId) ||
      chBillCompMap.get(att.supplierBillId) ||
      attachmentOwnerMap.get(att.id) ||
      ''
  );

  // Document Settings: block only if customized; untouched default auto-created settings can be cleaned safely
  const docSettingsList = Array.isArray(db.documentSettings) ? db.documentSettings : [];
  const docSettingRow = docSettingsList.find((s) => s && s.companyId === companyId) || null;
  if (docSettingRow) {
    if (isCustomizedDocumentSettings(docSettingRow)) {
      pushDep('documentSettings', 'Customized Document Settings & Branding', 1, 'Documents & Files');
    } else {
      autoCleanupItems.push({
        key: 'documentSettings',
        label: 'Default untouched document settings',
        count: 1,
      });
    }
  }

  // Numbering counters referencing this company ID or company code
  const counterCollections = [
    'orderNumberCounters',
    'roNumberCounters',
    'clientBillNumberCounters',
    'supplierBillNumberCounters',
    'voucherNumberCounters',
    'payrollCounters',
  ];
  let counterRefs = 0;
  const upperId = String(companyId || '').toUpperCase();
  const upperCode = String(company?.code || '').toUpperCase();
  for (const ck of counterCollections) {
    const obj = db[ck];
    if (!obj || typeof obj !== 'object') continue;
    for (const key of Object.keys(obj)) {
      const upperKey = key.toUpperCase();
      if (
        (upperId && (upperKey.startsWith(`${upperId}-`) || upperKey.startsWith(`${upperId}_`) || upperKey.startsWith(`${upperId}:`) || upperKey.includes(`:${upperId}:`))) ||
        (upperCode && upperKey.includes(upperCode))
      ) {
        counterRefs += 1;
      }
    }
  }
  pushDep('numberingCounters', 'Document Numbering Sequences', counterRefs, 'Configuration');

  const totalBlockingRecords = dependencies.reduce((sum, d) => sum + d.count, 0);
  const isCurrentlySelected = Boolean(storedCompanyId && storedCompanyId === companyId);
  const hasAmbiguousOwnership = ambiguousCollections.length > 0;
  const canDelete =
    Boolean(company) && !isCurrentlySelected && totalBlockingRecords === 0 && !hasAmbiguousOwnership;

  let reason = '';
  if (!company) {
    reason = 'Company record not found.';
  } else if (isCurrentlySelected) {
    reason =
      'This company is currently selected as the active operating workspace. Switch or leave the active workspace before deleting or deactivating it.';
  } else if (totalBlockingRecords > 0) {
    reason = `This company has ${totalBlockingRecords} linked record${
      totalBlockingRecords === 1 ? '' : 's'
    } across ${dependencies.length} module collection${
      dependencies.length === 1 ? '' : 's'
    }. Permanent deletion is blocked to preserve data integrity. Deactivate the company instead.`;
  } else if (hasAmbiguousOwnership) {
    reason =
      'Permanent deletion is blocked because some existing records have ambiguous or missing company ownership metadata. Deactivate the company instead.';
  }

  return {
    companyId,
    canDelete,
    isCurrentlySelected,
    hasAmbiguousOwnership,
    ambiguousCollections,
    totalBlockingRecords,
    dependencies,
    autoCleanupItems,
    recommendedAction: canDelete ? 'delete' : 'deactivate',
    reason,
  };
}

function getCompanyCodeChangeImpact(db, companyId, oldCode) {
  const cleanOld = normalizeCompanyCode(oldCode || '');
  if (!cleanOld) return { hasReferences: false, details: [] };
  const details = [];
  const counterCollections = [
    { key: 'orderNumberCounters', label: 'Order numbering counters' },
    { key: 'roNumberCounters', label: 'Release order numbering counters' },
    { key: 'clientBillNumberCounters', label: 'Client bill numbering counters' },
    { key: 'supplierBillNumberCounters', label: 'Supplier bill numbering counters' },
    { key: 'voucherNumberCounters', label: 'Voucher numbering counters' },
    { key: 'payrollCounters', label: 'Payroll numbering counters' },
  ];
  for (const ck of counterCollections) {
    const obj = db[ck.key];
    if (!obj || typeof obj !== 'object') continue;
    const count = Object.keys(obj).filter((k) => k.toUpperCase().includes(cleanOld)).length;
    if (count > 0) details.push(`${ck.label} (${count})`);
  }

  const docCols = [
    { key: 'orderForms', field: 'orderNumber', label: 'Orders' },
    { key: 'releaseOrders', field: 'roNumber', label: 'Release Orders' },
    { key: 'clientBills', field: 'billNumber', label: 'Client Bills' },
    { key: 'publisherBills', field: 'billNumber', label: 'Publisher Bills' },
    { key: 'channelBills', field: 'billNumber', label: 'Channel Bills' },
    { key: 'vouchers', field: 'voucherNumber', label: 'Vouchers' },
  ];
  for (const col of docCols) {
    const rows = Array.isArray(db[col.key]) ? db[col.key] : [];
    const count = rows.filter(
      (r) =>
        r &&
        r.companyId === companyId &&
        String(r[col.field] || '').toUpperCase().includes(cleanOld)
    ).length;
    if (count > 0) details.push(`${col.label} (${count})`);
  }
  return { hasReferences: details.length > 0, details };
}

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
  { financialYears = [], excludeCompanyId = null } = {}
) {
  const peerCompanies = excludeCompanyId
    ? existingCompanies.filter((c) => c.id !== excludeCompanyId)
    : existingCompanies;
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
  if (financialYears.length > 0 && !financialYears.some((fy) => fy.id === defaultFinancialYearId)) {
    throw new Error('Selected Default Financial Year is invalid.');
  }

  if (peerCompanies.some((c) => normalizeCompanyCode(c.code) === code)) {
    throw new Error(`Company Code "${code}" already exists. Please use a unique code.`);
  }
  const normalizedTargetName = name.toLowerCase();
  if (peerCompanies.some((c) => normalizeWhitespace(c.name).toLowerCase() === normalizedTargetName)) {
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
    if (peerCompanies.some((c) => String(c.gstin || '').trim().toUpperCase() === gstin)) {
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
    if (peerCompanies.some((c) => String(c.pan || '').trim().toUpperCase() === pan)) {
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

  async getCompanies(filters = {}, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const user = authService.getStoredSession();
        const all = mockDataService.getCompanies();
        let visible = user ? all.filter((c) => isUserAuthorizedForCompany(user, c.id)) : all;
        const statusFilter = String(filters?.status || '').trim();
        if (statusFilter && statusFilter.toLowerCase() !== 'all') {
          visible = visible.filter(
            (c) => String(c.status || 'Active').toLowerCase() === statusFilter.toLowerCase()
          );
        }
        const search = String(filters?.search || '').trim().toLowerCase();
        if (search) {
          visible = visible.filter(
            (c) =>
              String(c.name || '').toLowerCase().includes(search) ||
              String(c.shortName || '').toLowerCase().includes(search) ||
              String(c.code || '').toLowerCase().includes(search) ||
              String(c.location || '').toLowerCase().includes(search)
          );
        }
        return mockDelay(visible, 100);
      },
      httpHandler: async () => {
        const params = buildQueryParams({
          Search: filters?.search ? String(filters.search).trim() : undefined,
          Status:
            filters?.status && String(filters.status).toLowerCase() !== 'all'
              ? String(filters.status).trim()
              : undefined,
        });
        const res = await apiClient.get(API_ENDPOINTS.context.companies, {
          ...(Object.keys(params).length > 0 ? { params } : {}),
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return Array.isArray(res) ? res.map((c) => companyAdapter.fromCompanyDto(c)) : [];
      },
    });
  },

  async getActiveCompanies(options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const user = authService.getStoredSession();
        const active = mockDataService
          .getCompanies()
          .filter((c) => c.status !== 'Inactive' && c.isActive !== false);
        const visible = user ? active.filter((c) => isUserAuthorizedForCompany(user, c.id)) : active;
        return mockDelay(visible, 80);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.companies, {
          params: { Status: 'Active' },
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        const list = Array.isArray(res) ? res.map((c) => companyAdapter.fromCompanyDto(c)) : [];
        return list.filter((c) => c.status !== 'Inactive' && c.isActive !== false);
      },
    });
  },

  async getCompanyById(id, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const user = authService.getStoredSession();
        if (user && !isUserAuthorizedForCompany(user, id)) {
          throw new Error('Unauthorized: You do not have access to this company.');
        }
        const match = mockDataService.getCompanies().find((c) => c.id === id) || null;
        return mockDelay(match, 60);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.companyById(id), {
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return companyAdapter.fromCompanyDto(res);
      },
    });
  },

  inspectCompanyCodeChange(companyId, oldCode = '') {
    if (!dataProvider.isMock()) {
      return { hasReferences: false, details: [] };
    }
    const db = mockDataService.getDatabase();
    return getCompanyCodeChangeImpact(db, companyId, oldCode);
  },

  async createCompany(companyData) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Sign in as an authorized administrator to create a company.');
        }
        if (
          !canPerformAction(activeUser, 'createCompany') &&
          !canPerformAction(activeUser, 'manageCompanies')
        ) {
          throw new Error('Unauthorized: You do not have permission to create a company.');
        }

        let createdCompany = null;
        let createdHeadOffice = null;
        mockDataService.updateDatabase((db) => {
          const existing = Array.isArray(db.companies) ? db.companies : [];
          const existingBranches = Array.isArray(db.branches) ? db.branches : [];
          const normalized = validateAndNormalizeCompanyInput(companyData, existing, {
            financialYears: financialYearService.getCachedFinancialYears(),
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
        emitCompaniesChanged({ action: 'create', companyId: createdCompany?.id || '' });

        return mockDelay(createdCompany, 150);
      },
      httpHandler: async () => {
        const dto = companyAdapter.toCreateCompanyRequest(companyData);
        const res = await apiClient.post(
          API_ENDPOINTS.context.companies,
          dto,
          withIdempotencyConfig({}, 'company-create')
        );
        const mapped = companyAdapter.fromCompanyDto(res);
        emitCompaniesChanged({ action: 'create', companyId: mapped?.id || '' });
        return mapped;
      },
    });
  },

  async updateCompany(companyId, companyData = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Sign in as an authorized administrator to edit a company.');
        }
        if (
          !canPerformAction(activeUser, 'editCompany') &&
          !canPerformAction(activeUser, 'manageCompanies')
        ) {
          throw new Error('Unauthorized: You do not have permission to edit companies.');
        }
        if (!isUserAuthorizedForCompany(activeUser, companyId)) {
          throw new Error('Unauthorized: You do not have access to edit this company.');
        }

        let updatedCompany = null;
        let codeChangeImpact = { hasReferences: false, details: [] };
        mockDataService.updateDatabase((db) => {
          const deletedSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
          const existing = Array.isArray(db.companies) ? db.companies : [];
          const activeCompanies = existing.filter((c) => c && c.id && !deletedSet.has(c.id));
          const target = activeCompanies.find((c) => c.id === companyId);
          if (!target) {
            throw new Error('Company record not found.');
          }

          const mergedInput = {
            ...target,
            ...companyData,
            id: target.id,
            // Preserve current status via Edit unless explicitly toggling status via activate/deactivate
            status:
              companyData.status === 'Active' || companyData.status === 'Inactive'
                ? companyData.status
                : target.status || (target.isActive === false ? 'Inactive' : 'Active'),
          };

          const normalized = validateAndNormalizeCompanyInput(mergedInput, activeCompanies, {
            financialYears: financialYearService.getCachedFinancialYears(),
            excludeCompanyId: target.id,
          });

          const oldCode = normalizeCompanyCode(target.code || '');
          const nextCode = normalized.code;
          if (oldCode && nextCode && oldCode !== nextCode) {
            codeChangeImpact = getCompanyCodeChangeImpact(db, target.id, oldCode);
          }

          // Guard against setting inactive company via edit while it is currently selected as active workspace
          const storedComp = this.getStoredCompany();
          if (
            storedComp?.id === target.id &&
            normalized.status === 'Inactive' &&
            target.status !== 'Inactive'
          ) {
            throw new Error(
              'This company is currently selected as the active workspace. Use Deactivate Company after leaving the active workspace.'
            );
          }

          // Validate defaultBranch belongs to this company if provided
          const compBranches = (Array.isArray(db.branches) ? db.branches : []).filter(
            (b) => b.companyId === target.id
          );
          let resolvedDefaultBranch = target.defaultBranch || '';
          if (companyData.defaultBranch !== undefined) {
            if (!companyData.defaultBranch) {
              resolvedDefaultBranch = '';
            } else {
              const tokenUpper = String(companyData.defaultBranch).trim().toUpperCase();
              const matchedBranch = compBranches.find(
                (b) =>
                  String(b.id || '').toUpperCase() === tokenUpper ||
                  String(b.legacyBranchKey || '').toUpperCase() === tokenUpper ||
                  String(b.name || '').toUpperCase() === tokenUpper ||
                  String(b.code || '').toUpperCase() === tokenUpper
              );
              if (!matchedBranch) {
                throw new Error('Selected Default Branch does not belong to this company.');
              }
              if (matchedBranch.status === 'Inactive') {
                throw new Error('An Inactive branch cannot be selected as the Default Branch.');
              }
              resolvedDefaultBranch = getBranchOperationalKey(matchedBranch);
            }
          }

          const nowIso = new Date().toISOString();
          updatedCompany = {
            ...target,
            ...normalized,
            id: target.id, // Immutable stable company ID
            defaultBranch: resolvedDefaultBranch,
            createdAt: target.createdAt || '',
            createdBy: target.createdBy || '',
            updatedAt: nowIso,
            updatedBy: activeUser.username || 'admin',
          };

          const nextCompanies = existing.map((c) => (c.id === target.id ? updatedCompany : c));

          // Update untouched default document settings branding to stay consistent without touching historical document snapshots
          const existingDocSettings = Array.isArray(db.documentSettings) ? db.documentSettings : [];
          const nextDocSettings = existingDocSettings.map((ds) => {
            if (ds.companyId !== target.id) return ds;
            if (isCustomizedDocumentSettings(ds)) return ds;
            const refreshed = buildDefaultCompanyDocumentSettings(updatedCompany);
            return {
              ...refreshed,
              templates: ds.templates || refreshed.templates,
              page: ds.page || refreshed.page,
              headerFooter: ds.headerFooter || refreshed.headerFooter,
              terms: ds.terms || refreshed.terms,
            };
          });

          // Ensure default branch flag remains synced when admin picked a different default branch
          const nextBranches =
            companyData.defaultBranch !== undefined && resolvedDefaultBranch
              ? (Array.isArray(db.branches) ? db.branches : []).map((b) => {
                  if (b.companyId !== target.id) return b;
                  const isMatch = getBranchOperationalKey(b) === resolvedDefaultBranch || b.id === resolvedDefaultBranch;
                  if (Boolean(b.isDefault) === isMatch) return b;
                  return { ...b, isDefault: isMatch, updatedAt: nowIso };
                })
              : db.branches;

          return {
            ...db,
            companies: nextCompanies,
            branches: nextBranches,
            documentSettings: nextDocSettings,
          };
        });

        // If the currently selected operating company was edited, sync stored context immediately
        const currentStored = this.getStoredCompany();
        if (currentStored?.id === updatedCompany.id) {
          this.saveCompany(updatedCompany);
        }

        emitCompaniesChanged({
          action: 'update',
          companyId: updatedCompany.id,
          company: updatedCompany,
          codeChangeImpact,
        });
        if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('app-branches-changed', { detail: { companyId: updatedCompany.id } })
          );
        }

        return mockDelay(updatedCompany, 140);
      },
      httpHandler: async () => {
        const dto = companyAdapter.toUpdateCompanyRequest(companyId, companyData);
        const res = await apiClient.put(
          API_ENDPOINTS.context.companyById(companyId),
          dto,
          withConcurrencyConfig({}, companyData.rowVersion)
        );
        const mapped = companyAdapter.fromCompanyDto(res);
        const currentStored = this.getStoredCompany();
        if (currentStored?.id === companyId && mapped) {
          this.saveCompany(mapped);
        }
        emitCompaniesChanged({ action: 'update', companyId, company: mapped });
        return mapped;
      },
    });
  },

  async activateCompany(companyId) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Please sign in as an administrator to activate a company.');
        }
        if (
          !canPerformAction(activeUser, 'activateCompany') &&
          !canPerformAction(activeUser, 'manageCompanies')
        ) {
          throw new Error('Unauthorized: You do not have permission to activate companies.');
        }
        if (!isUserAuthorizedForCompany(activeUser, companyId)) {
          throw new Error('Unauthorized: You do not have access to this company.');
        }

        let updatedCompany = null;
        mockDataService.updateDatabase((db) => {
          const existing = Array.isArray(db.companies) ? db.companies : [];
          const deletedSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
          const target = existing.find((c) => c.id === companyId && !deletedSet.has(c.id));
          if (!target) {
            throw new Error('Company record not found.');
          }
          const nowIso = new Date().toISOString();
          updatedCompany = {
            ...target,
            status: 'Active',
            isActive: true,
            createdAt: target.createdAt || '',
            createdBy: target.createdBy || '',
            updatedAt: nowIso,
            updatedBy: activeUser.username || 'admin',
          };
          // Explicitly do NOT touch branches: inactive branches remain inactive.
          return {
            ...db,
            companies: existing.map((c) => (c.id === companyId ? updatedCompany : c)),
          };
        });

        const currentStored = this.getStoredCompany();
        if (currentStored?.id === updatedCompany.id) {
          this.saveCompany(updatedCompany);
        }

        emitCompaniesChanged({
          action: 'activate',
          companyId: updatedCompany.id,
          company: updatedCompany,
        });
        return mockDelay(updatedCompany, 110);
      },
      httpHandler: async () => {
        const res = await apiClient.patch(
          API_ENDPOINTS.context.companyStatus(companyId),
          companyAdapter.toCompanyStatusRequest('Active')
        );
        const mapped = companyAdapter.fromCompanyDto(res);
        const currentStored = this.getStoredCompany();
        if (currentStored?.id === companyId && mapped) {
          this.saveCompany(mapped);
        }
        emitCompaniesChanged({ action: 'activate', companyId, company: mapped });
        return mapped;
      },
    });
  },

  async deactivateCompany(companyId, { confirmLeaveActiveWorkspace = false } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Please sign in as an administrator to deactivate a company.');
        }
        if (
          !canPerformAction(activeUser, 'deactivateCompany') &&
          !canPerformAction(activeUser, 'manageCompanies')
        ) {
          throw new Error('Unauthorized: You do not have permission to deactivate companies.');
        }
        if (!isUserAuthorizedForCompany(activeUser, companyId)) {
          throw new Error('Unauthorized: You do not have access to this company.');
        }

        const currentStored = this.getStoredCompany();
        const isActiveWorkspace = Boolean(currentStored?.id && currentStored.id === companyId);
        if (isActiveWorkspace && !confirmLeaveActiveWorkspace) {
          throw new Error(
            'This company is currently selected as the active operating workspace. Leave or switch the active workspace before deactivating it.'
          );
        }

        let updatedCompany = null;
        mockDataService.updateDatabase((db) => {
          const existing = Array.isArray(db.companies) ? db.companies : [];
          const deletedSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
          const target = existing.find((c) => c.id === companyId && !deletedSet.has(c.id));
          if (!target) {
            throw new Error('Company record not found.');
          }
          const nowIso = new Date().toISOString();
          updatedCompany = {
            ...target,
            status: 'Inactive',
            isActive: false,
            createdAt: target.createdAt || '',
            createdBy: target.createdBy || '',
            updatedAt: nowIso,
            updatedBy: activeUser.username || 'admin',
          };
          return {
            ...db,
            companies: existing.map((c) => (c.id === companyId ? updatedCompany : c)),
          };
        });

        let workspaceCleared = false;
        if (isActiveWorkspace && confirmLeaveActiveWorkspace) {
          this.clearContext();
          storage.remove(BRANCH_KEY);
          workspaceCleared = true;
        }

        emitCompaniesChanged({
          action: 'deactivate',
          companyId: updatedCompany.id,
          company: updatedCompany,
          workspaceCleared,
        });
        return mockDelay(updatedCompany, 110);
      },
      httpHandler: async () => {
        const res = await apiClient.patch(
          API_ENDPOINTS.context.companyStatus(companyId),
          companyAdapter.toCompanyStatusRequest('Inactive', { confirmLeaveActiveWorkspace })
        );
        const mapped = companyAdapter.fromCompanyDto(res);
        const currentStored = this.getStoredCompany();
        let workspaceCleared = false;
        if (currentStored?.id === companyId) {
          this.clearContext();
          storage.remove(BRANCH_KEY);
          workspaceCleared = true;
        }
        emitCompaniesChanged({ action: 'deactivate', companyId, company: mapped, workspaceCleared });
        return mapped;
      },
    });
  },

  async getCompanyDependencies(companyId, options = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Please sign in to inspect company dependencies.');
        }
        if (!isUserAuthorizedForCompany(activeUser, companyId)) {
          throw new Error('Unauthorized: You do not have access to this company.');
        }
        const db = mockDataService.getDatabase();
        const storedCompanyId = this.getStoredCompany()?.id || '';
        const report = evaluateCompanyDependenciesFromDb(db, companyId, storedCompanyId);
        return mockDelay(report, 80);
      },
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.companyDependencies(companyId), {
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        return companyAdapter.fromCompanyDependenciesDto(res);
      },
    });
  },

  async canDeleteCompany(companyId) {
    const report = await this.getCompanyDependencies(companyId);
    return {
      canDelete: report.canDelete,
      reason: report.reason,
      isCurrentlySelected: report.isCurrentlySelected,
      hasAmbiguousOwnership: report.hasAmbiguousOwnership,
      totalBlockingRecords: report.totalBlockingRecords,
      dependencies: report.dependencies,
      ambiguousCollections: report.ambiguousCollections,
      autoCleanupItems: report.autoCleanupItems,
      recommendedAction: report.recommendedAction,
    };
  },

  async deleteCompany(companyId, { confirmationCode = '' } = {}) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (!activeUser) {
          throw new Error('Unauthorized: Please sign in as an administrator to delete a company.');
        }
        if (
          !canPerformAction(activeUser, 'deleteCompany') &&
          !canPerformAction(activeUser, 'manageCompanies')
        ) {
          throw new Error('Unauthorized: You do not have permission to delete companies.');
        }
        if (!isUserAuthorizedForCompany(activeUser, companyId)) {
          throw new Error('Unauthorized: You do not have access to delete this company.');
        }

        let deletedCompany = null;
        mockDataService.updateDatabase((db) => {
          const existing = Array.isArray(db.companies) ? db.companies : [];
          const deletedIds = Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : [];
          const deletedSet = new Set(deletedIds);
          const target = existing.find((c) => c.id === companyId && !deletedSet.has(c.id));
          if (!target) {
            throw new Error('Company record not found or already deleted.');
          }

          const enteredCode = normalizeCompanyCode(confirmationCode || '');
          const actualCode = normalizeCompanyCode(target.code || '');
          if (!enteredCode || enteredCode !== actualCode) {
            throw new Error(
              `Confirmation failed: Please enter the exact company code "${target.code}" to delete permanently.`
            );
          }

          const storedCompanyId = this.getStoredCompany()?.id || '';
          const depReport = evaluateCompanyDependenciesFromDb(db, target.id, storedCompanyId);
          if (!depReport.canDelete) {
            throw new Error(
              depReport.reason ||
                'Permanent deletion is blocked due to existing dependencies. Deactivate the company instead.'
            );
          }

          deletedCompany = target;
          const nextDeletedIds = deletedSet.has(target.id) ? deletedIds : [...deletedIds, target.id];
          const nextCompanies = existing.filter((c) => c.id !== target.id);
          // Remove only untouched default document settings for the deleted company
          const nextDocSettings = (Array.isArray(db.documentSettings) ? db.documentSettings : []).filter(
            (ds) => !(ds.companyId === target.id && !isCustomizedDocumentSettings(ds))
          );

          return {
            ...db,
            companies: nextCompanies,
            deletedCompanyIds: nextDeletedIds,
            documentSettings: nextDocSettings,
          };
        });

        // Clean obsolete company-specific branch preference safely
        const prefs = storage.get(COMPANY_BRANCH_PREFS_KEY, {});
        if (prefs && typeof prefs === 'object' && companyId in prefs) {
          const nextPrefs = { ...prefs };
          delete nextPrefs[companyId];
          storage.set(COMPANY_BRANCH_PREFS_KEY, nextPrefs);
        }

        emitCompaniesChanged({ action: 'delete', companyId, company: deletedCompany });
        return mockDelay({ deleted: true, company: deletedCompany }, 120);
      },
      httpHandler: async () => {
        const res = await apiClient.delete(API_ENDPOINTS.context.companyById(companyId), {
          params: confirmationCode ? { confirmationCode } : undefined,
        });
        const currentStored = this.getStoredCompany();
        if (currentStored?.id === companyId) {
          this.clearContext();
          storage.remove(BRANCH_KEY);
        }
        const prefs = storage.get(COMPANY_BRANCH_PREFS_KEY, {});
        if (prefs && typeof prefs === 'object' && companyId in prefs) {
          const nextPrefs = { ...prefs };
          delete nextPrefs[companyId];
          storage.set(COMPANY_BRANCH_PREFS_KEY, nextPrefs);
        }
        emitCompaniesChanged({ action: 'delete', companyId });
        return res;
      },
    });
  },

  async getFinancialYears(options = {}) {
    return financialYearService.getFinancialYears(options);
  },

  async getBranches(companyId = '') {
    const targetCompanyId = companyId || this.getStoredCompany()?.id || '';
    return branchService.getActiveBranches(targetCompanyId);
  },

  async selectCompanyAndYear({ companyId, fyId, branchId }) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const activeUser = authService.getStoredSession();
        if (activeUser && !isUserAuthorizedForCompany(activeUser, companyId)) {
          throw new Error('Unauthorized: You do not have access to this company.');
        }
        const companies = mockDataService.getCompanies();
        const company = companies.find((c) => c.id === companyId);
        const fy = findFinancialYearRecord(fyId, financialYearService.getCachedFinancialYears());
        if (!company || !fy) {
          throw new Error('Please select both a valid Company and Financial Year.');
        }
        if (company.status === 'Inactive' || company.isActive === false) {
          throw new Error('Inactive companies cannot be selected for business operations.');
        }
        const allActiveBranches = mockDataService.getBranches(company.id, { activeOnly: true });
        const activeBranches = activeUser
          ? authService.filterBranchesForUser(activeUser, company.id, allActiveBranches)
          : allActiveBranches;
        let nextBranchKey = '';
        if (activeBranches.length > 0) {
          if (branchId) {
            const explicit = branchService.resolveBranchByKey(branchId, company.id);
            const isAllowed =
              explicit &&
              explicit.status === 'Active' &&
              activeBranches.some((b) => b.id === explicit.id);
            if (!isAllowed) {
              throw new Error('Unauthorized: You do not have access to the selected branch.');
            }
            nextBranchKey = getBranchOperationalKey(explicit);
          }
          if (!nextBranchKey) {
            const stored = this.getStoredBranch(company.id);
            const storedMatch = activeBranches.find(
              (b) =>
                getBranchOperationalKey(b) === stored ||
                b.id === stored ||
                b.name === stored ||
                b.legacyBranchKey === stored
            );
            const userDef =
              activeUser?.defaultCompanyId === company.id
                ? activeUser?.defaultBranchId || activeUser?.defaultBranch || ''
                : '';
            const userDefMatch = userDef
              ? activeBranches.find(
                  (b) =>
                    b.id === userDef ||
                    b.legacyBranchKey === userDef ||
                    getBranchOperationalKey(b) === userDef
                )
              : null;
            const picked =
              storedMatch ||
              userDefMatch ||
              activeBranches.find((b) => b.isDefault) ||
              activeBranches[0];
            nextBranchKey = picked ? getBranchOperationalKey(picked) : '';
          }
        }
        this.saveCompany(company);
        this.saveFinancialYear(fy);
        this.saveBranch(nextBranchKey, company.id);
        return mockDelay({ company, fy, branchKey: nextBranchKey, branches: activeBranches }, 220);
      },
      httpHandler: async () => {
        const res = await apiClient.post(
          API_ENDPOINTS.context.selectContext,
          companyAdapter.toSelectContextRequest({ companyId, fyId, branchId })
        );
        return {
          ...res,
          company: res?.company ? companyAdapter.fromCompanyDto(res.company) : null,
          fy: res?.fy ? companyAdapter.fromFinancialYearDto(res.fy) : null,
        };
      },
    });
  },
};
