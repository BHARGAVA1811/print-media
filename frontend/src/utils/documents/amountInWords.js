/**
 * Canonical Indian Currency Words Converter (Phase 12).
 * Handles Rupees & Paise up to Crores, Zero amounts, and Negative / Credit Note signed amounts cleanly.
 */

import { amountToIndianWords } from '../clientBillCalculationUtils.js';

export function formatAmountInWords(amount, { isCreditNote = false } = {}) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 'Indian Rupees Zero Only';

  if (Math.abs(num) < 0.005) {
    return 'Indian Rupees Zero Only';
  }

  const baseWords = amountToIndianWords(Math.abs(num));
  if (num < 0 || isCreditNote) {
    const clean = baseWords.replace(/^Indian\s+/i, '');
    return isCreditNote
      ? `Credit Note Adjustment: Minus ${clean}`
      : `Minus ${baseWords}`;
  }
  return baseWords;
}

export { amountToIndianWords };
