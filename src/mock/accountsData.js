/**
 * Phase 11 Accounts Module Seed Datasets & Non-Destructive Integration Migration.
 * Reuses existing Phase 3/4 Account Groups, Accounts, Client Bills, Publisher/Channel Bills,
 * Cash Receipts (`CR-*`), Bank Payments (`BP-*`), and Payment Allocations without duplicating records.
 * DSMA intentionally has zero records for empty-state verification.
 */

import { buildVoucherJournalLines } from '../utils/accountingEngine';
import { getFYDateBounds } from '../utils/accountingDateUtils';

export const SEED_ACCOUNTING_CONFIG = {
  advancedReportsEnabled: false, // P&L, Balance Sheet & Bank Reconciliation isolated behind optional feature flag
  blockNegativeCash: true,
  requireChequeFieldsOnChequeMode: true,
  payrollAccountingIntegrationEnabled: false,
};

export const SEED_EXTRA_ACCOUNTS = [
  {
    id: 'ACC-BNK-02', companyId: 'KCPL', code: 'ACC-BK-002', name: 'SBI Current Account - Bhimavaram',
    accountGroupId: 'KCPL-GRP-BNK', accountCategory: 'Bank', mediaType: '', taxType: 'Exempt',
    permissionMode: 'All', personName: 'Branch Manager', address1: 'Main Road, Bhimavaram',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG',
    cityId: 'CTY-BHM', areaId: 'ARE-02', pinCode: '534201',
    maskedAccountRef: 'SBI-****8812 (Demo)', status: 'Active',
  },
  {
    id: 'ACC-INC-02', companyId: 'KCPL', code: 'ACC-IN-002', name: 'Electronic Advertisement Sales',
    accountGroupId: 'KCPL-GRP-ADI', accountCategory: 'Income', mediaType: 'Electronic Media', taxType: 'GST',
    permissionMode: 'All', hsnSac: '998366', status: 'Active',
  },
  {
    id: 'ACC-EXP-02', companyId: 'KCPL', code: 'ACC-EX-002', name: 'Electronic Airtime Purchase A/c',
    accountGroupId: 'KCPL-GRP-CHE', accountCategory: 'Expense', mediaType: 'Electronic Media', taxType: 'GST',
    permissionMode: 'All', hsnSac: '998366', status: 'Active',
  },
  {
    id: 'ACC-EXP-03', companyId: 'KCPL', code: 'ACC-EX-003', name: 'Office & Administrative Expenses',
    accountGroupId: 'KCPL-GRP-ADE', accountCategory: 'Expense', mediaType: '', taxType: 'Exempt',
    permissionMode: 'All', status: 'Active',
  },
  {
    id: 'ACC-TAX-02', companyId: 'KCPL', code: 'ACC-TX-002', name: 'Input GST Eligible Credit',
    accountGroupId: 'KCPL-GRP-TAX', accountCategory: 'Tax', mediaType: '', taxType: 'GST',
    permissionMode: 'All', status: 'Active',
  },
  {
    id: 'ACC-CAP-01', companyId: 'KCPL', code: 'ACC-CP-001', name: 'Agency Capital & Reserves',
    accountGroupId: 'KCPL-GRP-CAP', accountCategory: 'Other', mediaType: '', taxType: 'Exempt',
    permissionMode: 'All', status: 'Active',
  },
  // NPMP operating cash, bank, income & expense accounts
  {
    id: 'NPMP-CSH-01', companyId: 'NPMP', code: 'ACC-CS-001', name: 'NPMP Main Cash Account',
    accountGroupId: 'NPMP-GRP-CSH', accountCategory: 'Cash', taxType: 'Exempt', permissionMode: 'All', status: 'Active',
  },
  {
    id: 'NPMP-BNK-01', companyId: 'NPMP', code: 'ACC-BK-001', name: 'ICICI Current Account (NPMP Demo)',
    accountGroupId: 'NPMP-GRP-BNK', accountCategory: 'Bank', taxType: 'Exempt', permissionMode: 'All',
    maskedAccountRef: 'ICICI-****4401 (Demo)', status: 'Active',
  },
  {
    id: 'NPMP-INC-01', companyId: 'NPMP', code: 'ACC-IN-001', name: 'NPMP Print Ad Revenue',
    accountGroupId: 'NPMP-GRP-ADI', accountCategory: 'Income', taxType: 'GST', permissionMode: 'All', status: 'Active',
  },
  {
    id: 'NPMP-EXP-01', companyId: 'NPMP', code: 'ACC-EX-001', name: 'NPMP Space Purchase A/c',
    accountGroupId: 'NPMP-GRP-PBE', accountCategory: 'Expense', taxType: 'GST', permissionMode: 'All', status: 'Active',
  },
  {
    id: 'NPMP-TAX-01', companyId: 'NPMP', code: 'ACC-TX-001', name: 'NPMP Output GST Payable',
    accountGroupId: 'NPMP-GRP-TAX', accountCategory: 'Tax', taxType: 'GST', permissionMode: 'All', status: 'Active',
  },
  // CAPA operating accounts
  {
    id: 'CAPA-CSH-01', companyId: 'CAPA', code: 'ACC-CS-001', name: 'CAPA Petty Cash',
    accountGroupId: 'CAPA-GRP-CSH', accountCategory: 'Cash', taxType: 'Exempt', permissionMode: 'All', status: 'Active',
  },
  {
    id: 'CAPA-BNK-01', companyId: 'CAPA', code: 'ACC-BK-001', name: 'HDFC Current Account (CAPA Demo)',
    accountGroupId: 'CAPA-GRP-BNK', accountCategory: 'Bank', taxType: 'Exempt', permissionMode: 'All', status: 'Active',
  },
];

