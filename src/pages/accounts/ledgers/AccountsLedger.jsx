import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { FinancialReportFilters, LedgerTable } from '../../../components/accounts';
import { ledgerService } from '../../../services/ledgerService';
import { accountService } from '../../../services/accountService';
import { accountGroupService } from '../../../services/accountGroupService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { useCompany } from '../../../hooks/useCompany';
import './AccountsLedger.css';

export function AccountsLedger() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialAccId = searchParams.get('accountId') || '';

  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [filters, setFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    accountId: initialAccId || 'ACC-BNK-01',
    accountGroupId: '',
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));

  const [accounts, setAccounts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [data, setData] = useState(null);
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      accountService.getAll({ companyId, status: 'Active' }),
      accountGroupService.getAll({ companyId }),
    ]).then(([accs, grps]) => {
      if (!active) return;
      setAccounts(accs || []);
      setGroups(grps || []);
      if (!initialAccId && accs?.length) {
        setFilters((p) => {
          const exists = accs.some((a) => a.id === p.accountId);
          return exists ? p : { ...p, accountId: accs[0].id };
        });
      }
    });
    return () => {
      active = false;
    };
  }, [companyId, initialAccId]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    ledgerService
      .getAccountsLedger({
        companyId,
        branchId: filters.branchId,
        financialYearId,
        accountIds: filters.accountId === 'ALL' ? [] : [filters.accountId],
        accountGroupId: filters.accountGroupId,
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

  return (
    <div className="screen-acc-ledger">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Ledgers', to: '/accounts/ledgers' },
          { label: 'Accounts Ledger' },
        ]}
      />

      <div className="screen-acc-ledger__head">
        <div>
          <h1>Accounts Ledger</h1>
          <p>Separate running Dr/Cr account statements generated strictly from posted journal entries.</p>
        </div>
        <div className="screen-acc-ledger__head-actions">
          <Button variant="outline" icon={Download} onClick={() => data && ledgerService.exportLedgerCsv(data, 'accounts-ledger')}>
            Export CSV
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            onClick={() => data && ledgerService.downloadLedgerPdf(selectedCompany, data, 'Accounts Ledger')}
          >
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="accounts-ledger"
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
            branchId: 'ALL',
            accountId: accounts[0]?.id || '',
            accountGroupId: '',
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/ledgers')}
        extraFilters={
          <>
            <SearchableDropdown
              label="Account *"
              clearable={false}
              options={[
                { value: 'ALL', label: 'All Accounts (Separate Sections)' },
                ...accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.code})` })),
              ]}
              value={filters.accountId}
              onChange={(v) => setFilters((p) => ({ ...p, accountId: v || 'ALL' }))}
            />
            <SearchableDropdown
              label="Group Filter"
              clearable={false}
              options={[{ value: '', label: 'All Groups' }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
              value={filters.accountGroupId}
              onChange={(v) => setFilters((p) => ({ ...p, accountGroupId: v || '' }))}
            />
          </>
        }
      />

      <div className="screen-acc-ledger__sections">
        {(data?.sections || []).length === 0 ? (
          <div className="screen-acc-ledger__empty">Select an account and date range to view its posted ledger statement.</div>
        ) : (
          data.sections.map((sec) => (
            <LedgerTable
              key={sec.accountId}
              section={sec}
              onDrillDown={(row) => row.voucherId && navigate(`/accounts/vouchers/${row.voucherId}`)}
            />
          ))
        )}
      </div>
    </div>
  );
}

export default AccountsLedger;
