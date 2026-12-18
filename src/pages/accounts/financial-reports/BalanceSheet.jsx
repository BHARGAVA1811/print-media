import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, DatePicker, SearchableDropdown } from '../../../components';
import { AccountsSummaryCards } from '../../../components/accounts';
import { financialReportService } from '../../../services/financialReportService';
import { accountingMappingService } from '../../../services/accountingMappingService';
import { getBranchOperationalKey } from '../../../models/branchModel';
import { getAccountingTodayISO } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import './BalanceSheet.css';

export function BalanceSheet() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [advEnabled, setAdvEnabled] = useState(() => accountingMappingService.getConfigSync().advancedReportsEnabled);
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [asOnDate, setAsOnDate] = useState(() => getAccountingTodayISO(financialYearId));
  const [data, setData] = useState(null);

  useEffect(() => {
    const sync = () => setAdvEnabled(accountingMappingService.getConfigSync().advancedReportsEnabled);
    window.addEventListener('acc-config-changed', sync);
    return () => window.removeEventListener('acc-config-changed', sync);
  }, []);

  useEffect(() => {
    if (!companyId || !advEnabled) return undefined;
    let active = true;
    financialReportService.getBalanceSheet({ companyId, branchId, financialYearId, asOnDate }).then((res) => {
      if (active) setData(res);
    });
    return () => {
      active = false;
    };
  }, [companyId, branchId, financialYearId, asOnDate, advEnabled]);

  if (!advEnabled) {
    return (
      <div className="screen-acc-bs">
        <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Financial Reports', to: '/accounts/financial-reports' }, { label: 'Balance Sheet' }]} />
        <div className="screen-acc-bs__disabled">
          <AlertTriangle size={20} />
          <div>
            <h2>Optional Statement Disabled</h2>
            <p>Balance Sheet is gated behind the optional accounting configuration flag.</p>
            <Button onClick={async () => { await accountingMappingService.setAdvancedReportsEnabled(true); setAdvEnabled(true); }}>
              Enable Optional Statements
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const t = data?.totals || {};
  const cards = [
    { label: 'Total Assets', value: formatCurrencyINR(t.totalAssets || 0), tone: 'primary' },
    { label: 'Total Liabilities', value: formatCurrencyINR(t.totalLiabilities || 0), tone: 'amber' },
    { label: 'Equity & Reserves', value: formatCurrencyINR(t.totalEquity || 0), tone: 'success' },
    { label: 'Balance Check', value: t.isBalanced ? 'Balanced' : formatCurrencyINR(t.difference || 0), subtext: 'Assets = Liabilities + Equity', tone: t.isBalanced ? 'success' : 'slate' },
  ];

  const cols = [
    { key: 'accountCode', header: 'Code' },
    { key: 'accountName', header: 'Account' },
    { key: 'accountGroupName', header: 'Group' },
    { key: 'amount', header: 'Balance', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.amount)}</strong> },
  ];

  return (
    <div className="screen-acc-bs">
      <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Financial Reports', to: '/accounts/financial-reports' }, { label: 'Balance Sheet' }]} />

      <div className="screen-acc-bs__head">
        <div>
          <h1>Balance Sheet (Optional)</h1>
        </div>
        <Button variant="outline" onClick={() => navigate('/accounts/financial-reports')}>Back</Button>
      </div>

      <div className="screen-acc-bs__filters">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...companyBranches.map((b) => ({
              value: getBranchOperationalKey(b),
              label:
                b.status === 'Inactive'
                  ? `${b.name} (${b.code}) [Inactive]`
                  : `${b.name} (${b.code})`,
            })),
          ]}
          value={branchId}
          onChange={(v) => setBranchId(v || 'ALL')}
        />
        <DatePicker label="As On Date" value={asOnDate} onChange={(e) => setAsOnDate(e.target.value)} />
      </div>

      {data && (
        <div className={`screen-acc-bs__status ${t.isBalanced ? 'screen-acc-bs__status--ok' : 'screen-acc-bs__status--warn'}`}>
          {t.isBalanced ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>
            {t.isBalanced
              ? `Balance Sheet Reconciled: Assets = Liabilities + Equity (${formatCurrencyINR(t.totalAssets)}).`
              : `Difference of ${formatCurrencyINR(t.difference)} (check single-branch filter or unposted opening entries).`}
          </span>
        </div>
      )}

      <AccountsSummaryCards cards={cards} />

      <div className="screen-acc-bs__grid">
        <div className="screen-acc-bs__card">
          <h3>Assets</h3>
          <DataTable columns={cols} data={data?.assets || []} rowKey="accountId" compact />
        </div>
        <div className="screen-acc-bs__card">
          <h3>Liabilities &amp; Agency Equity</h3>
          <DataTable
            columns={cols}
            data={[...(data?.liabilities || []), ...(data?.equity || [])]}
            rowKey="accountId"
            compact
          />
        </div>
      </div>
    </div>
  );
}

export default BalanceSheet;
