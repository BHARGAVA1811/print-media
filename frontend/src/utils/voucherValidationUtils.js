/**
 * Centralized Validation Rules for Vouchers & Payment Allocations (Phase 11).
 */

import { toPaise } from './clientBillCalculationUtils.js';
import { getFYDateBounds, isDateLockedByPeriod } from './accountingDateUtils.js';

export function validateVoucherPayload(payload = {}, context = {}) {
  const errors = {};
  const rowErrors = {};

  if (!payload.companyId) {
    errors.companyId = 'Company context is required.';
  }
  if (!payload.branchId || payload.branchId === 'ALL') {
    errors.branchId = 'Specific Branch is required for voucher entry.';
  }
  if (!payload.financialYearId) {
    errors.financialYearId = 'Financial Year is required.';
  }
  if (!payload.transactionDate) {
    errors.transactionDate = 'Transaction Date is required.';
  } else if (payload.financialYearId) {
    const bounds = getFYDateBounds(payload.financialYearId);
    if (payload.transactionDate < bounds.startDate || payload.transactionDate > bounds.endDate) {
      errors.transactionDate = `Date must fall within FY ${payload.financialYearId} (${bounds.startDate} to ${bounds.endDate}).`;
    }
    const lock = isDateLockedByPeriod(
      payload.transactionDate,
      context.periodLocks || [],
      payload.companyId
    );
    if (lock.locked) {
      errors.transactionDate = lock.reason;
    }
  }

  if (!payload.primaryAccountId) {
    errors.primaryAccountId =
      payload.voucherType === 'Bank Deposit'
        ? 'Destination Bank Account is required.'
        : payload.voucherType === 'Bank Payment'
          ? 'Bank Account is required.'
          : 'Cash Account is required.';
  }

  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  if (rows.length === 0) {
    errors.rows = 'At least one transaction row is required.';
  }

  let validRowCount = 0;
  let grandTotalPaise = 0;

  rows.forEach((row, idx) => {
    const rErr = {};
    if (!row.accountId) {
      rErr.accountId = 'Select an account.';
    } else if (payload.voucherType === 'Bank Deposit' && row.accountId === payload.primaryAccountId) {
      rErr.accountId = 'Source account cannot match Destination Bank account.';
    } else if (row.accountId === payload.primaryAccountId) {
      rErr.accountId = 'Counterparty account cannot be identical to primary Cash/Bank account.';
    }

    const amtPaise = toPaise(row.amount || 0);
    if (amtPaise <= 0) {
      rErr.amount = 'Amount must be greater than ₹0.00.';
    }

    if (
      (payload.paymentMode === 'Cheque' || payload.depositType === 'Cheque Deposit') &&
      idx === 0 &&
      !String(row.chequeNumber || payload.chequeNumber || '').trim()
    ) {
      rErr.chequeNumber = 'Cheque Number is required for cheque transactions.';
    }

    if (Object.keys(rErr).length > 0) {
      rowErrors[idx] = rErr;
    } else {
      validRowCount += 1;
      grandTotalPaise += amtPaise;
    }
  });

  if (validRowCount === 0 && !errors.rows) {
    errors.rows = 'Enter at least one valid transaction line with an account and positive amount.';
  }

  // Validate allocations do not exceed voucher grand total
  const allocs = Array.isArray(payload.allocations) ? payload.allocations : [];
  const totalAllocatedPaise = allocs.reduce((s, a) => s + Math.max(0, toPaise(a.amount || 0)), 0);
  if (totalAllocatedPaise > grandTotalPaise) {
    errors.allocations = 'Total invoice/bill allocation cannot exceed voucher Grand Total.';
  }

  // Validate Cash Payment balance limit if enabled
  if (
    payload.voucherType === 'Cash Payment' &&
    context.blockNegativeCash &&
    Number.isFinite(context.availablePrimaryBalance) &&
    toPaise(context.availablePrimaryBalance) < grandTotalPaise
  ) {
    errors.primaryAccountId = `Insufficient Cash balance (${context.availablePrimaryBalance.toFixed(2)}) for this payment.`;
  }

  return {
    valid: Object.keys(errors).length === 0 && Object.keys(rowErrors).length === 0,
    errors,
    rowErrors,
    grandTotalPaise,
  };
}
