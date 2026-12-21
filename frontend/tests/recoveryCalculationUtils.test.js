import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEffectiveAllocationIndex,
  calculateAgeingBuckets,
  calculateClientOutstanding,
  calculateInvoiceOutstanding,
  calculateOverdueDays,
  classifyRecoveryAgeingBucket,
  deriveFollowUpDisplayState,
} from '../src/utils/recoveryCalculationUtils.js';

describe('Phase 9 Recovery & Accounts Receivable Calculation Engine', () => {
  it('computes partial, full, multiple receipt allocations and credit adjustments using exact asOnDate cutoffs', () => {
    const bills = [
      { id: 'B-1', billDate: '2026-08-01', dueDate: '2026-08-31', grandTotal: 100000, lifecycleStatus: 'Issued' },
      { id: 'B-2', billDate: '2026-10-01', dueDate: '2026-10-31', grandTotal: 50000, lifecycleStatus: 'Issued' },
      { id: 'B-3', billDate: '2026-12-05', dueDate: '2027-01-04', grandTotal: 30000, lifecycleStatus: 'Issued' },
    ];
    const receipts = [
      { id: 'R-1', clientId: 'C-1', transactionDate: '2026-09-10', amount: 40000, status: 'Posted' },
      { id: 'R-2', clientId: 'C-1', transactionDate: '2026-11-05', amount: 25000, status: 'Posted' },
      { id: 'R-REV', clientId: 'C-1', transactionDate: '2026-10-15', amount: 20000, status: 'Reversed', reversedAt: '2026-11-01' },
      { id: 'R-DFT', clientId: 'C-1', transactionDate: '2026-10-20', amount: 15000, status: 'Draft' },
    ];
    const allocs = [
      { id: 'A-1', receiptId: 'R-1', clientBillId: 'B-1', allocationDate: '2026-09-10', amount: 40000 },
      { id: 'A-2', receiptId: 'R-2', clientBillId: 'B-1', allocationDate: '2026-11-05', amount: 25000 },
      // Duplicate ID must never double count
      { id: 'A-2', receiptId: 'R-2', clientBillId: 'B-1', allocationDate: '2026-11-05', amount: 25000 },
      { id: 'A-3', receiptId: 'R-REV', clientBillId: 'B-2', allocationDate: '2026-10-15', amount: 20000 },
      { id: 'A-4', receiptId: 'R-DFT', clientBillId: 'B-2', allocationDate: '2026-10-20', amount: 15000 },
    ];
    const credits = [
      { id: 'CRN-1', clientBillId: 'B-2', effectiveDate: '2026-11-10', amount: 10000, status: 'Posted' },
    ];

    // Historical reporting date 2026-10-25: R-REV wasn't reversed yet (reversedAt 2026-11-01 > 2026-10-25), R-2 wasn't received yet, B-3 wasn't issued yet!
    const histIdx = buildEffectiveAllocationIndex({
      receiptAllocations: allocs,
      cashReceipts: receipts,
      creditAdjustments: credits,
      asOnDate: '2026-10-25',
    });

    const histB1 = calculateInvoiceOutstanding(bills[0], { asOnDate: '2026-10-25', allocationIndex: histIdx });
    assert.equal(histB1.receivedAmount, 40000);
    assert.equal(histB1.outstandingAmount, 60000);
    assert.equal(histB1.paymentStatus, 'Partially Paid');
    assert.equal(histB1.isOverdue, true);
    assert.equal(histB1.overdueDays, 55);

    const histB2 = calculateInvoiceOutstanding(bills[1], { asOnDate: '2026-10-25', allocationIndex: histIdx });
    assert.equal(histB2.receivedAmount, 20000); // R-REV valid on 2026-10-25; R-DFT ignored
    assert.equal(histB2.creditAdjustments, 0); // CRN-1 dated 2026-11-10 excluded
    assert.equal(histB2.outstandingAmount, 30000);
    assert.equal(histB2.isOverdue, false); // Due 2026-10-31 > 2026-10-25

    const histB3 = calculateInvoiceOutstanding(bills[2], { asOnDate: '2026-10-25', allocationIndex: histIdx });
    assert.equal(histB3.isActiveReceivable, false);

    // Current date 2026-12-03: R-2 applies, R-REV reversed, CRN-1 applies, B-3 excluded (2026-12-05)
    const curIdx = buildEffectiveAllocationIndex({
      receiptAllocations: allocs,
      cashReceipts: receipts,
      creditAdjustments: credits,
      asOnDate: '2026-12-03',
    });

    const curB1 = calculateInvoiceOutstanding(bills[0], { asOnDate: '2026-12-03', allocationIndex: curIdx });
    assert.equal(curB1.receivedAmount, 65000);
    assert.equal(curB1.outstandingAmount, 35000);
    assert.equal(curB1.ageingBucket, 'above_90'); // 94 days overdue

    const curB2 = calculateInvoiceOutstanding(bills[1], { asOnDate: '2026-12-03', allocationIndex: curIdx });
    assert.equal(curB2.receivedAmount, 0);
    assert.equal(curB2.creditAdjustments, 10000);
    assert.equal(curB2.outstandingAmount, 40000);
    assert.equal(curB2.ageingBucket, '31_60'); // 33 days overdue
  });

  it('handles overpayments, cancelled/draft invoices, missing due dates, and due-today boundaries accurately', () => {
    const overpaid = { id: 'B-OP', billDate: '2026-10-01', dueDate: '2026-10-31', grandTotal: 10000, lifecycleStatus: 'Issued' };
    const allocs = [{ id: 'A-OP', receiptId: 'R-OP', clientBillId: 'B-OP', allocationDate: '2026-10-15', amount: 12500 }];
    const receipts = [{ id: 'R-OP', transactionDate: '2026-10-15', amount: 15000, status: 'Posted' }];

    const opRes = calculateInvoiceOutstanding(overpaid, {
      receiptAllocations: allocs,
      cashReceipts: receipts,
      asOnDate: '2026-12-03',
    });
    assert.equal(opRes.outstandingAmount, 0);
    assert.equal(opRes.overpaymentCredit, 2500);
    assert.equal(opRes.paymentStatus, 'Paid');

    // Draft and Cancelled invoices produce 0 receivables
    const draft = calculateInvoiceOutstanding({ id: 'B-D', billDate: '2026-11-01', grandTotal: 50000, lifecycleStatus: 'Draft' });
    assert.equal(draft.isActiveReceivable, false);
    assert.equal(draft.outstandingAmount, 0);

    const cancelled = calculateInvoiceOutstanding({
      id: 'B-C',
      billDate: '2026-10-01',
      grandTotal: 50000,
      lifecycleStatus: 'Cancelled',
      cancelledAt: '2026-11-01T10:00:00Z',
    }, { asOnDate: '2026-12-03' });
    assert.equal(cancelled.isActiveReceivable, false);
    assert.equal(cancelled.outstandingAmount, 0);

    // Missing due date -> 'unknown', NOT overdue
    const noDue = calculateInvoiceOutstanding(
      { id: 'B-ND', billDate: '2026-06-01', dueDate: '', grandTotal: 25000, lifecycleStatus: 'Issued' },
      { asOnDate: '2026-12-03' }
    );
    assert.equal(noDue.hasDueDate, false);
    assert.equal(noDue.isOverdue, false);
    assert.equal(noDue.ageingBucket, 'unknown');

    // Due today -> 0 overdue days -> 'not_due', NOT overdue
    const dueToday = calculateInvoiceOutstanding(
      { id: 'B-DT', billDate: '2026-11-03', dueDate: '2026-12-03', grandTotal: 18000, lifecycleStatus: 'Issued' },
      { asOnDate: '2026-12-03' }
    );
    assert.equal(dueToday.overdueDays, 0);
    assert.equal(dueToday.isOverdue, false);
    assert.equal(dueToday.ageingBucket, 'not_due');
  });

  it('enforces exact bucket boundaries (0, 30, 31, 60, 61, 90, 91) and sum equality across buckets', () => {
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 0, hasDueDate: true }), 'not_due');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 1, hasDueDate: true }), '1_30');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 30, hasDueDate: true }), '1_30');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 31, hasDueDate: true }), '31_60');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 60, hasDueDate: true }), '31_60');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 61, hasDueDate: true }), '61_90');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 90, hasDueDate: true }), '61_90');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 91, hasDueDate: true }), 'above_90');
    assert.equal(classifyRecoveryAgeingBucket({ overdueDays: 120, hasDueDate: false }), 'unknown');

    // Invoice Date ageing calculates invoice age rather than overdue days
    const invAge = calculateOverdueDays(
      { billDate: '2026-10-01', dueDate: '2026-12-20' },
      '2026-12-03',
      'Invoice Date'
    );
    assert.equal(invAge, 63);

    const openInvoices = [
      { outstandingAmount: 1000.25, ageingBucket: 'not_due' },
      { outstandingAmount: 2500.50, ageingBucket: '1_30' },
      { outstandingAmount: 3500.25, ageingBucket: '61_90' },
      { outstandingAmount: 5000.00, ageingBucket: 'above_90' },
    ];
    const res = calculateAgeingBuckets(openInvoices);
    const bucketSum = res.buckets.reduce((s, b) => s + b.amount, 0);
    assert.equal(res.totalOutstanding, 12001);
    assert.equal(bucketSum, 12001);
  });

  it('tracks unapplied client advances separately without silently reducing unpaid invoices', () => {
    const receipts = [
      { id: 'R-ADV', clientId: 'C-1', transactionDate: '2026-11-20', amount: 60000, status: 'Posted' },
    ];
    const allocs = [
      { id: 'A-1', receiptId: 'R-ADV', clientBillId: 'B-1', allocationDate: '2026-11-20', amount: 35000 },
    ];
    const index = buildEffectiveAllocationIndex({
      receiptAllocations: allocs,
      cashReceipts: receipts,
      asOnDate: '2026-12-03',
    });
    const inv1 = {
      ...calculateInvoiceOutstanding(
        { id: 'B-1', billDate: '2026-10-01', dueDate: '2026-10-31', grandTotal: 35000, lifecycleStatus: 'Issued' },
        { asOnDate: '2026-12-03', allocationIndex: index }
      ),
      id: 'B-1',
      billDate: '2026-10-01',
    };
    const inv2 = {
      ...calculateInvoiceOutstanding(
        { id: 'B-2', billDate: '2026-11-01', dueDate: '2026-11-20', grandTotal: 50000, lifecycleStatus: 'Issued' },
        { asOnDate: '2026-12-03', allocationIndex: index }
      ),
      id: 'B-2',
      billDate: '2026-11-01',
    };

    const clientSummary = calculateClientOutstanding({
      clientInvoices: [inv1, inv2],
      clientReceipts: receipts,
      allocationIndex: index,
      asOnDate: '2026-12-03',
    });

    assert.equal(clientSummary.outstandingAmount, 50000);
    assert.equal(clientSummary.overdueAmount, 50000);
    assert.equal(clientSummary.unappliedAdvance, 25000);
  });

  it('derives follow-up display state (Due Today, Overdue, Upcoming, Completed) accurately', () => {
    assert.equal(deriveFollowUpDisplayState({ status: 'Scheduled', followUpDate: '2026-12-03' }, '2026-12-03').category, 'Due Today');
    assert.equal(deriveFollowUpDisplayState({ status: 'Scheduled', followUpDate: '2026-12-01' }, '2026-12-03').category, 'Overdue');
    assert.equal(deriveFollowUpDisplayState({ status: 'Payment Promised', followUpDate: '2026-12-10' }, '2026-12-03').category, 'Upcoming');
    assert.equal(deriveFollowUpDisplayState({ status: 'Completed', followUpDate: '2026-11-01' }, '2026-12-03').category, 'Completed');
  });
});
