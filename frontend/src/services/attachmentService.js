import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS, buildQueryParams } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';

export const ALLOWED_DESIGN_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
export const MAX_DESIGN_FILE_BYTES = 5 * 1024 * 1024; // 5 MB configurable demo limit

const IDB_NAME = 'PrintMediaOrderAttachmentsDB';
const IDB_STORE = 'files';
const memoryFallbackStore = new Map();

function openAttachmentDb() {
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

async function putBlobInIndexedDb(id, blob) {
  memoryFallbackStore.set(id, blob);
  const idb = await openAttachmentDb();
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

async function getBlobFromIndexedDb(id) {
  if (memoryFallbackStore.has(id)) {
    return memoryFallbackStore.get(id);
  }
  const idb = await openAttachmentDb();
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

async function deleteBlobFromIndexedDb(id) {
  memoryFallbackStore.delete(id);
  const idb = await openAttachmentDb();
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

export function validateDesignFile(file, maxSizeBytes = MAX_DESIGN_FILE_BYTES) {
  if (!file) return 'No file selected.';
  const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_DESIGN_EXTENSIONS.includes(ext)) {
    return `Unsupported file type ".${ext}". Allowed formats: PDF, JPG, JPEG, PNG.`;
  }
  if (file.size > maxSizeBytes) {
    const mb = (maxSizeBytes / (1024 * 1024)).toFixed(1);
    return `File exceeds the ${mb} MB demonstration size limit.`;
  }
  return '';
}

export function formatFileSize(bytes = 0) {
  const size = Number(bytes || 0);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export const attachmentService = {
  async saveAttachment(file, maxSizeBytes = MAX_DESIGN_FILE_BYTES, orderMeta = {}) {
    const err = validateDesignFile(file, maxSizeBytes);
    if (err) throw new Error(err);

    return dataProvider.dispatch({
      mockHandler: async () => {
        const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
        const id = masterService.generateId('ATT');
        await putBlobInIndexedDb(id, file);

        const metadata = {
          id,
          name: file.name,
          size: file.size,
          mimeType: file.type || (ext === 'pdf' ? 'application/pdf' : `image/${ext}`),
          extension: ext,
          storageMode: 'indexeddb',
          createdAt: new Date().toISOString(),
        };

        const db = mockDataService.getDatabase();
        mockDataService.saveCollection('orderAttachments', [
          ...(db.orderAttachments || []),
          metadata,
        ]);

        return mockDelay(metadata, 80);
      },
      httpHandler: async () => {
        const formData = attachmentService.buildMultipartPayload(file, orderMeta);
        return apiClient.post(API_ENDPOINTS.orders.uploadAttachment, formData);
      },
    });
  },

  async getAttachmentsByIds(ids = []) {
    const cleanIds = Array.isArray(ids) ? ids.filter(Boolean) : [];
    if (cleanIds.length === 0) return [];

    return dataProvider.dispatch({
      mockHandler: () => {
        const db = mockDataService.getDatabase();
        const list = db.orderAttachments || [];
        const matched = cleanIds
          .map((id) => list.find((a) => a.id === id))
          .filter(Boolean);
        return mockDelay(matched, 30);
      },
      httpHandler: () =>
        apiClient.get(API_ENDPOINTS.orders.uploadAttachment, {
          params: buildQueryParams({ ids: cleanIds.join(',') }),
        }),
    });
  },

  async getPreviewUrl(attachmentId) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        const blob = await getBlobFromIndexedDb(attachmentId);
        if (!blob || typeof URL === 'undefined') return null;
        return URL.createObjectURL(blob);
      },
      httpHandler: async () => {
        const blob = await apiClient.downloadBlob(API_ENDPOINTS.orders.downloadAttachment(attachmentId));
        if (!blob || typeof URL === 'undefined') return null;
        return URL.createObjectURL(blob);
      },
    });
  },

  async removeAttachment(attachmentId) {
    return dataProvider.dispatch({
      mockHandler: async () => {
        await deleteBlobFromIndexedDb(attachmentId);
        const db = mockDataService.getDatabase();
        mockDataService.saveCollection(
          'orderAttachments',
          (db.orderAttachments || []).filter((a) => a.id !== attachmentId)
        );
        return mockDelay({ removed: true }, 40);
      },
      httpHandler: async () => {
        await apiClient.delete(API_ENDPOINTS.orders.downloadAttachment(attachmentId));
        return { removed: true };
      },
    });
  },

  /**
   * Future ASP.NET Core multipart/form-data helper ready for real upload integration.
   */
  buildMultipartPayload(file, orderMeta = {}) {
    const formData = new FormData();
    formData.append('file', file);
    Object.entries(orderMeta).forEach(([k, v]) => {
      if (v !== undefined && v !== null) formData.append(k, String(v));
    });
    return formData;
  },
};
