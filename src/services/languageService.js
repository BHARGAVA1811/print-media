import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';

const COLLECTION = 'languages';

export const languageService = {
  async getAll({ status = 'all' } = {}) {
    if (!USE_MOCK_API) return apiClient.get('/billing/masters/languages', { params: { status } });
    const db = mockDataService.getDatabase();
    const list = (db[COLLECTION] || []).filter(
      (item) => status === 'all' || item.status === status
    );
    return mockDelay(list, 60);
  },

  async getById(id) {
    const all = await this.getAll();
    return all.find((item) => item.id === id) || null;
  },

  async getNextCode() {
    const db = mockDataService.getDatabase();
    return masterService.generateCode('LNG', db[COLLECTION] || []);
  },

  async create(payload) {
    if (!USE_MOCK_API) return apiClient.post('/billing/masters/languages', payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];

    if (masterService.hasDuplicateName(list, payload.name)) {
      throw new Error(`Language "${payload.name.trim()}" already exists (case-insensitive check).`);
    }

    const code = payload.code?.trim().toUpperCase() || (await this.getNextCode());
    if (masterService.hasDuplicateCode(list, code)) {
      throw new Error(`Language code "${code}" already exists.`);
    }

    const record = {
      id: masterService.generateId('LNG'),
      code,
      name: payload.name.trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(COLLECTION, [...list, record]);
    return mockDelay(record, 80);
  },

  async update(id, payload) {
    if (!USE_MOCK_API) return apiClient.put(`/billing/masters/languages/${id}`, payload);
    const db = mockDataService.getDatabase();
    const list = db[COLLECTION] || [];
    const existing = list.find((l) => l.id === id);
    if (!existing) throw new Error('Language record not found.');

    if (masterService.hasDuplicateName(list, payload.name, id)) {
      throw new Error(`Language "${payload.name.trim()}" already exists.`);
    }

    const code = (payload.code || existing.code).trim().toUpperCase();
    if (masterService.hasDuplicateCode(list, code, id)) {
      throw new Error(`Language code "${code}" already exists.`);
    }

    const updated = {
      ...existing,
      code,
      name: payload.name.trim(),
      status: payload.status || existing.status,
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      COLLECTION,
      list.map((item) => (item.id === id ? updated : item))
    );
    return mockDelay(updated, 80);
  },

  async remove(id) {
    if (!USE_MOCK_API) return apiClient.delete(`/billing/masters/languages/${id}`);
    const db = mockDataService.getDatabase();
    mockDataService.saveCollection(
      COLLECTION,
      (db[COLLECTION] || []).filter((item) => item.id !== id)
    );
    return mockDelay({ deleted: true }, 80);
  },

  async toggleStatus(id) {
    if (!USE_MOCK_API) return apiClient.patch(`/billing/masters/languages/${id}/status`);
    return mockDelay(masterService.toggleStatusInCollection(COLLECTION, id), 80);
  },
};
