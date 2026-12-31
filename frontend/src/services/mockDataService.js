import { storage } from '../utils/storage';
import {
  SEED_BANK_PAYMENTS,
  SEED_CASH_RECEIPTS,
  SEED_CHANNELS,
  SEED_CHANNEL_BILLS,
  SEED_CLIENT_BILLS,
  SEED_CLIENTS,
  SEED_MEDIA_COMPANIES,
  SEED_PAYMENT_ALLOCATIONS,
  SEED_PUBLICATIONS,
  SEED_PUBLISHERS,
  SEED_PUBLISHER_BILLS,
  SEED_RECEIPT_ALLOCATIONS,
  SEED_RELEASE_ORDERS,
} from '../mock/agencyData';
import {
  SEED_ACCOUNTS,
  SEED_ACCOUNT_BRANCH_PERMISSIONS,
  SEED_ACCOUNT_GROUPS,
  SEED_ACCOUNT_OPENING_BALANCES,
  SEED_AREAS,
  SEED_CITIES,
  SEED_COUNTRIES,
  SEED_DISTRICTS,
  SEED_EDITIONS,
  SEED_LANGUAGES,
  SEED_POSITIONS,
  SEED_PUBLICATIONS_UNIFIED,
  SEED_STATES,
} from '../mock/mastersData';
import { SEED_EXECUTIVES } from '../mock/executives';
import { SEED_ORDER_ATTACHMENTS, SEED_ORDER_FORMS_V2 } from '../mock/ordersData';
import { SEED_DOCUMENT_SETTINGS } from '../mock/documentSettingsData';
import { SEED_DRAFT_RELEASE_ORDERS, upgradeLegacyReleaseOrder } from '../mock/releaseOrdersData';
import { SEED_DRAFT_CLIENT_BILLS, upgradeLegacyClientBill } from '../mock/clientBillsData';
import { SEED_DRAFT_SUPPLIER_BILLS, upgradeLegacySupplierBill } from '../mock/supplierBillsData';
import {
  SEED_COLLECTION_FOLLOWUPS,
  SEED_CREDIT_ADJUSTMENTS,
  SEED_FOLLOWUP_ACTIVITIES,
} from '../mock/recoveryData';
import {
  SEED_ADDITIONAL_EMPLOYEES,
  SEED_ATTENDANCE_RECORDS,
  SEED_DEPARTMENTS,
  SEED_DESIGNATIONS,
  SEED_HOLIDAY_CALENDAR,
  SEED_LEAVE_APPLICATIONS,
  SEED_LEAVE_APPROVAL_HISTORY,
  SEED_LEAVE_LEDGER,
  SEED_LEAVE_POLICIES,
  SEED_OPTIONAL_HOLIDAY_APPLICATIONS,
  SEED_OPTIONAL_HOLIDAY_LEDGER,
  SEED_PAYROLL_ACTIVITY,
  SEED_PAYROLL_BATCHES,
  SEED_PAYROLL_CONFIG,
  SEED_SALARY_ASSIGNMENTS,
  SEED_SALARY_STRUCTURES,
  SEED_WORK_SHIFTS,
  upgradeExecutiveToEmployee,
} from '../mock/payrollData';
import {
  SEED_ACCOUNTING_CONFIG,
  SEED_ACCOUNTING_MAPPINGS,
  SEED_BANK_RECONCILIATION_RECORDS,
  SEED_EXTRA_ACCOUNTS,
  SEED_EXTRA_OPENING_BALANCES,
  buildInitialVouchersAndJournal,
} from '../mock/accountsData';
import { MOCK_COMPANIES } from '../mock/companies';
import { buildInitialCompanyBranches, createSeedBranchRecord } from '../mock/branches';
import { SEED_ROLES, SEED_USERS } from '../mock/users';

const STORE_KEY = 'agency_mock_db_v1';

const LINKED_RO_ORDER_MAP = {
  'RO-209': 'OF-01',
  'RO-210': 'OF-02',
};

function withOrderLinks(releaseOrders = []) {
  return releaseOrders.map((ro) => {
    const withOrder =
      LINKED_RO_ORDER_MAP[ro.id] && !ro.orderFormId && !ro.sourceOrderId
        ? { ...ro, orderFormId: LINKED_RO_ORDER_MAP[ro.id], sourceOrderId: LINKED_RO_ORDER_MAP[ro.id] }
        : ro;
    return upgradeLegacyReleaseOrder(withOrder);
  });
}

