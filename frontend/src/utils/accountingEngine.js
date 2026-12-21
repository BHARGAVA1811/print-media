/**
 * Canonical Double-Entry Journal Generator (Phase 11).
 * Builds balanced Debit/Credit journal entry pairs using integer paise arithmetic.
 * Validates Total Debits == Total Credits before returning lines.
 */

import { fromPaise, toPaise } from './clientBillCalculationUtils.js';
import { assertBalancedJournalLines } from './accountingCalculationUtils.js';

export function buildVoucherJournalLines({
  voucher,
  rows = [],
  accountsById = {},
  actor = 'admin',
}) {
  if (!voucher) throw new Error('Voucher is required to build journal entries.');
  const lines = [];
  const primaryAcc = accountsById[voucher.primaryAccountId];
  const primaryName = primaryAcc?.name || voucher.primaryAccountName || voucher.primaryAccountId;
  const nowIso = new Date().toISOString();

  // Receipt vs Deposit (Dr Primary Cash/Bank, Cr Row Accounts)
  // Payment (Dr Row Accounts, Cr Primary Cash/Bank)
  const primaryIsDebit =
    voucher.voucherType === 'Cash Receipt' || voucher.voucherType === 'Bank Deposit';

  let grandTotalPaise = 0;

  rows.forEach((row, index) => {
    const amtPaise = Math.max(0, toPaise(row.amount || 0));
    if (amtPaise <= 0) return;
    grandTotalPaise += amtPaise;
    const rowAcc = accountsById[row.accountId];
    const rowAccName = rowAcc?.name || row.accountName || row.accountId;

    lines.push({
      id: `JE-${voucher.id}-R${index + 1}`,
      voucherId: voucher.id,
      voucherNumber: voucher.voucherNumber,
      sourceDocumentId: row.sourceDocumentId || voucher.id,
      sourceModule: row.sourceModule || 'Accounts',
      sourceDocumentType: voucher.voucherType,
      companyId: voucher.companyId,
      branchId: voucher.branchId,
      financialYearId: voucher.financialYearId,
      postingDate: voucher.transactionDate,
      accountId: row.accountId,
      accountName: rowAccName,
      debitPaise: primaryIsDebit ? 0 : amtPaise,
      creditPaise: primaryIsDebit ? amtPaise : 0,
      debitAmount: primaryIsDebit ? 0 : fromPaise(amtPaise),
      creditAmount: primaryIsDebit ? fromPaise(amtPaise) : 0,
      narration: row.particulars || row.narration || voucher.narration || `${voucher.voucherType} — ${primaryName}`,
      reference: row.chequeNumber || voucher.referenceNumber || voucher.voucherNumber,
      postingStatus: 'Posted',
      createdBy: actor,
      createdAt: nowIso,
    });
  });

  if (grandTotalPaise <= 0) {
    throw new Error('Cannot generate accounting entries for a zero-amount voucher.');
  }

  // Balanced offset leg for Cash or Bank primary account
  lines.unshift({
    id: `JE-${voucher.id}-P0`,
    voucherId: voucher.id,
    voucherNumber: voucher.voucherNumber,
    sourceDocumentId: voucher.id,
    sourceModule: 'Accounts',
    sourceDocumentType: voucher.voucherType,
    companyId: voucher.companyId,
    branchId: voucher.branchId,
    financialYearId: voucher.financialYearId,
    postingDate: voucher.transactionDate,
    accountId: voucher.primaryAccountId,
    accountName: primaryName,
    debitPaise: primaryIsDebit ? grandTotalPaise : 0,
    creditPaise: primaryIsDebit ? 0 : grandTotalPaise,
    debitAmount: primaryIsDebit ? fromPaise(grandTotalPaise) : 0,
    creditAmount: primaryIsDebit ? 0 : fromPaise(grandTotalPaise),
    narration: voucher.narration || `${voucher.voucherType} (${voucher.voucherNumber})`,
    reference: voucher.referenceNumber || voucher.voucherNumber,
    postingStatus: 'Posted',
    createdBy: actor,
    createdAt: nowIso,
  });

  assertBalancedJournalLines(lines);
  return lines;
}

export function buildReversalJournalLines({
  originalEntries = [],
  voucher,
  reversalDate,
  reason,
  actor = 'admin',
}) {
  if (!originalEntries.length) {
    throw new Error('No posted journal entries found to reverse.');
  }
  const nowIso = new Date().toISOString();
  const reversed = originalEntries.map((entry, idx) => ({
    ...entry,
    id: `JE-REV-${voucher.id}-${idx + 1}`,
    postingDate: reversalDate,
    debitPaise: entry.creditPaise ?? toPaise(entry.creditAmount || 0),
    creditPaise: entry.debitPaise ?? toPaise(entry.debitAmount || 0),
    debitAmount: entry.creditAmount || fromPaise(entry.creditPaise || 0),
    creditAmount: entry.debitAmount || fromPaise(entry.debitPaise || 0),
    narration: `REVERSAL (${voucher.voucherNumber}): ${reason}`,
    reference: `REV-${voucher.voucherNumber}`,
    isReversal: true,
    reversedEntryId: entry.id,
    postingStatus: 'Posted',
    createdBy: actor,
    createdAt: nowIso,
  }));

  assertBalancedJournalLines(reversed);
  return reversed;
}

