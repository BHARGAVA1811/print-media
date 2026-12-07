import { mockDataService } from './mockDataService';
import { normalizeName } from '../utils/validators';

export const masterService = {
  generateId(prefix = 'REC') {
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
  },

  generateCode(prefix, existingRecords = []) {
    const used = new Set(existingRecords.map((r) => String(r.code || '').toUpperCase()));
    let seq = existingRecords.length + 1;
    while (used.has(`${prefix}-${String(seq).padStart(3, '0')}`)) {
      seq += 1;
    }
    return `${prefix}-${String(seq).padStart(3, '0')}`;
  },

  hasDuplicateName(records = [], name, excludeId = null, predicate = null) {
    const target = normalizeName(name);
    if (!target) return false;
    return records.some((r) => {
      if (excludeId && r.id === excludeId) return false;
      if (predicate && !predicate(r)) return false;
      return normalizeName(r.name) === target;
    });
  },

  hasDuplicateCode(records = [], code, excludeId = null, predicate = null) {
    const target = normalizeName(code);
    if (!target) return false;
    return records.some((r) => {
      if (excludeId && r.id === excludeId) return false;
      if (predicate && !predicate(r)) return false;
      return normalizeName(r.code) === target;
    });
  },

  toggleStatusInCollection(collectionName, id) {
    const db = mockDataService.getDatabase();
    const list = db[collectionName] || [];
    let updatedItem = null;
    const nextList = list.map((item) => {
      if (item.id !== id) return item;
      const nextStatus = item.status === 'Inactive' ? 'Active' : 'Inactive';
      updatedItem = { ...item, status: nextStatus, updatedAt: new Date().toISOString() };
      return updatedItem;
    });
    mockDataService.saveCollection(collectionName, nextList);
    return updatedItem;
  },
};