export const SEED_EXTRA_OPENING_BALANCES = [
  { id: 'AOB-07', companyId: 'KCPL', accountId: 'ACC-CSH-01', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 185000, drCr: 'Dr', effectiveDate: '2026-04-01' },
  { id: 'AOB-08', companyId: 'KCPL', accountId: 'ACC-BNK-02', branchId: 'VIJAYAWADA', financialYearId: '2026-2027', openingBalance: 320000, drCr: 'Dr', effectiveDate: '2026-04-01' },
  { id: 'AOB-09', companyId: 'KCPL', accountId: 'ACC-CAP-01', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 1217000, drCr: 'Cr', effectiveDate: '2026-04-01' },
  { id: 'AOB-10', companyId: 'KCPL', accountId: 'ACC-CAP-01', branchId: 'VIJAYAWADA', financialYearId: '2026-2027', openingBalance: 320000, drCr: 'Cr', effectiveDate: '2026-04-01' },
];

export const SEED_ACCOUNTING_MAPPINGS = [
  {
    id: 'MAP-KCPL',
    companyId: 'KCPL',
    defaultCashAccountId: 'ACC-CSH-01',
    defaultBankAccountId: 'ACC-BNK-01',
    advertisingRevenueAccountId: 'ACC-INC-01',
    electronicRevenueAccountId: 'ACC-INC-02',
    publisherExpenseAccountId: 'ACC-EXP-01',
    channelExpenseAccountId: 'ACC-EXP-02',
    adminExpenseAccountId: 'ACC-EXP-03',
    outputGstAccountId: 'ACC-TAX-01',
    inputGstAccountId: 'ACC-TAX-02',
    capitalAccountId: 'ACC-CAP-01',
    salaryPayableAccountId: '',
    salaryExpenseAccountId: '',
    updatedAt: '2026-04-01T09:00:00Z',
  },
  {
    id: 'MAP-NPMP',
    companyId: 'NPMP',
    defaultCashAccountId: 'NPMP-CSH-01',
    defaultBankAccountId: 'NPMP-BNK-01',
    advertisingRevenueAccountId: 'NPMP-INC-01',
    electronicRevenueAccountId: 'NPMP-INC-01',
    publisherExpenseAccountId: 'NPMP-EXP-01',
    channelExpenseAccountId: 'NPMP-EXP-01',
    adminExpenseAccountId: 'NPMP-EXP-01',
    outputGstAccountId: 'NPMP-TAX-01',
    inputGstAccountId: 'NPMP-TAX-01',
    capitalAccountId: '',
    salaryPayableAccountId: '',
    salaryExpenseAccountId: '',
    updatedAt: '2026-04-01T09:00:00Z',
  },
  {
    id: 'MAP-CAPA',
    companyId: 'CAPA',
    defaultCashAccountId: 'CAPA-CSH-01',
    defaultBankAccountId: 'CAPA-BNK-01',
    advertisingRevenueAccountId: '',
    electronicRevenueAccountId: '',
    publisherExpenseAccountId: '',
    channelExpenseAccountId: '',
    adminExpenseAccountId: '',
    outputGstAccountId: '',
    inputGstAccountId: '',
    capitalAccountId: '',
    salaryPayableAccountId: '',
    salaryExpenseAccountId: '',
    updatedAt: '2026-04-01T09:00:00Z',
  },
];

