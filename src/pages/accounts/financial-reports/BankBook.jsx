import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink, Printer } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { AccountsSummaryCards, FinancialReportFilters } from '../../../components/accounts';
import { bankBookService } from '../../../services/bankBookService';
import { accountService } from '../../../services/accountService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { PAYMENT_MODES, VOUCHER_TYPES } from '../../../utils/accountingCalculationUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import './BankBook.css';

export function BankBook() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    bankAccountId: '',
    transactionType: 'all',
    paymentMode: 'all',
    search: '',
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));

  const [bankAccounts, setBankAccounts] = useState([]);
  const [data, setData] = useState(null);
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    accountService.getAll({ companyId, accountCategory: 'Bank', status: 'Active' }).then((res) => {
      if (active) setBankAccounts(res || []);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    bankBookService
      .getBankBook({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        bankAccountId: filters.bankAccountId,
        transactionType: filters.transactionType,
        paymentMode: filters.paymentMode,
        referenceSearch: filters.search,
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

  const cards = useMemo(() => {
    const s = data?.summary || {};
    return [
      { label: 'Opening Bank Balance', value: formatCurrencyINR(s.openingBalance || 0), subtext: s.openingDrCr || 'Dr', tone: 'slate' },
      { label: 'Total Deposits (Dr)', value: formatCurrencyINR(s.totalDeposits || 0), subtext: 'Inflows & contra deposits', tone: 'success' },
      { label: 'Total Withdrawals (Cr)', value: formatCurrencyINR(s.totalWithdrawals || 0), subtext: 'Supplier & expense payouts', tone: 'amber' },
      { label: 'Closing Bank Balance', value: formatCurrencyINR(s.closingBalance || 0), subtext: s.closingDrCr || 'Dr', tone: 'primary' },
    ];
  }, [data]);

  const columns = [
    { key: 'transactionDate', header: 'Date', render: (_, r) => formatDateDDMMYYYY(r.transactionDate) },
    {
      key: 'voucherNumber',
      header: 'Voucher #',
      render: (_, r) =>
        r.voucherId ? (
          <button type="button" className="ui-acc-link-btn" onClick={() => navigate(`/accounts/vouchers/${r.voucherId}`)}>
            {r.voucherNumber}
          </button>
        ) : (
          r.voucherNumber
        ),
    },
    { key: 'transactionType', header: 'Type' },
    { key: 'counterparty', header: 'Payee / Source' },
    { key: 'particulars', header: 'Particulars' },
    { key: 'paymentMode', header: 'Mode' },
    { key: 'referenceNumber', header: 'Cheque / UTR' },
    {
      key: 'debitAmount',
      header: 'Deposit (Dr)',
      align: 'right',
      render: (_, r) => (r.debitAmount > 0 ? formatCurrencyINR(r.debitAmount) : '—'),
    },
    {
      key: 'creditAmount',
      header: 'Withdrawal (Cr)',
      align: 'right',
      render: (_, r) => (r.creditAmount > 0 ? formatCurrencyINR(r.creditAmount) : '—'),
    },
    {
      key: 'runningBalance',
      header: 'Balance',
      align: 'right',
      render: (_, r) => (
        <strong>
          {formatCurrencyINR(r.runningBalance)} {r.runningDrCr}
        </strong>
      ),
    },
    {
      key: 'open',
      header: 'Doc',
      render: (_, r) =>
        r.voucherId ? (
          <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => navigate(`/accounts/vouchers/${r.voucherId}`)}>
            Open
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="screen-acc-bankbook">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Financial Reports', to: '/accounts/financial-reports' },
          { label: 'Bank Book' },
        ]}
      />

      <div className="screen-acc-bankbook__head">
        <div>
          <h1>Bank Book</h1>
          <p>Bank-wise deposits, withdrawals, cheque/UTR instruments, and running balance from posted ledger entries.</p>
        </div>
        <div className="screen-acc-bankbook__head-actions">
          <Button variant="outline" icon={Download} onClick={() => data && bankBookService.exportCsv(data, filters.branchId)}>
            Export CSV
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            onClick={() => data && bankBookService.downloadPdf(selectedCompany, data, filters.branchId)}
          >
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="bank-book"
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
        showSearch
        onChange={setFilters}
        onGenerate={() => setQueryTrigger((t) => t + 1)}
        onReset={() =>
          setFilters({
            branchId: activeBranch || 'ALL',
            bankAccountId: '',
            transactionType: 'all',
            paymentMode: 'all',
            search: '',
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/financial-reports')}
        extraFilters={
          <>
            <SearchableDropdown
              label="Bank Account"
              clearable={false}
              options={[
                { value: '', label: 'All Bank Accounts' },
                ...bankAccounts.map((b) => ({ value: b.id, label: b.name })),
              ]}
              value={filters.bankAccountId}
              onChange={(v) => setFilters((p) => ({ ...p, bankAccountId: v || '' }))}
            />
            <SearchableDropdown
              label="Voucher Type"
              clearable={false}
              options={[
                { value: 'all', label: 'All Types' },
                ...VOUCHER_TYPES.map((t) => ({ value: t.key, label: t.key })),
              ]}
              value={filters.transactionType}
              onChange={(v) => setFilters((p) => ({ ...p, transactionType: v || 'all' }))}
            />
            <SearchableDropdown
              label="Payment Mode"
              clearable={false}
              options={[
                { value: 'all', label: 'All Modes' },
                ...PAYMENT_MODES.map((m) => ({ value: m, label: m })),
              ]}
              value={filters.paymentMode}
              onChange={(v) => setFilters((p) => ({ ...p, paymentMode: v || 'all' }))}
            />
          </>
        }
      />

      <AccountsSummaryCards cards={cards} />

      {(data?.sections || []).map((sec) => (
        <div key={sec.account.id} className="screen-acc-bankbook__section">
          <div className="screen-acc-bankbook__sec-head">
            <div>
              <h3>{sec.account.name}</h3>
              <span>{sec.account.maskedAccountRef || sec.account.code}</span>
            </div>
            <div className="screen-acc-bankbook__sec-stats">
              <span>Opening: <strong>{formatCurrencyINR(sec.openingBalance)} {sec.openingDrCr}</strong></span>
              <span>Deposits: <strong>{formatCurrencyINR(sec.totalDeposits)}</strong></span>
              <span>Withdrawals: <strong>{formatCurrencyINR(sec.totalWithdrawals)}</strong></span>
              <span>Closing: <strong>{formatCurrencyINR(sec.closingBalance)} {sec.closingDrCr}</strong></span>
            </div>
          </div>
          <DataTable
            columns={columns}
            data={sec.rows}
            rowKey="id"
            compact
            emptyMessage="No posted transactions for this bank account in the selected date range."
          />
        </div>
      ))}
    </div>
  );
}

export default BankBook;
