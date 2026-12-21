/**
 * Canonical Account & Group Balance Calculation Engine (Phase 11).
 * Single source of truth derived exclusively from:
 *   1. Valid Company/Branch Opening Balances (`accountOpeningBalances`)
 *   2. Effective Posted Journal Entries (`journalEntries` <= asOnDate)
 * Never uses Draft or Cancelled vouchers, and preserves Historical Original + Linked Reversal pairs.
 */

import { fromPaise, toPaise } from './clientBillCalculationUtils.js';
import { formatSignedDrCr, signedOpeningBalancePaise } from './accountingCalculationUtils.js';

export function buildAccountBalanceIndex({
  accounts = [],
  accountGroups = [],
  openingBalances = [],
  journalEntries = [],
  companyId = '',
  branchId = 'ALL',
  financialYearId = '',
  fromDate = '',
  toDate = '9999-12-31',
}) {
  const scopedAccounts = (accounts || []).filter((a) => !companyId || a.companyId === companyId);
  const groupMap = Object.fromEntries(
    (accountGroups || [])
      .filter((g) => !companyId || g.companyId === companyId)
      .map((g) => [g.id, g])
  );

  // Determine root classification by climbing group hierarchy with cycle guard
  const resolveRootCategory = (groupId) => {
    const visited = new Set();
    let cur = groupMap[groupId];
    while (cur && !visited.has(cur.id)) {
      visited.add(cur.id);
      if (!cur.parentId || !groupMap[cur.parentId]) return cur.category || 'Assets';
      cur = groupMap[cur.parentId];
    }
    return groupMap[groupId]?.category || 'Assets';
  };

  const summaryByAccountId = new Map();

  for (const acc of scopedAccounts) {
    summaryByAccountId.set(acc.id, {
      accountId: acc.id,
      accountCode: acc.code || acc.id,
      accountName: acc.name || acc.id,
      accountGroupId: acc.accountGroupId || '',
      accountGroupName: groupMap[acc.accountGroupId]?.name || '—',
      classification: resolveRootCategory(acc.accountGroupId),
      accountCategory: acc.accountCategory || 'Other',
      gstin: acc.gstin || '',
      status: acc.status || 'Active',
      baseOpeningPaise: 0,
      prePeriodDebitPaise: 0,
      prePeriodCreditPaise: 0,
      periodDebitPaise: 0,
      periodCreditPaise: 0,
    });
  }

  // 1. Add Opening Balances strictly once (scoped by company, branch, and FY when specified)
  for (const ob of openingBalances || []) {
    if (companyId && ob.companyId !== companyId) continue;
    if (branchId && branchId !== 'ALL' && ob.branchId && ob.branchId !== branchId) continue;
    if (financialYearId && ob.financialYearId && ob.financialYearId !== financialYearId) continue;
    const row = summaryByAccountId.get(ob.accountId);
    if (!row) continue;
    row.baseOpeningPaise += signedOpeningBalancePaise(ob);
  }

  // 2. Apply effective Posted journal entries up to toDate
  for (const je of journalEntries || []) {
    if (!je || (je.postingStatus && je.postingStatus !== 'Posted')) continue;
    if (companyId && je.companyId !== companyId) continue;
    if (branchId && branchId !== 'ALL' && je.branchId && je.branchId !== branchId) continue;

    const postDate = String(je.postingDate || '').slice(0, 10);
    if (toDate && postDate && postDate > toDate) continue;

    const row = summaryByAccountId.get(je.accountId);
    if (!row) continue;

    const drPaise = Math.max(0, Number.isFinite(je.debitPaise) ? je.debitPaise : toPaise(je.debitAmount || 0));
    const crPaise = Math.max(0, Number.isFinite(je.creditPaise) ? je.creditPaise : toPaise(je.creditAmount || 0));

    if (fromDate && postDate && postDate < fromDate) {
      row.prePeriodDebitPaise += drPaise;
      row.prePeriodCreditPaise += crPaise;
    } else {
      row.periodDebitPaise += drPaise;
      row.periodCreditPaise += crPaise;
    }
  }

  const rows = [];
  let totalOpeningDebitPaise = 0;
  let totalOpeningCreditPaise = 0;
  let totalPeriodDebitPaise = 0;
  let totalPeriodCreditPaise = 0;
  let totalClosingDebitPaise = 0;
  let totalClosingCreditPaise = 0;

  for (const r of summaryByAccountId.values()) {
    const openingSignedPaise = r.baseOpeningPaise + r.prePeriodDebitPaise - r.prePeriodCreditPaise;
    const closingSignedPaise = openingSignedPaise + r.periodDebitPaise - r.periodCreditPaise;

    const openFormatted = formatSignedDrCr(openingSignedPaise);
    const closeFormatted = formatSignedDrCr(closingSignedPaise);

    const openingDebitPaise = openingSignedPaise > 0 ? openingSignedPaise : 0;
    const openingCreditPaise = openingSignedPaise < 0 ? Math.abs(openingSignedPaise) : 0;
    const closingDebitPaise = closingSignedPaise > 0 ? closingSignedPaise : 0;
    const closingCreditPaise = closingSignedPaise < 0 ? Math.abs(closingSignedPaise) : 0;

    totalOpeningDebitPaise += openingDebitPaise;
    totalOpeningCreditPaise += openingCreditPaise;
    totalPeriodDebitPaise += r.periodDebitPaise;
    totalPeriodCreditPaise += r.periodCreditPaise;
    totalClosingDebitPaise += closingDebitPaise;
    totalClosingCreditPaise += closingCreditPaise;

    rows.push({
      ...r,
      openingSignedPaise,
      closingSignedPaise,
      openingDebit: fromPaise(openingDebitPaise),
      openingCredit: fromPaise(openingCreditPaise),
      periodDebit: fromPaise(r.periodDebitPaise),
      periodCredit: fromPaise(r.periodCreditPaise),
      closingDebit: fromPaise(closingDebitPaise),
      closingCredit: fromPaise(closingCreditPaise),
      openingBalance: openFormatted.amount,
      openingDrCr: openFormatted.drCr,
      closingBalance: closeFormatted.amount,
      closingDrCr: closeFormatted.drCr,
    });
  }

  return {
    rows: rows.sort((a, b) => String(a.accountCode).localeCompare(String(b.accountCode))),
    byAccountId: Object.fromEntries(rows.map((r) => [r.accountId, r])),
    totals: {
      openingDebit: fromPaise(totalOpeningDebitPaise),
      openingCredit: fromPaise(totalOpeningCreditPaise),
      periodDebit: fromPaise(totalPeriodDebitPaise),
      periodCredit: fromPaise(totalPeriodCreditPaise),
      closingDebit: fromPaise(totalClosingDebitPaise),
      closingCredit: fromPaise(totalClosingCreditPaise),
      openingDifference: fromPaise(Math.abs(totalOpeningDebitPaise - totalOpeningCreditPaise)),
      closingDifference: fromPaise(Math.abs(totalClosingDebitPaise - totalClosingCreditPaise)),
      isBalanced: totalClosingDebitPaise === totalClosingCreditPaise,
    },
  };
}
