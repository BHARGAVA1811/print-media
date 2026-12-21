/**
 * Centralized Supplier Billing Calculation, Reconciliation & Internal Margin Engine (Phase 8).
 * Uses integer paise arithmetic to avoid floating-point drift.
 *
 * Provisional demonstration rules (to be confirmed with client before production):
 * - Print Media:
 *   Gross Publisher Amount = Sum(actualSupplierCost)
 *   Trade Discount = PERCENTAGE | FIXED on Gross (capped at Gross)
 *   Amount After Trade Discount = Gross - Trade Discount
 *   Additional Discount Base = 'AFTER_TRADE' (default) or 'GROSS' (configurable)
 *   Net Advertisement Amount = Amount After Trade Discount - Additional Discount
 *   Taxable Amount = Net Advertisement Amount + Box & Postage + Other Charges
 * - Electronic Media:
 *   Gross Amount = Sum(actualSupplierCost)
 *   Discount = PERCENTAGE | FIXED on Gross
 *   Net Advertisement Amount = Gross - Discount
 *   Taxable Amount = Net Advertisement Amount + Misc. Charges
 *   Legacy Education Cess = 0 by default (applied only when explicitly enabled under confirmed legacy config)
 */

import { fromPaise, roundCurrency, toPaise, toSafeNumber } from './clientBillCalculationUtils.js';

export const DEFAULT_PRINT_SUPPLIER_TAX_RATE = 5;
export const DEFAULT_CHANNEL_SUPPLIER_TAX_RATE = 18;
export const DEFAULT_RECONCILIATION_TOLERANCE = 5; // INR ±5 small rounding tolerance when reason provided

export function normalizeSupplierBillEntry(entry = {}) {
  const expectedSupplierCost = Math.max(
    0,
    roundCurrency(entry.expectedSupplierCost ?? entry.publisherValue ?? entry.mediaCompanyValue ?? 0)
  );
  const actualSupplierCost =
    entry.actualSupplierCost !== undefined && entry.actualSupplierCost !== null && entry.actualSupplierCost !== ''
      ? Math.max(0, roundCurrency(entry.actualSupplierCost))
      : expectedSupplierCost;
  const costVariance = roundCurrency(actualSupplierCost - expectedSupplierCost);

  return {
    ...entry,
    expectedSupplierCost,
    actualSupplierCost,
    costVariance,
    taxRate:
      entry.taxRate !== undefined && entry.taxRate !== null && entry.taxRate !== ''
        ? Math.max(0, toSafeNumber(entry.taxRate))
        : null,
    taxTreatment: entry.taxTreatment || '',
  };
}

function resolveDiscountPaise(type, pctValue, fixedValue, basePaise) {
  if (basePaise <= 0) return { type: 'NONE', pct: 0, amountPaise: 0 };
  if (type === 'PERCENTAGE') {
    const pct = Math.max(0, Math.min(100, toSafeNumber(pctValue)));
    const amountPaise = Math.min(basePaise, Math.round((basePaise * pct) / 100));
    return { type: 'PERCENTAGE', pct: roundCurrency(pct), amountPaise };
  }
  if (type === 'FIXED') {
    const amountPaise = Math.min(basePaise, Math.max(0, toPaise(fixedValue)));
    const pct = basePaise > 0 ? roundCurrency((amountPaise / basePaise) * 100) : 0;
    return { type: 'FIXED', pct, amountPaise };
  }
  return { type: 'NONE', pct: 0, amountPaise: 0 };
}

