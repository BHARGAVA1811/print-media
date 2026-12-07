import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMarginComparison,
  calculateSupplierBillTotals,
  deriveSupplierBillPaymentSummary,
  validateSupplierBillFinancials,
} from '../src/utils/supplierBillCalculationUtils.js';

describe('Phase 8 Supplier Bill Financial Calculation, Reconciliation & Margin Engine', () => {
  it('computes Print sequential discounts (Trade + Addl AFTER_TRADE), Box & Postage, and CGST/SGST cleanly', () => {
    const res = calculateSupplierBillTotals({
      mediaType: 'Print',
      entries: [
        {
          releaseOrderId: 'RO-209',
          releaseOrderEntryId: 'ROE-P-209',
          expectedSupplierCost: 118400,
          actualSupplierCost: 118400,
        },
      ],
      tradeDiscountType: 'PERCENTAGE',
      tradeDiscountPercentage: 10,
      additionalDiscountType: 'PERCENTAGE',
      additionalDiscountPercentage: 5,
      addlDiscountBase: 'AFTER_TRADE',
      boxAndPostage: 600,
      otherCharges: 0,
      taxType: 'GST',
      taxPercentage: 5,
      roundOffEnabled: true,
    });

    // Gross = 118,400 -> Trade 10% = 11,840 -> After Trade = 106,560 -> Addl 5% on 106,560 = 5,328
    // Net Adv = 101,232 + Box 600 = 101,832 Taxable -> CGST 2.5% (2545.80) + SGST 2.5% (2545.80) = 5091.60
    // Before Round = 106,923.60 -> RoundOff = +0.40 -> Net Payable = 106,924
    assert.equal(res.expectedCost, 118400);
    assert.equal(res.actualGrossAmount, 118400);
    assert.equal(res.costVariance, 0);
    assert.equal(res.tradeDiscountAmount, 11840);
    assert.equal(res.amountAfterTradeDiscount, 106560);
    assert.equal(res.additionalDiscountAmount, 5328);
    assert.equal(res.discountAmount, 17168);
    assert.equal(res.netAdvertisementAmount, 101232);
    assert.equal(res.boxAndPostage, 600);
    assert.equal(res.taxableAmount, 101832);
    assert.equal(res.taxBreakdown.cgstAmount, 2545.8);
    assert.equal(res.taxBreakdown.sgstAmount, 2545.8);
    assert.equal(res.taxAmount, 5091.6);
    assert.equal(res.roundOff, 0.4);
    assert.equal(res.netPayable, 106924);
  });

  it('supports GROSS-base additional discount and caps fixed/over-discounted values safely', () => {
    const res = calculateSupplierBillTotals({
      mediaType: 'Print',
      entries: [{ releaseOrderId: 'RO-1', expectedSupplierCost: 10000, actualSupplierCost: 10000 }],
      tradeDiscountType: 'FIXED',
      tradeDiscountAmountInput: 2000,
      additionalDiscountType: 'PERCENTAGE',
      additionalDiscountPercentage: 10,
      addlDiscountBase: 'GROSS',
      boxAndPostage: 0,
      taxType: 'IGST',
      taxPercentage: 5,
      roundOffEnabled: false,
    });

    // Trade = 2000 -> After Trade = 8000 -> Addl 10% of Gross (10000) = 1000 -> Net Adv = 7000
    assert.equal(res.tradeDiscountAmount, 2000);
    assert.equal(res.additionalDiscountAmount, 1000);
    assert.equal(res.netAdvertisementAmount, 7000);
    assert.equal(res.taxBreakdown.igstAmount, 350);
    assert.equal(res.netPayable, 7350);
  });

  it('blocks excessive Fixed Trade or Additional Discounts exceeding remaining balance', () => {
    const check = validateSupplierBillFinancials({
      mediaType: 'Print',
      entries: [{ releaseOrderId: 'RO-1', expectedSupplierCost: 5000, actualSupplierCost: 5000 }],
      tradeDiscountType: 'FIXED',
      tradeDiscountAmountInput: 4500,
      additionalDiscountType: 'FIXED',
      additionalDiscountAmountInput: 1000,
    });

    assert.equal(check.valid, false);
    assert.ok(check.errors.some((e) => e.includes('Additional Discount cannot exceed remaining')));
  });

  it('keeps Electronic legacy Education Cess strictly 0 unless opted in, then calculates cleanly with IGST', () => {
    const defaultElec = calculateSupplierBillTotals({
      mediaType: 'Electronic',
      entries: [{ releaseOrderId: 'RO-210', expectedSupplierCost: 70000, actualSupplierCost: 70000 }],
      tradeDiscountType: 'PERCENTAGE',
      tradeDiscountPercentage: 10,
      miscellaneousCharges: 1000,
      taxType: 'IGST',
      taxPercentage: 18,
      legacyCessEnabled: false,
      legacyCessRate: 3,
      roundOffEnabled: false,
    });

    // Net Adv = 63,000 + Misc 1,000 = 64,000 Taxable -> IGST 18% = 11,520 -> Cess = 0 -> Total = 75,520
    assert.equal(defaultElec.legacyCessAmount, 0);
    assert.equal(defaultElec.taxAmount, 11520);
    assert.equal(defaultElec.netPayable, 75520);

    const optInElec = calculateSupplierBillTotals({
      mediaType: 'Electronic',
      entries: [{ releaseOrderId: 'RO-210', expectedSupplierCost: 70000, actualSupplierCost: 70000 }],
      tradeDiscountType: 'PERCENTAGE',
      tradeDiscountPercentage: 10,
      miscellaneousCharges: 1000,
      taxType: 'IGST',
      taxPercentage: 18,
      legacyCessEnabled: true,
      legacyCessRate: 3,
      roundOffEnabled: false,
    });

    // Cess 3% on IGST (11,520) = 345.60 -> Net Payable = 75,865.60
    assert.equal(optInElec.legacyCessAmount, 345.6);
    assert.equal(optInElec.netPayable, 75865.6);
  });

  it('requires a variance reason when Actual Supplier Cost differs from Expected RO Cost', () => {
    const invalid = validateSupplierBillFinancials({
      mediaType: 'Print',
      entries: [
        {
          releaseOrderId: 'RO-209',
          releaseOrderEntryId: 'ROE-P-209',
          releaseOrderNumber: 'RO-26-27-0209',
          expectedSupplierCost: 118400,
          actualSupplierCost: 121000,
          varianceReason: '',
        },
      ],
    });
    assert.equal(invalid.valid, false);
    assert.equal(invalid.totals.costVariance, 2600);
    assert.ok(invalid.errors.some((e) => e.includes('Variance reason is required')));

    const valid = validateSupplierBillFinancials({
      mediaType: 'Print',
      entries: [
        {
          releaseOrderId: 'RO-209',
          releaseOrderEntryId: 'ROE-P-209',
          releaseOrderNumber: 'RO-26-27-0209',
          expectedSupplierCost: 118400,
          actualSupplierCost: 121000,
          varianceReason: 'Extra Sunday festival surcharge levied by publisher',
        },
      ],
    });
    assert.equal(valid.valid, true);
  });

  it('enforces reconciliation tolerance (<= ₹5 with note vs > ₹5 material mismatch block)', () => {
    const mismatch = validateSupplierBillFinancials({
      mediaType: 'Print',
      entries: [{ releaseOrderId: 'RO-1', expectedSupplierCost: 10000, actualSupplierCost: 10000 }],
      taxType: 'GST',
      taxPercentage: 5,
      roundOffEnabled: true,
      supplierInvoiceStatedTotal: 10525, // Calculated = 10500, diff = +25 (> 5)
    });
    assert.equal(mismatch.totals.reconciliationStatus, 'MATERIAL_MISMATCH');
    assert.equal(mismatch.valid, false);
    assert.ok(mismatch.errors.some((e) => e.includes('exceeds')));

    const smallNoNote = validateSupplierBillFinancials({
      mediaType: 'Print',
      entries: [{ releaseOrderId: 'RO-1', expectedSupplierCost: 10000, actualSupplierCost: 10000 }],
      taxType: 'GST',
      taxPercentage: 5,
      roundOffEnabled: true,
      supplierInvoiceStatedTotal: 10503, // diff = +3 (<= 5)
      reconciliationReason: '',
    });
    assert.equal(smallNoNote.totals.reconciliationStatus, 'WITHIN_TOLERANCE');
    assert.equal(smallNoNote.valid, false);

    const smallWithNote = validateSupplierBillFinancials({
      mediaType: 'Print',
      entries: [{ releaseOrderId: 'RO-1', expectedSupplierCost: 10000, actualSupplierCost: 10000 }],
      taxType: 'GST',
      taxPercentage: 5,
      roundOffEnabled: true,
      supplierInvoiceStatedTotal: 10503,
      reconciliationReason: 'Publisher paisa rounding adjustment',
    });
    assert.equal(smallWithNote.totals.reconciliationStatus, 'WITHIN_TOLERANCE');
    assert.equal(smallWithNote.valid, true);
  });

  it('derives payment status (Paid / Partially Paid / Unpaid / Overdue) cleanly', () => {
    const bill = {
      id: 'PB-TEST',
      lifecycleStatus: 'Recorded',
      netPayable: 50000,
      dueDate: '2026-10-15',
    };
    const allocations = [{ supplierBillId: 'PB-TEST', amount: 20000, allocationDate: '2026-10-10' }];

    const overduePartial = deriveSupplierBillPaymentSummary(bill, allocations, '2026-10-20');
    assert.equal(overduePartial.paidAmount, 20000);
    assert.equal(overduePartial.outstandingPayable, 30000);
    assert.equal(overduePartial.paymentStatus, 'Partially Paid');
    assert.equal(overduePartial.isOverdue, true);
    assert.equal(overduePartial.overdueDays, 5);

    const settled = deriveSupplierBillPaymentSummary(
      bill,
      [{ supplierBillId: 'PB-TEST', amount: 50000, allocationDate: '2026-10-12' }],
      '2026-10-20'
    );
    assert.equal(settled.outstandingPayable, 0);
    assert.equal(settled.paymentStatus, 'Paid');
    assert.equal(settled.isOverdue, false);
  });

  it('computes internal margin strictly on consistent tax-exclusive bases', () => {
    const margin = calculateMarginComparison({
      roEntries: [{ id: 'ROE-1', clientValue: 148000 }],
      supplierEntries: [{ releaseOrderEntryId: 'ROE-1', expectedSupplierCost: 118400, actualSupplierCost: 120000 }],
      linkedClientBills: [{ id: 'PCB-1', lifecycleStatus: 'Issued' }],
      supplierBillTotals: { netAdvertisementAmount: 108000 }, // after 10% trade discount on 120,000
    });

    assert.equal(margin.clientAdvertisementRevenue, 148000);
    assert.equal(margin.expectedSupplierCost, 118400);
    assert.equal(margin.actualSupplierCost, 108000);
    assert.equal(margin.supplierCostVariance, -10400);
    assert.equal(margin.estimatedGrossMargin, 29600);
    assert.equal(margin.actualGrossMargin, 40000);
    assert.equal(margin.statusLabel, 'Reconciled Margin');
  });
});
