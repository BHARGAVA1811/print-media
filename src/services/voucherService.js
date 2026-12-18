import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { triggerCsvDownload } from './clientBillReportService';
import { branchService } from './branchService';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { amountToIndianWords, fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import {
  VOUCHER_TYPES,
  computeVoucherGrandTotal,
  normalizeSpreadsheetCell,
} from '../utils/accountingCalculationUtils';
import { validateVoucherPayload } from '../utils/voucherValidationUtils';
import { getFYDateBounds, isDateWithinRange } from '../utils/accountingDateUtils';
import {
  buildReversalJournalLines,
  buildVoucherJournalLines,
} from '../utils/accountingEngine';
import { accountBalanceService } from './accountBalanceService';

const VOUCHERS_COL = 'vouchers';
const ROWS_COL = 'voucherRows';
const JOURNAL_COL = 'journalEntries';
const ACTIVITY_COL = 'accountingActivity';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

function resolveBranchPrefix(branchId, companyId = '') {
  return branchService.resolveBranchCode(branchId, companyId);
}

function getTypePrefix(voucherType) {
  const found = VOUCHER_TYPES.find((v) => v.key === voucherType);
  return found?.prefix || 'VC';
}

function allocateNextPostedVoucherNumber(db, { companyId, branchId, financialYearId, voucherType }) {
  const bPrefix = resolveBranchPrefix(branchId, companyId);
  const tPrefix = getTypePrefix(voucherType);
  const fyShort = getFYDateBounds(financialYearId).shortCode;
  const key = `${companyId}::${bPrefix}::${tPrefix}::${fyShort}`;
  const counters = db.voucherNumberCounters || {};

  // Inspect existing posted/reversed vouchers in scope to guarantee monotonic non-reusable sequence
  let maxExisting = Number(counters[key] || 0);
  const prefixToken = `${bPrefix}/${tPrefix}/${fyShort}/`;
  for (const v of db[VOUCHERS_COL] || []) {
    if (v.companyId !== companyId) continue;
    const vNum = String(v.voucherNumber || '');
    if (vNum.startsWith(prefixToken)) {
      const seq = Number(vNum.slice(prefixToken.length));
      if (Number.isFinite(seq)) maxExisting = Math.max(maxExisting, seq);
    }
  }
  const nextSeq = maxExisting + 1;
  return {
    voucherNumber: `${prefixToken}${String(nextSeq).padStart(4, '0')}`,
    counterKey: key,
    nextSeq,
  };
}

function previewDraftNumber(db, voucherType) {
  const tPrefix = getTypePrefix(voucherType);
  const drafts = (db[VOUCHERS_COL] || []).filter(
    (v) => v.status === 'Draft' && v.voucherType === voucherType
  );
  let maxSeq = 0;
  for (const d of drafts) {
    const m = String(d.voucherNumber || '').match(/(\d+)$/);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  return `DRAFT-${tPrefix}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export const voucherService = {
  // Preserved backward-compatible methods used by Recovery & Dashboard
  async getCashReceipts(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/vouchers/cash-receipts', { params: scope });
    }
    const db = mockDataService.getDatabase();
    return mockDelay(mockDataService.filterByScope(db.cashReceipts, scope), 60);
  },

  async getBankPayments(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/vouchers/bank-payments', { params: scope });
    }
    const db = mockDataService.getDatabase();
    return mockDelay(mockDataService.filterByScope(db.bankPayments, scope), 60);
  },

  async previewNextVoucherNumber({ companyId, branchId, financialYearId, voucherType, isDraft = true }) {
    const db = mockDataService.getDatabase();
    if (isDraft) return mockDelay(previewDraftNumber(db, voucherType), 20);
    return mockDelay(
      allocateNextPostedVoucherNumber(db, { companyId, branchId, financialYearId, voucherType }).voucherNumber,
      20
    );
  },

  async getVouchers({
    companyId = '',
    branchId = 'ALL',
    financialYearId = '',
    voucherType = 'all',
    status = 'all',
    paymentMode = 'all',
    fromDate = '',
    toDate = '',
    minAmount = '',
    maxAmount = '',
    search = '',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/vouchers', {
        params: { companyId, branchId, financialYearId, voucherType, status, search },
      });
    }
    const db = mockDataService.getDatabase();
    const rowMap = new Map();
    for (const r of db[ROWS_COL] || []) {
      if (!rowMap.has(r.voucherId)) rowMap.set(r.voucherId, []);
      rowMap.get(r.voucherId).push(r);
    }

    const q = String(search || '').trim().toLowerCase();
    const minAmt = minAmount !== '' ? Number(minAmount) : null;
    const maxAmt = maxAmount !== '' ? Number(maxAmount) : null;

    const rows = (db[VOUCHERS_COL] || [])
      .filter((v) => !companyId || v.companyId === companyId)
      .filter((v) => !branchId || branchId === 'ALL' || v.branchId === branchId)
      .filter((v) => !financialYearId || v.financialYearId === financialYearId)
      .filter((v) => voucherType === 'all' || v.voucherType === voucherType)
      .filter((v) => status === 'all' || v.status === status)
      .filter((v) => paymentMode === 'all' || v.paymentMode === paymentMode)
      .filter((v) => (!fromDate && !toDate ? true : isDateWithinRange(v.transactionDate, fromDate, toDate)))
      .filter((v) => (minAmt === null ? true : Number(v.grandTotal || 0) >= minAmt))
      .filter((v) => (maxAmt === null ? true : Number(v.grandTotal || 0) <= maxAmt))
      .map((v) => {
        const lines = rowMap.get(v.id) || [];
        return {
          ...v,
          rows: lines,
          particularsSummary:
            lines.map((l) => l.particulars || l.accountName).filter(Boolean).join('; ') || v.narration || '—',
        };
      })
      .filter((v) => {
        if (!q) return true;
        return (
          String(v.voucherNumber || '').toLowerCase().includes(q) ||
          String(v.partyName || '').toLowerCase().includes(q) ||
          String(v.primaryAccountName || '').toLowerCase().includes(q) ||
          String(v.referenceNumber || '').toLowerCase().includes(q) ||
          String(v.particularsSummary || '').toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          String(b.transactionDate || '').localeCompare(String(a.transactionDate || '')) ||
          String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );

    return mockDelay(rows, 45);
  },

  async getVoucherById(id, companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/accounts/vouchers/${id}`);
    }
    const db = mockDataService.getDatabase();
    const v = (db[VOUCHERS_COL] || []).find(
      (item) => item.id === id && (!companyId || item.companyId === companyId)
    );
    if (!v) return mockDelay(null, 25);

    const rows = (db[ROWS_COL] || []).filter((r) => r.voucherId === v.id);
    const journalEntries = (db[JOURNAL_COL] || []).filter(
      (je) => je.voucherId === v.id || je.sourceDocumentId === v.id
    );
    const activities = (db[ACTIVITY_COL] || [])
      .filter((a) => a.entityId === v.id)
      .sort((a, b) => String(b.performedAt || '').localeCompare(String(a.performedAt || '')));

    const receiptAllocs = (db.receiptAllocations || []).filter((a) => a.receiptId === v.id);
    const paymentAllocs = (db.paymentAllocations || []).filter(
      (a) => a.paymentId === v.id || a.voucherId === v.id
    );

    return mockDelay(
      {
        ...v,
        rows,
        journalEntries,
        activities,
        allocations: receiptAllocs.length ? receiptAllocs : paymentAllocs,
      },
      35
    );
  },

  previewAccountingEntries(payload = {}) {
    try {
      const db = mockDataService.getDatabase();
      const accountsById = Object.fromEntries((db.accounts || []).map((a) => [a.id, a]));
      const fakeVoucher = {
        id: payload.id || 'PREVIEW',
        voucherNumber: payload.voucherNumber || 'PREVIEW',
        voucherType: payload.voucherType,
        companyId: payload.companyId,
        branchId: payload.branchId,
        financialYearId: payload.financialYearId,
        transactionDate: payload.transactionDate,
        primaryAccountId: payload.primaryAccountId,
        primaryAccountName: accountsById[payload.primaryAccountId]?.name || '',
        referenceNumber: payload.referenceNumber || '',
        narration: payload.narration || '',
      };
      const lines = buildVoucherJournalLines({
        voucher: fakeVoucher,
        rows: payload.rows || [],
        accountsById,
        actor: getActor(),
      });
      return { valid: true, lines, error: '' };
    } catch (err) {
      return { valid: false, lines: [], error: err.message };
    }
  },

  async validateVoucher(payload = {}) {
    const db = mockDataService.getDatabase();
    let availablePrimaryBalance = 0;
    if (payload.primaryAccountId) {
      const bal = await accountBalanceService.getAccountBalance(payload.primaryAccountId, {
        companyId: payload.companyId,
        branchId: payload.branchId,
        financialYearId: payload.financialYearId,
        asOnDate: payload.transactionDate,
      });
      availablePrimaryBalance = bal ? (bal.closingDrCr === 'Dr' ? bal.closingBalance : -bal.closingBalance) : 0;
    }

    return validateVoucherPayload(payload, {
      periodLocks: db.financialPeriodLocks || [],
      blockNegativeCash: db.accountingConfig?.blockNegativeCash !== false,
      availablePrimaryBalance,
    });
  },

  async createVoucherDraft(payload = {}, { postImmediately = false } = {}) {
    return this._persistVoucher(payload, null, { postImmediately });
  },

  async updateVoucherDraft(id, payload = {}, { postImmediately = false } = {}) {
    return this._persistVoucher(payload, id, { postImmediately });
  },

  async _persistVoucher(payload, existingId = null, { postImmediately = false } = {}) {
    const db = mockDataService.getDatabase();
    let existingVoucher = null;
    if (existingId) {
      existingVoucher = (db[VOUCHERS_COL] || []).find((v) => v.id === existingId);
      if (!existingVoucher) throw new Error('Draft voucher not found.');
      if (existingVoucher.status !== 'Draft') {
        throw new Error('Posted, Reversed, or Cancelled vouchers cannot be edited.');
      }
      if (existingVoucher.branchId !== payload.branchId) {
        branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
      }
    } else {
      branchService.assertActiveCompanyBranch(payload.branchId, payload.companyId);
    }

    const validation = await this.validateVoucher(payload);
    if (!validation.valid) {
      const firstErr =
        Object.values(validation.errors)[0] || 'Please check highlighted voucher errors.';
      const err = new Error(firstErr);
      err.fieldErrors = validation.errors;
      err.rowErrors = validation.rowErrors;
      throw err;
    }

    const accountsById = Object.fromEntries((db.accounts || []).map((a) => [a.id, a]));
    const actor = getActor();
    const nowIso = new Date().toISOString();

    const id = existingId || `VCH-${getTypePrefix(payload.voucherType)}-${Date.now()}`;
    const grandTotal = computeVoucherGrandTotal(payload.rows);
    const firstPartyRow = payload.rows[0] || {};
    const primaryAcc = accountsById[payload.primaryAccountId] || {};
    const partyAcc = accountsById[payload.partyAccountId || firstPartyRow.accountId] || {};

    let voucherNumber = existingVoucher?.voucherNumber || previewDraftNumber(db, payload.voucherType);
    let counterPatch = {};

    if (postImmediately) {
      const seqInfo = allocateNextPostedVoucherNumber(db, {
        companyId: payload.companyId,
        branchId: payload.branchId,
        financialYearId: payload.financialYearId,
        voucherType: payload.voucherType,
      });
      voucherNumber = seqInfo.voucherNumber;
      counterPatch = { [seqInfo.counterKey]: seqInfo.nextSeq };
    }

    const voucher = {
      id,
      companyId: payload.companyId,
      branchId: payload.branchId,
      financialYearId: payload.financialYearId,
      voucherType: payload.voucherType,
      voucherNumber,
      transactionDate: payload.transactionDate,
      primaryAccountId: payload.primaryAccountId,
      primaryAccountName: primaryAcc.name || payload.primaryAccountName || payload.primaryAccountId,
      partyAccountId: payload.partyAccountId || firstPartyRow.accountId || '',
      partyName: partyAcc.name || payload.partyName || firstPartyRow.accountName || '—',
      executiveId: payload.executiveId || '',
      depositType: payload.depositType || '',
      paymentMode: payload.paymentMode || 'Cash',
      referenceNumber: (payload.referenceNumber || '').trim(),
      chequeNumber: (payload.chequeNumber || '').trim(),
      chequeDate: payload.chequeDate || '',
      chequeBank: (payload.chequeBank || '').trim(),
      chequePlace: (payload.chequePlace || '').trim(),
      narration: (payload.narration || '').trim(),
      grandTotal,
      status: postImmediately ? 'Posted' : 'Draft',
      allocations: Array.isArray(payload.allocations) ? payload.allocations : [],
      createdBy: existingVoucher?.createdBy || actor,
      createdAt: existingVoucher?.createdAt || nowIso,
      postedBy: postImmediately ? actor : '',
      postedAt: postImmediately ? nowIso : '',
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const persistedRows = (payload.rows || []).map((r, idx) => ({
      id: r.id || `VROW-${id}-${idx + 1}`,
      voucherId: id,
      accountId: r.accountId,
      accountName: accountsById[r.accountId]?.name || r.accountName || r.accountId,
      particulars: (r.particulars || '').trim(),
      narration: (r.narration || '').trim(),
      amount: fromPaise(toPaise(r.amount)),
      chequeNumber: (r.chequeNumber || '').trim(),
      chequeDate: r.chequeDate || '',
      chequeBank: (r.chequeBank || '').trim(),
      chequePlace: (r.chequePlace || '').trim(),
      sourceModule: r.sourceModule || 'Accounts',
      sourceDocumentId: r.sourceDocumentId || id,
    }));

    const jeLines = postImmediately
      ? buildVoucherJournalLines({ voucher, rows: persistedRows, accountsById, actor })
      : [];

    const activity = {
      id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      companyId: voucher.companyId,
      entityType: 'Voucher',
      entityId: voucher.id,
      action: postImmediately ? `Posted ${voucher.voucherType}` : 'Saved Voucher Draft',
      performedBy: actor,
      performedAt: nowIso,
      remarks: `${voucher.voucherNumber} for Rs. ${voucher.grandTotal.toFixed(2)}`,
    };

    mockDataService.updateDatabase((cur) => {
      const nextVouchers = existingId
        ? (cur[VOUCHERS_COL] || []).map((v) => (v.id === existingId ? voucher : v))
        : [voucher, ...(cur[VOUCHERS_COL] || [])];

      const nextRows = [
        ...(cur[ROWS_COL] || []).filter((r) => r.voucherId !== id),
        ...persistedRows,
      ];

      let nextCashReceipts = cur.cashReceipts || [];
      let nextReceiptAllocs = cur.receiptAllocations || [];
      let nextBankPayments = cur.bankPayments || [];
      let nextPaymentAllocs = cur.paymentAllocations || [];
      let nextBankDeposits = cur.bankDeposits || [];
      let nextCashPayments = cur.cashPayments || [];

      if (postImmediately) {
        if (voucher.voucherType === 'Cash Receipt') {
          const crMirror = {
            id: voucher.id,
            companyId: voucher.companyId,
            branchId: voucher.branchId,
            financialYearId: voucher.financialYearId,
            clientId: voucher.partyAccountId,
            cashAccountId: voucher.primaryAccountId,
            voucherNo: voucher.voucherNumber,
            transactionDate: voucher.transactionDate,
            amount: voucher.grandTotal,
            status: 'Posted',
            createdBy: actor,
          };
          nextCashReceipts = [crMirror, ...nextCashReceipts.filter((x) => x.id !== voucher.id)];

          const newAllocs = (voucher.allocations || [])
            .filter((a) => toPaise(a.amount) > 0)
            .map((a, i) => ({
              id: `RA-${voucher.id}-${i + 1}`,
              receiptId: voucher.id,
              clientBillId: a.clientBillId,
              allocationDate: voucher.transactionDate,
              amount: fromPaise(toPaise(a.amount)),
            }));
          nextReceiptAllocs = [
            ...nextReceiptAllocs.filter((a) => a.receiptId !== voucher.id),
            ...newAllocs,
          ];
        } else if (voucher.voucherType === 'Bank Payment' || voucher.voucherType === 'Cash Payment') {
          const payMirror = {
            id: voucher.id,
            companyId: voucher.companyId,
            branchId: voucher.branchId,
            financialYearId: voucher.financialYearId,
            supplierId: voucher.partyAccountId,
            voucherNo: voucher.voucherNumber,
            transactionDate: voucher.transactionDate,
            amount: voucher.grandTotal,
            status: 'Posted',
          };
          if (voucher.voucherType === 'Bank Payment') {
            nextBankPayments = [payMirror, ...nextBankPayments.filter((x) => x.id !== voucher.id)];
          } else {
            nextCashPayments = [payMirror, ...nextCashPayments.filter((x) => x.id !== voucher.id)];
          }

          const newPayAllocs = (voucher.allocations || [])
            .filter((a) => toPaise(a.amount) > 0)
            .map((a, i) => ({
              id: `PA-${voucher.id}-${i + 1}`,
              paymentId: voucher.id,
              voucherId: voucher.id,
              billType: a.billType || 'Print',
              supplierBillId: a.supplierBillId,
              allocationDate: voucher.transactionDate,
              amount: fromPaise(toPaise(a.amount)),
            }));
          nextPaymentAllocs = [
            ...nextPaymentAllocs.filter((a) => a.paymentId !== voucher.id && a.voucherId !== voucher.id),
            ...newPayAllocs,
          ];
        } else if (voucher.voucherType === 'Bank Deposit') {
          nextBankDeposits = [voucher, ...nextBankDeposits.filter((x) => x.id !== voucher.id)];
        }
      }

      return {
        ...cur,
        [VOUCHERS_COL]: nextVouchers,
        [ROWS_COL]: nextRows,
        [JOURNAL_COL]: [...(cur[JOURNAL_COL] || []), ...jeLines],
        [ACTIVITY_COL]: [activity, ...(cur[ACTIVITY_COL] || [])],
        cashReceipts: nextCashReceipts,
        receiptAllocations: nextReceiptAllocs,
        bankPayments: nextBankPayments,
        paymentAllocations: nextPaymentAllocs,
        bankDeposits: nextBankDeposits,
        cashPayments: nextCashPayments,
        voucherNumberCounters: { ...(cur.voucherNumberCounters || {}), ...counterPatch },
      };
    });

    return mockDelay({ ...voucher, rows: persistedRows, journalEntries: jeLines }, 50);
  },

  async postVoucher(id) {
    const existing = await this.getVoucherById(id);
    if (!existing) throw new Error('Voucher not found.');
    if (existing.status === 'Posted') {
      throw new Error('This voucher is already Posted (duplicate posting prevented).');
    }
    if (existing.status !== 'Draft') {
      throw new Error(`Only Draft vouchers can be posted (current status: ${existing.status}).`);
    }
    return this._persistVoucher(existing, id, { postImmediately: true });
  },

  async cancelVoucherDraft(id, reason = '') {
    const db = mockDataService.getDatabase();
    const existing = (db[VOUCHERS_COL] || []).find((v) => v.id === id);
    if (!existing) throw new Error('Voucher not found.');
    if (existing.status !== 'Draft') {
      throw new Error('Only Draft vouchers can be cancelled. Use Reversal for Posted vouchers.');
    }
    const actor = getActor();
    const nowIso = new Date().toISOString();
    const updated = {
      ...existing,
      status: 'Cancelled',
      cancellationReason: (reason || 'Draft cancelled by user').trim(),
      updatedBy: actor,
      updatedAt: nowIso,
    };
    const act = {
      id: `ACT-${Date.now()}`,
      companyId: existing.companyId,
      entityType: 'Voucher',
      entityId: id,
      action: 'Cancelled Draft Voucher',
      performedBy: actor,
      performedAt: nowIso,
      remarks: updated.cancellationReason,
    };
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [VOUCHERS_COL]: (cur[VOUCHERS_COL] || []).map((v) => (v.id === id ? updated : v)),
      [ACTIVITY_COL]: [act, ...(cur[ACTIVITY_COL] || [])],
    }));
    return mockDelay(updated, 40);
  },

  async reverseVoucher(id, { reversalDate = '', reason = '' } = {}) {
    if (!String(reason || '').trim()) {
      throw new Error('A clear Reversal Reason is mandatory when reversing a posted voucher.');
    }
    const db = mockDataService.getDatabase();
    const existing = (db[VOUCHERS_COL] || []).find((v) => v.id === id);
    if (!existing) throw new Error('Voucher not found.');
    if (existing.status === 'Reversed') {
      throw new Error('Duplicate reversal blocked: This voucher has already been reversed.');
    }
    if (existing.status !== 'Posted') {
      throw new Error('Only Posted vouchers can be reversed.');
    }

    const origEntries = (db[JOURNAL_COL] || []).filter(
      (je) => je.voucherId === id && !je.isReversal && je.postingStatus === 'Posted'
    );
    const revDate = reversalDate || existing.transactionDate;
    const actor = getActor();
    const nowIso = new Date().toISOString();

    const reversalLines = buildReversalJournalLines({
      originalEntries: origEntries,
      voucher: existing,
      reversalDate: revDate,
      reason: reason.trim(),
      actor,
    });

    const updatedVoucher = {
      ...existing,
      status: 'Reversed',
      reversedAt: nowIso,
      reversalDate: revDate,
      reversedBy: actor,
      reversalReason: reason.trim(),
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const act = {
      id: `ACT-${Date.now()}`,
      companyId: existing.companyId,
      entityType: 'Voucher',
      entityId: id,
      action: 'Reversed Posted Voucher',
      performedBy: actor,
      performedAt: nowIso,
      remarks: `Reversed effective ${revDate}: ${reason.trim()}`,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [VOUCHERS_COL]: (cur[VOUCHERS_COL] || []).map((v) => (v.id === id ? updatedVoucher : v)),
      [JOURNAL_COL]: [...(cur[JOURNAL_COL] || []), ...reversalLines],
      [ACTIVITY_COL]: [act, ...(cur[ACTIVITY_COL] || [])],
      cashReceipts: (cur.cashReceipts || []).map((cr) =>
        cr.id === id ? { ...cr, status: 'Reversed', reversedAt: revDate } : cr
      ),
      bankPayments: (cur.bankPayments || []).map((bp) =>
        bp.id === id ? { ...bp, status: 'Reversed', reversedAt: revDate } : bp
      ),
      // Remove/mark linked allocations once cleanly on reversal so invoice/bill outstanding restores
      receiptAllocations: (cur.receiptAllocations || []).filter((ra) => ra.receiptId !== id),
      paymentAllocations: (cur.paymentAllocations || []).filter(
        (pa) => pa.paymentId !== id && pa.voucherId !== id
      ),
    }));

    return mockDelay({ voucher: updatedVoucher, reversalLines }, 55);
  },

  async duplicateAsDraft(id) {
    const source = await this.getVoucherById(id);
    if (!source) throw new Error('Source voucher not found.');
    return this.createVoucherDraft(
      {
        ...source,
        id: undefined,
        voucherNumber: undefined,
        allocations: [],
        narration: `Copy of ${source.voucherNumber}: ${source.narration || ''}`.trim(),
        rows: (source.rows || []).map((r) => ({ ...r, id: undefined })),
      },
      { postImmediately: false }
    );
  },

  exportVouchersCsv(vouchers = []) {
    triggerCsvDownload(
      `vouchers-register-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Voucher No', 'Date', 'Type', 'Branch', 'Primary Account', 'Counterparty', 'Reference', 'Amount', 'Status', 'Created By'],
      (vouchers || []).map((v) => [
        normalizeSpreadsheetCell(v.voucherNumber),
        formatDateDDMMYYYY(v.transactionDate),
        normalizeSpreadsheetCell(v.voucherType),
        normalizeSpreadsheetCell(v.branchId),
        normalizeSpreadsheetCell(v.primaryAccountName),
        normalizeSpreadsheetCell(v.partyName),
        normalizeSpreadsheetCell(v.referenceNumber || '—'),
        Number(v.grandTotal || 0).toFixed(2),
        v.status,
        normalizeSpreadsheetCell(v.createdBy || 'admin'),
      ])
    );
  },

  async downloadVoucherPdf(voucher, company = null) {
    if (!voucher) return;
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 64, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(company?.name || 'Print Media Agency', 32, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (company?.location) doc.text(company.location, 32, 42);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(voucher.voucherType.toUpperCase(), pageW - 32, 26, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Status: ${voucher.status}`, pageW - 32, 42, { align: 'right' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Voucher No: ${voucher.voucherNumber}`, 32, 86);
    doc.text(`Date: ${formatDateDDMMYYYY(voucher.transactionDate)}`, pageW - 32, 86, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Branch: ${voucher.branchId}  |  Primary Account: ${voucher.primaryAccountName}`, 32, 102);
    doc.text(`Party: ${voucher.partyName}  |  Mode: ${voucher.paymentMode}  |  Ref: ${voucher.referenceNumber || '—'}`, 32, 117);

    autoTable(doc, {
      startY: 132,
      head: [['S.No', 'Account', 'Particulars', 'Amount (Rs.)']],
      body: (voucher.rows || []).map((r, i) => [
        String(i + 1),
        r.accountName || r.accountId,
        r.particulars || r.narration || '—',
        Number(r.amount || 0).toFixed(2),
      ]),
      foot: [['', '', 'Grand Total (Rs.)', Number(voucher.grandTotal || 0).toFixed(2)]],
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      columnStyles: { 3: { halign: 'right' } },
      margin: { left: 32, right: 32 },
    });

    const y = (doc.lastAutoTable?.finalY || 220) + 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`Amount in Words: ${amountToIndianWords(voucher.grandTotal || 0)}`, 32, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Narration: ${voucher.narration || '—'}`, 32, y + 16);
    doc.text(`Prepared By: ${voucher.createdBy || 'admin'}   |   Document Status: ${voucher.status}`, 32, y + 42);

    doc.save(`${String(voucher.voucherNumber || voucher.id).replace(/[^a-zA-Z0-9_-]+/g, '-')}.pdf`);
  },
};
