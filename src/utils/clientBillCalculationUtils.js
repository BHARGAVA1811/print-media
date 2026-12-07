/**
 * Centralized Client Billing Calculation Engine & Financial Protections (Phase 7).
 * Uses integer paise arithmetic to avoid floating-point drift.
 *
 * Provisional demonstration rules (to be confirmed by client / tax advisor before production):
 * - Advertisement Base Value = Sum(entry.baseValue)
 * - Extra Charges = Sum(entry.extraAmount)
 * - Bill Value = Advertisement Base Value + Extra Charges (excludes Design Charges so they are never double-counted)
 * - Design Charges = Sum(entry.designCharges)
 * - Gross Amount = Bill Value + Design Charges + Other Charges
 * - Discount = NONE | PERCENTAGE (on eligible base) | FIXED (capped at eligible base)
 * - Taxable Value = Gross Amount - Eligible Pre-Tax Discount
 * - Tax = CGST + SGST (Intra-state) OR IGST (Inter-state), computed per line-level tax group when lines carry mixed tax rates
 */

export const DEFAULT_PRINT_TAX_RATE = 5;
export const DEFAULT_ELECTRONIC_TAX_RATE = 18;
export const SUPPORTED_TAX_RATES = [0, 5, 12, 18, 28];

export function toSafeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function roundCurrency(value) {
  const n = toSafeNumber(value);
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function toPaise(amount) {
  return Math.round((toSafeNumber(amount) + Number.EPSILON) * 100);
}

export function fromPaise(paise) {
  return Math.round(toSafeNumber(paise)) / 100;
}

/**
 * Extracts clean component breakdown from an RO or Bill entry without double-counting designCharges.
 */
export function normalizeClientBillEntry(entry = {}) {
  const designCharges = Math.max(0, roundCurrency(entry.designCharges));
  const extraCharges = Math.max(0, roundCurrency(entry.extraCharges ?? entry.extraAmount));
  const rawBase =
    entry.advertisementBaseValue ??
    entry.baseValue ??
    Math.max(0, roundCurrency(toSafeNumber(entry.clientValue ?? entry.lineValue) - extraCharges - designCharges));
  const advertisementBaseValue = Math.max(0, roundCurrency(rawBase));
  const lineValue = roundCurrency(advertisementBaseValue + extraCharges + designCharges);

  return {
    ...entry,
    advertisementBaseValue,
    extraCharges,
    designCharges,
    lineValue,
    taxRate:
      entry.taxRate !== undefined && entry.taxRate !== null && entry.taxRate !== ''
        ? Math.max(0, toSafeNumber(entry.taxRate))
        : null,
    taxTreatment: entry.taxTreatment || '',
  };
}

/**
 * Computes provisional tax breakdown supporting uniform tax treatment and optional line-level tax groups.
 * Never applies CGST, SGST, and IGST simultaneously to the same taxable component.
 */
export function calculateTaxBreakdown({
  taxType = 'GST',
  configuredTaxRate = 5,
  taxableValue = 0,
  entries = [],
  otherCharges = 0,
  otherChargesTaxRate = null,
  discountAmount = 0,
  grossAmount = 0,
}) {
  const safeTaxType = taxType === 'IGST' ? 'IGST' : taxType === 'EXEMPT' ? 'EXEMPT' : 'GST';
  const defaultRate = safeTaxType === 'EXEMPT' ? 0 : Math.max(0, Math.min(100, toSafeNumber(configuredTaxRate)));
  const cleanTaxablePaise = Math.max(0, toPaise(taxableValue));

  if (cleanTaxablePaise === 0 || safeTaxType === 'EXEMPT') {
    return {
      taxType: safeTaxType,
      taxPercentage: defaultRate,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTaxAmount: 0,
      isMixedLineRates: false,
      groups: [],
    };
  }

  // Build component lines with explicit or header tax rates
  const rawComponents = [
    ...entries.map((entry) => {
      const norm = normalizeClientBillEntry(entry);
      return {
        amountPaise: toPaise(norm.lineValue),
        rate: norm.taxRate !== null ? norm.taxRate : defaultRate,
      };
    }),
    ...(toSafeNumber(otherCharges) > 0
      ? [
          {
            amountPaise: toPaise(otherCharges),
            rate:
              otherChargesTaxRate !== null && otherChargesTaxRate !== ''
                ? Math.max(0, toSafeNumber(otherChargesTaxRate))
                : defaultRate,
          },
        ]
      : []),
  ];

  const uniqueRates = Array.from(new Set(rawComponents.map((c) => c.rate)));
  const isMixedLineRates = uniqueRates.length > 1;

  const groupMap = new Map();
  if (!isMixedLineRates) {
    groupMap.set(defaultRate, cleanTaxablePaise);
  } else {
    const grossPaise = Math.max(1, toPaise(grossAmount));
    const discountPaise = Math.min(grossPaise, Math.max(0, toPaise(discountAmount)));
    let allocatedTaxablePaise = 0;

    rawComponents.forEach((comp, idx) => {
      let lineTaxablePaise = Math.round((comp.amountPaise * (grossPaise - discountPaise)) / grossPaise);
      if (idx === rawComponents.length - 1) {
        lineTaxablePaise = Math.max(0, cleanTaxablePaise - allocatedTaxablePaise);
      } else {
        allocatedTaxablePaise += lineTaxablePaise;
      }
      groupMap.set(comp.rate, (groupMap.get(comp.rate) || 0) + lineTaxablePaise);
    });
  }

  let totalCgstPaise = 0;
  let totalSgstPaise = 0;
  let totalIgstPaise = 0;
  const groups = [];

  for (const [rate, groupTaxablePaise] of groupMap.entries()) {
    const taxable = fromPaise(groupTaxablePaise);
    if (safeTaxType === 'IGST') {
      const igstPaise = Math.round((groupTaxablePaise * rate) / 100);
      totalIgstPaise += igstPaise;
      groups.push({
        rate,
        taxableValue: taxable,
        cgstRate: 0,
        sgstRate: 0,
        igstRate: rate,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: fromPaise(igstPaise),
        totalTaxAmount: fromPaise(igstPaise),
      });
    } else {
      const halfRate = roundCurrency(rate / 2);
      const cgstPaise = Math.round((groupTaxablePaise * halfRate) / 100);
      const sgstPaise = Math.round((groupTaxablePaise * halfRate) / 100);
      totalCgstPaise += cgstPaise;
      totalSgstPaise += sgstPaise;
      groups.push({
        rate,
        taxableValue: taxable,
        cgstRate: halfRate,
        sgstRate: halfRate,
        igstRate: 0,
        cgstAmount: fromPaise(cgstPaise),
        sgstAmount: fromPaise(sgstPaise),
        igstAmount: 0,
        totalTaxAmount: fromPaise(cgstPaise + sgstPaise),
      });
    }
  }

  const cgstAmount = fromPaise(totalCgstPaise);
  const sgstAmount = fromPaise(totalSgstPaise);
  const igstAmount = fromPaise(totalIgstPaise);
  const totalTaxAmount = roundCurrency(cgstAmount + sgstAmount + igstAmount);

  return {
    taxType: safeTaxType,
    taxPercentage: defaultRate,
    cgstRate: safeTaxType === 'GST' ? roundCurrency(defaultRate / 2) : 0,
    sgstRate: safeTaxType === 'GST' ? roundCurrency(defaultRate / 2) : 0,
    igstRate: safeTaxType === 'IGST' ? defaultRate : 0,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalTaxAmount,
    isMixedLineRates,
    groups,
  };
}

/**
 * Full Client Bill calculation engine (Section 9 & 10).
 */
export function calculateClientBillTotals({
  entries = [],
  otherCharges = 0,
  otherChargesTaxRate = null,
  discountType = 'NONE',
  discountPercentage = 0,
  discountAmountInput = 0,
  discountPreTax = true,
  taxType = 'GST',
  taxPercentage = 5,
  roundOffEnabled = true,
  overrideBillValue = null,
}) {
  const normalizedEntries = (entries || []).map(normalizeClientBillEntry);

  let basePaise = 0;
  let extraPaise = 0;
  let designPaise = 0;
  const distinctRoIds = new Set();

  for (const item of normalizedEntries) {
    basePaise += toPaise(item.advertisementBaseValue);
    extraPaise += toPaise(item.extraCharges);
    designPaise += toPaise(item.designCharges);
    if (item.releaseOrderId) distinctRoIds.add(item.releaseOrderId);
  }

  const otherPaise = Math.max(0, toPaise(otherCharges));
  const billValuePaise = basePaise + extraPaise;
  const grossPaise = billValuePaise + designPaise + otherPaise;

  let resolvedDiscountType = discountType;
  if (resolvedDiscountType !== 'PERCENTAGE' && resolvedDiscountType !== 'FIXED') {
    resolvedDiscountType = 'NONE';
  }

  let effectiveDiscountPct = 0;
  let discountPaise = 0;

  if (resolvedDiscountType === 'PERCENTAGE') {
    const pct = Math.max(0, Math.min(100, toSafeNumber(discountPercentage)));
    effectiveDiscountPct = roundCurrency(pct);
    discountPaise = Math.min(grossPaise, Math.round((grossPaise * pct) / 100));
  } else if (resolvedDiscountType === 'FIXED') {
    discountPaise = Math.min(grossPaise, Math.max(0, toPaise(discountAmountInput)));
    effectiveDiscountPct = grossPaise > 0 ? roundCurrency((discountPaise / grossPaise) * 100) : 0;
  }

  const taxablePaise = discountPreTax ? Math.max(0, grossPaise - discountPaise) : grossPaise;

  const taxBreakdown = calculateTaxBreakdown({
    taxType,
    configuredTaxRate: taxPercentage,
    taxableValue: fromPaise(taxablePaise),
    entries: normalizedEntries,
    otherCharges: fromPaise(otherPaise),
    otherChargesTaxRate,
    discountAmount: fromPaise(discountPaise),
    grossAmount: fromPaise(grossPaise),
  });

  const taxPaise = toPaise(taxBreakdown.totalTaxAmount);
  const postTaxBasePaise = discountPreTax
    ? taxablePaise + taxPaise
    : Math.max(0, grossPaise + taxPaise - discountPaise);

  let roundOffPaise = 0;
  if (roundOffEnabled && postTaxBasePaise > 0) {
    const roundedRupeesPaise = Math.round(postTaxBasePaise / 100) * 100;
    roundOffPaise = roundedRupeesPaise - postTaxBasePaise;
  }

  const grandTotalPaise = Math.max(0, postTaxBasePaise + roundOffPaise);

  const computedBillValue = fromPaise(billValuePaise);
  const hasBillValueDrift =
    overrideBillValue !== null &&
    overrideBillValue !== undefined &&
    overrideBillValue !== '' &&
    Math.abs(toSafeNumber(overrideBillValue) - computedBillValue) > 0.05;

  return {
    selectedROCount: distinctRoIds.size,
    selectedEntryCount: normalizedEntries.length,
    advertisementBaseValue: fromPaise(basePaise),
    extraCharges: fromPaise(extraPaise),
    billValue: computedBillValue,
    designCharges: fromPaise(designPaise),
    otherCharges: fromPaise(otherPaise),
    grossAmount: fromPaise(grossPaise),
    discountType: resolvedDiscountType,
    discountPercentage: effectiveDiscountPct,
    discountAmount: fromPaise(discountPaise),
    discountPreTax: Boolean(discountPreTax),
    taxableValue: fromPaise(taxablePaise),
    taxType: taxBreakdown.taxType,
    taxPercentage: taxBreakdown.taxPercentage,
    taxBreakdown,
    taxAmount: taxBreakdown.totalTaxAmount,
    roundOff: fromPaise(roundOffPaise),
    grandTotal: fromPaise(grandTotalPaise),
    hasBillValueDrift,
  };
}

/**
 * Validates billing charges, tax treatment, and RO entry compatibility prior to Issue/Save.
 */
export function validateClientBillFinancials({
  entries = [],
  otherCharges = 0,
  otherChargesDescription = '',
  discountType = 'NONE',
  discountPercentage = 0,
  discountAmountInput = 0,
  adjustmentReason = '',
  taxType = 'GST',
  taxPercentage = 5,
  overrideBillValue = null,
}) {
  const errors = [];

  if (toSafeNumber(otherCharges) < 0) {
    errors.push('Other Charges cannot be negative.');
  }
  if (toSafeNumber(otherCharges) > 0 && !String(otherChargesDescription || '').trim()) {
    errors.push('Others Description is required whenever Other Charges exceed ₹0.');
  }

  if (discountType === 'PERCENTAGE') {
    const pct = toSafeNumber(discountPercentage);
    if (pct < 0 || pct > 100) {
      errors.push('Discount Percentage must be between 0% and 100%.');
    }
  } else if (discountType === 'FIXED') {
    if (toSafeNumber(discountAmountInput) < 0) {
      errors.push('Discount Amount cannot be negative.');
    }
  }

  const totals = calculateClientBillTotals({
    entries,
    otherCharges,
    discountType,
    discountPercentage,
    discountAmountInput,
    taxType,
    taxPercentage,
    overrideBillValue,
  });

  if (discountType === 'FIXED' && toSafeNumber(discountAmountInput) > totals.grossAmount) {
    errors.push('Fixed Discount Amount cannot exceed Gross Amount.');
  }
  if (totals.discountAmount > 0 && !String(adjustmentReason || '').trim()) {
    errors.push('Discount / Adjustment Reason is required when applying an invoice discount.');
  }

  const taxPct = toSafeNumber(taxPercentage);
  if (taxPct < 0 || taxPct > 40) {
    errors.push('Configured Tax Rate (%) must be between 0% and 40%.');
  }

  if (totals.hasBillValueDrift) {
    errors.push(
      `Bill Value (₹${toSafeNumber(overrideBillValue).toFixed(2)}) does not reconcile with selected RO component total (₹${totals.billValue.toFixed(2)}).`
    );
  }

  // Compatible tax treatment check across entries
  const treatments = new Set(entries.map((e) => e.taxTreatment).filter(Boolean));
  if (treatments.size > 1) {
    errors.push('Selected RO entries have incompatible tax treatments. Split into separate invoices.');
  }

  return {
    valid: errors.length === 0,
    errors,
    totals,
  };
}

/**
 * Derives invoice payment status, received amount, outstanding balance, and overdue flag
 * from actual receipt allocations without fabricating payments.
 */
export function deriveClientBillPaymentSummary(
  bill,
  receiptAllocations = [],
  referenceDate = new Date().toISOString().slice(0, 10)
) {
  const total = roundCurrency(bill?.grandTotal ?? bill?.totalAmount ?? 0);
  const lifecycle = bill?.lifecycleStatus || 'Issued';

  if (lifecycle !== 'Issued') {
    return {
      receivedAmount: 0,
      outstandingAmount: 0,
      paymentStatus: lifecycle === 'Cancelled' ? 'Cancelled' : 'Draft',
      isOverdue: false,
      overdueDays: 0,
    };
  }

  const allocated = (receiptAllocations || [])
    .filter((a) => a.clientBillId === bill.id && (!a.allocationDate || a.allocationDate <= referenceDate))
    .reduce((sum, a) => sum + Math.max(0, toSafeNumber(a.amount)), 0);

  const receivedAmount = Math.min(total, roundCurrency(allocated));
  const outstandingAmount = Math.max(0, roundCurrency(total - receivedAmount));

  let paymentStatus = 'Unpaid';
  if (outstandingAmount <= 0 && total > 0) {
    paymentStatus = 'Paid';
  } else if (receivedAmount > 0 && outstandingAmount > 0) {
    paymentStatus = 'Partially Paid';
  }

  let isOverdue = false;
  let overdueDays = 0;
  if (outstandingAmount > 0 && bill?.dueDate && bill.dueDate < referenceDate) {
    isOverdue = true;
    const dueMs = new Date(`${bill.dueDate}T00:00:00`).getTime();
    const refMs = new Date(`${referenceDate}T00:00:00`).getTime();
    overdueDays = Math.max(1, Math.round((refMs - dueMs) / (1000 * 60 * 60 * 24)));
  }

  return {
    receivedAmount,
    outstandingAmount,
    paymentStatus,
    isOverdue,
    overdueDays,
  };
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(num) {
  if (num < 20) return ONES[num];
  const ten = Math.floor(num / 10);
  const unit = num % 10;
  return `${TENS[ten]}${unit ? ` ${ONES[unit]}` : ''}`;
}

function integerToIndianWords(num) {
  const n = Math.floor(Math.max(0, num));
  if (n === 0) return 'Zero';

  const parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));

  return parts.join(' ').trim();
}

export function amountToIndianWords(amount) {
  const rounded = roundCurrency(Math.max(0, toSafeNumber(amount)));
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);
  const rupeePart = `Rupees ${integerToIndianWords(rupees)}`;
  const paisePart = paise > 0 ? ` and ${twoDigitsToWords(paise)} Paise` : '';
  return `${rupeePart}${paisePart} Only`;
}
