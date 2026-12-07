import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';

const COLLECTION = 'accountGroups';

function createsCycle(groups, targetId, proposedParentId) {
  if (!proposedParentId) return false;
  if (targetId && proposedParentId === targetId) return true;
  const map = Object.fromEntries(groups.map((g) => [g.id, g]));
  let cursor = proposedParentId;
  const visited = new Set();
  while (cursor) {
    if (cursor === targetId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = map[cursor]?.parentId || null;
  }
  return false;
}

export const accountGroupService = {
  async getAll({ companyId, category = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/masters/account-groups', { params: { companyId, category, status } });
    }
    const db = mockDataService.getDatabase();
    const scopedGroups = (db[COLLECTION] || []).filter(
      (g) => !companyId || g.companyId === companyId
    );
    const groupMap = Object.fromEntries(scopedGroups.map((g) => [g.id, g]));
    const scopedAccounts = (db.accounts || []).filter(
      (a) => !companyId || a.companyId === companyId
    );

    const enriched = scopedGroups
      .filter((g) => (!category || g.category === category))
      .filter((g) => (status === 'all' || g.status === status))
      .map((g) => ({
        ...g,
        parentName: g.parentId ? groupMap[g.parentId]?.name || '—' : 'Primary (Root)',
        accountCount: scopedAccounts.filter((a) => a.accountGroupId === g.id).length,
      }))
      .sort((a, b) => Number(a.accountOrder || 0) - Number(b.accountOrder || 0));

    return mockDelay(enriched, 80);
  },

  async getTree(companyId) {
    const groups = await this.getAll({ companyId });
    const byParent = new Map();
    for (const g of groups) {
      const key = g.parentId || '__ROOT__';
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(g);
    }

    const buildNode = (group) => ({
      ...group,
      children: (byParent.get(group.id) || []).map(buildNode),
    });

    return (byParent.get('__ROOT__') || []).map(buildNode);
  },

  async getById(id, companyId) {
    const all = await this.getAll({ companyId });
    return all.find((g) => g.id === id) || null;
  },

  async getNextCode(companyId) {
    const db = mockDataService.getDatabase();
    const scoped = (db[COLLECTION] || []).filter((g) => g.companyId === companyId);
    return masterService.generateCode('GRP', scoped);
  },

  async create(payload) {
    if (!USE_MOCK_API) return apiClient.post('/accounts/masters/account-groups', payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const scoped = list.filter((g) => g.companyId === payload.companyId);

    const parentId = payload.parentId || null;
    if (
      masterService.hasDuplicateName(
        scoped,
        payload.name,
        null,
        (r) => (r.parentId || null) === parentId
      )
    ) {
      throw new Error('An Account Group with this name already exists under the same parent.');
    }

    const code = payload.code?.trim().toUpperCase() || (await this.getNextCode(payload.companyId));
    if (masterService.hasDuplicateCode(scoped, code)) {
      throw new Error(`Group code "${code}" already exists in this company.`);
    }

    const record = {
      id: masterService.generateId('GRP'),
      companyId: payload.companyId,
      code,
      name: payload.name.trim(),
      parentId,
      category: payload.category,
      accountOrder: Number(payload.accountOrder || 0),
      description: (payload.description || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(COLLECTION, [...list, record]);
    return mockDelay(record, 100);
  },

  async update(id, payload) {
    if (!USE_MOCK_API) return apiClient.put(`/accounts/masters/account-groups/${id}`, payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((g) => g.id === id);
    if (!existing) throw new Error('Account Group not found.');

    const scoped = list.filter((g) => g.companyId === existing.companyId);
    const parentId = payload.parentId || null;

    if (parentId === id) {
      throw new Error('An Account Group cannot be selected as its own parent.');
    }
    if (createsCycle(scoped, id, parentId)) {
      throw new Error('Invalid selection: this creates a circular parent-child hierarchy.');
    }

    if (
      masterService.hasDuplicateName(
        scoped,
        payload.name,
        id,
        (r) => (r.parentId || null) === parentId
      )
    ) {
      throw new Error('An Account Group with this name already exists under the same parent.');
    }

    const updated = {
      ...existing,
      ...payload,
      parentId,
      name: payload.name.trim(),
      accountOrder: Number(payload.accountOrder || 0),
      description: (payload.description || '').trim(),
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      COLLECTION,
      list.map((item) => (item.id === id ? updated : item))
    );
    return mockDelay(updated, 100);
  },

  async checkDependencies(id) {
    const db = mockDataService.getDatabase();
    const childGroups = (db[COLLECTION] || []).filter((g) => g.parentId === id).length;
    const childAccounts = (db.accounts || []).filter((a) => a.accountGroupId === id).length;
    const reasons = [];
    if (childGroups > 0) reasons.push(`${childGroups} sub-group(s)`);
    if (childAccounts > 0) reasons.push(`${childAccounts} account(s)`);
    return reasons;
  },

  async remove(id) {
    if (!USE_MOCK_API) return apiClient.delete(`/accounts/masters/account-groups/${id}`);
    const deps = await this.checkDependencies(id);
    if (deps.length > 0) {
      throw new Error(`Cannot delete: group contains ${deps.join(' and ')}. Deactivate instead.`);
    }
    const db = mockDataService.getDatabase();
    mockDataService.saveCollection(
      COLLECTION,
      (db[COLLECTION] || []).filter((item) => item.id !== id)
    );
    return mockDelay({ deleted: true }, 80);
  },

  async toggleStatus(id) {
    if (!USE_MOCK_API) return apiClient.patch(`/accounts/masters/account-groups/${id}/status`);
    return mockDelay(masterService.toggleStatusInCollection(COLLECTION, id), 80);
  },
};
