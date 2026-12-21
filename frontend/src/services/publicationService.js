import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';

const COLLECTION = 'publications';

export const publicationService = {
  async getAll({ companyId, supplierId = '', mediaType = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/masters/publications', { params: { companyId, supplierId, mediaType, status } });
    }
    const db = mockDataService.getDatabase();
    const supplierMap = mockDataService.getSupplierMap();
    const list = (db[COLLECTION] || [])
      .filter((item) => (!companyId || item.companyId === companyId))
      .filter((item) => (!supplierId || item.supplierId === supplierId))
      .filter((item) => (!mediaType || item.mediaType === mediaType))
      .filter((item) => (status === 'all' || item.status === status))
      .map((item) => ({
        ...item,
        supplierName: supplierMap[item.supplierId]?.name || item.supplierId,
      }));
    return mockDelay(list, 80);
  },

  async getById(id, companyId) {
    const all = await this.getAll({ companyId });
    return all.find((item) => item.id === id) || null;
  },

  async getNextCode(companyId, mediaType = 'Print Media') {
    const db = mockDataService.getDatabase();
    const scoped = (db[COLLECTION] || []).filter((p) => p.companyId === companyId);
    const prefix = mediaType === 'Electronic Media' ? 'CHN' : 'PUB';
    return masterService.generateCode(prefix, scoped);
  },

  async create(payload) {
    if (!USE_MOCK_API) return apiClient.post('/billing/masters/publications', payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const scoped = list.filter((p) => p.companyId === payload.companyId);

    if (
      masterService.hasDuplicateName(
        scoped,
        payload.name,
        null,
        (r) => r.supplierId === payload.supplierId
      )
    ) {
      throw new Error('A Publication / Channel with this name already exists under the selected Publisher / Media Company.');
    }

    const code = payload.code?.trim() || (await this.getNextCode(payload.companyId, payload.mediaType));
    if (masterService.hasDuplicateCode(scoped, code)) {
      throw new Error(`Record code "${code}" already exists in this company.`);
    }

    const record = {
      id: masterService.generateId(payload.mediaType === 'Electronic Media' ? 'CHN' : 'PUB'),
      companyId: payload.companyId,
      code,
      name: payload.name.trim(),
      supplierId: payload.supplierId,
      mediaType: payload.mediaType,
      description: (payload.description || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(COLLECTION, [...list, record]);
    return mockDelay(record, 100);
  },

  async update(id, payload) {
    if (!USE_MOCK_API) return apiClient.put(`/billing/masters/publications/${id}`, payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((p) => p.id === id);
    if (!existing) throw new Error('Publication / Channel record not found.');

    const scoped = list.filter((p) => p.companyId === existing.companyId);
    if (
      masterService.hasDuplicateName(
        scoped,
        payload.name,
        id,
        (r) => r.supplierId === payload.supplierId
      )
    ) {
      throw new Error('A Publication / Channel with this name already exists under the selected Publisher / Media Company.');
    }

    const updated = {
      ...existing,
      ...payload,
      name: payload.name.trim(),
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
    const posCount = (db.positions || []).filter((p) => p.publicationId === id).length;
    const edCount = (db.editions || []).filter((e) => e.publicationId === id).length;
    const pub = (db.publications || []).find((p) => p.id === id);
    const roCount = pub
      ? (db.releaseOrders || []).filter((r) => r.publicationOrChannel === pub.name).length
      : 0;

    const reasons = [];
    if (posCount > 0) reasons.push(`${posCount} Position/Spot record(s)`);
    if (edCount > 0) reasons.push(`${edCount} Edition/Programme record(s)`);
    if (roCount > 0) reasons.push(`${roCount} Release Order(s)`);
    return reasons;
  },

  async remove(id) {
    if (!USE_MOCK_API) return apiClient.delete(`/billing/masters/publications/${id}`);
    const deps = await this.checkDependencies(id);
    if (deps.length > 0) {
      throw new Error(`Cannot delete: referenced by ${deps.join(', ')}. Deactivate instead.`);
    }
    const db = mockDataService.getDatabase();
    const next = (db[COLLECTION] || []).filter((item) => item.id !== id);
    mockDataService.saveCollection(COLLECTION, next);
    return mockDelay({ deleted: true }, 80);
  },

  async toggleStatus(id) {
    if (!USE_MOCK_API) return apiClient.patch(`/billing/masters/publications/${id}/status`);
    return mockDelay(masterService.toggleStatusInCollection(COLLECTION, id), 80);
  },
};