const INITIAL_DB = {
  // Operating companies (seeded once from MOCK_COMPANIES, persisted dynamically)
  companies: MOCK_COMPANIES.map((c) => ({ ...c })),

  // Deletion tombstones so intentionally deleted seed companies never reappear after refresh/migration
  deletedCompanyIds: [],

  // Company-scoped branches (seeded via controlled migration from verified company records)
  branches: buildInitialCompanyBranches(),

  // Phase 3 transactional & reference collections
  clients: SEED_CLIENTS,
  publishers: SEED_PUBLISHERS,
  mediaCompanies: SEED_MEDIA_COMPANIES,
  channels: SEED_CHANNELS,
  orderForms: SEED_ORDER_FORMS_V2,
  releaseOrders: withOrderLinks(SEED_RELEASE_ORDERS),
  clientBills: SEED_CLIENT_BILLS,
  publisherBills: SEED_PUBLISHER_BILLS,
  channelBills: SEED_CHANNEL_BILLS,
  cashReceipts: SEED_CASH_RECEIPTS,
  receiptAllocations: SEED_RECEIPT_ALLOCATIONS,
  bankPayments: SEED_BANK_PAYMENTS,
  paymentAllocations: SEED_PAYMENT_ALLOCATIONS,

  // Phase 4 unified master collections
  countries: SEED_COUNTRIES,
  states: SEED_STATES,
  districts: SEED_DISTRICTS,
  cities: SEED_CITIES,
  areas: SEED_AREAS,
  languages: SEED_LANGUAGES,
  accountGroups: SEED_ACCOUNT_GROUPS,
  accounts: SEED_ACCOUNTS,
  accountBranchPermissions: SEED_ACCOUNT_BRANCH_PERMISSIONS,
  accountOpeningBalances: SEED_ACCOUNT_OPENING_BALANCES,
  publications: SEED_PUBLICATIONS_UNIFIED,
  positions: SEED_POSITIONS,
  editions: SEED_EDITIONS,

  // Phase 5 & 6 order management collections
  executives: SEED_EXECUTIVES,
  orderAttachments: SEED_ORDER_ATTACHMENTS,
  supplierAttachments: [],
  orderNumberCounters: {},
  roNumberCounters: {},
  clientBillNumberCounters: {},
  supplierBillNumberCounters: {},

  // Phase 9 Recovery & Collection Follow-up collections
  collectionFollowUps: SEED_COLLECTION_FOLLOWUPS,
  followUpActivities: SEED_FOLLOWUP_ACTIVITIES,
  creditAdjustments: SEED_CREDIT_ADJUSTMENTS,

  // Phase 10 Payroll, Attendance, Leave, Holidays & Optional Salary Demonstration collections
  payrollConfig: SEED_PAYROLL_CONFIG,
  departments: SEED_DEPARTMENTS,
  designations: SEED_DESIGNATIONS,
  workShifts: SEED_WORK_SHIFTS,
  attendanceRecords: SEED_ATTENDANCE_RECORDS,
  holidayCalendar: SEED_HOLIDAY_CALENDAR,
  leavePolicies: SEED_LEAVE_POLICIES,
  leaveLedger: SEED_LEAVE_LEDGER,
  leaveApplications: SEED_LEAVE_APPLICATIONS,
  leaveApprovalHistory: SEED_LEAVE_APPROVAL_HISTORY,
  optionalHolidayLedger: SEED_OPTIONAL_HOLIDAY_LEDGER,
  optionalHolidayApplications: SEED_OPTIONAL_HOLIDAY_APPLICATIONS,
  salaryStructures: SEED_SALARY_STRUCTURES,
  salaryAssignments: SEED_SALARY_ASSIGNMENTS,
  payrollBatches: SEED_PAYROLL_BATCHES,
  payrollActivity: SEED_PAYROLL_ACTIVITY,
  payrollCounters: {},

  // Phase 11 Double-Entry Accounts, Vouchers & GST Registers collections
  accountingConfig: SEED_ACCOUNTING_CONFIG,
  accountingMappings: SEED_ACCOUNTING_MAPPINGS,
  vouchers: [],
  voucherRows: [],
  journalEntries: [],
  bankDeposits: [],
  cashPayments: [],
  voucherNumberCounters: {},
  gstinUpdateHistory: [],
  financialPeriodLocks: [],
  accountingActivity: [],
  bankReconciliationRecords: SEED_BANK_RECONCILIATION_RECORDS,

  // Phase 12 Document Settings & Branding Preferences (non-destructive per company)
  documentSettings: SEED_DOCUMENT_SETTINGS,

  // Phase 16 Dynamic Admin, User Management, RBAC & Audit Logs (seeded once, never re-seeded after edit/delete)
  userSeedInitialized: true,
  roles: SEED_ROLES.map((r) => ({ ...r, permissions: [...r.permissions] })),
  users: SEED_USERS.map((u) => ({ ...u })),
  deletedUserIds: [],
  userAuditLogs: [],
};

