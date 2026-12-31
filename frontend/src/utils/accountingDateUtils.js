/**
 * Local-Calendar Date Utilities for Phase 11 Accounting, Vouchers, Ledgers & GST Registers.
 */

export function getAccountingTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

import { findFinancialYearRecord } from '../models/financialYearModel.js';

export function getFYDateBounds(financialYearOrId = '') {
  const fy = findFinancialYearRecord(financialYearOrId);
  if (fy?.startDate && fy?.endDate) {
    const startYear = fy.startDate.slice(0, 4);
    const endYear = fy.endDate.slice(0, 4);
    return {
      startDate: fy.startDate,
      endDate: fy.endDate,
      shortCode: fy.code || `${startYear.slice(-2)}-${endYear.slice(-2)}`,
      compactCode: `${startYear}-${endYear.slice(-2)}`,
    };
  }
  const rawId = typeof financialYearOrId === 'object' ? financialYearOrId?.id || '' : String(financialYearOrId || '');
  const match = rawId.match(/^(\d{4})-(\d{4})$/);
  if (match) {
    const startYear = Number(match[1]);
    const endYear = Number(match[2]);
    return {
      startDate: `${startYear}-04-01`,
      endDate: `${endYear}-03-31`,
      shortCode: `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`,
      compactCode: `${startYear}-${String(endYear).slice(-2)}`,
    };
  }
  const nowYear = new Date().getFullYear();
  return {
    startDate: `${nowYear}-01-01`,
    endDate: `${nowYear}-12-31`,
    shortCode: `${String(nowYear).slice(-2)}-${String(nowYear + 1).slice(-2)}`,
    compactCode: `${nowYear}-${String(nowYear + 1).slice(-2)}`,
  };
}

export function isDateWithinRange(dateISO, fromDate = '', toDate = '') {
  if (!dateISO) return false;
  const d = String(dateISO).slice(0, 10);
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

export function isDateLockedByPeriod(dateISO, periodLocks = [], companyId = '') {
  if (!dateISO || !Array.isArray(periodLocks) || periodLocks.length === 0) {
    return { locked: false, reason: '' };
  }
  const d = String(dateISO).slice(0, 10);
  const hit = periodLocks.find(
    (lock) =>
      lock.locked &&
      (!companyId || lock.companyId === companyId) &&
      (!lock.fromDate || d >= lock.fromDate) &&
      (!lock.toDate || d <= lock.toDate)
  );
  return hit
    ? { locked: true, reason: hit.reason || `Period locked (${hit.fromDate} to ${hit.toDate})` }
    : { locked: false, reason: '' };
}
