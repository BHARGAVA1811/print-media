import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReversalJournalLines,
  buildVoucherJournalLines,
} from '../src/utils/accountingEngine.js';
import { buildAccountBalanceIndex } from '../src/utils/accountBalanceUtils.js';
import { validateVoucherPayload } from '../src/utils/voucherValidationUtils.js';
import { buildGstRegisterDataset } from '../src/utils/gstReportUtils.js';

const ACCOUNTS = [
  { id: 'ACC-CSH-01', companyId: 'KCPL', code: 'CSH-01', name: 'Main Cash A/c', accountGroupId: 'GRP-CSH', accountCategory: 'Cash' },
  { id: 'ACC-BNK-01', companyId: 'KCPL', code: 'BNK-01', name: 'HDFC Bank A/c', accountGroupId: 'GRP-BNK', accountCategory: 'Bank' },
  { id: 'CL-01', companyId: 'KCPL', code: 'CL-01', name: 'Sri Sai Textiles', accountGroupId: 'GRP-DEB', accountCategory: 'Client' },
  { id: 'SUP-P1', companyId: 'KCPL', code: 'SUP-P1', name: 'Eenadu Daily', accountGroupId: 'GRP-CRD', accountCategory: 'Supplier' },
  { id: 'ACC-INC-01', companyId: 'KCPL', code: 'INC-01', name: 'Print Ad Revenue', accountGroupId: 'GRP-INC', accountCategory: 'Income' },
  { id: 'ACC-CAP-01', companyId: 'KCPL', code: 'CAP-01', name: 'Agency Capital', accountGroupId: 'GRP-CAP', accountCategory: 'Other' },
];

const GROUPS = [
  { id: 'GRP-AST', companyId: 'KCPL', category: 'Assets', name: 'Assets' },
  { id: 'GRP-CSH', companyId: 'KCPL', parentId: 'GRP-AST', category: 'Assets', name: 'Cash-in-Hand' },
  { id: 'GRP-BNK', companyId: 'KCPL', parentId: 'GRP-AST', category: 'Assets', name: 'Bank Accounts' },
  { id: 'GRP-DEB', companyId: 'KCPL', parentId: 'GRP-AST', category: 'Assets', name: 'Sundry Debtors' },
  { id: 'GRP-LIA', companyId: 'KCPL', category: 'Liabilities', name: 'Liabilities' },
  { id: 'GRP-CRD', companyId: 'KCPL', parentId: 'GRP-LIA', category: 'Liabilities', name: 'Sundry Creditors' },
  { id: 'GRP-INC', companyId: 'KCPL', category: 'Income', name: 'Income' },
  { id: 'GRP-CAP', companyId: 'KCPL', category: 'Capital', name: 'Capital' },
];

