/**
 * Financial Year Domain Model & Pure Helpers.
 * Matches the live ASP.NET Core GET /api/v1/financial-years DTO contract:
 * {
 *   id: string | null,
 *   code: string | null,
 *   yearRange: string | null,
 *   label: string | null,
 *   shortLabel: string | null,
 *   startDate: string | null,   // yyyy-MM-dd
 *   endDate: string | null,     // yyyy-MM-dd
 *   isActive: boolean,
 *   isClosed: boolean,
 *   isDefault: boolean,
 * }
 *
 * Contains zero hardcoded/mock financial year records.
 */

import { toApiDateOnly } from '../utils/dateUtils.js';

let registeredFinancialYears = [];

export function setRegisteredFinancialYears(list = []) {
  registeredFinancialYears = Array.isArray(list)
    ? list.map((item) => normalizeFinancialYear(item)).filter((item) => Boolean(item?.id))
    : [];
}

export function getRegisteredFinancialYears() {
  return registeredFinancialYears;
}

export function clearRegisteredFinancialYears() {
  registeredFinancialYears = [];
}

function getTodayIsoLocal() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeFinancialYear(dto = null) {
  if (!dto || typeof dto !== 'object') return null;
  const id = String(dto.id ?? dto.Id ?? dto.fyId ?? '').trim();
  const code = String(dto.code ?? dto.Code ?? dto.yearCode ?? '').trim();
  const startDate = toApiDateOnly(dto.startDate ?? dto.StartDate) || '';
  const endDate = toApiDateOnly(dto.endDate ?? dto.EndDate) || '';
  const yearRange = String(dto.yearRange ?? dto.YearRange ?? (id ? id.replace('-', '–') : '')).trim();
  const label = String(dto.label ?? dto.Label ?? dto.name ?? yearRange ?? id).trim();
  const shortLabel = String(dto.shortLabel ?? dto.ShortLabel ?? (id ? `FY ${id}` : label)).trim();
  const rawIsClosed = Boolean(dto.isClosed ?? dto.IsClosed ?? false);
  const rawIsActive =
    typeof (dto.isActive ?? dto.IsActive) === 'boolean'
      ? Boolean(dto.isActive ?? dto.IsActive)
      : !rawIsClosed;
  const isClosed = rawIsClosed || !rawIsActive;
  const isDefault = Boolean(dto.isDefault ?? dto.IsDefault ?? false);

  return {
    id,
    code,
    yearRange,
    label,
    shortLabel,
    startDate,
    endDate,
    isActive: rawIsActive,
    isClosed,
    isDefault,
  };
}

export function getFinancialYearStatus(fy = null) {
  if (!fy) return '';
  if (fy.isClosed) return 'Closed';
  if (fy.isActive === false) return 'Inactive';
  if (fy.isDefault) return 'Current';
  return 'Active';
}

export function isFinancialYearUsable(fy = null) {
  return Boolean(fy && fy.id && fy.isActive !== false && !fy.isClosed);
}

/**
 * Resolves the default Financial Year strictly from backend records:
 * 1. Backend `isDefault === true` (preferring active/open if multiple)
 * 2. Active/open FY whose [startDate, endDate] contains today
 * 3. Most recent active/open FY
 * 4. First returned FY (or null if list is empty)
 */
export function resolveDefaultFinancialYear(list = []) {
  const safeList = Array.isArray(list) ? list.filter((fy) => Boolean(fy?.id)) : [];
  if (safeList.length === 0) return null;

  const usableDefault = safeList.find((fy) => fy.isDefault && isFinancialYearUsable(fy));
  if (usableDefault) return usableDefault;

  const anyDefault = safeList.find((fy) => fy.isDefault);
  if (anyDefault) return anyDefault;

  const today = getTodayIsoLocal();
  const dateMatched = safeList.find(
    (fy) =>
      isFinancialYearUsable(fy) &&
      fy.startDate &&
      fy.endDate &&
      today >= fy.startDate &&
      today <= fy.endDate
  );
  if (dateMatched) return dateMatched;

  const activeList = safeList.filter((fy) => isFinancialYearUsable(fy));
  if (activeList.length > 0) return activeList[activeList.length - 1];

  return safeList[safeList.length - 1] || null;
}

export function findFinancialYearRecord(fyOrId = null, list = null) {
  if (!fyOrId) return null;
  if (typeof fyOrId === 'object' && fyOrId.id) {
    return fyOrId;
  }
  const targetId = String(fyOrId).trim();
  if (!targetId) return null;
  const source = Array.isArray(list) ? list : registeredFinancialYears;
  return source.find((item) => item?.id === targetId) || null;
}

export function formatFinancialYearDropdownOption(fy = null) {
  if (!fy || !fy.id) return null;
  const primary = fy.yearRange || fy.id;
  const rangeText = fy.label && fy.label !== primary ? ` (${fy.label})` : '';
  const status = getFinancialYearStatus(fy);
  const metaParts = [];
  if (fy.shortLabel) metaParts.push(fy.shortLabel);
  if (status === 'Current' || status === 'Closed' || status === 'Inactive') {
    metaParts.push(status);
  }
  return {
    value: fy.id,
    label: `${primary}${rangeText}`,
    meta: metaParts.join(' · '),
    isClosed: Boolean(fy.isClosed),
    isActive: fy.isActive !== false,
    isDefault: Boolean(fy.isDefault),
  };
}

export function deriveFinancialYearShortCode(fyOrId = null, list = null) {
  const match = findFinancialYearRecord(fyOrId, list);
  if (match?.code) return match.code;
  const rawId = typeof fyOrId === 'object' ? fyOrId?.id || '' : String(fyOrId || '');
  const pairMatch = rawId.trim().match(/^(\d{4})-(\d{4})$/);
  if (pairMatch) {
    return `${pairMatch[1].slice(-2)}-${pairMatch[2].slice(-2)}`;
  }
  if (match?.startDate && match?.endDate) {
    return `${match.startDate.slice(2, 4)}-${match.endDate.slice(2, 4)}`;
  }
  return '';
}

export function isDateWithinFinancialYearRecord(isoDate, fyOrId, list = null) {
  if (!isoDate || !fyOrId) return false;
  const fy = findFinancialYearRecord(fyOrId, list);
  if (!fy || !fy.startDate || !fy.endDate) return true;
  const dateOnly = toApiDateOnly(isoDate) || String(isoDate).slice(0, 10);
  return dateOnly >= fy.startDate && dateOnly <= fy.endDate;
}

export function getDefaultDateForFinancialYearRecord(fyOrId, list = null) {
  const today = getTodayIsoLocal();
  const fy = findFinancialYearRecord(fyOrId, list);
  if (!fy || !fy.startDate || !fy.endDate) return today;
  if (today >= fy.startDate && today <= fy.endDate) return today;
  return fy.startDate;
}

export function resolveFinancialYearIdFromDate(isoDate, list = null, fallbackFY = '') {
  if (!isoDate) return fallbackFY;
  const dateOnly = toApiDateOnly(isoDate);
  if (!dateOnly) return fallbackFY;
  const source = Array.isArray(list) ? list : registeredFinancialYears;
  const matched = source.find(
    (fy) => fy?.startDate && fy?.endDate && dateOnly >= fy.startDate && dateOnly <= fy.endDate
  );
  if (matched?.id) return matched.id;
  return fallbackFY;
}
