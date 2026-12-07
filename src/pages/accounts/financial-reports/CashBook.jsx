import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { AccountsSummaryCards, FinancialReportFilters } from '../../../components/accounts';
import { cashBookService } from '../../../services/cashBookService';
import { accountService } from '../../../services/accountService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import './CashBook.css';

export function CashBook() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    cashAccountId: '',
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));

  const [cashAccounts, setCashAccounts] = useState([]);
  const [data, setData] = useState(null);
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    accountService.getAll({ companyId, accountCategory: 'Cash', status: 'Active' }).then((res) => {
      if (active) setCashAccounts(res || []);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    cashBookService
      .getCashBook({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        cashAccountId: filters.cashAccountId,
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
      { label: 'Opening Cash-in-Hand', value: formatCurrencyINR(s.openingBalance || 0), subtext: s.openingDrCr || 'Dr', tone: 'slate' },
      { label: 'Total Cash Receipts (Dr)', value: formatCurrencyINR(s.totalReceipts || 0), subtext: 'Client & cash inflows', tone: 'success' },
      { label: 'Total Cash Outflows (Cr)', value: formatCurrencyINR(s.totalPayments || 0), subtext: 'Cash payments & bank deposits', tone: 'amber' },
      { label: 'Closing Cash-in-Hand', value: formatCurrencyINR(s.closingBalance || 0), subtext: s.closingDrCr || 'Dr', tone: 'primary' },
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
    { key: 'particulars', header: 'Particulars' },
    {
      key: 'debitAmount',
      header: 'Receipt (Dr)',
      align: 'right',
      render: (_, r) => (r.debitAmount > 0 ? formatCurrencyINR(r.debitAmount) : '—'),
    },
    {
      key: 'creditAmount',
      header: 'Payment / Deposit (Cr)',
      align: 'right',
      render: (_, r) => (r.creditAmount > 0 ? formatCurrencyINR(r.creditAmount) : '—'),
    },
    {
      key: 'runningBalance',
      header: 'Cash Balance',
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
    <div className="screen-acc-cashbook">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Financial Reports', to: '/accounts/financial-reports' },
          { label: 'Cash Book' },
        ]}
      />

      <div className="screen-acc-cashbook__head">
        <div>
          <h1>Cash Book</h1>
          <p>Posted branch Cash-in-Hand receipts, cash expenses, and contra bank deposits.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" icon={Download} onClick={() => data && cashBookService.exportCsv(data, filters.branchId)}>
            Export CSV
          </Button>
          <ReportDocumentActions
            documentType="cash-book"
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
            branchId: activeBranch || 'ALL',
            cashAccountId: '',
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/financial-reports')}
        extraFilters={
          <SearchableDropdown
            label="Cash Account"
            clearable={false}
            options={[
              { value: '', label: 'All Cash Accounts' },
              ...cashAccounts.map((c) => ({ value: c.id, label: c.name })),
            ]}
            value={filters.cashAccountId}
            onChange={(v) => setFilters((p) => ({ ...p, cashAccountId: v || '' }))}
          />
        }
      />

      <AccountsSummaryCards cards={cards} />

      {(data?.sections || []).map((sec) => (
        <div key={sec.account.id} className="screen-acc-cashbook__section">
          <div className="screen-acc-cashbook__sec-head">
            <h3>{sec.account.name}</h3>
            <div className="screen-acc-cashbook__sec-stats">
              <span>Opening: <strong>{formatCurrencyINR(sec.openingBalance)} {sec.openingDrCr}</strong></span>
              <span>Receipts: <strong>{formatCurrencyINR(sec.totalReceipts)}</strong></span>
              <span>Outflows: <strong>{formatCurrencyINR(sec.totalPayments)}</strong></span>
              <span>Closing: <strong>{formatCurrencyINR(sec.closingBalance)} {sec.closingDrCr}</strong></span>
            </div>
          </div>
          <DataTable
            columns={columns}
            data={sec.rows}
            rowKey="id"
            compact
            emptyMessage="No posted cash transactions in the selected period."
          />
        </div>
      ))}
    </div>
  );
}

export default CashBook;
