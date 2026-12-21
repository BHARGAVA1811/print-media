import { MOCK_FINANCIAL_YEARS } from '../mock/companies.js';

/**
 * Safe numeric coercion guarding against NaN, Infinity, or negative input.
 */
export function safeNonNegative(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export const PRINT_MEASUREMENT_BASIS = {
  COL_X_CM: 'Col × CM',
};

export const ELECTRONIC_RATE_BASIS_OPTIONS = [
  { value: 'Per Second', label: 'Per Second' },
  { value: 'Per 10 Seconds', label: 'Per 10 Seconds' },
  { value: 'Per Spot', label: 'Per Spot' },
];

/**
 * Provisional Print Media calculation formula (Docs/BUSINESS-RULES.md):
 * - Total Column CM = Width (Cols) * Height (CM)
 * - Base Advertisement Value = Total Column CM * Rate per Column CM
 * - Extra Amount = Base Advertisement Value * Extra Percentage / 100
 * - Client Value = Base Advertisement Value + Extra Amount + Design Charges
 * - Publisher Value = Publisher Total Column CM * Publisher Rate
 * - Estimated Gross Margin = Client Value - Publisher Value
 */
export function calculatePrintEntry(rawEntry = {}) {
  const width = safeNonNegative(rawEntry.width);
  const height = safeNonNegative(rawEntry.height);
  const clientRate = safeNonNegative(rawEntry.clientRate);
  const extraPercentage = safeNonNegative(rawEntry.extraPercentage);
  const designCharges = safeNonNegative(rawEntry.designCharges);

  const publisherColumnCM = safeNonNegative(rawEntry.publisherColumnCM);
  const publisherRate = safeNonNegative(rawEntry.publisherRate);

  const totalColumnCM = roundCurrency(width * height);
  const baseValue = roundCurrency(totalColumnCM * clientRate);
  const extraAmount = roundCurrency((baseValue * extraPercentage) / 100);
  const clientValue = roundCurrency(baseValue + extraAmount + designCharges);
  const publisherValue = roundCurrency(publisherColumnCM * publisherRate);
  const estimatedGrossMargin = roundCurrency(clientValue - publisherValue);

  return {
    ...rawEntry,
    width,
    height,
    measurementUnit: rawEntry.measurementUnit || PRINT_MEASUREMENT_BASIS.COL_X_CM,
    totalColumnCM,
    clientRate,
    extraPercentage,
    extraAmount,
    designCharges,
    baseValue,
    clientValue,
    publisherColumnCM,
    publisherRate,
    publisherValue,
    estimatedGrossMargin,
  };
}

export function calculatePrintOrderTotals(entries = []) {
  let totalColumnCM = 0;
  let totalPublisherColumnCM = 0;
  let totalBaseValue = 0;
  let totalExtraCharges = 0;
  let totalDesignCharges = 0;
  let totalClientValue = 0;
  let totalPublisherValue = 0;

  for (const raw of entries) {
    const calc = calculatePrintEntry(raw);
    totalColumnCM += calc.totalColumnCM;
    totalPublisherColumnCM += calc.publisherColumnCM;
    totalBaseValue += calc.baseValue;
    totalExtraCharges += calc.extraAmount;
    totalDesignCharges += calc.designCharges;
    totalClientValue += calc.clientValue;
    totalPublisherValue += calc.publisherValue;
  }

  totalColumnCM = roundCurrency(totalColumnCM);
  totalPublisherColumnCM = roundCurrency(totalPublisherColumnCM);
  totalBaseValue = roundCurrency(totalBaseValue);
  totalExtraCharges = roundCurrency(totalExtraCharges);
  totalDesignCharges = roundCurrency(totalDesignCharges);
  totalClientValue = roundCurrency(totalClientValue);
  totalPublisherValue = roundCurrency(totalPublisherValue);

  const estimatedGrossMargin = roundCurrency(totalClientValue - totalPublisherValue);
  const estimatedMarginPercent =
    totalClientValue > 0
      ? roundCurrency((estimatedGrossMargin / totalClientValue) * 100)
      : 0;

  return {
    totalEntries: entries.length,
    totalColumnCM,
    totalPublisherColumnCM,
    totalBaseValue,
    totalExtraCharges,
    totalDesignCharges,
    totalClientValue,
    totalPublisherValue,
    estimatedGrossMargin,
    estimatedMarginPercent,
  };
}

/**
 * Electronic Media configurable base calculation:
 * - Per Second: Duration (s) * Rate
 * - Per 10 Seconds: (Duration (s) / 10) * Rate
 * - Per Spot: Rate (1 spot per telecast entry)
 */
export function calculateElectronicBaseValue(durationSeconds, rate, rateBasis = 'Per 10 Seconds') {
  const duration = safeNonNegative(durationSeconds);
  const unitRate = safeNonNegative(rate);

  if (rateBasis === 'Per Second') {
    return roundCurrency(duration * unitRate);
  }
  if (rateBasis === 'Per Spot') {
    return roundCurrency(unitRate);
  }
  // Default 'Per 10 Seconds'
  return roundCurrency((duration / 10) * unitRate);
}

export function calculateElectronicEntry(rawEntry = {}) {
  const durationSeconds = safeNonNegative(rawEntry.durationSeconds);
  const clientRateBasis = rawEntry.clientRateBasis || 'Per 10 Seconds';
  const clientRate = safeNonNegative(rawEntry.clientRate);
  const designCharges = safeNonNegative(rawEntry.designCharges);

  const mediaCompanyDurationSeconds = safeNonNegative(rawEntry.mediaCompanyDurationSeconds);
  const mediaCompanyRateBasis = rawEntry.mediaCompanyRateBasis || clientRateBasis;
  const mediaCompanyRate = safeNonNegative(rawEntry.mediaCompanyRate);

  const baseValue = calculateElectronicBaseValue(durationSeconds, clientRate, clientRateBasis);
  const clientValue = roundCurrency(baseValue + designCharges);
  const mediaCompanyValue = calculateElectronicBaseValue(
    mediaCompanyDurationSeconds,
    mediaCompanyRate,
    mediaCompanyRateBasis
  );
  const estimatedGrossMargin = roundCurrency(clientValue - mediaCompanyValue);

  return {
    ...rawEntry,
    durationSeconds,
    clientRateBasis,
    clientRate,
    designCharges,
    baseValue,
    clientValue,
    mediaCompanyDurationSeconds,
    mediaCompanyRateBasis,
    mediaCompanyRate,
    mediaCompanyValue,
    estimatedGrossMargin,
  };
}

export function calculateElectronicOrderTotals(entries = []) {
  let totalClientDuration = 0;
  let totalMediaCompanyDuration = 0;
  let totalBaseValue = 0;
  let totalDesignCharges = 0;
  let totalClientValue = 0;
  let totalMediaCompanyValue = 0;

  for (const raw of entries) {
    const calc = calculateElectronicEntry(raw);
    totalClientDuration += calc.durationSeconds;
    totalMediaCompanyDuration += calc.mediaCompanyDurationSeconds;
    totalBaseValue += calc.baseValue;
    totalDesignCharges += calc.designCharges;
    totalClientValue += calc.clientValue;
    totalMediaCompanyValue += calc.mediaCompanyValue;
  }

  totalClientDuration = roundCurrency(totalClientDuration);
  totalMediaCompanyDuration = roundCurrency(totalMediaCompanyDuration);
  totalBaseValue = roundCurrency(totalBaseValue);
  totalDesignCharges = roundCurrency(totalDesignCharges);
  totalClientValue = roundCurrency(totalClientValue);
  totalMediaCompanyValue = roundCurrency(totalMediaCompanyValue);

  const estimatedGrossMargin = roundCurrency(totalClientValue - totalMediaCompanyValue);
  const estimatedMarginPercent =
    totalClientValue > 0
      ? roundCurrency((estimatedGrossMargin / totalClientValue) * 100)
      : 0;

  return {
    totalEntries: entries.length,
    totalClientDuration,
    totalMediaCompanyDuration,
    totalBaseValue,
    totalDesignCharges,
    totalClientValue,
    totalMediaCompanyValue,
    estimatedGrossMargin,
    estimatedMarginPercent,
  };
}

export function isDateWithinFinancialYear(isoDate, financialYearId) {
  if (!isoDate || !financialYearId) return false;
  const fy = MOCK_FINANCIAL_YEARS.find((item) => item.id === financialYearId);
  if (!fy) return true;
  return isoDate >= fy.startDate && isoDate <= fy.endDate;
}

export function getDefaultOrderDateForFY(financialYearId) {
  const today = new Date().toISOString().slice(0, 10);
  const fy = MOCK_FINANCIAL_YEARS.find((item) => item.id === financialYearId);
  if (!fy) return today;
  if (today >= fy.startDate && today <= fy.endDate) return today;
  return fy.startDate;
}

export function formatTime12Hour(hhmm = '') {
  if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return hhmm || '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function validateTelecastTimeRange(timeFrom = '', timeTo = '', isNextDay = false) {
  if (!timeFrom) return 'Telecast Time From is required.';
  if (!timeTo) return 'Telecast Time To is required.';
  if (!isNextDay && timeTo <= timeFrom) {
    return 'Telecast Time To must be later than Time From unless Overnight / Next Day is checked.';
  }
  return '';
}

export function calculatePrintPublisherColCM(entry = {}) {
  const pw = safeNonNegative(entry.publisherWidth);
  const ph = safeNonNegative(entry.publisherHeight);
  if (pw > 0 && ph > 0) {
    return roundCurrency(pw * ph);
  }
  return safeNonNegative(entry.publisherColumnCM);
}
