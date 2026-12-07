/**
 * Integer-Paise Financial Arithmetic & Accounting Calculation Utilities (Phase 11).
 * Reuses toPaise / fromPaise / roundCurrency cleanly so posting and balances never drift.
 */

import { fromPaise, roundCurrency, toPaise, toSafeNumber } from './clientBillCalculationUtils.js';

export { fromPaise, roundCurrency, toPaise, toSafeNumber };

export const VOUCHER_TYPES = [
  { key: 'Cash Receipt', code: 'CR', prefix: 'CR', label: 'Cash Receipt' },
  { key: 'Bank Deposit', code: 'BD', prefix: 'BD', label: 'Bank Deposit' },
  { key: 'Cash Payment', code: 'CP', prefix: 'CP', label: 'Cash Payment' },
  { key: 'Bank Payment', code: 'BP', prefix: 'BP', label: 'Bank Payment' },
];

export const VOUCHER_STATUSES = ['Draft', 'Posted', 'Cancelled', 'Reversed'];

export const PAYMENT_MODES = [
  'Cash',
  'NEFT',
  'RTGS',
  'IMPS',
  'UPI',
  'Cheque',
  'Bank Transfer',
  'Other',
];

export const BANK_PAYMENT_MODES = ['Cheque', 'NEFT', 'RTGS', 'IMPS', 'UPI', 'Bank Transfer'];

export const DEPOSIT_TYPES = ['Cash Deposit', 'Cheque Deposit', 'Other Bank Receipt'];

export function computeVoucherGrandTotal(rows = []) {
  const totalPaise = (rows || []).reduce(
    (sum, row) => sum + Math.max(0, toPaise(row?.amount || 0)),
    0
  );
  return fromPaise(totalPaise);
}

/**
 * Signed balance convention: positive = Debit (Dr), negative = Credit (Cr).
 */
export function signedOpeningBalancePaise(openingRow) {
  if (!openingRow) return 0;
  const paise = Math.max(0, toPaise(openingRow.openingBalance || 0));
  return String(openingRow.drCr || 'Dr').toUpperCase() === 'CR' ? -paise : paise;
}

export function formatSignedDrCr(signedPaise) {
  const amt = fromPaise(Math.abs(signedPaise));
  if (signedPaise > 0) return { amount: amt, drCr: 'Dr' };
  if (signedPaise < 0) return { amount: amt, drCr: 'Cr' };
  return { amount: 0, drCr: 'Dr' };
}

export function assertBalancedJournalLines(lines = []) {
  let debitPaise = 0;
  let creditPaise = 0;

  for (const line of lines) {
    const dr = Math.max(0, Math.round(Number(line?.debitPaise ?? toPaise(line?.debitAmount || 0))));
    const cr = Math.max(0, Math.round(Number(line?.creditPaise ?? toPaise(line?.creditAmount || 0))));
    if (dr > 0 && cr > 0) {
      throw new Error(
        `Accounting line for account "${line.accountName || line.accountId}" cannot carry both Debit and Credit.`
      );
    }
    debitPaise += dr;
    creditPaise += cr;
  }

  if (debitPaise <= 0 || creditPaise <= 0) {
    throw new Error('Posted accounting transaction must contain non-zero balanced debits and credits.');
  }

  if (debitPaise !== creditPaise) {
    throw new Error(
      `Unbalanced double-entry transaction rejected: Debits (${fromPaise(debitPaise)}) != Credits (${fromPaise(creditPaise)}).`
    );
  }

  return {
    totalDebitPaise: debitPaise,
    totalCreditPaise: creditPaise,
    totalDebit: fromPaise(debitPaise),
    totalCredit: fromPaise(creditPaise),
  };
}

export function normalizeSpreadsheetCell(value) {
  const str = String(value ?? '');
  if (/^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}