export function buildBillingInvoiceJournalLines({
  bill,
  mapping,
  accountsById = {},
  actor = 'admin',
}) {
  if (!bill || (bill.lifecycleStatus || 'Issued') !== 'Issued') {
    throw new Error('Only Issued Client Invoices are eligible for accounting posting.');
  }
  if (!mapping?.receivableAccountId && !bill.clientId) {
    throw new Error('Missing Client Receivable account mapping.');
  }
  if (!mapping?.advertisingRevenueAccountId) {
    throw new Error('Missing Advertising Revenue account mapping.');
  }

  const clientAccId = bill.clientId || mapping.receivableAccountId;
  const revAccId = mapping.advertisingRevenueAccountId;
  const outputTaxAccId = mapping.outputGstAccountId;

  const grandTotalPaise = toPaise(bill.totalAmount ?? bill.grandTotal ?? 0);
  const taxBreak = bill.taxBreakdown || {};
  const totalTaxPaise =
    toPaise(taxBreak.cgstAmount || 0) +
    toPaise(taxBreak.sgstAmount || 0) +
    toPaise(taxBreak.igstAmount || 0) +
    toPaise(taxBreak.cessAmount || 0);

  const revenuePaise = Math.max(0, grandTotalPaise - totalTaxPaise);
  const nowIso = new Date().toISOString();
  const postDate = bill.billDate || bill.transactionDate;

  if (totalTaxPaise > 0 && !outputTaxAccId) {
    throw new Error('Missing Output GST account mapping for taxed invoice.');
  }

  const lines = [
    {
      id: `JE-CB-${bill.id}-DR`,
      voucherId: '',
      voucherNumber: bill.billNumber,
      sourceDocumentId: bill.id,
      sourceModule: 'Client Billing',
      sourceDocumentType: `${bill.mediaType} Client Invoice`,
      companyId: bill.companyId,
      branchId: bill.branchId,
      financialYearId: bill.financialYearId,
      postingDate: postDate,
      accountId: clientAccId,
      accountName: accountsById[clientAccId]?.name || bill.clientName || clientAccId,
      debitPaise: grandTotalPaise,
      creditPaise: 0,
      debitAmount: fromPaise(grandTotalPaise),
      creditAmount: 0,
      narration: `${bill.mediaType} Client Invoice ${bill.billNumber}`,
      reference: bill.billNumber,
      postingStatus: 'Posted',
      createdBy: actor,
      createdAt: nowIso,
    },
    {
      id: `JE-CB-${bill.id}-REV`,
      voucherId: '',
      voucherNumber: bill.billNumber,
      sourceDocumentId: bill.id,
      sourceModule: 'Client Billing',
      sourceDocumentType: `${bill.mediaType} Client Invoice`,
      companyId: bill.companyId,
      branchId: bill.branchId,
      financialYearId: bill.financialYearId,
      postingDate: postDate,
      accountId: revAccId,
      accountName: accountsById[revAccId]?.name || 'Advertising Revenue',
      debitPaise: 0,
      creditPaise: revenuePaise,
      debitAmount: 0,
      creditAmount: fromPaise(revenuePaise),
      narration: `Revenue — ${bill.billNumber}`,
      reference: bill.billNumber,
      postingStatus: 'Posted',
      createdBy: actor,
      createdAt: nowIso,
    },
  ];

  if (totalTaxPaise > 0) {
    lines.push({
      id: `JE-CB-${bill.id}-TAX`,
      voucherId: '',
      voucherNumber: bill.billNumber,
      sourceDocumentId: bill.id,
      sourceModule: 'Client Billing',
      sourceDocumentType: `${bill.mediaType} Client Invoice`,
      companyId: bill.companyId,
      branchId: bill.branchId,
      financialYearId: bill.financialYearId,
      postingDate: postDate,
      accountId: outputTaxAccId,
      accountName: accountsById[outputTaxAccId]?.name || 'Output GST Payable',
      debitPaise: 0,
      creditPaise: totalTaxPaise,
      debitAmount: 0,
      creditAmount: fromPaise(totalTaxPaise),
      narration: `Output GST — ${bill.billNumber}`,
      reference: bill.billNumber,
      postingStatus: 'Posted',
      createdBy: actor,
      createdAt: nowIso,
    });
  }

  assertBalancedJournalLines(lines);
  return lines;
}

