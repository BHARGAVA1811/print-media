import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import { branchService } from './branchService';
import { getBranchOperationalKey } from '../models/branchModel';
import {
  isNonNegativeNumber,
  isValidEmail,
  isValidGSTIN,
  isValidIndianPin,
  isValidPAN,
} from '../utils/validators';

const COLLECTION = 'accounts';

export const ACCOUNT_CATEGORIES = [
  'Client',
  'Publisher',
  'Media Company',
  'Bank',
  'Cash',
  'Income',
  'Expense',
  'Tax',
  'Other',
];

export const TAX_TYPES = ['GST', 'IGST', 'Composite', 'Exempt', 'Unregistered'];

export const accountService = {
  async getAll({
    companyId,
    accountGroupId = '',
    accountCategory = '',
    branchId = '',
    mediaType = '',
    status = 'all',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/masters/accounts', {
        params: { companyId, accountGroupId, accountCategory, branchId, mediaType, status },
      });
    }

    const db = mockDataService.getDatabase();
    const groups = Object.fromEntries((db.accountGroups || []).map((g) => [g.id, g]));
    const permissions = db.accountBranchPermissions || [];

    const enriched = (db[COLLECTION] || [])
      .filter((acc) => !companyId || acc.companyId === companyId)
      .filter((acc) => !accountGroupId || acc.accountGroupId === accountGroupId)
      .filter((acc) => !accountCategory || acc.accountCategory === accountCategory)
      .filter((acc) => !mediaType || acc.mediaType === mediaType)
      .filter((acc) => status === 'all' || acc.status === status)
      .filter((acc) => {
        if (!branchId) return true;
        if (acc.permissionMode === 'All') return true;
        return permissions.some(
          (p) =>
            p.companyId === acc.companyId &&
            p.accountId === acc.id &&
            branchService.matchesBranchScope(p.branchId, branchId, acc.companyId)
        );
      })
      .map((acc) => {
        const limitedBranches = permissions
          .filter((p) => p.companyId === acc.companyId && p.accountId === acc.id)
          .map((p) => p.branchId);
        const companyBranches = branchService.getBranchesSync(acc.companyId, { activeOnly: false });
        return {
          ...acc,
          accountGroupName: groups[acc.accountGroupId]?.name || '—',
          branchAccessLabel:
            acc.permissionMode === 'All'
              ? 'All Branches'
              : `${limitedBranches.length} Branch(es)`,
          allowedBranches:
            acc.permissionMode === 'All'
              ? companyBranches.map((b) => getBranchOperationalKey(b))
              : limitedBranches,
        };
      });

    return mockDelay(enriched, 80);
  },

  async getSupplierAccounts({ companyId, mediaType = '', includeInactive = false } = {}) {
    const accounts = await this.getAll({
      companyId,
      status: includeInactive ? 'all' : 'Active',
    });

    return accounts.filter((acc) => {
      if (mediaType === 'Print Media') {
        return acc.accountCategory === 'Publisher';
      }
      if (mediaType === 'Electronic Media') {
        return acc.accountCategory === 'Media Company';
      }
      return acc.accountCategory === 'Publisher' || acc.accountCategory === 'Media Company';
    });
  },

  async getById(id, companyId, financialYearId) {
    if (!USE_MOCK_API) {
      return apiClient.get(`/accounts/masters/accounts/${id}`, {
        params: { companyId, financialYearId },
      });
    }
    const db = mockDataService.getDatabase();
    const acc = (db[COLLECTION] || []).find((a) => a.id === id);
    if (!acc) return null;

    const groups = Object.fromEntries((db.accountGroups || []).map((g) => [g.id, g]));
    const permissions = (db.accountBranchPermissions || [])
      .filter((p) => p.accountId === id && (!companyId || p.companyId === companyId))
      .map((p) => p.branchId);

    const balances = (db.accountOpeningBalances || []).filter(
      (b) =>
        b.accountId === id &&
        (!companyId || b.companyId === companyId) &&
        (!financialYearId || b.financialYearId === financialYearId)
    );

    const targetCompanyId = companyId || acc.companyId;
    const companyBranches = branchService.getBranchesSync(targetCompanyId, { activeOnly: false });
    const balanceMap = Object.fromEntries(balances.map((b) => [b.branchId, b]));
    const branchRows = companyBranches.map((b) => {
      const opKey = getBranchOperationalKey(b);
      const existing = balanceMap[opKey] || balanceMap[b.id] || balanceMap[b.name];
      const isSelected =
        permissions.includes(opKey) || permissions.includes(b.id) || permissions.includes(b.name);
      return {
        branchId: opKey,
        branchRecordId: b.id,
        branchName: b.name,
        branchCode: b.code,
        branchStatus: b.status,
        selected: acc.permissionMode === 'All' ? b.status === 'Active' : isSelected,
        openingBalance: existing ? String(existing.openingBalance) : '0',
        drCr: existing?.drCr || 'Dr',
      };
    });

    return mockDelay(
      {
        ...acc,
        accountGroupName: groups[acc.accountGroupId]?.name || '—',
        branchRows,
        allYearOpeningBalances: (db.accountOpeningBalances || []).filter(
          (b) => b.accountId === id && (!companyId || b.companyId === companyId)
        ),
      },
      80
    );
  },

  async getNextCode(companyId, category = 'Other') {
    const db = mockDataService.getDatabase();
    const scoped = (db[COLLECTION] || []).filter((a) => a.companyId === companyId);
    const prefixMap = {
      Client: 'ACC-CL',
      Publisher: 'ACC-PB',
      'Media Company': 'ACC-MC',
      Bank: 'ACC-BK',
      Cash: 'ACC-CS',
      Income: 'ACC-IN',
      Expense: 'ACC-EX',
      Tax: 'ACC-TX',
      Other: 'ACC-OT',
    };
    return masterService.generateCode(prefixMap[category] || 'ACC', scoped);
  },

  validatePayload(payload, branchRows = []) {
    if (!payload.name?.trim()) throw new Error('Account Name is required.');
    if (!payload.accountGroupId) throw new Error('Account Group is required.');
    if (!payload.accountCategory) throw new Error('Account Category is required.');
    if (payload.gstin && !isValidGSTIN(payload.gstin)) {
      throw new Error('GSTIN format must be 15 characters (e.g., 37AABCS1122D1Z1).');
    }
    if (payload.panNo && !isValidPAN(payload.panNo)) {
      throw new Error('PAN format must be 10 characters (e.g., AABCS1122D).');
    }
    if (payload.email && !isValidEmail(payload.email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (payload.countryId === 'CTR-IN' && payload.pinCode && !isValidIndianPin(payload.pinCode)) {
      throw new Error('Indian PIN Code must be a 6-digit number.');
    }

    if (payload.permissionMode === 'Limited') {
      const selected = branchRows.filter((r) => r.selected);
      if (selected.length === 0) {
        throw new Error('Select at least one branch when Limited Access is chosen.');
      }
    }

    for (const row of branchRows) {
      if (!isNonNegativeNumber(row.openingBalance)) {
        throw new Error(`Opening balance for ${row.branchId} must be a non-negative number.`);
      }
      if (Number(row.openingBalance || 0) > 0 && !['Dr', 'Cr'].includes(row.drCr)) {
        throw new Error(`Select Dr or Cr for ${row.branchId} opening balance.`);
      }
    }
  },

  async create(payload, branchRows = [], financialYearId) {
    if (!USE_MOCK_API) {
      return apiClient.post('/accounts/masters/accounts', { ...payload, branchRows, financialYearId });
    }
    this.validatePayload(payload, branchRows);

    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const scoped = list.filter((a) => a.companyId === payload.companyId);

    if (masterService.hasDuplicateName(scoped, payload.name)) {
      throw new Error(`Account "${payload.name.trim()}" already exists in this company.`);
    }

    const code = payload.code?.trim() || (await this.getNextCode(payload.companyId, payload.accountCategory));
    if (masterService.hasDuplicateCode(scoped, code)) {
      throw new Error(`Account code "${code}" already exists.`);
    }

    const accountId = masterService.generateId('ACC');
    const record = {
      id: accountId,
      companyId: payload.companyId,
      code,
      name: payload.name.trim(),
      accountGroupId: payload.accountGroupId,
      accountCategory: payload.accountCategory,
      mediaType: payload.mediaType || '',
      taxType: payload.taxType || 'GST',
      permissionMode: payload.permissionMode || 'All',
      personName: (payload.personName || '').trim(),
      address1: (payload.address1 || '').trim(),
      address2: (payload.address2 || '').trim(),
      address3: (payload.address3 || '').trim(),
      countryId: payload.countryId || '',
      stateId: payload.stateId || '',
      districtId: payload.districtId || '',
      cityId: payload.cityId || '',
      areaId: payload.areaId || '',
      pinCode: (payload.pinCode || '').trim(),
      phone: (payload.phone || '').trim(),
      mobile: (payload.mobile || '').trim(),
      email: (payload.email || '').trim(),
      gstin: (payload.gstin || '').trim().toUpperCase(),
      panNo: (payload.panNo || '').trim().toUpperCase(),
      hsnSac: (payload.hsnSac || '').trim(),
      cstNo: (payload.cstNo || '').trim(),
      tinNo: (payload.tinNo || '').trim(),
      mflNo: (payload.mflNo || '').trim(),
      serviceTaxNo: (payload.serviceTaxNo || '').trim(),
      billToBillAdjustment: Boolean(payload.billToBillAdjustment),
      costCentreAnalysis: Boolean(payload.costCentreAnalysis),
      remarks: (payload.remarks || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };

    mockDataService.updateDatabase((curDb) => {
      const nextPerms = [...(curDb.accountBranchPermissions || [])];
      if (record.permissionMode === 'Limited') {
        for (const r of branchRows.filter((b) => b.selected)) {
          nextPerms.push({
            id: masterService.generateId('ABP'),
            companyId: record.companyId,
            accountId,
            branchId: r.branchId,
          });
        }
      }

      const nextBalances = [...(curDb.accountOpeningBalances || [])];
      for (const r of branchRows) {
        const amt = Number(r.openingBalance || 0);
        if (amt > 0 && (record.permissionMode === 'All' || r.selected)) {
          nextBalances.push({
            id: masterService.generateId('AOB'),
            companyId: record.companyId,
            accountId,
            branchId: r.branchId,
            financialYearId,
            openingBalance: amt,
            drCr: r.drCr || 'Dr',
          });
        }
      }

      return {
        ...curDb,
        accounts: [...(curDb.accounts || []), record],
        accountBranchPermissions: nextPerms,
        accountOpeningBalances: nextBalances,
      };
    });

    return mockDelay(record, 120);
  },

  async update(id, payload, branchRows = [], financialYearId) {
    if (!USE_MOCK_API) {
      return apiClient.put(`/accounts/masters/accounts/${id}`, { ...payload, branchRows, financialYearId });
    }
    this.validatePayload(payload, branchRows);

    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((a) => a.id === id);
    if (!existing) throw new Error('Account record not found.');

    const scoped = list.filter((a) => a.companyId === existing.companyId);
    if (masterService.hasDuplicateName(scoped, payload.name, id)) {
      throw new Error(`Account "${payload.name.trim()}" already exists in this company.`);
    }

    const updated = {
      ...existing,
      ...payload,
      name: payload.name.trim(),
      gstin: (payload.gstin || '').trim().toUpperCase(),
      panNo: (payload.panNo || '').trim().toUpperCase(),
      hsnSac: (payload.hsnSac || '').trim(),
      updatedAt: new Date().toISOString(),
    };

    mockDataService.updateDatabase((curDb) => {
      const cleanedPerms = (curDb.accountBranchPermissions || []).filter(
        (p) => !(p.accountId === id && p.companyId === existing.companyId)
      );
      if (updated.permissionMode === 'Limited') {
        for (const r of branchRows.filter((b) => b.selected)) {
          cleanedPerms.push({
            id: masterService.generateId('ABP'),
            companyId: existing.companyId,
            accountId: id,
            branchId: r.branchId,
          });
        }
      }

      const cleanedBalances = (curDb.accountOpeningBalances || []).filter(
        (b) =>
          !(
            b.accountId === id &&
            b.companyId === existing.companyId &&
            b.financialYearId === financialYearId
          )
      );

      for (const r of branchRows) {
        const amt = Number(r.openingBalance || 0);
        if (amt > 0 && (updated.permissionMode === 'All' || r.selected)) {
          cleanedBalances.push({
            id: masterService.generateId('AOB'),
            companyId: existing.companyId,
            accountId: id,
            branchId: r.branchId,
            financialYearId,
            openingBalance: amt,
            drCr: r.drCr || 'Dr',
          });
        }
      }

      return {
        ...curDb,
        accounts: (curDb.accounts || []).map((a) => (a.id === id ? updated : a)),
        accountBranchPermissions: cleanedPerms,
        accountOpeningBalances: cleanedBalances,
      };
    });

    return mockDelay(updated, 120);
  },

  async checkDependencies(id) {
    const db = mockDataService.getDatabase();
    const pubCount = (db.publications || []).filter((p) => p.supplierId === id).length;
    const roCount = (db.releaseOrders || []).filter(
      (r) => r.clientId === id || r.supplierId === id
    ).length;
    const cbCount = (db.clientBills || []).filter((c) => c.clientId === id).length;
    const pbCount = [...(db.publisherBills || []), ...(db.channelBills || [])].filter(
      (b) => b.supplierId === id
    ).length;
    const vchCount = [...(db.cashReceipts || []), ...(db.bankPayments || [])].filter(
      (v) => v.clientId === id || v.supplierId === id
    ).length;

    const reasons = [];
    if (pubCount > 0) reasons.push(`${pubCount} Publication/Channel master(s)`);
    if (roCount > 0) reasons.push(`${roCount} Release Order(s)`);
    if (cbCount > 0) reasons.push(`${cbCount} Client Bill(s)`);
    if (pbCount > 0) reasons.push(`${pbCount} Publisher/Channel Bill(s)`);
    if (vchCount > 0) reasons.push(`${vchCount} Voucher(s)`);
    return reasons;
  },

  async remove(id) {
    if (!USE_MOCK_API) return apiClient.delete(`/accounts/masters/accounts/${id}`);
    const deps = await this.checkDependencies(id);
    if (deps.length > 0) {
      throw new Error(`Cannot delete: referenced by ${deps.join(', ')}. Deactivate instead.`);
    }

    mockDataService.updateDatabase((curDb) => ({
      ...curDb,
      accounts: (curDb.accounts || []).filter((a) => a.id !== id),
      accountBranchPermissions: (curDb.accountBranchPermissions || []).filter(
        (p) => p.accountId !== id
      ),
      accountOpeningBalances: (curDb.accountOpeningBalances || []).filter(
        (b) => b.accountId !== id
      ),
    }));
    return mockDelay({ deleted: true }, 80);
  },

  async toggleStatus(id) {
    if (!USE_MOCK_API) return apiClient.patch(`/accounts/masters/accounts/${id}/status`);
    return mockDelay(masterService.toggleStatusInCollection(COLLECTION, id), 80);
  },
};
