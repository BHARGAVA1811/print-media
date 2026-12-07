/**
 * Null-safe Formatting & Sanitization Helpers for Documents (Phase 12).
 */

import { formatDateDDMMYYYY } from '../dateUtils.js';
import { formatCurrencyINR } from '../formatters.js';

export function cleanDocText(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  if (!s || s === 'null' || s === 'undefined' || s === 'NaN') return fallback;
  return s;
}

export function formatDocCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return formatCurrencyINR(0);
  return formatCurrencyINR(num);
}

/**
 * Formats Indian grouping numbers cleanly for standard Type1 Helvetica jsPDF vectors
 * where U+20B9 Rupee glyph isn't built into built-in PDF fonts.
 */
export function formatPdfCurrency(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 'Rs. 0.00';
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${num < 0 ? '-' : ''}Rs. ${formatted}`;
}

export function formatDocDate(isoOrDate) {
  if (!isoOrDate) return '';
  return formatDateDDMMYYYY(isoOrDate);
}

export function joinNonEmpty(parts = [], separator = ', ') {
  return parts
    .map((p) => cleanDocText(p, ''))
    .filter(Boolean)
    .join(separator);
}

export function maskAccountNumber(raw = '') {
  const clean = cleanDocText(raw, '');
  if (!clean) return '';
  if (clean.length <= 4) return `****${clean}`;
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}