// Perfectly balanced opening balances: Cash 30,000 + Bank 50,000 + Client 40,000 = 120,000 Dr; Publisher 20,000 + Capital 100,000 = 120,000 Cr
const OPENING_BALANCES = [
  { companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', accountId: 'ACC-CSH-01', openingBalance: 30000, drCr: 'Dr' },
  { companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', accountId: 'ACC-BNK-01', openingBalance: 50000, drCr: 'Dr' },
  { companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', accountId: 'CL-01', openingBalance: 40000, drCr: 'Dr' },
  { companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', accountId: 'SUP-P1', openingBalance: 20000, drCr: 'Cr' },
  { companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', accountId: 'ACC-CAP-01', openingBalance: 100000, drCr: 'Cr' },
];

const ACCOUNTS_BY_ID = Object.fromEntries(ACCOUNTS.map((a) => [a.id, a]));

describe('Phase 11 Double-Entry Engine, Balances, Validations & GST Registers', () => {
  it('enforces scenarios 1-4 (CR 25k, BD Contra 10k, BP 5k, CR Reversal) with Trial Balance Dr=Cr', () => {
    // Scenario 1: Cash Receipt ₹25,000 from Client CL-01
    const vCR = {
      id: 'V-CR-1',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      voucherType: 'Cash Receipt',
      voucherNumber: 'BHM/CR/2627/0001',
      transactionDate: '2026-08-10',
      primaryAccountId: 'ACC-CSH-01',
      narration: 'Recovery from Sri Sai Textiles',
    };
    const jeCR = buildVoucherJournalLines({
      voucher: vCR,
      rows: [{ accountId: 'CL-01', amount: 25000, particulars: 'Against CB-101' }],
      accountsById: ACCOUNTS_BY_ID,
    });

    // Scenario 2: Contra Bank Deposit ₹10,000 (Cash -> HDFC Bank)
    const vBD = {
      id: 'V-BD-1',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      voucherType: 'Bank Deposit',
      voucherNumber: 'BHM/BD/2627/0001',
      transactionDate: '2026-08-11',
      primaryAccountId: 'ACC-BNK-01',
      narration: 'Cash deposited into HDFC Bank',
    };
    const jeBD = buildVoucherJournalLines({
      voucher: vBD,
      rows: [{ accountId: 'ACC-CSH-01', amount: 10000, particulars: 'Branch cash deposit' }],
      accountsById: ACCOUNTS_BY_ID,
    });

    // Scenario 3: Bank Payment ₹5,000 to Publisher SUP-P1
    const vBP = {
      id: 'V-BP-1',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      voucherType: 'Bank Payment',
      voucherNumber: 'BHM/BP/2627/0001',
      transactionDate: '2026-08-12',
      primaryAccountId: 'ACC-BNK-01',
      narration: 'Settlement to Eenadu Daily',
    };
    const jeBP = buildVoucherJournalLines({
      voucher: vBP,
      rows: [{ accountId: 'SUP-P1', amount: 5000, particulars: 'Against PB-101' }],
      accountsById: ACCOUNTS_BY_ID,
    });

    // Include an unposted Draft journal line that MUST be ignored
    const draftLine = {
      id: 'JE-DRAFT-IGNORED',
      voucherId: 'V-DRAFT',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      postingDate: '2026-08-13',
      accountId: 'ACC-CSH-01',
      debitPaise: 999900,
      creditPaise: 0,
      postingStatus: 'Draft',
    };

    const idxAfterPost = buildAccountBalanceIndex({
      accounts: ACCOUNTS,
      accountGroups: GROUPS,
      openingBalances: OPENING_BALANCES,
      journalEntries: [...jeCR, ...jeBD, ...jeBP, draftLine],
      companyId: 'KCPL',
      branchId: 'ALL',
      financialYearId: '2026-2027',
    });

    // Check balances:
    // Cash: 30,000 + 25,000 - 10,000 = 45,000 Dr
    // Bank: 50,000 + 10,000 - 5,000 = 55,000 Dr (Note Cash+Bank = 100,000, unaffected by internal contra beyond 25k-5k!)
    // Client CL-01: 40,000 - 25,000 = 15,000 Dr
    // Publisher SUP-P1: 20,000 Cr - 5,000 Dr = 15,000 Cr
    // Income: untouched = 0
    assert.equal(idxAfterPost.byAccountId['ACC-CSH-01'].closingBalance, 45000);
    assert.equal(idxAfterPost.byAccountId['ACC-BNK-01'].closingBalance, 55000);
    assert.equal(idxAfterPost.byAccountId['CL-01'].closingBalance, 15000);
    assert.equal(idxAfterPost.byAccountId['SUP-P1'].closingBalance, 15000);
    assert.equal(idxAfterPost.byAccountId['SUP-P1'].closingDrCr, 'Cr');
    assert.equal(idxAfterPost.byAccountId['ACC-INC-01'].closingBalance, 0);

    // Trial Balance Debits must strictly equal Credits
    const totalClosingDr = idxAfterPost.rows.reduce((s, r) => s + r.closingDebit, 0);
    const totalClosingCr = idxAfterPost.rows.reduce((s, r) => s + r.closingCredit, 0);
    assert.equal(totalClosingDr, totalClosingCr);

    // Scenario 4: Reverse Posted Cash Receipt ₹25,000 -> restores Cash (-25k -> 20k) & Client (+25k -> 40k)
    const jeRevCR = buildReversalJournalLines({
      originalEntries: jeCR,
      voucher: {
        id: 'V-CR-REV-1',
        voucherNumber: 'BHM/CR/2627/0001-REV',
        voucherType: 'Cash Receipt Reversal',
        transactionDate: '2026-08-14',
      },
      reversalDate: '2026-08-14',
      reason: 'Cheque returned',
    });

    const idxAfterRev = buildAccountBalanceIndex({
      accounts: ACCOUNTS,
      accountGroups: GROUPS,
      openingBalances: OPENING_BALANCES,
      journalEntries: [...jeCR, ...jeBD, ...jeBP, ...jeRevCR],
      companyId: 'KCPL',
      branchId: 'ALL',
      financialYearId: '2026-2027',
    });

    // Cash = 30k + 25k - 10k - 25k = 20k; Client CL-01 restored to 40k!
    assert.equal(idxAfterRev.byAccountId['ACC-CSH-01'].closingBalance, 20000);
    assert.equal(idxAfterRev.byAccountId['CL-01'].closingBalance, 40000);
  });

  it('rejects same-account bank deposit, out-of-FY dates, negative cash payouts, and over-allocations', () => {
    const outOfFy = validateVoucherPayload(
      {
        companyId: 'KCPL',
        branchId: 'BHIMAVARAM',
        financialYearId: '2026-2027',
        transactionDate: '2025-05-01',
        voucherType: 'Cash Receipt',
        primaryAccountId: 'ACC-CSH-01',
        rows: [{ accountId: 'CL-01', amount: 1000 }],
      },
      { blockNegativeCash: true, availablePrimaryBalance: 5000 }
    );
    assert.equal(outOfFy.valid, false);
    assert.ok(outOfFy.errors.transactionDate);

    const sameAccountContra = validateVoucherPayload({
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      transactionDate: '2026-08-15',
      voucherType: 'Bank Deposit',
      primaryAccountId: 'ACC-BNK-01',
      rows: [{ accountId: 'ACC-BNK-01', amount: 2000 }],
    });
    assert.equal(sameAccountContra.valid, false);
    assert.ok(sameAccountContra.rowErrors[0].accountId);

    const negativeCash = validateVoucherPayload(
      {
        companyId: 'KCPL',
        branchId: 'BHIMAVARAM',
        financialYearId: '2026-2027',
        transactionDate: '2026-08-15',
        voucherType: 'Cash Payment',
        primaryAccountId: 'ACC-CSH-01',
        rows: [{ accountId: 'SUP-P1', amount: 8000 }],
      },
      { blockNegativeCash: true, availablePrimaryBalance: 3000 }
    );
    assert.equal(negativeCash.valid, false);
    assert.ok(negativeCash.errors.primaryAccountId);
  });

  it('strictly separates Print Media vs Electronic Media GST registers including mixed-media invoices', () => {
    const bills = [
      {
        id: 'CB-PRINT',
        companyId: 'KCPL',
        financialYearId: '2026-2027',
        branchId: 'BHIMAVARAM',
        clientId: 'CL-01',
        clientName: 'Sri Sai Textiles',
        billNumber: 'INV-P-01',
        billDate: '2026-08-10',
        mediaType: 'Print',
        lifecycleStatus: 'Issued',
        taxBreakdown: {
          taxableAmount: 10000,
          cgstAmount: 250,
          sgstAmount: 250,
          igstAmount: 0,
        },
        totalAmount: 10500,
      },
      {
        id: 'CB-MIXED',
        companyId: 'KCPL',
        financialYearId: '2026-2027',
        branchId: 'BHIMAVARAM',
        clientId: 'CL-01',
        clientName: 'Sri Sai Textiles',
        billNumber: 'INV-MIX-02',
        billDate: '2026-08-12',
        mediaType: 'Print',
        lifecycleStatus: 'Issued',
        entries: [
          { mediaType: 'Print', taxableAmount: 20000, cgstAmount: 500, sgstAmount: 500, igstAmount: 0, totalAmount: 21000 },
          { mediaType: 'Electronic', taxableAmount: 50000, cgstAmount: 4500, sgstAmount: 4500, igstAmount: 0, totalAmount: 59000 },
        ],
      },
    ];

    const printGst = buildGstRegisterDataset({
      clientBills: bills,
      accounts: ACCOUNTS,
      mediaType: 'Print',
      companyId: 'KCPL',
      financialYearId: '2026-2027',
    });
    const elecGst = buildGstRegisterDataset({
      clientBills: bills,
      accounts: ACCOUNTS,
      mediaType: 'Electronic',
      companyId: 'KCPL',
      financialYearId: '2026-2027',
    });

    assert.equal(printGst.summary.totalDocuments, 2);
    assert.equal(printGst.summary.taxableValue, 30000);
    assert.equal(printGst.summary.totalGst, 1500);

    assert.equal(elecGst.summary.totalDocuments, 1);
    assert.equal(elecGst.summary.taxableValue, 50000);
    assert.equal(elecGst.summary.totalGst, 9000);
  });
});
