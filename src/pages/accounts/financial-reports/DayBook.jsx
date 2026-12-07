import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { Breadcrumbs, Button, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { AccountsSummaryCards, FinancialReportFilters } from '../../../components/accounts';
import { financialReportService } from '../../../services/financialReportService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { VOUCHER_TYPES } from '../../../utils/accountingCalculationUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import './DayBook.css';

export function DayBook() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    voucherType: '',
    sourceModule: '',
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));

  const [data, setData] = useState(null);
  const [expandedKeys, setExpandedKeys] = useState({});
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    financialReportService
      .getDayBook({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        voucherType: filters.voucherType,
        sourceModule: filters.sourceModule,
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
      { label: 'Posted Transactions', value: String(s.transactionCount || 0), subtext: `${s.lineCount || 0} journal lines`, tone: 'primary' },
      { label: 'Total Debit (Dr)', value: formatCurrencyINR(s.totalDebit || 0), subtext: 'Balanced ledger debits', tone: 'success' },
      { label: 'Total Credit (Cr)', value: formatCurrencyINR(s.totalCredit || 0), subtext: 'Balanced ledger credits', tone: 'amber' },
      { label: 'Integrity Status', value: s.isBalanced === false ? 'Mismatch' : 'Balanced', subtext: 'Dr = Cr confirmed', tone: s.isBalanced === false ? 'slate' : 'success' },
    ];
  }, [data]);

  const toggleExpand = (key) => {
    setExpandedKeys((p) => ({ ...p, [key]: !p[key] }));
  };

  return (
    <div className="screen-acc-daybook">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Financial Reports', to: '/accounts/financial-reports' },
          { label: 'Day Book' },
        ]}
      />

      <div className="screen-acc-daybook__head">
        <div>
          <h1>Day Book (Chronological Journal)</h1>
          <p>Grouped posted transactions across Vouchers, Client Billing, Publisher Bills, and Payroll.</p>
        </div>
        <ReportDocumentActions
          documentType="day-book"
          companyId={companyId}
          branchId={filters.branchId}
          financialYearId={financialYearId}
          query={filters}
          reportData={data}
        />
      </div>

      <FinancialReportFilters
        branches={MOCK_BRANCHES}
        filters={filters}
        onChange={setFilters}
        onGenerate={() => setQueryTrigger((t) => t + 1)}
        onReset={() =>
          setFilters({
            branchId: activeBranch || 'ALL',
            voucherType: '',
            sourceModule: '',
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/financial-reports')}
        extraFilters={
          <>
            <SearchableDropdown
              label="Transaction Type"
              clearable={false}
              options={[
                { value: '', label: 'All Types' },
                ...VOUCHER_TYPES.map((t) => ({ value: t.key, label: t.key })),
                { value: 'Client Bill', label: 'Client Bill' },
                { value: 'Publisher Bill', label: 'Publisher Bill' },
                { value: 'Channel Bill', label: 'Channel Bill' },
              ]}
              value={filters.voucherType}
              onChange={(v) => setFilters((p) => ({ ...p, voucherType: v || '' }))}
            />
            <SearchableDropdown
              label="Source Module"
              clearable={false}
              options={[
                { value: '', label: 'All Modules' },
                { value: 'Accounts', label: 'Accounts' },
                { value: 'ClientBills', label: 'Client Billing' },
                { value: 'SupplierBills', label: 'Publisher / Channel Bills' },
              ]}
              value={filters.sourceModule}
              onChange={(v) => setFilters((p) => ({ ...p, sourceModule: v || '' }))}
            />
          </>
        }
      />

      <AccountsSummaryCards cards={cards} />

      <div className="screen-acc-daybook__list">
        {(data?.transactions || []).length === 0 ? (
          <div className="screen-acc-daybook__empty">No posted journal transactions found in this period.</div>
        ) : (
          data.transactions.map((tx) => {
            const isOpen = Boolean(expandedKeys[tx.txKey]);
            return (
              <div key={tx.txKey} className="screen-acc-daybook__tx">
                <div className="screen-acc-daybook__tx-head">
                  <button
                    type="button"
                    className="screen-acc-daybook__toggle"
                    onClick={() => toggleExpand(tx.txKey)}
                  >
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    <span>{formatDateDDMMYYYY(tx.postingDate)}</span>
                    <strong>{tx.voucherNumber}</strong>
                    <span className="screen-acc-daybook__badge">{tx.transactionType}</span>
                    <span className="screen-acc-daybook__mod">{tx.sourceModule}</span>
                  </button>
                  <div className="screen-acc-daybook__tx-meta">
                    <span>Dr: <strong>{formatCurrencyINR(tx.debitAmount)}</strong></span>
                    <span>Cr: <strong>{formatCurrencyINR(tx.creditAmount)}</strong></span>
                    {tx.voucherId && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={ExternalLink}
                        onClick={() => navigate(`/accounts/vouchers/${tx.voucherId}`)}
                      >
                        Open Voucher
                      </Button>
                    )}
                  </div>
                </div>

                {isOpen && (
                  <div className="screen-acc-daybook__lines">
                    <table>
                      <thead>
                        <tr>
                          <th>Account</th>
                          <th>Narration</th>
                          <th style={{ textAlign: 'right' }}>Debit (Dr)</th>
                          <th style={{ textAlign: 'right' }}>Credit (Cr)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tx.lines.map((line) => (
                          <tr key={line.id}>
                            <td><strong>{line.accountName}</strong></td>
                            <td>{line.narration || '—'}</td>
                            <td style={{ textAlign: 'right' }}>
                              {line.debitAmount > 0 ? formatCurrencyINR(line.debitAmount) : '—'}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {line.creditAmount > 0 ? formatCurrencyINR(line.creditAmount) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default DayBook;