export function buildSupplierBillJournalLines({
  bill,
  mapping,
  accountsById = {},
  actor = 'admin',
}) {
  if (!bill || (bill.lifecycleStatus || 'Recorded') !== 'Recorded') {
    throw new Error('Only Recorded Supplier Bills are eligible for accounting posting.');
  }
  const expAccId =
    bill.mediaType === 'Electronic'
      ? mapping?.channelExpenseAccountId || mapping?.mediaExpenseAccountId
      : mapping?.publisherExpenseAccountId || mapping?.mediaExpenseAccountId;

  if (!expAccId) {
    throw new Error('Missing Media Purchase Expense account mapping.');
  }

  const supplierAccId = bill.supplierId;
  const inputTaxAccId = mapping?.inputGstAccountId;
  const netPayablePaise = toPaise(bill.netPayable ?? bill.netAmount ?? 0);
  const taxBreak = bill.taxBreakdown || {};
  const totalTaxPaise =
    toPaise(taxBreak.cgstAmount || 0) +
    toPaise(taxBreak.sgstAmount || 0) +
    toPaise(taxBreak.igstAmount || 0) +
    toPaise(taxBreak.cessAmount || 0);
  const expensePaise = Math.max(0, netPayablePaise - totalTaxPaise);
  const nowIso = new Date().toISOString();
  const postDate = bill.billDate || bill.transactionDate;

  if (totalTaxPaise > 0 && !inputTaxAccId) {
    throw new Error('Missing Input GST account mapping for taxed supplier bill.');
  }

  const lines = [
    {
      id: `JE-SB-${bill.id}-EXP`,
      voucherId: '',
      voucherNumber: bill.internalReferenceNumber || bill.billNumber,
      sourceDocumentId: bill.id,
      sourceModule: 'Supplier Billing',
      sourceDocumentType: `${bill.mediaType} Supplier Bill`,
      companyId: bill.companyId,
      branchId: bill.branchId,
      financialYearId: bill.financialYearId,
      postingDate: postDate,
      accountId: expAccId,
      accountName: accountsById[expAccId]?.name || 'Media Purchase Expense',
      debitPaise: expensePaise,
      creditPaise: 0,
      debitAmount: fromPaise(expensePaise),
      creditAmount: 0,
      narration: `${bill.mediaType} Cost — ${bill.supplierBillNumber || bill.billNumber}`,
      reference: bill.supplierBillNumber || bill.billNumber,
      postingStatus: 'Posted',
      createdBy: actor,
      createdAt: nowIso,
    },
  ];

  if (totalTaxPaise > 0) {
    lines.push({
      id: `JE-SB-${bill.id}-TAX`,
      voucherId: '',
      voucherNumber: bill.internalReferenceNumber || bill.billNumber,
      sourceDocumentId: bill.id,
      sourceModule: 'Supplier Billing',
      sourceDocumentType: `${bill.mediaType} Supplier Bill`,
      companyId: bill.companyId,
      branchId: bill.branchId,
      financialYearId: bill.financialYearId,
      postingDate: postDate,
      accountId: inputTaxAccId,
      accountName: accountsById[inputTaxAccId]?.name || 'Input GST Eligible',
      debitPaise: totalTaxPaise,
      creditPaise: 0,
      debitAmount: fromPaise(totalTaxPaise),
      creditAmount: 0,
      narration: `Input GST — ${bill.supplierBillNumber || bill.billNumber}`,
      reference: bill.supplierBillNumber || bill.billNumber,
      postingStatus: 'Posted',
      createdBy: actor,
      createdAt: nowIso,
    });
  }

  lines.push({
    id: `JE-SB-${bill.id}-CR`,
    voucherId: '',
    voucherNumber: bill.internalReferenceNumber || bill.billNumber,
    sourceDocumentId: bill.id,
    sourceModule: 'Supplier Billing',
    sourceDocumentType: `${bill.mediaType} Supplier Bill`,
    companyId: bill.companyId,
    branchId: bill.branchId,
    financialYearId: bill.financialYearId,
    postingDate: postDate,
    accountId: supplierAccId,
    accountName: accountsById[supplierAccId]?.name || bill.supplierName || supplierAccId,
    debitPaise: 0,
    creditPaise: netPayablePaise,
    debitAmount: 0,
    creditAmount: fromPaise(netPayablePaise),
    narration: `${bill.mediaType} Bill — ${bill.supplierBillNumber || bill.billNumber}`,
    reference: bill.supplierBillNumber || bill.billNumber,
    postingStatus: 'Posted',
    createdBy: actor,
    createdAt: nowIso,
  });

  assertBalancedJournalLines(lines);
  return lines;
}
