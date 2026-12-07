import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  CalendarClock,
  FileSpreadsheet,
  Landmark,
  Scale,
  TrendingUp,
} from 'lucide-react';
import { Breadcrumbs, Button } from '../../../components';
import { VoucherTypeCard } from '../../../components/accounts';
import { accountingMappingService } from '../../../services/accountingMappingService';
import './FinancialReportsDashboard.css';

export function FinancialReportsDashboard() {
  const navigate = useNavigate();
  const [advEnabled, setAdvEnabled] = useState(() => accountingMappingService.getConfigSync().advancedReportsEnabled);

  useEffect(() => {
    const sync = () => setAdvEnabled(accountingMappingService.getConfigSync().advancedReportsEnabled);
    window.addEventListener('acc-config-changed', sync);
    return () => window.removeEventListener('acc-config-changed', sync);
  }, []);

  const handleToggleAdvanced = async () => {
    const next = await accountingMappingService.setAdvancedReportsEnabled(!advEnabled);
    setAdvEnabled(next.advancedReportsEnabled);
  };

  return (
    <div className="screen-acc-frep-hub">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Financial Reports' },
        ]}
      />

      <div className="screen-acc-frep-hub__head">
        <div>
          <h1>Financial Reports</h1>
          <p>
            Official banking, cash custody, chronological journal, and trial balance verification books derived solely from posted accounting entries.
          </p>
        </div>
        <Button variant="outline" onClick={handleToggleAdvanced}>
          {advEnabled ? 'Hide Optional Statements' : 'Enable Optional Statements'}
        </Button>
      </div>

      <div className="screen-acc-frep-hub__grid">
        <VoucherTypeCard
          title="Bank Book"
          description="Legacy & modern bank-wise deposits, withdrawals, cheque/UTR references, and running balance."
          badgeText="Legacy Core"
          icon={Landmark}
          tone="primary"
          actionLabel="Open Bank Book"
          onAction={() => navigate('/accounts/reports/bank-book')}
        />
        <VoucherTypeCard
          title="Cash Book"
          description="Branch-wise cash receipts, cash disbursements, contra deposits, and closing cash-in-hand."
          badgeText="Modern Book"
          icon={BookOpen}
          tone="success"
          actionLabel="Open Cash Book"
          onAction={() => navigate('/accounts/reports/cash-book')}
        />
        <VoucherTypeCard
          title="Day Book"
          description="Chronological double-entry register across vouchers, client bills, supplier bills, and payroll."
          badgeText="All Sources"
          icon={CalendarClock}
          tone="amber"
          actionLabel="Open Day Book"
          onAction={() => navigate('/accounts/reports/day-book')}
        />
        <VoucherTypeCard
          title="Trial Balance"
          description="Opening, period, and closing Dr/Cr totals across every group and ledger account."
          badgeText="Dr = Cr Verified"
          icon={Scale}
          tone="slate"
          actionLabel="Open Trial Balance"
          onAction={() => navigate('/accounts/reports/trial-balance')}
        />
      </div>

      {advEnabled && (
        <div className="screen-acc-frep-hub__adv">
          <h2>Optional Advanced Financial Statements</h2>
          <div className="screen-acc-frep-hub__grid">
            <VoucherTypeCard
              title="Profit & Loss Statement"
              description="Direct media advertising margin and indirect operating expenses summary."
              badgeText="Optional"
              icon={TrendingUp}
              tone="primary"
              actionLabel="Open P&L"
              onAction={() => navigate('/accounts/reports/profit-and-loss')}
            />
            <VoucherTypeCard
              title="Balance Sheet"
              description="Assets vs Liabilities & Agency Equity position as on selected reporting date."
              badgeText="Optional"
              icon={FileSpreadsheet}
              tone="slate"
              actionLabel="Open Balance Sheet"
              onAction={() => navigate('/accounts/reports/balance-sheet')}
            />
            <VoucherTypeCard
              title="Bank Reconciliation (BRS)"
              description="Match manual imported statement entries against posted vouchers cleanly."
              badgeText="Optional"
              icon={BookMarked}
              tone="amber"
              actionLabel="Open BRS"
              onAction={() => navigate('/accounts/reports/bank-reconciliation')}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default FinancialReportsDashboard;
