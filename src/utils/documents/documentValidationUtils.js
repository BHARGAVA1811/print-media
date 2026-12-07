/**
 * Document Input, File Upload & Type Validation Utilities (Phase 12).
 */

export const SUPPORTED_DOCUMENT_TYPES = new Set([
  'print-order',
  'electronic-order',
  'print-ro',
  'electronic-ro',
  'print-invoice',
  'electronic-invoice',
  'credit-note',
  'debit-note',
  'publisher-bill',
  'channel-bill',
  'recovery-receipt',
  'cash-receipt',
  'bank-deposit',
  'cash-payment',
  'bank-payment',
  'payslip',
  'attendance-report',
  'leave-report',
  'bank-book',
  'cash-book',
  'day-book',
  'trial-balance',
  'accounts-ledger',
  'group-ledger',
  'outstanding-statement',
  'gst-register-print',
  'gst-register-electronic',
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

export function validateBrandingImageFile(file, { maxBytes = 512 * 1024, label = 'Image' } = {}) {
  if (!file) return { valid: false, error: `${label} file is required.` };
  const name = String(file.name || '').toLowerCase();
  const type = String(file.type || '').toLowerCase();

  // Strictly block SVG (scriptable XML) and non-image / executable extensions
  if (name.endsWith('.svg') || type.includes('svg') || name.endsWith('.exe') || name.endsWith('.js') || name.endsWith('.html')) {
    return {
      valid: false,
      error: `${label} format rejected for security. Upload PNG, JPEG, or WebP images only.`,
    };
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(type)) {
    return {
      valid: false,
      error: `${label} must be PNG, JPEG, or WebP.`,
    };
  }

  if (Number(file.size || 0) > maxBytes) {
    const maxKb = Math.round(maxBytes / 1024);
    return {
      valid: false,
      error: `${label} exceeds ${maxKb} KB storage limit. Compress the image before uploading.`,
    };
  }

  return { valid: true, error: '' };
}

export function validateSafeImageDataUrl(dataUrl) {
  if (!dataUrl) return '';
  const s = String(dataUrl).trim();
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    return s;
  }
  return '';
}

export function validateNormalizedDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Document data is missing.'] };
  }
  if (!doc.documentType || !SUPPORTED_DOCUMENT_TYPES.has(doc.documentType)) {
    errors.push(`Unsupported document type: ${doc.documentType || 'unknown'}.`);
  }
  if (!doc.title) errors.push('Document title is required.');
  if (!doc.documentNumber) errors.push('Document reference number is required.');
  return { valid: errors.length === 0, errors };
}
