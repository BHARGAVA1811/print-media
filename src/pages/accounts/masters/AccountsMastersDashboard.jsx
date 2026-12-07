import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenCheck, FolderTree, History, ShieldCheck } from 'lucide-react';
import { Breadcrumbs, Button } from '../../../components';
import { VoucherTypeCard } from '../../../components/accounts';
import { accountingMappingService } from '../../../services/accountingMappingService';
import { useToast } from '../../../hooks/useToast';
import './AccountsMastersDashboard.css';

export function AccountsMastersDashboard() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [config, setConfig] = useState(() => accountingMappingService.getConfigSync());

  const toggleSetting = async (key, label) => {
    const next = await accountingMappingService.updateConfig({ [key]: !config[key] });
    setConfig(next);
    addToast({
      title: 'Accounting Setting Updated',
      message: `${label} is now ${next[key] ? 'Enabled' : 'Disabled'}.`,
      type: 'info',
    });
  };

  return (
    <div className="screen-acc-mst-hub">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Accounts Masters' },
        ]}
      />

      <div className="screen-acc-mst-hub__head">
        <div>
          <h1>Accounts Masters &amp; Tax Controls</h1>
          <p>Chart of Accounts groups, party ledgers, opening balances, GSTIN registry, and posting controls.</p>
        </div>
      </div>

      <div className="screen-acc-mst-hub__grid">
        <VoucherTypeCard
          title="Account Groups"
          description="Manage Assets, Liabilities, Income, Expenses, Cash, Bank, Debtors, Creditors & hierarchical subgroups."
          badgeText="Phase 4 Master"
          icon={FolderTree}
          tone="primary"
          actionLabel="Manage Account Groups"
          onAction={() => navigate('/accounts/masters/account-groups')}
        />
        <VoucherTypeCard
          title="Accounts Master"
          description="Create and inspect Client, Publisher, Channel, Cash, Bank, Tax & Expense ledgers with opening balances."
          badgeText="Phase 4 Master"
          icon={BookOpenCheck}
          tone="success"
          actionLabel="Manage Accounts"
          onAction={() => navigate('/accounts/masters/accounts')}
        />
        <VoucherTypeCard
          title="GSTIN Updation"
          description="Update client and vendor GSTIN / HSN-SAC numbers cleanly with instant format validation and demo lookup."
          badgeText="Compliance"
          icon={ShieldCheck}
          tone="amber"
          actionLabel="Open GSTIN Utility"
          onAction={() => navigate('/accounts/masters/gstin-updation')}
        />
        <VoucherTypeCard
          title="GSTIN Update History"
          description="Review previous vs updated GSTIN logs, effective dates, actors, and verification remarks."
          badgeText="Audit Log"
          icon={History}
          tone="slate"
          actionLabel="View Update History"
          onAction={() => navigate('/accounts/masters/gstin-history')}
        />
      </div>

      <div className="screen-acc-mst-hub__controls">
        <h2>Accounting &amp; Optional Reporting Configuration</h2>
        <div className="screen-acc-mst-hub__ctrl-list">
          <div className="screen-acc-mst-hub__ctrl-item">
            <div>
              <strong>Optional Financial Statements (P&amp;L, Balance Sheet, BRS)</strong>
              <p>Keep disabled unless agency revenue/expense ledger mappings across Client Bills &amp; Supplier Bills are complete.</p>
            </div>
            <Button
              variant={config.advancedReportsEnabled ? 'primary' : 'outline'}
              onClick={() => toggleSetting('advancedReportsEnabled', 'Optional Statements')}
            >
              {config.advancedReportsEnabled ? 'Enabled' : 'Disabled'}
            </Button>
          </div>
          <div className="screen-acc-mst-hub__ctrl-item">
            <div>
              <strong>Block Negative Cash Payments</strong>
              <p>Prevent Cash Payment vouchers from exceeding posted Cash-in-Hand balance.</p>
            </div>
            <Button
              variant={config.blockNegativeCash ? 'primary' : 'outline'}
              onClick={() => toggleSetting('blockNegativeCash', 'Negative Cash Block')}
            >
              {config.blockNegativeCash ? 'Enforced' : 'Warning Only'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AccountsMastersDashboard;
