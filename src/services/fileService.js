/**
 * Centralized Multipart File Upload & Blob Download Preparation Service (Phase 13).
 * Preserves browser ObjectURL revocation, file size/MIME checks, and delegates multipart
 * FormData requests cleanly without setting manual Content-Type boundaries.
 */

import { dataProvider } from '../providers/dataProvider.js';
import { API_ENDPOINTS } from '../api/apiEndpoints.js';
import { validateBrandingImageFile } from '../utils/documents/documentValidationUtils.js';

const DOC_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export function validateAttachmentFile(file, { maxMb = 5, allowedMimes = DOC_MIMES } = {}) {
  if (!file) return { valid: false, error: 'Please select a file.' };
  const name = String(file.name || '').toLowerCase();
  if (name.endsWith('.exe') || name.endsWith('.bat') || name.endsWith('.js') || name.endsWith('.html')) {
    return { valid: false, error: 'Executable and script file uploads are blocked.' };
  }
  if (!allowedMimes.has(String(file.type || '').toLowerCase())) {
    return { valid: false, error: 'Unsupported file type. Upload PDF, PNG, JPEG, or WebP.' };
  }
  if (Number(file.size || 0) > maxMb * 1024 * 1024) {
    return { valid: false, error: `File size exceeds maximum ${maxMb} MB limit.` };
  }
  return { valid: true, error: '' };
}

export function validateUploadFile(file, options = {}) {
  const result = validateAttachmentFile(file, options);
  if (!result.valid) {
    throw new Error(result.error);
  }
  return result;
}

export function triggerBlobDownload(blob, fileName = 'download.bin') {
  if (typeof window === 'undefined' || !blob) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileService = {
  validateAttachmentFile,

  async uploadCompanyLogo(companyId, file, { signal } = {}) {
    const check = validateBrandingImageFile(file, { maxBytes: 512 * 1024, label: 'Company Logo' });
    if (!check.valid) throw new Error(check.error);

    const formData = new FormData();
    formData.append('file', file);

    return dataProvider.dispatch({
      mockHandler: () =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({ dataUrl: String(reader.result || ''), fileName: file.name });
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        }),
      httpHandler: (http) => http.upload(API_ENDPOINTS.documents.uploadLogo(companyId), formData, { signal }),
    });
  },

  async uploadSignatureAsset(companyId, file, { signal } = {}) {
    const check = validateBrandingImageFile(file, { maxBytes: 256 * 1024, label: 'Signature' });
    if (!check.valid) throw new Error(check.error);

    const formData = new FormData();
    formData.append('file', file);

    return dataProvider.dispatch({
      mockHandler: () =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({ dataUrl: String(reader.result || ''), fileName: file.name });
          reader.onerror = () => reject(new Error('Failed to read signature file.'));
          reader.readAsDataURL(file);
        }),
      httpHandler: (http) => http.upload(API_ENDPOINTS.documents.uploadSignature(companyId), formData, { signal }),
    });
  },

  async uploadSupportingDocument(endpoint, file, extraFields = {}, { signal } = {}) {
    const check = validateAttachmentFile(file, { maxMb: 10 });
    if (!check.valid) throw new Error(check.error);

    const formData = new FormData();
    formData.append('file', file);
    for (const [k, v] of Object.entries(extraFields || {})) {
      if (v !== undefined && v !== null) formData.append(k, String(v));
    }

    return dataProvider.dispatch({
      mockHandler: () => ({ id: `ATT-${Date.now()}`, fileName: file.name, size: file.size, type: file.type }),
      httpHandler: (http) => http.upload(endpoint, formData, { signal }),
    });
  },

  async downloadFile(endpoint, fileName, params = {}, { signal } = {}) {
    const blob = await dataProvider.dispatch({
      mockHandler: () => {
        throw new Error('Blob endpoint download is reserved for HTTP API mode.');
      },
      httpHandler: (http) => http.downloadBlob(endpoint, { params, signal }),
    });
    triggerBlobDownload(blob, fileName);
    return { fileName };
  },
};
