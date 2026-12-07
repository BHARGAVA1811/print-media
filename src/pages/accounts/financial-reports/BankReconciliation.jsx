import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, DatePicker, InputField, SearchableDropdown } from '../../../components';
import { financialReportService } from '../../../services/financialReportService';
import { accountingMappingService } from '../../../services/accountingMappingService';
import { getAccountingTodayISO } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './BankReconciliation.css';

export function BankReconciliation() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [advEnabled, setAdvEnabled] = useState(() => accountingMappingService.getConfigSync().advancedReportsEnabled);
  const [bankAccountId, setBankAccountId] = useState('');
  const [data, setData] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [newRow, setNewRow] = useState(() => ({
    statementDate: getAccountingTodayISO(financialYearId),
    statementRef: '',
    description: '',
    creditAmount: '',
    debitAmount: '',
  }));

  useEffect(() => {
    const sync = () => setAdvEnabled(accountingMappingService.getConfigSync().advancedReportsEnabled);
    window.addEventListener('acc-config-changed', sync);
    return () => window.removeEventListener('acc-config-changed', sync);
  }, []);

  useEffect(() => {
    if (!companyId || !advEnabled) return undefined;
    let active = true;
    financialReportService
      .getBankReconciliation({ companyId, bankAccountId, branchId: activeBranch || 'ALL', financialYearId })
      .then((res) => {
        if (active) {
          setData(res);
          if (!bankAccountId && res.bankAccountId) setBankAccountId(res.bankAccountId);
        }
      });
    return () => {
      active = false;
    };
  }, [companyId, bankAccountId, activeBranch, financialYearId, advEnabled, refreshTick]);

  if (!advEnabled) {
    return (
      <div className="screen-acc-brs">
        <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Financial Reports', to: '/accounts/financial-reports' }, { label: 'Bank Reconciliation' }]} />
        <div className="screen-acc-brs__disabled">
          <AlertTriangle size={20} />
          <div>
            <h2>Optional Bank Reconciliation Disabled</h2>
            <p>Manual statement matching is isolated behind the optional accounting toggle (no live bank feeds).</p>
            <Button onClick={async () => { await accountingMappingService.setAdvancedReportsEnabled(true); setAdvEnabled(true); }}>
              Enable Optional Statements
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const handleAddStatement = async (e) => {
    e.preventDefault();
    if (!data?.bankAccountId) return;
    await financialReportService.addStatementRow({
      companyId,
      bankAccountId: data.bankAccountId,
      ...newRow,
    });
    setNewRow((p) => ({ ...p, statementRef: '', description: '', creditAmount: '', debitAmount: '' }));
    addToast({ title: 'Added', message: 'Bank statement entry recorded for matching.', type: 'success' });
    setRefreshTick((t) => t + 1);
  };

  const voucherOptions = [
    { value: '', label: 'Unmatched' },
    ...(data?.bookVouchers || []).map((v) => ({
      value: v.id,
      label: `${v.voucherNumber} (${formatCurrencyINR(v.grandTotal)})`,
    })),
  ];

  const cols = [
    { key: 'statementDate', header: 'Date', render: (_, r) => formatDateDDMMYYYY(r.statementDate) },
    { key: 'statementRef', header: 'Bank Ref' },
    { key: 'description', header: 'Description' },
    { key: 'creditAmount', header: 'Deposit (Cr)', align: 'right', render: (_, r) => formatCurrencyINR(r.creditAmount) },
    { key: 'debitAmount', header: 'Withdrawal (Dr)', align: 'right', render: (_, r) => formatCurrencyINR(r.debitAmount) },
    {
      key: 'matchedVoucherId',
      header: 'Match Posted Voucher',
      render: (_, r) => (
        <SearchableDropdown
          clearable={false}
          options={voucherOptions}
          value={r.matchedVoucherId || ''}
          onChange={async (v) => {
            await financialReportService.confirmStatementMatch(r.id, v || '');
            setRefreshTick((t) => t + 1);
          }}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (_, r) => (
        <span className={`screen-acc-brs__tag ${r.status === 'Matched' ? 'screen-acc-brs__tag--ok' : ''}`}>
          {r.status === 'Matched' && <CheckCircle2 size={13} />} {r.status}
        </span>
      ),
    },
  ];

  return (
    <div className="screen-acc-brs">
      <Breadcrumbs items={[{ label: 'Accounts', to: '/accounts' }, { label: 'Financial Reports', to: '/accounts/financial-reports' }, { label: 'Bank Reconciliation' }]} />

      <div className="screen-acc-brs__head">
        <div>
          <h1>Manual Bank Reconciliation (Optional)</h1>
          <p>Match imported/manual bank statement lines against posted Cash Receipts, Bank Deposits, and Bank Payments.</p>
        </div>
        <Button variant="outline" onClick={() => navigate('/accounts/financial-reports')}>Back</Button>
      </div>

      <div className="screen-acc-brs__top">
        <SearchableDropdown
          label="Bank Account"
          clearable={false}
          options={(data?.bankAccounts || []).map((b) => ({ value: b.id, label: b.name }))}
          value={data?.bankAccountId || ''}
          onChange={(v) => setBankAccountId(v || '')}
        />
        <div className="screen-acc-brs__book-bal">
          <span>Book Balance (Posted)</span>
          <strong>{formatCurrencyINR(data?.bookBalance || 0)} {data?.bookDrCr || 'Dr'}</strong>
        </div>
      </div>

      <form onSubmit={handleAddStatement} className="screen-acc-brs__add">
        <DatePicker label="Statement Date" value={newRow.statementDate} onChange={(e) => setNewRow((p) => ({ ...p, statementDate: e.target.value }))} />
        <InputField label="Ref / UTR *" required value={newRow.statementRef} onChange={(e) => setNewRow((p) => ({ ...p, statementRef: e.target.value }))} />
        <InputField label="Description *" required value={newRow.description} onChange={(e) => setNewRow((p) => ({ ...p, description: e.target.value }))} />
        <InputField label="Deposit Amt" type="number" step="0.01" value={newRow.creditAmount} onChange={(e) => setNewRow((p) => ({ ...p, creditAmount: e.target.value }))} />
        <InputField label="Withdrawal Amt" type="number" step="0.01" value={newRow.debitAmount} onChange={(e) => setNewRow((p) => ({ ...p, debitAmount: e.target.value }))} />
        <Button type="submit" icon={Plus}>Add Statement Entry</Button>
      </form>

      <DataTable columns={cols} data={data?.statementRows || []} rowKey="id" compact emptyMessage="No bank statement entries recorded yet." />
    </div>
  );
}

export default BankReconciliation;
