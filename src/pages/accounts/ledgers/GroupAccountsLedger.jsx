import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { AccountsSummaryCards, FinancialReportFilters, LedgerTable } from '../../../components/accounts';
import { ledgerService } from '../../../services/ledgerService';
import { accountGroupService } from '../../../services/accountGroupService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import './GroupAccountsLedger.css';

export function GroupAccountsLedger() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    accountGroupId: '',
    includeSubgroups: true,
    includeZeroBalances: false,
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));

  const [groups, setGroups] = useState([]);
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    accountGroupService.getAll({ companyId }).then((res) => {
      if (active) setGroups(res || []);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    ledgerService
      .getGroupAccountsLedger({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        accountGroupId: filters.accountGroupId,
        includeSubgroups: filters.includeSubgroups,
        includeZeroBalances: filters.includeZeroBalances,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
      })
      .then((res) => {
        if (active) setData(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, financialYearId, filters, queryTrigger]);

  const t = data?.totals || {};
  const cards = [
    { label: 'Accounts Matched', value: String(t.accountCount || 0), subtext: filters.includeSubgroups ? 'Includes subgroups (deduped)' : 'Selected group only', tone: 'slate' },
    { label: 'Group Opening', value: `${formatCurrencyINR(t.openingBalance || 0)} ${t.openingDrCr || 'Dr'}`, tone: 'amber' },
    { label: 'Period Debits / Credits', value: formatCurrencyINR(t.totalDebit || 0), subtext: `Credits: ${formatCurrencyINR(t.totalCredit || 0)}`, tone: 'success' },
    { label: 'Group Closing', value: `${formatCurrencyINR(t.closingBalance || 0)} ${t.closingDrCr || 'Dr'}`, tone: 'primary' },
  ];

  return (
    <div className="screen-acc-grp-ledger">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Ledgers', to: '/accounts/ledgers' },
          { label: 'Accounts Ledger (Group)' },
        ]}
      />

      <div className="screen-acc-grp-ledger__head">
        <div>
          <h1>Accounts Ledger — Group</h1>
          <p>Group-level consolidation with optional nested subgroup traversal and expandable account transactions.</p>
        </div>
        <div className="screen-acc-grp-ledger__head-actions">
          <Button variant="outline" icon={Download} onClick={() => data && ledgerService.exportLedgerCsv(data, 'group-accounts-ledger')}>
            Export CSV
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            onClick={() => data && ledgerService.downloadLedgerPdf(selectedCompany, data, 'Group Accounts Ledger')}
          >
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="group-ledger"
            companyId={companyId}
            branchId={filters.branchId}
            financialYearId={financialYearId}
            query={filters}
            reportData={data}
          />
        </div>
      </div>

      <FinancialReportFilters
        branches={MOCK_BRANCHES}
        filters={filters}
        onChange={setFilters}
        onGenerate={() => setQueryTrigger((q) => q + 1)}
        onReset={() =>
          setFilters({
            branchId: 'ALL',
            accountGroupId: '',
            includeSubgroups: true,
            includeZeroBalances: false,
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/ledgers')}
        extraFilters={
          <>
            <SearchableDropdown
              label="Account Group"
              clearable={false}
              options={[{ value: '', label: 'All Account Groups' }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
              value={filters.accountGroupId}
              onChange={(v) => setFilters((p) => ({ ...p, accountGroupId: v || '' }))}
            />
            <div className="screen-acc-grp-ledger__checks">
              <label>
                <input
                  type="checkbox"
                  checked={filters.includeSubgroups}
                  onChange={(e) => setFilters((p) => ({ ...p, includeSubgroups: e.target.checked }))}
                />
                <span>Include Subgroups</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={filters.includeZeroBalances}
                  onChange={(e) => setFilters((p) => ({ ...p, includeZeroBalances: e.target.checked }))}
                />
                <span>Include Zero Balances</span>
              </label>
            </div>
          </>
        }
      />

      <AccountsSummaryCards cards={cards} />

      <div className="screen-acc-grp-ledger__rows">
        {(data?.rows || []).length === 0 ? (
          <div className="screen-acc-grp-ledger__empty">No active accounts or transactions match the group filter.</div>
        ) : (
          data.rows.map((sec) => {
            const open = Boolean(expanded[sec.accountId]);
            return (
              <div key={sec.accountId} className="screen-acc-grp-ledger__item">
                <button
                  type="button"
                  className="screen-acc-grp-ledger__item-head"
                  onClick={() => setExpanded((p) => ({ ...p, [sec.accountId]: !p[sec.accountId] }))}
                >
                  <div className="screen-acc-grp-ledger__item-title">
                    {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    <strong>{sec.accountName}</strong>
                    <span>{sec.accountGroupName}</span>
                  </div>
                  <div className="screen-acc-grp-ledger__item-nums">
                    <span>Open: {formatCurrencyINR(sec.openingBalance)} {sec.openingDrCr}</span>
                    <span>Dr: {formatCurrencyINR(sec.totalDebit)}</span>
                    <span>Cr: {formatCurrencyINR(sec.totalCredit)}</span>
                    <strong>Close: {formatCurrencyINR(sec.closingBalance)} {sec.closingDrCr}</strong>
                  </div>
                </button>
                {open && (
                  <div className="screen-acc-grp-ledger__item-body">
                    <LedgerTable
                      section={sec}
                      onDrillDown={(r) => r.voucherId && navigate(`/accounts/vouchers/${r.voucherId}`)}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default GroupAccountsLedger;
