import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Landmark,
  Plus,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Breadcrumbs,
  Button,
  Card,
  DataTable,
  DatePicker,
  EmptyState,
  Modal,
  SearchableDropdown,
} from '../../../components';
import { AccountsSummaryCards, VoucherStatusBadge } from '../../../components/accounts';
import { accountsDashboardService } from '../../../services/accountsDashboardService';
import { accountingMappingService } from '../../../services/accountingMappingService';
import { accountingPostingService } from '../../../services/accountingPostingService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './AccountsDashboard.css';

export function AccountsDashboard() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const [fyBounds] = useState(() => getFYDateBounds(financialYearId));

  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [fromDate, setFromDate] = useState(fyBounds.startDate);
  const [toDate, setToDate] = useState(() => getAccountingTodayISO());
  const [refreshTick, setRefreshTick] = useState(0);
  const [advEnabled, setAdvEnabled] = useState(() =>
    accountingMappingService.getConfigSync().advancedReportsEnabled
  );
  const [data, setData] = useState(null);
  const [postingModalOpen, setPostingModalOpen] = useState(false);
  const [unpostedSummary, setUnpostedSummary] = useState(null);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    accountsDashboardService
      .getAccountsDashboardSummary({
        companyId,
        branchId,
        financialYearId,
        fromDate,
        toDate,
      })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Dashboard load error', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, financialYearId, fromDate, toDate, refreshTick, addToast]);

  const handleToggleAdvanced = async () => {
    const next = await accountingMappingService.setAdvancedReportsEnabled(!advEnabled);
    setAdvEnabled(next.advancedReportsEnabled);
    addToast({
      title: next.advancedReportsEnabled
        ? 'Advanced Statements Enabled'
        : 'Advanced Statements Hidden',
      message: next.advancedReportsEnabled
        ? 'Optional Profit & Loss, Balance Sheet & Bank Reconciliation are now active.'
        : 'Core Bank Book, Cash Book, Day Book & Trial Balance remain active.',
      type: 'info',
    });
  };

  const openPostingReview = async () => {
    const summary = await accountingPostingService.getUnpostedBillingDocuments({
      companyId,
      branchId,
      financialYearId,
    });
    setUnpostedSummary(summary);
    setPostingModalOpen(true);
  };

  const handleBatchPostBilling = async () => {
    try {
      const res = await accountingPostingService.postAllEligibleBillingDocuments({
        companyId,
        branchId,
        financialYearId,
      });
      addToast({
        title: 'Billing Posted to Journal',
        message: `Posted ${res.postedInvoices} Client Invoice(s) and ${res.postedSupplierBills} Supplier Bill(s).`,
        type: 'success',
      });
      setPostingModalOpen(false);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Posting Blocked', message: err.message, type: 'error' });
    }
  };

  if (!companyId) {
    return (
      <EmptyState
        title="No Company Selected"
        description="Select a company to view Accounts & Double-Entry reports."
      />
    );
  }

  const k = data?.kpis || {};
  const cards = [
    {
      key: 'cash',
      label: 'Total Cash Balance',
      currency: k.totalCashBalance ?? 0,
      subtext: 'Posted cash-in-hand ledgers',
      icon: 'cash',
      tone: 'success',
    },
    {
      key: 'bank',
      label: 'Total Bank Balance',
      currency: k.totalBankBalance ?? 0,
      subtext: 'Posted operating bank ledgers',
      icon: 'bank',
      tone: 'info',
    },
    {
      key: 'rec',
      label: 'Client Receivables',
      currency: k.clientReceivables ?? 0,
      subtext: 'Open issued client invoices',
      icon: 'receivable',
      tone: 'warning',
    },
    {
      key: 'pay',
      label: 'Publisher & Channel Payables',
      currency: k.publisherPayables ?? 0,
      subtext: 'Open recorded supplier bills',
      icon: 'payable',
      tone: 'danger',
    },
    {
      key: 'tot-rec',
      label: 'Posted Receipts (Period)',
      currency: k.totalReceipts ?? 0,
      subtext: 'Excludes internal bank deposits',
      icon: 'receipts',
      tone: 'success',
    },
    {
      key: 'tot-pay',
      label: 'Posted Payments (Period)',
      currency: k.totalPayments ?? 0,
      subtext: 'Cash & Bank payments posted',
      icon: 'payments',
      tone: 'neutral',
    },
    {
      key: 'drafts',
      label: 'Draft Vouchers',
      value: k.draftVouchersCount ?? 0,
      subtext: 'Excluded from posted balances',
      icon: 'payments',
      tone: 'warning',
    },
    {
      key: 'posted',
      label: 'Posted Vouchers',
      value: k.postedVouchersCount ?? 0,
      subtext: 'Balanced entries in canonical journal',
      icon: 'posted',
      tone: 'info',
    },
  ];

  const branchOptions = [
    { value: 'ALL', label: 'All Branches' },
    ...MOCK_BRANCHES.map((b) => ({ value: b.name, label: b.name })),
  ];

  return (
    <div className="screen-acc-dash">
      <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Dashboard' }]} />

      <div className="screen-acc-dash__header">
        <div>
          <h1>Accounts &amp; Financial Control Dashboard</h1>
          <p>
            Double-entry vouchers, cash/bank books, ledgers &amp; GST registers for{' '}
            <strong>{selectedCompany.name}</strong> ({financialYearId}).
          </p>
        </div>
        <div className="screen-acc-dash__header-actions">
          <Button variant="outline" icon={RefreshCw} onClick={() => setRefreshTick((t) => t + 1)}>
            Refresh
          </Button>
          <Button variant="outline" onClick={openPostingReview}>
            Posting Review
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => navigate('/accounts/vouchers')}>
            Create Voucher
          </Button>
        </div>
      </div>

      <div className="screen-acc-dash__controls">
        <SearchableDropdown
          label="Branch Scope"
          clearable={false}
          options={branchOptions}
          value={branchId}
          onChange={(val) => setBranchId(val || 'ALL')}
        />
        <DatePicker
          label="From Date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          helperText=""
        />
        <DatePicker
          label="To Date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          helperText=""
        />
        <div className="screen-acc-dash__flag-box">
          <div>
            <strong>Optional Advanced Reports</strong>
            <span>P&amp;L, Balance Sheet &amp; Bank Reconciliation (Demo)</span>
          </div>
          <Button
            size="sm"
            variant={advEnabled ? 'primary' : 'outline'}
            icon={advEnabled ? ToggleRight : ToggleLeft}
            onClick={handleToggleAdvanced}
          >
            {advEnabled ? 'Enabled' : 'Enable Demo'}
          </Button>
        </div>
      </div>

      {(data?.warnings || []).length > 0 && (
        <div className="screen-acc-dash__warnings">
          {data.warnings.map((w) => (
            <div key={w.id} className="screen-acc-dash__warn-item">
              <AlertTriangle size={16} />
              <div>
                <strong>{w.title}:</strong> {w.message}
              </div>
            </div>
          ))}
        </div>
      )}

      <AccountsSummaryCards cards={cards} columns={4} />

      <div className="screen-acc-dash__quick-actions">
        <Button variant="secondary" icon={ArrowDownCircle} onClick={() => navigate('/accounts/vouchers/cash-receipts/create')}>
          Cash Receipt
        </Button>
        <Button variant="secondary" icon={Landmark} onClick={() => navigate('/accounts/vouchers/bank-deposits/create')}>
          Bank Deposit
        </Button>
        <Button variant="secondary" icon={ArrowUpCircle} onClick={() => navigate('/accounts/vouchers/cash-payments/create')}>
          Cash Payment
        </Button>
        <Button variant="secondary" icon={Wallet} onClick={() => navigate('/accounts/vouchers/bank-payments/create')}>
          Bank Payment
        </Button>
        <Button variant="outline" icon={BookOpen} onClick={() => navigate('/accounts/reports/bank-book')}>
          Bank Book
        </Button>
        <Button variant="outline" icon={BookOpen} onClick={() => navigate('/accounts/ledgers/accounts-ledger')}>
          Accounts Ledger
        </Button>
        <Button variant="outline" icon={FileSpreadsheet} onClick={() => navigate('/accounts/registers/gst-print-media')}>
          GST Registers
        </Button>
      </div>

      <div className="screen-acc-dash__charts">
        <Card title="Monthly Receipts vs Payments" subtitle="Posted Cash Receipts vs Cash/Bank Payments (excl. internal transfers)">
          <div className="screen-acc-dash__chart-box">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data?.monthlySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#756582' }} />
                <YAxis tick={{ fontSize: 11, fill: '#756582' }} />
                <Tooltip />
                <Bar dataKey="receipts" name="Receipts" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="payments" name="Payments" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Net Monthly Cash Flow Trend" subtitle="Posted inflow minus outflow across FY months">
          <div className="screen-acc-dash__chart-box">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={data?.monthlySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#756582' }} />
                <YAxis tick={{ fontSize: 11, fill: '#756582' }} />
                <Tooltip />
                <Line type="monotone" dataKey="netCashFlow" name="Net Cash Flow" stroke="#7C3AED" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="screen-acc-dash__tables">
        <Card
          title="Recent Vouchers"
          headerActions={
            <Button size="sm" variant="outline" onClick={() => navigate('/accounts/vouchers/all')}>
              All Vouchers
            </Button>
          }
        >
          <DataTable
            columns={[
              { key: 'voucherNumber', header: 'Voucher #', sortable: true },
              { key: 'transactionDate', header: 'Date', render: (_, r) => formatDateDDMMYYYY(r.transactionDate) },
              { key: 'voucherType', header: 'Type' },
              { key: 'partyName', header: 'Party / Account' },
              { key: 'grandTotal', header: 'Amount', align: 'right', render: (_, r) => formatCurrencyINR(r.grandTotal) },
              { key: 'status', header: 'Status', render: (_, r) => <VoucherStatusBadge status={r.status} /> },
            ]}
            data={data?.recentVouchers || []}
            rowKey="id"
            onRowClick={(row) => navigate(`/accounts/vouchers/${row.id}`)}
          />
        </Card>

        <Card title="Pending Draft Vouchers" subtitle="Not yet included in balances">
          <DataTable
            columns={[
              { key: 'voucherNumber', header: 'Draft #' },
              { key: 'voucherType', header: 'Type' },
              { key: 'partyName', header: 'Account' },
              { key: 'grandTotal', header: 'Amount', align: 'right', render: (_, r) => formatCurrencyINR(r.grandTotal) },
            ]}
            data={data?.pendingDraftVouchers || []}
            rowKey="id"
            onRowClick={(row) => navigate(`/accounts/vouchers/${row.id}`)}
            emptyTitle="No draft vouchers pending"
          />
        </Card>

        <Card title="Outstanding Client Invoices" subtitle="Synced live from Recovery & Client Bills">
          <DataTable
            columns={[
              { key: 'billNumber', header: 'Invoice #' },
              { key: 'clientName', header: 'Client' },
              { key: 'outstandingAmount', header: 'Outstanding', align: 'right', render: (_, r) => formatCurrencyINR(r.outstandingAmount) },
            ]}
            data={data?.outstandingClientInvoices || []}
            rowKey="clientBillId"
          />
        </Card>

        <Card title="Outstanding Publisher &amp; Channel Bills" subtitle="Synced live from Supplier Billing">
          <DataTable
            columns={[
              { key: 'billNumber', header: 'Vendor Bill #' },
              { key: 'supplierName', header: 'Publisher / Channel' },
              { key: 'outstandingAmount', header: 'Outstanding', align: 'right', render: (_, r) => formatCurrencyINR(r.outstandingAmount) },
            ]}
            data={data?.outstandingSupplierBills || []}
            rowKey="supplierBillId"
          />
        </Card>
      </div>

      <Modal
        isOpen={postingModalOpen}
        onClose={() => setPostingModalOpen(false)}
        title="Authorized Billing-to-Journal Posting Review"
        size="md"
      >
        <div className="screen-acc-dash__posting-modal">
          <p>
            Historical issued invoices and recorded supplier bills are never posted silently without
            review. Posting creates idempotent Debit/Credit entries using Company Account Mappings.
          </p>
          <div className="screen-acc-dash__posting-stats">
            <div>
              <span>Unposted Issued Client Invoices</span>
              <strong>{unpostedSummary?.unpostedClientBills?.length ?? 0}</strong>
            </div>
            <div>
              <span>Unposted Recorded Supplier Bills</span>
              <strong>{unpostedSummary?.unpostedSupplierBills?.length ?? 0}</strong>
            </div>
            <div>
              <span>Already Posted Billing Docs</span>
              <strong>
                {(unpostedSummary?.postedClientBills?.length ?? 0) +
                  (unpostedSummary?.postedSupplierBills?.length ?? 0)}
              </strong>
            </div>
          </div>
          <div className="screen-acc-dash__posting-btns">
            <Button variant="outline" onClick={() => setPostingModalOpen(false)}>
              Close
            </Button>
            <Button variant="primary" icon={CheckCircle2} onClick={handleBatchPostBilling}>
              Post Unposted Documents
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default AccountsDashboard;
