import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { List } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable } from '../../../components';
import { VoucherStatusBadge, VoucherTypeCard } from '../../../components/accounts';
import { voucherService } from '../../../services/voucherService';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import './VouchersDashboard.css';

const VOUCHER_CARDS_META = [
  {
    type: 'Cash Receipt',
    desc: 'Record cash received from clients & settle invoices.',
    createPath: '/accounts/vouchers/cash-receipts/create',
    listPath: '/accounts/vouchers/cash-receipts',
  },
  {
    type: 'Bank Deposit',
    desc: 'Contra cash-to-bank or cheque deposit into bank account.',
    createPath: '/accounts/vouchers/bank-deposits/create',
    listPath: '/accounts/vouchers/bank-deposits',
  },
  {
    type: 'Cash Payment',
    desc: 'Cash disbursements for office expenses or vendor bills.',
    createPath: '/accounts/vouchers/cash-payments/create',
    listPath: '/accounts/vouchers/cash-payments',
  },
  {
    type: 'Bank Payment',
    desc: 'Pay publishers/channels via NEFT, RTGS, UPI or Cheque.',
    createPath: '/accounts/vouchers/bank-payments/create',
    listPath: '/accounts/vouchers/bank-payments',
  },
];

export function VouchersDashboard() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const [vouchers, setVouchers] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    voucherService
      .getVouchers({
        companyId,
        branchId: activeBranch || 'ALL',
        financialYearId,
      })
      .then((res) => {
        if (active) setVouchers(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, activeBranch, financialYearId]);

  return (
    <div className="screen-acc-vhub">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers' },
        ]}
      />

      <div className="screen-acc-vhub__header">
        <div>
          <h1>Accounts Vouchers Hub</h1>
          <p>Create, inspect, post, print, or reverse Cash &amp; Bank double-entry vouchers.</p>
        </div>
        <Button variant="outline" icon={List} onClick={() => navigate('/accounts/vouchers/all')}>
          View All Vouchers Register
        </Button>
      </div>

      <div className="screen-acc-vhub__grid">
        {VOUCHER_CARDS_META.map((meta) => {
          const matching = vouchers.filter((v) => v.voucherType === meta.type);
          const postedAmt = matching
            .filter((v) => v.status === 'Posted')
            .reduce((s, v) => s + Number(v.grandTotal || 0), 0);
          return (
            <VoucherTypeCard
              key={meta.type}
              voucherType={meta.type}
              description={meta.desc}
              count={matching.length}
              postedAmount={postedAmt}
              onCreateNew={() => navigate(meta.createPath)}
              onViewList={() => navigate(meta.listPath)}
            />
          );
        })}
      </div>

      <Card title="Recent Vouchers">
        <DataTable
          columns={[
            { key: 'voucherNumber', header: 'Voucher #', sortable: true },
            { key: 'transactionDate', header: 'Date', render: (_, r) => formatDateDDMMYYYY(r.transactionDate) },
            { key: 'voucherType', header: 'Type' },
            { key: 'branchId', header: 'Branch' },
            { key: 'partyName', header: 'Account / Party' },
            { key: 'grandTotal', header: 'Amount', align: 'right', render: (_, r) => formatCurrencyINR(r.grandTotal) },
            { key: 'status', header: 'Status', render: (_, r) => <VoucherStatusBadge status={r.status} /> },
          ]}
          data={vouchers.slice(0, 10)}
          rowKey="id"
          onRowClick={(row) => navigate(`/accounts/vouchers/${row.id}`)}
        />
      </Card>
    </div>
  );
}

export default VouchersDashboard;
