import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { FinancialReportFilters } from '../../../components/accounts';
import { financialReportService } from '../../../services/financialReportService';
import { accountGroupService } from '../../../services/accountGroupService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import './TrialBalance.css';

export function TrialBalance() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    accountGroupId: '',
    includeZeroBalances: false,
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));

  const [groups, setGroups] = useState([]);
  const [data, setData] = useState(null);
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
    financialReportService
      .getTrialBalance({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        accountGroupId: filters.accountGroupId,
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

  const columns = [
    { key: 'accountCode', header: 'Code' },
    {
      key: 'accountName',
      header: 'Account',
      render: (_, r) => (
        <button
          type="button"
          className="ui-acc-link-btn"
          onClick={() => navigate(`/accounts/ledgers/accounts-ledger?accountId=${encodeURIComponent(r.accountId)}`)}
        >
          {r.accountName}
        </button>
      ),
    },
    { key: 'accountGroupName', header: 'Group' },
    { key: 'openingDebit', header: 'Open Dr', align: 'right', render: (_, r) => formatCurrencyINR(r.openingDebit) },
    { key: 'openingCredit', header: 'Open Cr', align: 'right', render: (_, r) => formatCurrencyINR(r.openingCredit) },
    { key: 'periodDebit', header: 'Period Dr', align: 'right', render: (_, r) => formatCurrencyINR(r.periodDebit) },
    { key: 'periodCredit', header: 'Period Cr', align: 'right', render: (_, r) => formatCurrencyINR(r.periodCredit) },
    { key: 'closingDebit', header: 'Close Dr', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.closingDebit)}</strong> },
    { key: 'closingCredit', header: 'Close Cr', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.closingCredit)}</strong> },
  ];

  const totals = data?.totals || {};

  return (
    <div className="screen-acc-tb">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Financial Reports', to: '/accounts/financial-reports' },
          { label: 'Trial Balance' },
        ]}
      />

      <div className="screen-acc-tb__head">
        <div>
          <h1>Trial Balance</h1>
          <p>Opening, movement, and closing Dr/Cr totals across posted ledger entries.</p>
        </div>
        <div className="screen-acc-tb__head-actions">
          <Button variant="outline" icon={Download} onClick={() => data && financialReportService.exportTrialBalanceCsv(data)}>
            Export CSV
          </Button>
          <Button variant="outline" icon={Printer} onClick={() => data && financialReportService.downloadTrialBalancePdf(selectedCompany, data)}>
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="trial-balance"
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
        onGenerate={() => setQueryTrigger((t) => t + 1)}
        onReset={() =>
          setFilters({
            branchId: 'ALL',
            accountGroupId: '',
            includeZeroBalances: false,
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/financial-reports')}
        extraFilters={
          <>
            <SearchableDropdown
              label="Account Group"
              clearable={false}
              options={[{ value: '', label: 'All Groups' }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
              value={filters.accountGroupId}
              onChange={(v) => setFilters((p) => ({ ...p, accountGroupId: v || '' }))}
            />
            <label className="screen-acc-tb__zero-toggle">
              <input
                type="checkbox"
                checked={filters.includeZeroBalances}
                onChange={(e) => setFilters((p) => ({ ...p, includeZeroBalances: e.target.checked }))}
              />
              <span>Include zero balances</span>
            </label>
          </>
        }
      />

      {data && (
        <div className={`screen-acc-tb__banner ${totals.isBalanced ? 'screen-acc-tb__banner--ok' : 'screen-acc-tb__banner--warn'}`}>
          {totals.isBalanced ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>
            {totals.isBalanced
              ? `Trial Balance Balanced: Closing Debits = Closing Credits = ${formatCurrencyINR(totals.closingDebit)}`
              : data.branchScopeIncomplete
                ? `Branch-scoped imbalance of ${formatCurrencyINR(totals.difference)} due to single-branch opening/central allocations. Switch Branch to "All Branches" for consolidated entity Trial Balance.`
                : `Imbalance detected: Difference of ${formatCurrencyINR(totals.difference)} (Dr ${formatCurrencyINR(totals.closingDebit)} vs Cr ${formatCurrencyINR(totals.closingCredit)}).`}
          </span>
        </div>
      )}

      <DataTable
        columns={columns}
        data={data?.rows || []}
        rowKey="accountId"
        compact
        emptyMessage="No ledger balances found in the selected scope."
      />

      {data && (
        <div className="screen-acc-tb__totals">
          <div>
            <span>Opening Dr / Cr</span>
            <strong>{formatCurrencyINR(totals.openingDebit || 0)} / {formatCurrencyINR(totals.openingCredit || 0)}</strong>
          </div>
          <div>
            <span>Period Dr / Cr</span>
            <strong>{formatCurrencyINR(totals.periodDebit || 0)} / {formatCurrencyINR(totals.periodCredit || 0)}</strong>
          </div>
          <div>
            <span>Closing Dr / Cr</span>
            <strong>{formatCurrencyINR(totals.closingDebit || 0)} / {formatCurrencyINR(totals.closingCredit || 0)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

export default TrialBalance;
