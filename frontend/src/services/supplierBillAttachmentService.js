import apiClient from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import { formatFileSize, validateDesignFile } from './attachmentService';

const IDB_NAME = 'PrintMediaSupplierAttachmentsDB';
const IDB_STORE = 'files';
const COLLECTION = 'supplierAttachments';
const memoryFallback = new Map();

function openSupplierAttachmentDb() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putBlob(id, blob) {
  memoryFallback.set(id, blob);
  const idb = await openSupplierAttachmentDb();
  if (!idb) return false;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ id, blob });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function getBlob(id) {
  if (memoryFallback.has(id)) return memoryFallback.get(id);
  const idb = await openSupplierAttachmentDb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result?.blob || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function deleteBlob(id) {
  memoryFallback.delete(id);
  const idb = await openSupplierAttachmentDb();
  if (!idb) return true;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export { formatFileSize };

/**
 * Supplier Invoice attachment service.
 * Uses IndexedDB in `mock` mode and `/api/v1/publisher-bills/attachments` in `api` mode.
 */
export const supplierBillAttachmentService = {
  async uploadAttachment(file, companyId = '') {
    const err = validateDesignFile(file);
    if (err) throw new Error(err);

    return dataProvider.dispatch({
      mockHandler: async () => {
        const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
        const id = masterService.generateId('SATT');
        await putBlob(id, file);

        const metadata = {
          id,
          name: file.name,
          size: file.size,
          mimeType: file.type || (ext === 'pdf' ? 'application/pdf' : `image/${ext}`),
          extension: ext,
          storageMode:
            typeof window !== 'undefined' && window.indexedDB ? 'indexeddb' : 'session-memory',
          createdAt: new Date().toISOString(),
        };

        const db = mockDataService.getDatabase();
        mockDataService.saveCollection(COLLECTION, [...(db[COLLECTION] || []), metadata]);
        return mockDelay(metadata, 70);
      },
      httpHandler: async () => {
        const formData = new FormData();
        formData.append('file', file);
        if (companyId) formData.append('companyId', companyId);
        return apiClient.post(API_ENDPOINTS.publisherBills.attachments, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      },
    });
  },

  async getAttachmentsByIds(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    return dataProvider.dispatch({
      mockHandler: async () => {
        const db = mockDataService.getDatabase();
        const list = db[COLLECTION] || [];
        return mockDelay(ids.map((id) => list.find((a) => a.id === id)).filter(Boolean), 25);
      },
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.publisherBills.attachments, {
          params: buildQueryParams({ ids: ids.join(',') }),
        }),
    });
  },

  async getAttachmentUrl(attachmentId) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const blob = await getBlob(attachmentId);
        if (!blob) return '';
        return URL.createObjectURL(blob);
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(
          API_ENDPOINTS.publisherBills.attachmentById(attachmentId)
        );
        return URL.createObjectURL(blob);
      },
    });
  },

  async downloadAttachment(att) {
    const url = await this.getAttachmentUrl(att.id);
    if (!url)
      throw new Error('Attachment binary was stored in a temporary browser session and is unavailable.');
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name || 'supplier-invoice';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  async removeAttachment(attachmentId) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        await deleteBlob(attachmentId);
        const db = mockDataService.getDatabase();
        mockDataService.saveCollection(
          COLLECTION,
          (db[COLLECTION] || []).filter((a) => a.id !== attachmentId)
        );
        return mockDelay({ removed: true }, 40);
      },
      httpHandler: async () => {
        await apiClient.delete(API_ENDPOINTS.publisherBills.attachmentById(attachmentId));
        return { removed: true };
      },
    });
  },
};