export const SEED_BANK_RECONCILIATION_RECORDS = [
  {
    id: 'BRS-01',
    companyId: 'KCPL',
    bankAccountId: 'ACC-BNK-01',
    statementDate: '2026-11-30',
    statementRef: 'HDFC-NOV-01',
    description: 'Cash Deposit Slip #DEP-011',
    debitAmount: 0,
    creditAmount: 150000,
    matchedVoucherId: '',
    status: 'Unmatched',
  },
  {
    id: 'BRS-02',
    companyId: 'KCPL',
    bankAccountId: 'ACC-BNK-01',
    statementDate: '2026-11-05',
    statementRef: 'UTR-USH-815',
    description: 'NEFT Payment Ushodaya Enterprises',
    debitAmount: 150000,
    creditAmount: 0,
    matchedVoucherId: '',
    status: 'Unmatched',
  },
];

/**
 * Upgrades Phase 3/9 `cashReceipts` & `bankPayments` into canonical Vouchers + balanced Journal Entries
 * preserving exact voucher IDs (`CR-01`, `BP-01`), voucher numbers, and allocations without doubling!
 */
export function buildInitialVouchersAndJournal(db) {
  const existingVouchers = Array.isArray(db.vouchers) ? [...db.vouchers] : [];
  const existingRows = Array.isArray(db.voucherRows) ? [...db.voucherRows] : [];
  const existingJournal = Array.isArray(db.journalEntries) ? [...db.journalEntries] : [];
  const existingDepositMirror = Array.isArray(db.bankDeposits) ? [...db.bankDeposits] : [];
  const existingCashPayMirror = Array.isArray(db.cashPayments) ? [...db.cashPayments] : [];

  const voucherIds = new Set(existingVouchers.map((v) => v.id));
  const accountsById = Object.fromEntries((db.accounts || []).map((a) => [a.id, a]));
  const mappingsByComp = Object.fromEntries((db.accountingMappings || []).map((m) => [m.companyId, m]));

  const appendVoucherWithJournal = (voucher, rows, shouldPost = true) => {
    if (voucherIds.has(voucher.id)) return;
    voucherIds.add(voucher.id);
    existingVouchers.push(voucher);
    existingRows.push(...rows);
    if (shouldPost && voucher.status === 'Posted') {
      const jeLines = buildVoucherJournalLines({
        voucher,
        rows,
        accountsById,
        actor: 'system-migration',
      });
      existingJournal.push(...jeLines);
    }
  };

  // 1. Canonicalize existing Phase 3 Cash Receipts (CR-01..CR-401)
  for (const cr of db.cashReceipts || []) {
    const mapCfg = mappingsByComp[cr.companyId] || {};
    const primaryAccId = cr.cashAccountId || mapCfg.defaultCashAccountId || 'ACC-CSH-01';
    const clientAcc = accountsById[cr.clientId];
    const rowId = `VROW-${cr.id}-1`;
    const voucher = {
      id: cr.id,
      companyId: cr.companyId,
      branchId: cr.branchId,
      financialYearId: cr.financialYearId || '2026-2027',
      voucherType: 'Cash Receipt',
      voucherNumber: cr.voucherNo || cr.voucherNumber || `CR/${getFYDateBounds(cr.financialYearId).compactCode}/0001`,
      transactionDate: cr.transactionDate,
      primaryAccountId: primaryAccId,
      primaryAccountName: accountsById[primaryAccId]?.name || 'Main Cash Account',
      partyAccountId: cr.clientId,
      partyName: clientAcc?.name || cr.clientId,
      executiveId: cr.executiveId || 'EXC-01',
      paymentMode: cr.paymentMode || 'Cash',
      referenceNumber: cr.referenceNumber || cr.voucherNo || cr.id,
      narration: cr.narration || `Cash received from ${clientAcc?.name || cr.clientId}`,
      grandTotal: Number(cr.amount || 0),
      status: cr.status || 'Posted',
      recoveryReceiptId: cr.id,
      createdBy: cr.createdBy || 'admin',
      createdAt: cr.createdAt || `${cr.transactionDate}T10:30:00Z`,
      postedBy: cr.status === 'Posted' ? cr.postedBy || 'admin' : '',
      postedAt: cr.status === 'Posted' ? cr.postedAt || `${cr.transactionDate}T10:35:00Z` : '',
      updatedBy: 'admin',
      updatedAt: `${cr.transactionDate}T10:35:00Z`,
    };
    const rows = [
      {
        id: rowId,
        voucherId: voucher.id,
        accountId: cr.clientId,
        accountName: clientAcc?.name || cr.clientId,
        particulars: `Receipt against invoice settlement (${voucher.voucherNumber})`,
        amount: Number(cr.amount || 0),
        sourceModule: 'Recovery',
        sourceDocumentId: cr.id,
      },
    ];
    appendVoucherWithJournal(voucher, rows, true);
  }

  // 2. Canonicalize existing Phase 3 Bank Payments (BP-01..BP-401)
  for (const bp of db.bankPayments || []) {
    const mapCfg = mappingsByComp[bp.companyId] || {};
    const primaryAccId = bp.bankAccountId || mapCfg.defaultBankAccountId || 'ACC-BNK-01';
    const supAcc = accountsById[bp.supplierId];
    const rowId = `VROW-${bp.id}-1`;
    const voucher = {
      id: bp.id,
      companyId: bp.companyId,
      branchId: bp.branchId,
      financialYearId: bp.financialYearId || '2026-2027',
      voucherType: 'Bank Payment',
      voucherNumber: bp.voucherNo || bp.voucherNumber || `BP/${getFYDateBounds(bp.financialYearId).compactCode}/0001`,
      transactionDate: bp.transactionDate,
      primaryAccountId: primaryAccId,
      primaryAccountName: accountsById[primaryAccId]?.name || 'HDFC Bank Current A/c',
      partyAccountId: bp.supplierId,
      partyName: supAcc?.name || bp.supplierId,
      executiveId: bp.executiveId || 'EXC-04',
      paymentMode: bp.paymentMode || 'NEFT',
      referenceNumber: bp.referenceNumber || `NEFT-${bp.id}`,
      narration: bp.narration || `Publisher / Channel payment to ${supAcc?.name || bp.supplierId}`,
      grandTotal: Number(bp.amount || 0),
      status: bp.status || 'Posted',
      supplierPaymentId: bp.id,
      createdBy: 'admin',
      createdAt: `${bp.transactionDate}T14:00:00Z`,
      postedBy: bp.status === 'Posted' ? 'admin' : '',
      postedAt: bp.status === 'Posted' ? `${bp.transactionDate}T14:05:00Z` : '',
      updatedBy: 'admin',
      updatedAt: `${bp.transactionDate}T14:05:00Z`,
    };
    const rows = [
      {
        id: rowId,
        voucherId: voucher.id,
        accountId: bp.supplierId,
        accountName: supAcc?.name || bp.supplierId,
        particulars: `Supplier bill payment (${voucher.voucherNumber})`,
        amount: Number(bp.amount || 0),
        sourceModule: 'Supplier Billing',
        sourceDocumentId: bp.id,
      },
    ];
    appendVoucherWithJournal(voucher, rows, true);
  }

  // 3. Add sample Bank Deposit, Cash Payment & Draft Bank Payment (only on initial Phase 11 seed)
  if (!voucherIds.has('BD-101')) {
    const bdVoucher = {
      id: 'BD-101',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      voucherType: 'Bank Deposit',
      voucherNumber: 'BHM/BD/26-27/0001',
      transactionDate: '2026-11-28',
      primaryAccountId: 'ACC-BNK-01',
      primaryAccountName: 'HDFC Bank - Bhimavaram Current A/c',
      partyAccountId: 'ACC-CSH-01',
      partyName: 'Main Cash Account',
      depositType: 'Cash Deposit',
      paymentMode: 'Cash',
      referenceNumber: 'DEP-011',
      narration: 'Cash deposited into HDFC operating bank account',
      grandTotal: 150000,
      status: 'Posted',
      createdBy: 'admin',
      createdAt: '2026-11-28T15:00:00Z',
      postedBy: 'admin',
      postedAt: '2026-11-28T15:05:00Z',
      updatedBy: 'admin',
      updatedAt: '2026-11-28T15:05:00Z',
    };
    appendVoucherWithJournal(
      bdVoucher,
      [
        {
          id: 'VROW-BD-101-1',
          voucherId: 'BD-101',
          accountId: 'ACC-CSH-01',
          accountName: 'Main Cash Account',
          particulars: 'Contra cash deposit to HDFC Bank',
          amount: 150000,
          sourceModule: 'Accounts',
        },
      ],
      true
    );
    if (!existingDepositMirror.some((d) => d.id === 'BD-101')) {
      existingDepositMirror.push(bdVoucher);
    }
  }

  if (!voucherIds.has('CP-101')) {
    const cpVoucher = {
      id: 'CP-101',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      voucherType: 'Cash Payment',
      voucherNumber: 'BHM/CP/26-27/0001',
      transactionDate: '2026-11-26',
      primaryAccountId: 'ACC-CSH-01',
      primaryAccountName: 'Main Cash Account',
      partyAccountId: 'ACC-EXP-03',
      partyName: 'Office & Administrative Expenses',
      paymentMode: 'Cash',
      referenceNumber: 'PETTY-104',
      narration: 'Courier, printing stationery & field travel cash reimbursement',
      grandTotal: 18500,
      status: 'Posted',
      createdBy: 'admin',
      createdAt: '2026-11-26T16:15:00Z',
      postedBy: 'admin',
      postedAt: '2026-11-26T16:20:00Z',
      updatedBy: 'admin',
      updatedAt: '2026-11-26T16:20:00Z',
    };
    appendVoucherWithJournal(
      cpVoucher,
      [
        {
          id: 'VROW-CP-101-1',
          voucherId: 'CP-101',
          accountId: 'ACC-EXP-03',
          accountName: 'Office & Administrative Expenses',
          particulars: 'Monthly branch courier & stationery vouchers',
          amount: 18500,
          sourceModule: 'Accounts',
        },
      ],
      true
    );
    if (!existingCashPayMirror.some((p) => p.id === 'CP-101')) {
      existingCashPayMirror.push(cpVoucher);
    }
  }

  if (!voucherIds.has('BP-DRAFT-101')) {
    const draftBp = {
      id: 'BP-DRAFT-101',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      voucherType: 'Bank Payment',
      voucherNumber: 'DRAFT-BP-001',
      transactionDate: '2026-12-01',
      primaryAccountId: 'ACC-BNK-01',
      primaryAccountName: 'HDFC Bank - Bhimavaram Current A/c',
      partyAccountId: 'SUP-P3',
      partyName: 'Aamoda Publications Pvt Ltd',
      paymentMode: 'NEFT',
      referenceNumber: 'DRAFT-REQ-302',
      narration: 'Draft payment proposal for Aamoda Publications invoice',
      grandTotal: 68300,
      status: 'Draft',
      createdBy: 'admin',
      createdAt: '2026-12-01T11:00:00Z',
      updatedBy: 'admin',
      updatedAt: '2026-12-01T11:00:00Z',
    };
    appendVoucherWithJournal(
      draftBp,
      [
        {
          id: 'VROW-BP-DRAFT-101-1',
          voucherId: 'BP-DRAFT-101',
          accountId: 'SUP-P3',
          accountName: 'Aamoda Publications Pvt Ltd',
          particulars: 'Pending approval against AMD/26-27/302',
          amount: 68300,
          sourceModule: 'Supplier Billing',
        },
      ],
      false
    );
  }

  const activity = Array.isArray(db.accountingActivity) ? db.accountingActivity : [];
  if (activity.length === 0) {
    activity.push({
      id: 'ACT-ACC-INIT',
      companyId: 'KCPL',
      entityType: 'System',
      entityId: 'PHASE-11',
      action: 'Initialized Double-Entry Journal from Seeded Receipts & Payments',
      performedBy: 'system',
      performedAt: '2026-12-01T09:00:00Z',
      remarks: 'Reused existing Cash Receipts (CR-*) & Bank Payments (BP-*) without duplicating receivables or payables.',
    });
  }

  return {
    vouchers: existingVouchers,
    voucherRows: existingRows,
    journalEntries: existingJournal,
    bankDeposits: existingDepositMirror,
    cashPayments: existingCashPayMirror,
    accountingActivity: activity,
  };
}