function discoverMissingUsedBranches(db) {
  const existingBranches = Array.isArray(db.branches) ? [...db.branches] : [];
  const companyMap = Object.fromEntries((db.companies || []).map((c) => [c.id, c]));
  const hasBranchMatch = (compId, branchToken) => {
    const token = String(branchToken || '').trim().toUpperCase();
    if (!compId || !token || token === 'ALL') return true;
    return existingBranches.some(
      (b) =>
        b.companyId === compId &&
        (String(b.id || '').toUpperCase() === token ||
          String(b.legacyBranchKey || '').toUpperCase() === token ||
          String(b.name || '').toUpperCase() === token)
    );
  };

  const collectionsToScan = [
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

  let added = false;
  const ensureBranch = (compId, branchToken, isDefaultHint = false) => {
    if (!compId || !branchToken || hasBranchMatch(compId, branchToken)) return;
    const comp = companyMap[compId] || {};
    const compHasAny = existingBranches.some((b) => b.companyId === compId);
    const created = createSeedBranchRecord({
      companyId: compId,
      name: branchToken,
      branchType: !compHasAny && isDefaultHint ? 'Head Office' : 'Branch Office',
      isHeadOffice: !compHasAny && isDefaultHint,
      isDefault: !compHasAny && isDefaultHint,
      companyGstin: comp.gstin || '',
      companyPan: comp.pan || '',
      companyStateCode: comp.stateCode || '',
      legacyBranchKey: branchToken,
    });
    existingBranches.push(created);
    added = true;
  };

  for (const comp of db.companies || []) {
    if (comp.defaultBranch) {
      ensureBranch(comp.id, comp.defaultBranch, true);
    }
  }
  for (const col of collectionsToScan) {
    for (const rec of db[col] || []) {
      if (rec?.companyId && rec?.branchId && rec.branchId !== 'ALL') {
        ensureBranch(rec.companyId, rec.branchId, false);
      }
    }
  }

  return added ? existingBranches : null;
}

function migrateDbNonDestructively(existing) {
  let mutated = false;
  const hadBranches = Array.isArray(existing?.branches);
  const db = { ...existing };

  for (const [key, fallback] of Object.entries(INITIAL_DB)) {
    if (Array.isArray(fallback)) {
      if (!Array.isArray(db[key])) {
        db[key] = fallback;
        mutated = true;
      }
    } else if (!db[key] || typeof db[key] !== 'object' || Array.isArray(db[key])) {
      db[key] = fallback;
      mutated = true;
    }
  }

  if (!hadBranches) {
    const discovered = discoverMissingUsedBranches(db);
    if (discovered) {
      db.branches = discovered;
      mutated = true;
    }
  }

  // Migrate legacy Phase 3 publications array if it doesn't carry Phase 4 fields (code/companyId)
  if (
    Array.isArray(db.publications) &&
    db.publications.length > 0 &&
    !db.publications[0].companyId
  ) {
    const legacyPubs = db.publications.filter(
      (p) => !SEED_PUBLICATIONS_UNIFIED.some((s) => s.id === p.id)
    );
    db.publications = [...SEED_PUBLICATIONS_UNIFIED, ...legacyPubs];
    mutated = true;
  }

  // Non-destructive Phase 5 migration: upgrade legacy Phase 3 OF-01/OF-02 stubs while keeping user records
  const hasRichSeed =
    Array.isArray(db.orderForms) &&
    db.orderForms.some((o) => Array.isArray(o.entries) && o.orderDate);
  if (!hasRichSeed) {
    const customOrders = (db.orderForms || []).filter(
      (o) => !SEED_ORDER_FORMS_V2.some((s) => s.id === o.id)
    );
    db.orderForms = [...SEED_ORDER_FORMS_V2, ...customOrders];
    mutated = true;
  }

  // Ensure existing seeded RO links and Phase 6 multi-entry schema upgrade
  if (Array.isArray(db.releaseOrders)) {
    const needsRoUpgrade = db.releaseOrders.some((ro) => !Array.isArray(ro.entries) || !ro.lifecycleStatus);
    if (needsRoUpgrade) {
      const upgraded = withOrderLinks(db.releaseOrders);
      const missingDrafts = SEED_DRAFT_RELEASE_ORDERS.filter(
        (d) => !upgraded.some((r) => r.id === d.id)
      );
      db.releaseOrders = [...upgraded, ...missingDrafts];
      mutated = true;
    }
  }

  // Non-destructive Phase 7 migration: enrich legacy Client Bills with GST/line-item snapshots & link RO entries
  if (Array.isArray(db.clientBills)) {
    const needsCbUpgrade = db.clientBills.some((b) => !b.lifecycleStatus || !Array.isArray(b.entries) || !b.taxBreakdown);
    if (needsCbUpgrade) {
      const upgradedBills = db.clientBills.map((b) => upgradeLegacyClientBill(b, db));
      const missingCbDrafts = SEED_DRAFT_CLIENT_BILLS.filter(
        (d) => !upgradedBills.some((b) => b.id === d.id)
      );
      db.clientBills = [...upgradedBills, ...missingCbDrafts];

      // Sync Issued Client Bill IDs back to matching Release Order entries non-destructively
      const entryToBill = new Map();
      for (const bill of db.clientBills) {
        if ((bill.lifecycleStatus || 'Issued') !== 'Issued') continue;
        for (const e of bill.entries || []) {
          if (e.releaseOrderEntryId) entryToBill.set(e.releaseOrderEntryId, bill.id);
        }
      }
      if (entryToBill.size > 0 && Array.isArray(db.releaseOrders)) {
        db.releaseOrders = db.releaseOrders.map((ro) => ({
          ...ro,
          entries: (ro.entries || []).map((entry) => {
            const linkedBillId = entryToBill.get(entry.id);
            if (!linkedBillId) return entry;
            return {
              ...entry,
              billingStatus: 'Billed to Client',
              clientBillId: linkedBillId,
            };
          }),
        }));
      }
      mutated = true;
    }
  }

  // Non-destructive Phase 8 migration: enrich legacy Publisher & Channel Bills + link supplierBillId to RO entries
  const needsPbUpgrade =
    Array.isArray(db.publisherBills) &&
    db.publisherBills.some((b) => !b.lifecycleStatus || !Array.isArray(b.entries) || !b.taxBreakdown);
  const needsChUpgrade =
    Array.isArray(db.channelBills) &&
    db.channelBills.some((b) => !b.lifecycleStatus || !Array.isArray(b.entries) || !b.taxBreakdown);

  if (needsPbUpgrade || needsChUpgrade) {
    if (Array.isArray(db.publisherBills)) {
      const upgradedPub = db.publisherBills.map((b, idx) => upgradeLegacySupplierBill(b, db, idx));
      const missingPubDrafts = SEED_DRAFT_SUPPLIER_BILLS.print.filter(
        (d) => !upgradedPub.some((b) => b.id === d.id)
      );
      db.publisherBills = [...upgradedPub, ...missingPubDrafts];
    }
    if (Array.isArray(db.channelBills)) {
      const upgradedCh = db.channelBills.map((b, idx) => upgradeLegacySupplierBill(b, db, idx));
      const missingChDrafts = SEED_DRAFT_SUPPLIER_BILLS.electronic.filter(
        (d) => !upgradedCh.some((b) => b.id === d.id)
      );
      db.channelBills = [...upgradedCh, ...missingChDrafts];
    }

    const entryToSupBill = new Map();
    for (const bill of [...(db.publisherBills || []), ...(db.channelBills || [])]) {
      if ((bill.lifecycleStatus || 'Recorded') !== 'Recorded') continue;
      for (const e of bill.entries || []) {
        if (e.releaseOrderEntryId) entryToSupBill.set(e.releaseOrderEntryId, bill.id);
      }
    }
    if (entryToSupBill.size > 0 && Array.isArray(db.releaseOrders)) {
      db.releaseOrders = db.releaseOrders.map((ro) => ({
        ...ro,
        entries: (ro.entries || []).map((entry) => {
          const linkedSupId = entryToSupBill.get(entry.id);
          if (!linkedSupId) return entry;
          return {
            ...entry,
            publisherBillingStatus: 'Billed',
            publisherBillId: linkedSupId,
          };
        }),
      }));
    }
    mutated = true;
  }

  // Non-destructive Phase 10 migration: upgrade shared executives -> enriched Employees without overwriting custom rows
  if (Array.isArray(db.executives)) {
    const needsEmpUpgrade = db.executives.some((ex) => !ex.departmentId || !ex.joiningDate);
    if (needsEmpUpgrade) {
      const upgradedExecs = db.executives.map(upgradeExecutiveToEmployee);
      const missingAddl = SEED_ADDITIONAL_EMPLOYEES.filter(
        (add) => !upgradedExecs.some((ex) => ex.id === add.id)
      );
      db.executives = [...upgradedExecs, ...missingAddl];
      mutated = true;
    }
  }

  // Non-destructive Phase 11 migration: ensure Cash/Income/Expense/Tax accounts + canonical Vouchers/Journal
  const missingExtraAcc = SEED_EXTRA_ACCOUNTS.filter(
    (extra) => !(db.accounts || []).some((a) => a.id === extra.id)
  );
  if (missingExtraAcc.length > 0) {
    db.accounts = [...(db.accounts || []), ...missingExtraAcc];
    mutated = true;
  }

  const missingExtraOb = SEED_EXTRA_OPENING_BALANCES.filter(
    (ob) => !(db.accountOpeningBalances || []).some((x) => x.id === ob.id)
  );
  if (missingExtraOb.length > 0) {
    db.accountOpeningBalances = [...(db.accountOpeningBalances || []), ...missingExtraOb];
    mutated = true;
  }

  const missingMappings = SEED_ACCOUNTING_MAPPINGS.filter(
    (m) => !(db.accountingMappings || []).some((x) => x.id === m.id)
  );
  if (missingMappings.length > 0) {
    db.accountingMappings = [...(db.accountingMappings || []), ...missingMappings];
    mutated = true;
  }

  if (!Array.isArray(db.vouchers) || db.vouchers.length === 0) {
    const built = buildInitialVouchersAndJournal(db);
    db.vouchers = built.vouchers;
    db.voucherRows = built.voucherRows;
    db.journalEntries = built.journalEntries;
    db.bankDeposits = built.bankDeposits;
    db.cashPayments = built.cashPayments;
    db.accountingActivity = built.accountingActivity;
    mutated = true;
  }

  if (!Array.isArray(db.documentSettings) || db.documentSettings.length === 0) {
    const deletedSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
    db.documentSettings = SEED_DOCUMENT_SETTINGS.filter((s) => !deletedSet.has(s.companyId));
    mutated = true;
  } else {
    const deletedSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
    const missingDocSets = SEED_DOCUMENT_SETTINGS.filter(
      (s) => !deletedSet.has(s.companyId) && !db.documentSettings.some((x) => x.companyId === s.companyId)
    );
    if (missingDocSets.length > 0) {
      db.documentSettings = [...db.documentSettings, ...missingDocSets];
      mutated = true;
    }
  }

  // Non-destructive Phase 16 migration: seed roles & initial demo users ONLY ONCE
  if (!existing?.userSeedInitialized) {
    if (!Array.isArray(db.roles) || db.roles.length === 0) {
      db.roles = SEED_ROLES.map((r) => ({ ...r, permissions: [...r.permissions] }));
    }
    if (!Array.isArray(db.users) || db.users.length === 0) {
      db.users = SEED_USERS.map((u) => ({ ...u }));
    }
    if (!Array.isArray(db.deletedUserIds)) {
      db.deletedUserIds = [];
    }
    if (!Array.isArray(db.userAuditLogs)) {
      db.userAuditLogs = [];
    }
    db.userSeedInitialized = true;
    mutated = true;
  } else {
    if (!Array.isArray(db.roles)) {
      db.roles = SEED_ROLES.map((r) => ({ ...r, permissions: [...r.permissions] }));
      mutated = true;
    }
    if (!Array.isArray(db.deletedUserIds)) {
      db.deletedUserIds = [];
      mutated = true;
    }
    if (!Array.isArray(db.userAuditLogs)) {
      db.userAuditLogs = [];
      mutated = true;
    }
  }

  if (mutated) {
    storage.set(STORE_KEY, db);
  }
  return db;
}

function ensureSeeded() {
  const existing = storage.get(STORE_KEY, null);
  if (existing && typeof existing === 'object' && Array.isArray(existing.releaseOrders)) {
    return migrateDbNonDestructively(existing);
  }
  const seeded = migrateDbNonDestructively({ ...INITIAL_DB });
  return { ...seeded, legacySeedPublications: SEED_PUBLICATIONS };
}

export const mockDataService = {
  getDatabase() {
    return ensureSeeded();
  },

  getCompanies() {
    const db = ensureSeeded();
    const deletedSet = new Set(Array.isArray(db.deletedCompanyIds) ? db.deletedCompanyIds : []);
    const list = Array.isArray(db.companies) ? db.companies : MOCK_COMPANIES;
    return list
      .filter((c) => c && c.id && !deletedSet.has(c.id))
      .map((c) => ({
        ...c,
        status: c.status || (c.isActive === false ? 'Inactive' : 'Active'),
        isActive: c.status ? c.status !== 'Inactive' : c.isActive !== false,
      }));
  },

  getBranches(companyId = '', { activeOnly = false } = {}) {
    const db = ensureSeeded();
    const list = Array.isArray(db.branches) ? db.branches : [];
    return list
      .filter((b) => !companyId || b.companyId === companyId)
      .map((b) => ({
        ...b,
        status: b.status || (b.isActive === false ? 'Inactive' : 'Active'),
        isActive: b.status ? b.status !== 'Inactive' : b.isActive !== false,
      }))
      .filter((b) => !activeOnly || b.status === 'Active');
  },

  resolveBranchAliases(branchId, companyId = '') {
    if (!branchId || branchId === 'ALL') return null;
    const branches = this.getBranches(companyId);
    const upper = String(branchId).trim().toUpperCase();
    const match = branches.find(
      (b) =>
        String(b.id || '').toUpperCase() === upper ||
        String(b.legacyBranchKey || '').toUpperCase() === upper ||
        String(b.name || '').toUpperCase() === upper ||
        String(b.code || '').toUpperCase() === upper
    );
    if (!match) return new Set([branchId]);
    return new Set(
      [branchId, match.id, match.legacyBranchKey, match.name].filter(Boolean)
    );
  },

  saveCollection(collectionName, items) {
    const db = ensureSeeded();
    const updated = { ...db, [collectionName]: items };
    storage.set(STORE_KEY, updated, { throwOnQuota: true });
    return items;
  },

  updateDatabase(updaterFn) {
    const db = ensureSeeded();
    const updated = updaterFn(db);
    storage.set(STORE_KEY, updated, { throwOnQuota: true });
    return updated;
  },

  resetDatabase() {
    storage.set(STORE_KEY, INITIAL_DB);
    return INITIAL_DB;
  },

  filterByScope(records = [], { companyId, branchId, financialYearId } = {}) {
    const branchAliases =
      branchId && branchId !== 'ALL' ? this.resolveBranchAliases(branchId, companyId) : null;
    return records.filter((rec) => {
      if (companyId && rec.companyId && rec.companyId !== companyId) return false;
      if (branchAliases && rec.branchId && !branchAliases.has(rec.branchId)) {
        return false;
      }
      if (financialYearId && rec.financialYearId && rec.financialYearId !== financialYearId) {
        return false;
      }
      return true;
    });
  },

  getClientMap() {
    const db = ensureSeeded();
    const map = {};
    for (const c of db.clients || []) map[c.id] = c;
    for (const acc of db.accounts || []) {
      if (acc.accountCategory === 'Client') {
        map[acc.id] = { ...map[acc.id], ...acc };
      }
    }
    return map;
  },

  getSupplierMap() {
    const db = ensureSeeded();
    const map = {};
    for (const s of [...(db.publishers || []), ...(db.mediaCompanies || [])]) {
      map[s.id] = s;
    }
    for (const acc of db.accounts || []) {
      if (acc.accountCategory === 'Publisher' || acc.accountCategory === 'Media Company') {
        map[acc.id] = { ...map[acc.id], ...acc };
      }
    }
    return map;
  },
};
