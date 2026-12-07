import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Breadcrumbs, Button, DataTable } from '../../../components';
import { AccountsSummaryCards, FinancialReportFilters } from '../../../components/accounts';
import { financialReportService } from '../../../services/financialReportService';
import { accountingMappingService } from '../../../services/accountingMappingService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import './ProfitAndLoss.css';

export function ProfitAndLoss() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [advEnabled, setAdvEnabled] = useState(() => accountingMappingService.getConfigSync().advancedReportsEnabled);
  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));
  const [data, setData] = useState(null);
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    const sync = () => setAdvEnabled(accountingMappingService.getConfigSync().advancedReportsEnabled);
    window.addEventListener('acc-config-changed', sync);
    return () => window.removeEventListener('acc-config-changed', sync);
  }, []);

  useEffect(() => {
    if (!companyId || !advEnabled) return undefined;
    let active = true;
    financialReportService
      .getProfitAndLoss({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
      })
      .then((res) => {
        if (active) setData(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, financialYearId, filters, advEnabled, queryTrigger]);

  if (!advEnabled) {
    return (
      <div className="screen-acc-pnl">
        <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Financial Reports', to: '/accounts/financial-reports' }, { label: 'Profit & Loss' }]} />
        <div className="screen-acc-pnl__disabled">
          <AlertTriangle size={20} />
          <div>
            <h2>Optional Statement Disabled</h2>
            <p>Profit &amp; Loss is isolated behind the optional accounting flag because media agency revenue/expense postings depend on billing integration.</p>
            <Button
              onClick={async () => {
                await accountingMappingService.setAdvancedReportsEnabled(true);
                setAdvEnabled(true);
              }}
            >
              Enable Optional Statements
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const s = data?.summary || {};
  const cards = [
    { label: 'Total Media Revenue', value: formatCurrencyINR(s.totalRevenue || 0), tone: 'success' },
    { label: 'Direct Media Costs', value: formatCurrencyINR(s.directMediaCosts || 0), tone: 'amber' },
    { label: 'Gross Agency Margin', value: formatCurrencyINR(s.grossProfit || 0), tone: 'primary' },
    { label: 'Net Profit', value: formatCurrencyINR(s.netProfit || 0), subtext: `OpEx: ${formatCurrencyINR(s.operatingExpenses || 0)}`, tone: 'slate' },
  ];

  const cols = [
    { key: 'accountCode', header: 'Code' },
    { key: 'accountName', header: 'Account' },
    { key: 'accountGroupName', header: 'Group' },
    { key: 'netAmount', header: 'Net Amount', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.netAmount)}</strong> },
  ];

  return (
    <div className="screen-acc-pnl">
      <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Financial Reports', to: '/accounts/financial-reports' }, { label: 'Profit & Loss' }]} />

      <div className="screen-acc-pnl__head">
        <div>
          <h1>Profit &amp; Loss Statement (Optional)</h1>
          <p>Computed from posted income and expense journal lines only.</p>
        </div>
      </div>

      <FinancialReportFilters
        branches={MOCK_BRANCHES}
        filters={filters}
        onChange={setFilters}
        onGenerate={() => setQueryTrigger((t) => t + 1)}
        onBack={() => navigate('/accounts/financial-reports')}
      />

      {data?.isIncomplete && (
        <div className="screen-acc-pnl__warn">
          <AlertTriangle size={16} />
          <span>Data Completeness Warning: Unposted bills or unmapped income accounts may make margins incomplete.</span>
        </div>
      )}

      <AccountsSummaryCards cards={cards} />

      <div className="screen-acc-pnl__grid">
        <div className="screen-acc-pnl__card">
          <h3>Operating Revenue Accounts</h3>
          <DataTable columns={cols} data={data?.incomeRows || []} rowKey="accountId" compact emptyMessage="No posted revenue entries." />
        </div>
        <div className="screen-acc-pnl__card">
          <h3>Direct Media &amp; Operating Expenses</h3>
          <DataTable
            columns={cols}
            data={[...(data?.directCostRows || []), ...(data?.operatingExpenseRows || [])]}
            rowKey="accountId"
            compact
            emptyMessage="No posted expense entries."
          />
        </div>
      </div>
    </div>
  );
}

export default ProfitAndLoss;
