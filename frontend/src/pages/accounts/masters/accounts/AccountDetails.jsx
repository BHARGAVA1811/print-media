import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit2, ExternalLink } from 'lucide-react';
import { Button, StatusBadge } from '../../../../components';
import { AccountBalanceCard, LedgerTable } from '../../../../components/accounts';
import { accountService } from '../../../../services/accountService';
import { accountGroupService } from '../../../../services/accountGroupService';
import { accountBalanceService } from '../../../../services/accountBalanceService';
import { ledgerService } from '../../../../services/ledgerService';
import { locationService } from '../../../../services/locationService';
import { clientOutstandingService } from '../../../../services/clientOutstandingService';
import { useCompany } from '../../../../hooks/useCompany';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './AccountDetails.css';

export function AccountDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, financialYears, companyBranches } = useCompany();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '';

  const [account, setAccount] = useState(null);
  const [groupInfo, setGroupInfo] = useState(null);
  const [placeNames, setPlaceNames] = useState({});
  const [recoveryInfo, setRecoveryInfo] = useState(null);
  const [liveBalance, setLiveBalance] = useState(null);
  const [ledgerSection, setLedgerSection] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    accountService
      .getById(id, companyId, financialYearId)
      .then(async (rec) => {
        if (!active) return;
        setAccount(rec);
        if (rec) {
          const scopeCompId = rec.companyId || companyId;
          const [grp, ctrs, sts, dsts, ctys, ares, recDetails, bal, led] = await Promise.all([
            accountGroupService.getById(rec.accountGroupId, companyId),
            locationService.getCountries(),
            locationService.getStates(),
            locationService.getDistricts(),
            locationService.getCities(),
            locationService.getAreas(),
            rec.accountCategory === 'Client'
              ? clientOutstandingService.getClientOutstandingDetails({
                  companyId: scopeCompId,
                  clientId: rec.id,
                  branchId: 'ALL',
                  financialYearId,
                })
              : Promise.resolve(null),
            accountBalanceService.getAccountBalance(rec.id, {
              companyId: scopeCompId,
              branchId: 'ALL',
              financialYearId,
            }),
            ledgerService.getAccountsLedger({
              companyId: scopeCompId,
              branchId: 'ALL',
              financialYearId,
              accountIds: [rec.id],
            }),
          ]);
          if (!active) return;
          setGroupInfo(grp);
          setRecoveryInfo(recDetails?.summary || null);
          setLiveBalance(bal || null);
          setLedgerSection(led?.sections?.[0] || null);
          setPlaceNames({
            country: ctrs.find((x) => x.id === rec.countryId)?.name || '—',
            state: sts.find((x) => x.id === rec.stateId)?.name || '—',
            district: dsts.find((x) => x.id === rec.districtId)?.name || '—',
            city: ctys.find((x) => x.id === rec.cityId)?.name || '—',
            area: ares.find((x) => x.id === rec.areaId)?.name || '—',
          });
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, companyId, financialYearId]);

  if (loading) {
    return <div className="screen-acc-details__loading">Loading account ledger details...</div>;
  }

  if (!account) {
    return (
      <div className="screen-acc-details__empty">
        <p>Account record not found for the selected company.</p>
        <Button variant="outline" onClick={() => navigate('/accounts/masters/accounts')}>
          Back to Accounts
        </Button>
      </div>
    );
  }

  const fyLabelMap = Object.fromEntries(
    (Array.isArray(financialYears) ? financialYears : []).map((fy) => [
      fy.id,
      fy.shortLabel || fy.yearRange || fy.id,
    ])
  );

  const permittedBranches =
    account.permissionMode === 'All'
      ? companyBranches.map((b) => b.name)
      : (account.branchRows || [])
          .filter((r) => r.selected)
          .map((r) => r.branchName || r.branchId);

  const openingBalances = account.allYearOpeningBalances || [];

  return (
    <div className="screen-acc-details">
      {/* 1. Header Bar */}
      <header className="screen-acc-details__header">
        <div>
          <div className="screen-acc-details__title-row">
            <h1 className="screen-acc-details__title">{account.name}</h1>
            <StatusBadge status={account.status} />
          </div>
          <p className="screen-acc-details__subtitle">
            Code: <strong>{account.code}</strong> · Category:{' '}
            <strong>{account.accountCategory}</strong>
            {account.mediaType ? ` · ${account.mediaType}` : ''}
          </p>
        </div>

        <div className="screen-acc-details__actions">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/accounts/masters/accounts')}
          >
            Back to List
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={ExternalLink}
            onClick={() => navigate(`/accounts/ledgers/accounts-ledger?accountId=${encodeURIComponent(account.id)}`)}
          >
            View Ledger
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Edit2}
            onClick={() => navigate(`/accounts/masters/accounts/${account.id}/edit`)}
          >
            Edit Account
          </Button>
        </div>
      </header>

      {liveBalance && (
        <AccountBalanceCard
          label="Live Posted Account Balance (Current FY)"
          accountName={account.name}
          balance={liveBalance.closingBalance}
          drCr={liveBalance.closingDrCr}
        />
      )}

      <div className="screen-acc-details__grid">
        {/* 2. Account Information */}
        <section className="screen-acc-details__card">
          <h2 className="screen-acc-details__card-title">Account Information</h2>
          <dl className="screen-acc-details__dl">
            <div>
              <dt>Account Code</dt>
              <dd>{account.code}</dd>
            </div>
            <div>
              <dt>Account Category</dt>
              <dd>{account.accountCategory}</dd>
            </div>
            <div>
              <dt>Media Type</dt>
              <dd>{account.mediaType || 'Not Applicable'}</dd>
            </div>
            <div>
              <dt>Tax Type</dt>
              <dd>{account.taxType || '—'}</dd>
            </div>
          </dl>
        </section>

        {/* 3. Account Group Hierarchy */}
        <section className="screen-acc-details__card">
          <h2 className="screen-acc-details__card-title">Account Group Hierarchy</h2>
          <dl className="screen-acc-details__dl">
            <div>
              <dt>Account Group</dt>
              <dd>{groupInfo?.name || account.accountGroupName}</dd>
            </div>
            <div>
              <dt>Group Code</dt>
              <dd>{groupInfo?.code || '—'}</dd>
            </div>
            <div>
              <dt>Primary Category</dt>
              <dd>{groupInfo?.category || '—'}</dd>
            </div>
            <div>
              <dt>Parent Group</dt>
              <dd>{groupInfo?.parentName || 'Primary (Root)'}</dd>
            </div>
          </dl>
        </section>

        {/* 4. Contact & Address Details */}
        <section className="screen-acc-details__card">
          <h2 className="screen-acc-details__card-title">Contact & Address</h2>
          <dl className="screen-acc-details__dl">
            <div>
              <dt>Contact Person</dt>
              <dd>{account.personName || '—'}</dd>
            </div>
            <div>
              <dt>Mobile / Phone</dt>
              <dd>{[account.mobile, account.phone].filter(Boolean).join(' / ') || '—'}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{account.email || '—'}</dd>
            </div>
            <div>
              <dt>Street Address</dt>
              <dd>
                {[account.address1, account.address2, account.address3].filter(Boolean).join(', ') ||
                  '—'}
              </dd>
            </div>
            <div>
              <dt>Area / City / District</dt>
              <dd>
                {[placeNames.area, placeNames.city, placeNames.district]
                  .filter((x) => x && x !== '—')
                  .join(', ') || '—'}
              </dd>
            </div>
            <div>
              <dt>State / Country / PIN</dt>
              <dd>
                {[
                  placeNames.state !== '—' ? placeNames.state : null,
                  placeNames.country !== '—' ? placeNames.country : null,
                  account.pinCode || null,
                ]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </dd>
            </div>
          </dl>
        </section>

        {/* 5. Tax & Registration */}
        <section className="screen-acc-details__card">
          <h2 className="screen-acc-details__card-title">Tax & Registration</h2>
          <dl className="screen-acc-details__dl">
            <div>
              <dt>GSTIN</dt>
              <dd className="screen-acc-details__mono">{account.gstin || '—'}</dd>
            </div>
            <div>
              <dt>PAN No</dt>
              <dd className="screen-acc-details__mono">{account.panNo || '—'}</dd>
            </div>
            <div>
              <dt>HSN / SAC</dt>
              <dd>{account.hsnSac || '—'}</dd>
            </div>
            <div>
              <dt>CST / TIN / Service Tax</dt>
              <dd>
                {[account.cstNo, account.tinNo, account.serviceTaxNo].filter(Boolean).join(' | ') ||
                  '—'}
              </dd>
            </div>
            {account.mflNo ? (
              <div>
                <dt>MFL No (Legacy)</dt>
                <dd>{account.mflNo}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        {/* 6. Branch Permissions */}
        <section className="screen-acc-details__card">
          <h2 className="screen-acc-details__card-title">
            Branch Permissions ({account.permissionMode === 'All' ? 'All Branches' : 'Limited'})
          </h2>
          <div className="screen-acc-details__branch-pills">
            {permittedBranches.map((branch) => (
              <span key={branch} className="screen-acc-details__branch-pill">
                {branch}
              </span>
            ))}
          </div>
        </section>

        {/* 7. Additional Settings & Remarks */}
        <section className="screen-acc-details__card">
          <h2 className="screen-acc-details__card-title">Settings & Remarks</h2>
          <dl className="screen-acc-details__dl">
            <div>
              <dt>Bill-to-Bill Adjustment</dt>
              <dd>{account.billToBillAdjustment ? 'Enabled' : 'Disabled'}</dd>
            </div>
            <div>
              <dt>Cost Centre Analysis</dt>
              <dd>{account.costCentreAnalysis ? 'Enabled' : 'Disabled'}</dd>
            </div>
            <div className="screen-acc-details__dl-full">
              <dt>Remarks</dt>
              <dd>{account.remarks || 'No remarks recorded.'}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Opening Balances Across Financial Years */}
      <section className="screen-acc-details__card">
        <h2 className="screen-acc-details__card-title">
          Opening Balances Across Branches & Financial Years
        </h2>
        {openingBalances.length === 0 ? (
          <p className="screen-acc-details__muted">
            Zero opening balance recorded across financial years for this account.
          </p>
        ) : (
          <div className="screen-acc-details__table-wrap">
            <table className="screen-acc-details__table">
              <thead>
                <tr>
                  <th>Financial Year</th>
                  <th>Branch</th>
                  <th style={{ textAlign: 'right' }}>Opening Balance</th>
                  <th>Dr / Cr</th>
                </tr>
              </thead>
              <tbody>
                {openingBalances.map((ob) => (
                  <tr key={ob.id}>
                    <td>{fyLabelMap[ob.financialYearId] || ob.financialYearId}</td>
                    <td>{ob.branchId}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCurrencyINR(ob.openingBalance)}
                    </td>
                    <td>
                      <span
                        className={`screen-acc-details__drcr ${
                          ob.drCr === 'Cr' ? 'is-cr' : 'is-dr'
                        }`}
                      >
                        {ob.drCr}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {ledgerSection && (
        <LedgerTable
          section={ledgerSection}
          onDrillDown={(row) => row.voucherId && navigate(`/accounts/vouchers/${row.voucherId}`)}
        />
      )}

      {account.accountCategory === 'Client' && recoveryInfo ? (
        <section className="screen-acc-details__card">
          <div className="screen-acc-details__rec-head">
            <h2 className="screen-acc-details__card-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
              Recovery &amp; Receivables Overview
            </h2>
            <div className="screen-acc-details__rec-nav">
              <Button
                variant="primary"
                size="sm"
                icon={ExternalLink}
                onClick={() => navigate(`/billing/recovery/clients/${account.id}`)}
              >
                Client Outstanding
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/billing/client-bills/print')}
              >
                Client Bills
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/billing/recovery/follow-ups')}
              >
                Follow-ups
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/billing/recovery/collection-history?clientId=${account.id}`)}
              >
                Collection History
              </Button>
            </div>
          </div>

          <dl className="screen-acc-details__rec-kpis">
            <div>
              <dt>Total Client Billing</dt>
              <dd className="tabular-nums">{formatCurrencyINR(recoveryInfo.totalBilled)}</dd>
            </div>
            <div>
              <dt>Total Received</dt>
              <dd className="tabular-nums is-ok">{formatCurrencyINR(recoveryInfo.totalReceived)}</dd>
            </div>
            <div>
              <dt>Outstanding Balance</dt>
              <dd className="tabular-nums is-warn">{formatCurrencyINR(recoveryInfo.outstandingAmount)}</dd>
            </div>
            <div>
              <dt>Overdue Balance</dt>
              <dd className="tabular-nums is-danger">{formatCurrencyINR(recoveryInfo.overdueAmount)}</dd>
            </div>
            <div>
              <dt>Outstanding Invoices</dt>
              <dd className="tabular-nums">{recoveryInfo.outstandingInvoiceCount}</dd>
            </div>
            <div>
              <dt>Next Follow-up Date</dt>
              <dd>
                {recoveryInfo.nextFollowUpDate
                  ? formatDateDDMMYYYY(recoveryInfo.nextFollowUpDate)
                  : 'None scheduled'}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}
    </div>
  );
}

export default AccountDetails;
