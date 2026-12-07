import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  amountToIndianWords,
  calculateClientBillTotals,
  deriveClientBillPaymentSummary,
  validateClientBillFinancials,
} from '../src/utils/clientBillCalculationUtils.js';

describe('Phase 7 Client Bill Financial Calculation Engine', () => {
  it('computes Print Media bill components without double-counting design charges + CGST/SGST', () => {
    const entries = [
      {
        releaseOrderId: 'RO-209',
        releaseOrderEntryId: 'ROE-P-209',
        baseValue: 117000,
        extraAmount: 29250,
        designCharges: 1750,
        clientValue: 148000,
      },
    ];

    const res = calculateClientBillTotals({
      entries,
      otherCharges: 1000,
      discountType: 'PERCENTAGE',
      discountPercentage: 10,
      taxType: 'GST',
      taxPercentage: 5,
      roundOffEnabled: true,
    });

    assert.equal(res.advertisementBaseValue, 117000);
    assert.equal(res.extraCharges, 29250);
    assert.equal(res.billValue, 146250);
    assert.equal(res.designCharges, 1750);
    assert.equal(res.otherCharges, 1000);
    assert.equal(res.grossAmount, 149000);
    assert.equal(res.discountAmount, 14900);
    assert.equal(res.taxableValue, 134100);
    assert.equal(res.taxBreakdown.cgstAmount, 3352.5);
    assert.equal(res.taxBreakdown.sgstAmount, 3352.5);
    assert.equal(res.taxBreakdown.igstAmount, 0);
    assert.equal(res.taxAmount, 6705);
    assert.equal(res.grandTotal, 140805);
  });

  it('supports Fixed discount, IGST treatment, and Round Off cleanly without simultaneous CGST+IGST', () => {
    const entries = [
      {
        releaseOrderId: 'RO-210',
        releaseOrderEntryId: 'ROE-E-210-1',
        baseValue: 87000,
        extraAmount: 0,
        designCharges: 1500,
        clientValue: 88500,
      },
      {
        releaseOrderId: 'RO-210',
        releaseOrderEntryId: 'ROE-E-210-2',
        baseValue: 85500,
        extraAmount: 0,
        designCharges: 1000,
        clientValue: 86500,
      },
    ];

    const res = calculateClientBillTotals({
      entries,
      otherCharges: 0,
      discountType: 'FIXED',
      discountAmountInput: 5000,
      taxType: 'IGST',
      taxPercentage: 18,
      roundOffEnabled: true,
    });

    assert.equal(res.selectedROCount, 1);
    assert.equal(res.selectedEntryCount, 2);
    assert.equal(res.billValue, 172500);
    assert.equal(res.designCharges, 2500);
    assert.equal(res.grossAmount, 175000);
    assert.equal(res.discountAmount, 5000);
    assert.equal(res.taxableValue, 170000);
    assert.equal(res.taxBreakdown.cgstAmount, 0);
    assert.equal(res.taxBreakdown.sgstAmount, 0);
    assert.equal(res.taxBreakdown.igstAmount, 30600);
    assert.equal(res.grandTotal, 200600);
  });

  it('handles line-level mixed tax rates cleanly without NaN or negative totals', () => {
    const entries = [
      { releaseOrderId: 'RO-1', advertisementBaseValue: 10000, extraCharges: 0, designCharges: 0, taxRate: 5 },
      { releaseOrderId: 'RO-2', advertisementBaseValue: 10000, extraCharges: 0, designCharges: 0, taxRate: 18 },
    ];

    const res = calculateClientBillTotals({
      entries,
      taxType: 'GST',
      taxPercentage: 5,
      roundOffEnabled: true,
    });

    assert.equal(res.taxBreakdown.isMixedLineRates, true);
    assert.equal(res.taxAmount, 2300); // 500 (5% of 10k) + 1800 (18% of 10k)
    assert.equal(res.grandTotal, 22300);
  });

  it('validates Others description, adjustment reason, excessive fixed discount, and Bill Value drift', () => {
    const invalidRes = validateClientBillFinancials({
      entries: [{ baseValue: 50000, extraAmount: 0, designCharges: 0 }],
      otherCharges: 500,
      otherChargesDescription: '',
      discountType: 'FIXED',
      discountAmountInput: 60000,
      adjustmentReason: '',
      overrideBillValue: 40000,
    });

    assert.equal(invalidRes.valid, false);
    assert.ok(invalidRes.errors.some((e) => e.includes('Others Description')));
    assert.ok(invalidRes.errors.some((e) => e.includes('cannot exceed Gross Amount')));
    assert.ok(invalidRes.errors.some((e) => e.includes('Bill Value')));
  });

  it('derives payment status and Overdue flag from allocations without inventing collections', () => {
    const bill = { id: 'CB-1', grandTotal: 100000, dueDate: '2026-10-15', lifecycleStatus: 'Issued' };
    const unpaid = deriveClientBillPaymentSummary(bill, [], '2026-11-01');
    assert.equal(unpaid.receivedAmount, 0);
    assert.equal(unpaid.outstandingAmount, 100000);
    assert.equal(unpaid.paymentStatus, 'Unpaid');
    assert.equal(unpaid.isOverdue, true);

    const partial = deriveClientBillPaymentSummary(
      bill,
      [{ clientBillId: 'CB-1', allocationDate: '2026-10-20', amount: 40000 }],
      '2026-11-01'
    );
    assert.equal(partial.receivedAmount, 40000);
    assert.equal(partial.outstandingAmount, 60000);
    assert.equal(partial.paymentStatus, 'Partially Paid');
    assert.equal(partial.isOverdue, true);

    const paid = deriveClientBillPaymentSummary(
      bill,
      [{ clientBillId: 'CB-1', allocationDate: '2026-10-20', amount: 100000 }],
      '2026-11-01'
    );
    assert.equal(paid.outstandingAmount, 0);
    assert.equal(paid.paymentStatus, 'Paid');
    assert.equal(paid.isOverdue, false);
  });

  it('formats Indian Rupee invoice totals accurately into Indian words', () => {
    assert.equal(amountToIndianWords(299250), 'Rupees Two Lakh Ninety Nine Thousand Two Hundred Fifty Only');
  });
});