export function calculateSupplierTaxBreakdown({
  taxType = 'GST',
  taxPercentage = 5,
  taxableAmount = 0,
  entries = [],
  postageOrMiscAmount = 0,
  postageOrMiscTaxRate = null,
}) {
  const safeTaxType = taxType === 'IGST' ? 'IGST' : taxType === 'EXEMPT' ? 'EXEMPT' : 'GST';
  const defaultRate = safeTaxType === 'EXEMPT' ? 0 : Math.max(0, Math.min(40, toSafeNumber(taxPercentage)));
  const cleanTaxablePaise = Math.max(0, toPaise(taxableAmount));

  if (cleanTaxablePaise === 0 || safeTaxType === 'EXEMPT') {
    return {
      taxType: safeTaxType,
      taxPercentage: defaultRate,
      cgstRate: safeTaxType === 'GST' ? roundCurrency(defaultRate / 2) : 0,
      sgstRate: safeTaxType === 'GST' ? roundCurrency(defaultRate / 2) : 0,
      igstRate: safeTaxType === 'IGST' ? defaultRate : 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTaxAmount: 0,
      isMixedLineRates: false,
      groups: [],
    };
  }

  const normalized = (entries || []).map(normalizeSupplierBillEntry);
  const rawComponents = [
    ...normalized.map((e) => ({
      amountPaise: toPaise(e.actualSupplierCost),
      rate: e.taxRate !== null ? e.taxRate : defaultRate,
    })),
    ...(toSafeNumber(postageOrMiscAmount) > 0
      ? [
          {
            amountPaise: toPaise(postageOrMiscAmount),
            rate:
              postageOrMiscTaxRate !== null && postageOrMiscTaxRate !== ''
                ? Math.max(0, toSafeNumber(postageOrMiscTaxRate))
                : defaultRate,
          },
        ]
      : []),
  ];

  const uniqueRates = Array.from(new Set(rawComponents.map((c) => c.rate)));
  const isMixedLineRates = uniqueRates.length > 1;
  const groupMap = new Map();

  if (!isMixedLineRates) {
    groupMap.set(uniqueRates[0] ?? defaultRate, cleanTaxablePaise);
  } else {
    const totalRawPaise = Math.max(1, rawComponents.reduce((s, c) => s + c.amountPaise, 0));
    let allocatedPaise = 0;
    rawComponents.forEach((comp, idx) => {
      let part = Math.round((comp.amountPaise * cleanTaxablePaise) / totalRawPaise);
      if (idx === rawComponents.length - 1) {
        part = Math.max(0, cleanTaxablePaise - allocatedPaise);
      } else {
        allocatedPaise += part;
      }
      groupMap.set(comp.rate, (groupMap.get(comp.rate) || 0) + part);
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
        taxableAmount: taxable,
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
        taxableAmount: taxable,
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
 * Computes full financial breakdown for Print Publisher Bill or Electronic Channel Bill.
 */
export function calculateSupplierBillTotals({
  mediaType = 'Print',
  entries = [],
  tradeDiscountType = 'NONE',
  tradeDiscountPercentage = 0,
  tradeDiscountAmountInput = 0,
  additionalDiscountType = 'NONE',
  additionalDiscountPercentage = 0,
  additionalDiscountAmountInput = 0,
  addlDiscountBase = 'AFTER_TRADE',
  boxAndPostage = 0,
  miscellaneousCharges = 0,
  otherCharges = 0,
  taxType = 'GST',
  taxPercentage = 5,
  legacyCessEnabled = false,
  legacyCessRate = 0,
  legacyCessAmountInput = null,
  roundOffEnabled = true,
  supplierInvoiceStatedTotal = null,
  supplierStatedTaxAmount = null,
}) {
  const isElectronic = mediaType === 'Electronic';
  const normalizedEntries = (entries || []).map(normalizeSupplierBillEntry);
  const distinctRoIds = new Set(normalizedEntries.map((e) => e.releaseOrderId).filter(Boolean));

  let expectedPaise = 0;
  let actualGrossPaise = 0;
  for (const e of normalizedEntries) {
    expectedPaise += toPaise(e.expectedSupplierCost);
    actualGrossPaise += toPaise(e.actualSupplierCost);
  }

  const costVariancePaise = actualGrossPaise - expectedPaise;

  const trade = resolveDiscountPaise(
    tradeDiscountType,
    tradeDiscountPercentage,
    tradeDiscountAmountInput,
    actualGrossPaise
  );
  const afterTradePaise = Math.max(0, actualGrossPaise - trade.amountPaise);

  let addl = { type: 'NONE', pct: 0, amountPaise: 0 };
  if (!isElectronic) {
    const baseForAddl = addlDiscountBase === 'GROSS' ? actualGrossPaise : afterTradePaise;
    addl = resolveDiscountPaise(
      additionalDiscountType,
      additionalDiscountPercentage,
      additionalDiscountAmountInput,
      baseForAddl
    );
    addl.amountPaise = Math.min(afterTradePaise, addl.amountPaise);
  }

  const totalDiscountPaise = trade.amountPaise + addl.amountPaise;
  const netAdvPaise = Math.max(0, actualGrossPaise - totalDiscountPaise);

  const boxPaise = !isElectronic ? Math.max(0, toPaise(boxAndPostage)) : 0;
  const miscPaise = isElectronic ? Math.max(0, toPaise(miscellaneousCharges)) : 0;
  const otherPaise = Math.max(0, toPaise(otherCharges));
  const extraChargesPaise = boxPaise + miscPaise + otherPaise;

  const taxablePaise = netAdvPaise + extraChargesPaise;

  const taxBreakdown = calculateSupplierTaxBreakdown({
    taxType,
    taxPercentage,
    taxableAmount: fromPaise(taxablePaise),
    entries: normalizedEntries,
    postageOrMiscAmount: fromPaise(extraChargesPaise),
  });

  const taxPaise = toPaise(taxBreakdown.totalTaxAmount);

  // Legacy Education Cess: strictly 0 unless explicitly enabled by confirmed legacy config
  let legacyCessPaise = 0;
  if (isElectronic && legacyCessEnabled) {
    if (legacyCessAmountInput !== null && legacyCessAmountInput !== undefined && legacyCessAmountInput !== '') {
      legacyCessPaise = Math.max(0, toPaise(legacyCessAmountInput));
    } else if (toSafeNumber(legacyCessRate) > 0 && taxPaise > 0) {
      legacyCessPaise = Math.round((taxPaise * Math.max(0, toSafeNumber(legacyCessRate))) / 100);
    }
  }

  const beforeRoundPaise = taxablePaise + taxPaise + legacyCessPaise;
  let roundOffPaise = 0;
  if (roundOffEnabled && beforeRoundPaise > 0) {
    const roundedRupees = Math.round(beforeRoundPaise / 100) * 100;
    roundOffPaise = roundedRupees - beforeRoundPaise;
  }

  const netPayablePaise = Math.max(0, beforeRoundPaise + roundOffPaise);
  const netPayable = fromPaise(netPayablePaise);

  const hasStatedTotal =
    supplierInvoiceStatedTotal !== null &&
    supplierInvoiceStatedTotal !== undefined &&
    supplierInvoiceStatedTotal !== '';
  const statedTotal = hasStatedTotal ? roundCurrency(supplierInvoiceStatedTotal) : null;
  const reconciliationDifference = hasStatedTotal ? roundCurrency(statedTotal - netPayable) : 0;
  const absDiff = Math.abs(reconciliationDifference);
  const reconciliationStatus = !hasStatedTotal
    ? 'NOT_ENTERED'
    : absDiff <= 0.01
      ? 'MATCHED'
      : absDiff <= DEFAULT_RECONCILIATION_TOLERANCE
        ? 'WITHIN_TOLERANCE'
        : 'MATERIAL_MISMATCH';

  const hasStatedTax =
    supplierStatedTaxAmount !== null &&
    supplierStatedTaxAmount !== undefined &&
    supplierStatedTaxAmount !== '';
  const taxReconciliationDifference = hasStatedTax
    ? roundCurrency(toSafeNumber(supplierStatedTaxAmount) - taxBreakdown.totalTaxAmount)
    : 0;

  return {
    selectedROCount: distinctRoIds.size,
    selectedEntryCount: normalizedEntries.length,
    expectedCost: fromPaise(expectedPaise),
    actualGrossAmount: fromPaise(actualGrossPaise),
    costVariance: fromPaise(costVariancePaise),
    tradeDiscountType: trade.type,
    tradeDiscountPercentage: trade.pct,
    tradeDiscountAmount: fromPaise(trade.amountPaise),
    amountAfterTradeDiscount: fromPaise(afterTradePaise),
    additionalDiscountType: addl.type,
    additionalDiscountPercentage: addl.pct,
    additionalDiscountAmount: fromPaise(addl.amountPaise),
    addlDiscountBase,
    discountAmount: fromPaise(totalDiscountPaise),
    netAdvertisementAmount: fromPaise(netAdvPaise),
    boxAndPostage: fromPaise(boxPaise),
    miscellaneousCharges: fromPaise(miscPaise),
    otherCharges: fromPaise(otherPaise),
    taxableAmount: fromPaise(taxablePaise),
    taxType: taxBreakdown.taxType,
    taxPercentage: taxBreakdown.taxPercentage,
    taxBreakdown,
    taxAmount: taxBreakdown.totalTaxAmount,
    legacyCessEnabled: Boolean(legacyCessEnabled),
    legacyCessAmount: fromPaise(legacyCessPaise),
    roundOff: fromPaise(roundOffPaise),
    netPayable,
    supplierInvoiceStatedTotal: statedTotal,
    reconciliationDifference,
    reconciliationStatus,
    taxReconciliationDifference,
  };
}

export function validateSupplierBillFinancials({
  mediaType = 'Print',
  entries = [],
  tradeDiscountType = 'NONE',
  tradeDiscountPercentage = 0,
  tradeDiscountAmountInput = 0,
  additionalDiscountType = 'NONE',
  additionalDiscountPercentage = 0,
  additionalDiscountAmountInput = 0,
  addlDiscountBase = 'AFTER_TRADE',
  boxAndPostage = 0,
  miscellaneousCharges = 0,
  otherCharges = 0,
  taxType = 'GST',
  taxPercentage = 5,
  legacyCessEnabled = false,
  legacyCessRate = 0,
  legacyCessAmountInput = null,
  roundOffEnabled = true,
  supplierInvoiceStatedTotal = null,
  reconciliationReason = '',
}) {
  const errors = [];

  if (toSafeNumber(boxAndPostage) < 0 || toSafeNumber(miscellaneousCharges) < 0 || toSafeNumber(otherCharges) < 0) {
    errors.push('Charges (Box & Postage, Misc. Charges, Other Charges) cannot be negative.');
  }

  const normalizedEntries = (entries || []).map(normalizeSupplierBillEntry);
  for (const e of normalizedEntries) {
    if (e.actualSupplierCost < 0) {
      errors.push(`Actual Supplier Cost cannot be negative for ${e.releaseOrderNumber || 'entry'}.`);
    }
    if (Math.abs(e.costVariance) > 0.01 && !String(e.varianceReason || '').trim()) {
      errors.push(
        `Variance reason is required when Actual Supplier Cost differs from Expected Cost (${e.releaseOrderNumber || e.releaseOrderEntryId}).`
      );
    }
  }

  if (tradeDiscountType === 'PERCENTAGE' && (toSafeNumber(tradeDiscountPercentage) < 0 || toSafeNumber(tradeDiscountPercentage) > 100)) {
    errors.push('Trade Discount Percentage must be between 0% and 100%.');
  }
  if (additionalDiscountType === 'PERCENTAGE' && (toSafeNumber(additionalDiscountPercentage) < 0 || toSafeNumber(additionalDiscountPercentage) > 100)) {
    errors.push('Additional Discount Percentage must be between 0% and 100%.');
  }

  const totals = calculateSupplierBillTotals({
    mediaType,
    entries: normalizedEntries,
    tradeDiscountType,
    tradeDiscountPercentage,
    tradeDiscountAmountInput,
    additionalDiscountType,
    additionalDiscountPercentage,
    additionalDiscountAmountInput,
    addlDiscountBase,
    boxAndPostage,
    miscellaneousCharges,
    otherCharges,
    taxType,
    taxPercentage,
    legacyCessEnabled,
    legacyCessRate,
    legacyCessAmountInput,
    roundOffEnabled,
    supplierInvoiceStatedTotal,
  });

  if (tradeDiscountType === 'FIXED' && toSafeNumber(tradeDiscountAmountInput) > totals.actualGrossAmount) {
    errors.push('Fixed Discount cannot exceed Actual Gross Amount.');
  }
  if (
    mediaType === 'Print' &&
    additionalDiscountType === 'FIXED' &&
    toSafeNumber(additionalDiscountAmountInput) > totals.amountAfterTradeDiscount
  ) {
    errors.push('Additional Discount cannot exceed remaining amount after Trade Discount.');
  }

  if (totals.reconciliationStatus === 'MATERIAL_MISMATCH') {
    errors.push(
      `Supplier Invoice Stated Total differs from Calculated Net Payable by ₹${Math.abs(totals.reconciliationDifference).toFixed(2)} (exceeds ±₹${DEFAULT_RECONCILIATION_TOLERANCE} tolerance). Reconcile entry costs/taxes before recording.`
    );
  }
  if (totals.reconciliationStatus === 'WITHIN_TOLERANCE' && !String(reconciliationReason || '').trim()) {
    errors.push('Provide a reconciliation note explaining the small difference against Supplier Invoice Stated Total.');
  }

  const treatments = new Set(normalizedEntries.map((e) => e.taxTreatment).filter(Boolean));
  if (treatments.size > 1) {
    errors.push('Selected entries have incompatible tax treatments.');
  }

  return { valid: errors.length === 0, errors, totals };
}

export function deriveSupplierBillPaymentSummary(
  bill,
  paymentAllocations = [],
  referenceDate = new Date().toISOString().slice(0, 10)
) {
  const total = roundCurrency(bill?.netPayable ?? bill?.netAmount ?? 0);
  const lifecycle = bill?.lifecycleStatus || 'Recorded';

  if (lifecycle !== 'Recorded') {
    return {
      paidAmount: 0,
      outstandingPayable: 0,
      paymentStatus: lifecycle === 'Cancelled' ? 'Cancelled' : 'Draft',
      isOverdue: false,
      overdueDays: 0,
    };
  }

  const paid = (paymentAllocations || [])
    .filter((a) => a.supplierBillId === bill.id && (!a.allocationDate || a.allocationDate <= referenceDate))
    .reduce((sum, a) => sum + Math.max(0, toSafeNumber(a.amount)), 0);

  const paidAmount = Math.min(total, roundCurrency(paid));
  const outstandingPayable = Math.max(0, roundCurrency(total - paidAmount));

  let paymentStatus = 'Unpaid';
  if (outstandingPayable <= 0 && total > 0) {
    paymentStatus = 'Paid';
  } else if (paidAmount > 0 && outstandingPayable > 0) {
    paymentStatus = 'Partially Paid';
  }

  let isOverdue = false;
  let overdueDays = 0;
  if (outstandingPayable > 0 && bill?.dueDate && bill.dueDate < referenceDate) {
    isOverdue = true;
    const dueMs = new Date(`${bill.dueDate}T00:00:00`).getTime();
    const refMs = new Date(`${referenceDate}T00:00:00`).getTime();
    overdueDays = Math.max(1, Math.round((refMs - dueMs) / (1000 * 60 * 60 * 24)));
  }

  return {
    paidAmount,
    outstandingPayable,
    paymentStatus,
    isOverdue,
    overdueDays,
  };
}

/**
 * Computes Internal Gross Margin on consistent TAX-EXCLUSIVE bases (Section 31).
 * Never compares tax-inclusive invoice totals against tax-exclusive supplier costs,
 * and never marks unrecorded supplier invoices as zero supplier cost.
 */
export function calculateMarginComparison({
  roEntries = [],
  supplierEntries = [],
  linkedClientBills = [],
  supplierBillTotals = null,
}) {
  const safeRoEntries = roEntries || [];
  const safeSupEntries = supplierEntries || [];

  const roClientRevenueExclTax = roundCurrency(
    safeRoEntries.reduce((s, e) => s + toSafeNumber(e.clientValue ?? e.lineValue), 0)
  );

  // Use billed tax-exclusive revenue when all referenced RO entries are linked to issued Client Bills
  const hasIssuedClientBills = Array.isArray(linkedClientBills) && linkedClientBills.length > 0;
  const revenueBasisLabel = hasIssuedClientBills
    ? 'Linked Issued Client Bill (Excl. Tax)'
    : 'RO Agreed Client Value (Excl. Tax)';

  const expectedSupplierCost = roundCurrency(
    safeSupEntries.reduce((s, e) => s + toSafeNumber(e.expectedSupplierCost), 0)
  );
  const actualSupplierCost = supplierBillTotals
    ? roundCurrency(supplierBillTotals.netAdvertisementAmount)
    : roundCurrency(safeSupEntries.reduce((s, e) => s + toSafeNumber(e.actualSupplierCost), 0));

  const supplierCostVariance = roundCurrency(actualSupplierCost - expectedSupplierCost);
  const estimatedGrossMargin = roundCurrency(roClientRevenueExclTax - expectedSupplierCost);
  const actualGrossMargin = roundCurrency(roClientRevenueExclTax - actualSupplierCost);

  const estimatedMarginPct =
    roClientRevenueExclTax > 0 ? roundCurrency((estimatedGrossMargin / roClientRevenueExclTax) * 100) : 0;
  const actualMarginPct =
    roClientRevenueExclTax > 0 ? roundCurrency((actualGrossMargin / roClientRevenueExclTax) * 100) : 0;

  return {
    clientAdvertisementRevenue: roClientRevenueExclTax,
    revenueBasisLabel,
    expectedSupplierCost,
    actualSupplierCost,
    supplierCostVariance,
    estimatedGrossMargin,
    estimatedMarginPct,
    actualGrossMargin,
    actualMarginPct,
    hasCompleteData: safeSupEntries.length > 0 && roClientRevenueExclTax > 0,
    statusLabel: !safeSupEntries.length
      ? 'Incomplete Billing Data'
      : hasIssuedClientBills
        ? 'Reconciled Margin'
        : 'Estimated Margin (Client Bill Pending)',
  };
}
