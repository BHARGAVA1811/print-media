import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';

const COLLECTION = 'editions';

export const editionService = {
  async getAll({ companyId, mediaType = '', supplierId = '', publicationId = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/masters/editions', { params: { companyId, mediaType, supplierId, publicationId, status } });
    }
    const db = mockDataService.getDatabase();
    const supplierMap = mockDataService.getSupplierMap();
    const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));

    const list = (db[COLLECTION] || [])
      .filter((item) => (!companyId || item.companyId === companyId))
      .filter((item) => (!mediaType || item.mediaType === mediaType))
      .filter((item) => (!supplierId || item.supplierId === supplierId))
      .filter((item) => (!publicationId || item.publicationId === publicationId))
      .filter((item) => (status === 'all' || item.status === status))
      .map((item) => ({
        ...item,
        supplierName: supplierMap[item.supplierId]?.name || item.supplierId,
        publicationName: pubMap[item.publicationId]?.name || item.publicationId,
      }));
    return mockDelay(list, 80);
  },

  async getById(id, companyId) {
    const all = await this.getAll({ companyId });
    return all.find((item) => item.id === id) || null;
  },

  async getNextCode(companyId, mediaType = 'Print Media') {
    const db = mockDataService.getDatabase();
    const scoped = (db[COLLECTION] || []).filter((e) => e.companyId === companyId);
    return masterService.generateCode(mediaType === 'Electronic Media' ? 'PRG' : 'EDT', scoped);
  },

  async create(payload) {
    if (!USE_MOCK_API) return apiClient.post('/billing/masters/editions', payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const scoped = list.filter((e) => e.companyId === payload.companyId);

    if (
      masterService.hasDuplicateName(
        scoped,
        payload.name,
        null,
        (r) => r.publicationId === payload.publicationId
      )
    ) {
      throw new Error('This Edition / Programme already exists under the selected Publication / Channel.');
    }

    const code = payload.code?.trim() || (await this.getNextCode(payload.companyId, payload.mediaType));
    if (masterService.hasDuplicateCode(scoped, code)) {
      throw new Error(`Code "${code}" already exists in this company.`);
    }

    const record = {
      id: masterService.generateId('ED'),
      companyId: payload.companyId,
      code,
      name: payload.name.trim(),
      mediaType: payload.mediaType,
      supplierId: payload.supplierId,
      publicationId: payload.publicationId,
      description: (payload.description || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(COLLECTION, [...list, record]);
    return mockDelay(record, 100);
  },

  async update(id, payload) {
    if (!USE_MOCK_API) return apiClient.put(`/billing/masters/editions/${id}`, payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((e) => e.id === id);
    if (!existing) throw new Error('Edition / Programme record not found.');

    const scoped = list.filter((e) => e.companyId === existing.companyId);
    if (
      masterService.hasDuplicateName(
        scoped,
        payload.name,
        id,
        (r) => r.publicationId === payload.publicationId
      )
    ) {
      throw new Error('This Edition / Programme already exists under the selected Publication / Channel.');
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
    const ed = (db.editions || []).find((e) => e.id === id);
    if (!ed) return [];
    const roCount = (db.releaseOrders || []).filter(
      (r) => r.editionOrProgramme === ed.name
    ).length;
    return roCount > 0 ? [`${roCount} Release Order(s)`] : [];
  },

  async remove(id) {
    if (!USE_MOCK_API) return apiClient.delete(`/billing/masters/editions/${id}`);
    const deps = await this.checkDependencies(id);
    if (deps.length > 0) {
      throw new Error(`Cannot delete: referenced by ${deps.join(', ')}. Deactivate instead.`);
    }
    const db = mockDataService.getDatabase();
    mockDataService.saveCollection(
      COLLECTION,
      (db[COLLECTION] || []).filter((item) => item.id !== id)
    );
    return mockDelay({ deleted: true }, 80);
  },

  async toggleStatus(id) {
    if (!USE_MOCK_API) return apiClient.patch(`/billing/masters/editions/${id}/status`);
    return mockDelay(masterService.toggleStatusInCollection(COLLECTION, id), 80);
  },
};
