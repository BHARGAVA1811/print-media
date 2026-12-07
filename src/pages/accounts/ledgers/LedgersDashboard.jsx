import { useNavigate } from 'react-router-dom';
import { BookOpen, Layers } from 'lucide-react';
import { Breadcrumbs } from '../../../components';
import { VoucherTypeCard } from '../../../components/accounts';
import './LedgersDashboard.css';

export function LedgersDashboard() {
  const navigate = useNavigate();

  return (
    <div className="screen-acc-led-hub">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Ledgers' },
        ]}
      />

      <div className="screen-acc-led-hub__head">
        <h1>Accounts Ledgers</h1>
        <p>Inspect opening balances, running Dr/Cr balances, and voucher-level drill-down by individual account or account group.</p>
      </div>

      <div className="screen-acc-led-hub__grid">
        <VoucherTypeCard
          title="Accounts Ledger"
          description="Select one or more accounts, filter by branch and date range, inspect separate running Dr/Cr statements, and drill into vouchers."
          badgeText="Account-Wise"
          icon={BookOpen}
          tone="primary"
          actionLabel="Open Accounts Ledger"
          onAction={() => navigate('/accounts/ledgers/accounts-ledger')}
        />
        <VoucherTypeCard
          title="Accounts Ledger (Group)"
          description="Analyze parent groups and nested subgroups with subgroup-deduped totals and expandable account rows."
          badgeText="Group-Wise"
          icon={Layers}
          tone="success"
          actionLabel="Open Group Ledger"
          onAction={() => navigate('/accounts/ledgers/group-ledger')}
        />
      </div>
    </div>
  );
}

export default LedgersDashboard;
