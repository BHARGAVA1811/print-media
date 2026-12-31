import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Info,
  Printer,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  CollectionFollowUpForm,
  Modal,
  OutstandingStatementDocument,
  OutstandingStatementTable,
  RecoveryFilters,
  RecoverySummaryCards,
  ReportDocumentActions,
  SearchableDropdown,
} from '../../../components';
import { recoveryGatewayService } from '../../../services/recoveryGatewayService';
import {
  buildCanonicalStatementModel,
  downloadOutstandingStatementPdf,
} from '../../../services/recoveryDocumentService';
import { favoritesService } from '../../../services/favoritesService';
import { getBranchOperationalKey } from '../../../models/branchModel';
import { useAuth } from '../../../hooks/useAuth';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { RECOVERY_AGEING_BUCKETS, getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './OutstandingStatement.css';

export function OutstandingStatement() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const defaultBranch = activeBranch || 'ALL';
  const defaultAsOn = searchParams.get('asOnDate') || getLocalTodayISO();
  const defaultClientId = searchParams.get('clientId') || '';

  const [draftFilters, setDraftFilters] = useState(() => ({
    branchId: defaultBranch,
    asOnDate: defaultAsOn,
    clientId: defaultClientId,
    stateId: '',
    cityId: '',
    mediaType: 'All',
    invoiceDateFrom: '',
    invoiceDateTo: '',
    dueDateFrom: '',
    dueDateTo: '',
    minOutstanding: '',
    maxOutstanding: '',
    ageingRange: 'all',
    paymentStatus: 'all',
    clientCategory: 'all',
    includeSettled: false,
  }));

  const [appliedFilters, setAppliedFilters] = useState(draftFilters);
  const [reportMode, setReportMode] = useState(defaultClientId ? 'invoice' : 'client');
  const [lookups, setLookups] = useState({ clients: [], states: [], cities: [] });
  const [reportData, setReportData] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [runTick, setRunTick] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [followUpModal, setFollowUpModal] = useState({ open: false, clientId: '', invoiceIds: [] });

  const requestKey = `${companyId}|${financialYearId}|${JSON.stringify(appliedFilters)}|${runTick}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      recoveryGatewayService.getOutstandingStatement({
        companyId,
        financialYearId,
        reportMode,
        ...appliedFilters,
      }),
      recoveryGatewayService.getReferenceLookups(companyId),
    ])
      .then(([res, ref]) => {
        if (!active) return;
        setReportData(res);
        setLookups(ref);
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [companyId, financialYearId, appliedFilters, reportMode, requestKey]);

  const handleRun = () => {
    setAppliedFilters({ ...draftFilters });
    setRunTick((t) => t + 1);
  };

  const handleReset = () => {
    const clean = {
      branchId: activeBranch || 'ALL',
      asOnDate: getLocalTodayISO(),
      clientId: '',
      stateId: '',
      cityId: '',
      mediaType: 'All',
      invoiceDateFrom: '',
      invoiceDateTo: '',
      dueDateFrom: '',
      dueDateTo: '',
      minOutstanding: '',
      maxOutstanding: '',
      ageingRange: 'all',
      paymentStatus: 'all',
      clientCategory: 'all',
      includeSettled: false,
    };
    setDraftFilters(clean);
    setAppliedFilters(clean);
    setRunTick((t) => t + 1);
  };

  const handleAddFavorite = async () => {
    try {
      await favoritesService.addFavorite(user?.username || 'admin', {
        title: 'Outstanding Statement (Ranges)',
        path: location.pathname,
        module: 'Billing',
        description: 'Bills Outstanding Statement by Branch and As On Date',
      });
      addToast({
        type: 'success',
        title: 'Added to Favorites',
        message: 'Outstanding Statement pinned to Favorites.',
      });
    } catch (err) {
      addToast({ type: 'info', title: 'Favorites', message: err.message });
    }
  };

  const selectedClientObj = useMemo(
    () => lookups.clients.find((c) => c.id === appliedFilters.clientId) || null,
    [lookups.clients, appliedFilters.clientId]
  );

  const summary = useMemo(() => reportData?.summary || {}, [reportData]);
  const summaryCards = [
    {
      id: 'billed',
      label: 'Total Billed Amount',
      value: summary.totalBilled || 0,
      isCurrency: true,
      icon: Receipt,
      tone: 'info',
      caption: appliedFilters.includeSettled
        ? 'Active invoices matching filters'
        : 'Open outstanding invoice population',
    },
    {
      id: 'received',
      label: 'Total Received Amount',
      value: summary.totalReceived || 0,
      isCurrency: true,
      icon: Wallet,
      tone: 'success',
      caption: `Allocations effective ≤ ${formatDateDDMMYYYY(appliedFilters.asOnDate)}`,
    },
    {
      id: 'credits',
      label: 'Credit Adjustments',
      value: summary.totalCreditAdjustments || 0,
      isCurrency: true,
      icon: FileSpreadsheet,
      tone: 'neutral',
      caption: 'Valid credit notes applied',
    },
    {
      id: 'outstanding',
      label: 'Total Outstanding',
      value: summary.totalOutstanding || 0,
      isCurrency: true,
      icon: IndianRupee,
      tone: (summary.totalOutstanding || 0) > 0 ? 'warning' : 'success',
      caption: `${summary.invoiceCount || 0} invoice(s) in report`,
    },
    {
      id: 'overdue',
      label: 'Total Overdue',
      value: summary.totalOverdue || 0,
      isCurrency: true,
      icon: AlertTriangle,
      tone: (summary.totalOverdue || 0) > 0 ? 'danger' : 'success',
      caption: 'Invoices past Due Date',
    },
    {
      id: 'clients-cnt',
      label: 'Outstanding Clients',
      value: summary.outstandingClientsCount || 0,
      icon: Users,
      tone: 'info',
      caption: 'Clients with balance > ₹0',
    },
  ];

  const statementModel = useMemo(
    () =>
      buildCanonicalStatementModel({
        company: selectedCompany,
        branchId: appliedFilters.branchId,
        asOnDate: appliedFilters.asOnDate,
        client: selectedClientObj,
        reportMode,
        invoiceRows: reportData?.invoiceRows || [],
        clientRows: reportData?.clientRows || [],
        summary,
        ageingSummary: reportData?.ageingSummary,
        populationLabel: reportData?.populationLabel,
      }),
    [selectedCompany, appliedFilters, selectedClientObj, reportMode, reportData, summary]
  );

  const navigateToInvoice = (inv) => {
    const seg = inv.mediaType === 'Electronic' ? 'electronic' : 'print';
    navigate(`/billing/client-bills/${seg}/${inv.id}`);
  };

  return (
    <div className="screen-rec-stmt">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Outstanding Statement (Ranges)' },
        ]}
      />

      <header className="screen-rec-stmt__header">
        <div>
          <div className="screen-rec-stmt__title-row">
            <h1>Bills Outstanding Statement (Ranges)</h1>
            <span className="screen-rec-stmt__doc">Doc p.15–16</span>
          </div>
        </div>

        <div className="screen-rec-stmt__header-acts">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/recovery')}
          >
            Back
          </Button>
          <Button variant="outline" size="sm" icon={Bookmark} onClick={handleAddFavorite}>
            Add to Favorites
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Printer}
            onClick={() => setPreviewOpen(true)}
          >
            Print Statement
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            onClick={() => {
              downloadOutstandingStatementPdf(statementModel);
              addToast({
                type: 'success',
                title: 'PDF Downloaded',
                message: `Outstanding Statement (${formatDateDDMMYYYY(appliedFilters.asOnDate)}) saved.`,
              });
            }}
          >
            Download PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileSpreadsheet}
            onClick={async () => {
              try {
                await recoveryGatewayService.exportOutstandingStatement({
                  companyId,
                  financialYearId,
                  ...appliedFilters,
                  reportMode,
                  clientRows: reportData?.clientRows || [],
                  invoiceRows: reportData?.invoiceRows || [],
                });
                addToast({
                  type: 'success',
                  title: 'CSV Exported',
                  message: 'All matching statement records exported cleanly as CSV.',
                });
              } catch (err) {
                addToast({ type: 'error', title: 'Export Failed', message: err.message });
              }
            }}
          >
            Export CSV
          </Button>
          <ReportDocumentActions
            documentType="outstanding-statement"
            companyId={companyId}
            branchId={appliedFilters.branchId}
            query={{ asOnDate: appliedFilters.asOnDate }}
            reportData={reportData}
          />
        </div>
      </header>

      {/* Original + Modern Proposed Filter Bar */}
      <RecoveryFilters
        onRun={handleRun}
        onReset={handleReset}
        runLabel="Run"
        loading={loading}
        primaryControls={
          <>
            <label className="ui-rec-filters__ctrl">
              <span>Branch</span>
              <select
                value={draftFilters.branchId}
                onChange={(e) => setDraftFilters((p) => ({ ...p, branchId: e.target.value }))}
              >
                <option value="ALL">-- All Branches --</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={getBranchOperationalKey(b)}>
                    {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>As On Date *</span>
              <input
                type="date"
                value={draftFilters.asOnDate}
                onChange={(e) =>
                  setDraftFilters((p) => ({ ...p, asOnDate: e.target.value || getLocalTodayISO() }))
                }
              />
            </label>

            <div className="ui-rec-filters__ctrl">
              <SearchableDropdown
                label="Client"
                options={lookups.clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                value={draftFilters.clientId}
                onChange={(val) => setDraftFilters((p) => ({ ...p, clientId: val }))}
                placeholder="All Clients..."
              />
            </div>

            <label className="ui-rec-filters__ctrl">
              <span>Media Type</span>
              <select
                value={draftFilters.mediaType}
                onChange={(e) => setDraftFilters((p) => ({ ...p, mediaType: e.target.value }))}
              >
                <option value="All">All Media</option>
                <option value="Print">Print Media</option>
                <option value="Electronic">Electronic Media</option>
              </select>
            </label>
          </>
        }
        advancedControls={
          <>
            <label className="ui-rec-filters__ctrl">
              <span>Company Scope</span>
              <input type="text" readOnly value={selectedCompany?.name || ''} />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>State</span>
              <select
                value={draftFilters.stateId}
                onChange={(e) =>
                  setDraftFilters((p) => ({ ...p, stateId: e.target.value, cityId: '' }))
                }
              >
                <option value="">All States</option>
                {(lookups.states || []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>City</span>
              <select
                value={draftFilters.cityId}
                onChange={(e) => setDraftFilters((p) => ({ ...p, cityId: e.target.value }))}
              >
                <option value="">All Cities</option>
                {(lookups.cities || [])
                  .filter((c) => !draftFilters.stateId || c.stateId === draftFilters.stateId)
                  .map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Payment Status</span>
              <select
                value={draftFilters.paymentStatus}
                onChange={(e) => setDraftFilters((p) => ({ ...p, paymentStatus: e.target.value }))}
              >
                <option value="all">All Statuses</option>
                <option value="Unpaid">Unpaid</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Overdue">Overdue Only</option>
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Ageing Range</span>
              <select
                value={draftFilters.ageingRange}
                onChange={(e) => setDraftFilters((p) => ({ ...p, ageingRange: e.target.value }))}
              >
                <option value="all">All Ageing Buckets</option>
                <option value="overdue">All Overdue (&gt; 0 Days)</option>
                {RECOVERY_AGEING_BUCKETS.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Invoice Date From</span>
              <input
                type="date"
                value={draftFilters.invoiceDateFrom}
                onChange={(e) =>
                  setDraftFilters((p) => ({ ...p, invoiceDateFrom: e.target.value }))
                }
              />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Invoice Date To</span>
              <input
                type="date"
                value={draftFilters.invoiceDateTo}
                onChange={(e) => setDraftFilters((p) => ({ ...p, invoiceDateTo: e.target.value }))}
              />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Due Date From</span>
              <input
                type="date"
                value={draftFilters.dueDateFrom}
                onChange={(e) => setDraftFilters((p) => ({ ...p, dueDateFrom: e.target.value }))}
              />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Due Date To</span>
              <input
                type="date"
                value={draftFilters.dueDateTo}
                onChange={(e) => setDraftFilters((p) => ({ ...p, dueDateTo: e.target.value }))}
              />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Min Outstanding (₹)</span>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={draftFilters.minOutstanding}
                onChange={(e) => setDraftFilters((p) => ({ ...p, minOutstanding: e.target.value }))}
              />
            </label>

            <label className="ui-rec-filters__ctrl">
              <span>Max Outstanding (₹)</span>
              <input
                type="number"
                min="0"
                placeholder="No limit"
                value={draftFilters.maxOutstanding}
                onChange={(e) => setDraftFilters((p) => ({ ...p, maxOutstanding: e.target.value }))}
              />
            </label>

            <label className="screen-rec-stmt__checkbox">
              <input
                type="checkbox"
                checked={draftFilters.includeSettled}
                onChange={(e) =>
                  setDraftFilters((p) => ({ ...p, includeSettled: e.target.checked }))
                }
              />
              <span>Include fully settled invoices in statement totals</span>
            </label>
          </>
        }
      />

      {/* Transparency & Historical Snapshot Banner */}
      <div className="screen-rec-stmt__banner">
        <Info size={16} />
        <div>
          <strong>Population &amp; Reporting Basis:</strong> {reportData?.populationLabel || 'Open Outstanding Invoices Only'} ·{' '}
          {reportData?.isHistoricalDate
            ? `Historical snapshot calculated strictly from issued invoices (billDate ≤ ${formatDateDDMMYYYY(
                appliedFilters.asOnDate
              )}) and receipt allocations effective ≤ ${formatDateDDMMYYYY(
                appliedFilters.asOnDate
              )}. Reversals or mid-cycle edits lacking explicit historical audit logs require backend replay.`
            : `As On ${formatDateDDMMYYYY(appliedFilters.asOnDate)}. Client Master opening balances are tracked separately so prior-FY invoices are never double-counted.`}
        </div>
      </div>

      {/* Unapplied Advances Separate Notice */}
      {summary.totalUnappliedAdvance > 0 ? (
        <div className="screen-rec-stmt__advance-bar">
          <strong>Unapplied Client Advances / Credits (Shown Separately):</strong>{' '}
          <span className="tabular-nums">{formatCurrencyINR(summary.totalUnappliedAdvance)}</span> across{' '}
          {(reportData?.unappliedAdvanceClients || []).length} client(s) — never silently offset against unpaid invoices.
        </div>
      ) : null}

      {/* Summary Cards */}
      <RecoverySummaryCards cards={summaryCards} columns={6} />

      {/* Report Mode Switcher (Preserves Filters) */}
      <div className="screen-rec-stmt__mode-bar">
        <div className="screen-rec-stmt__tabs" role="tablist" aria-label="Statement Report Mode">
          <button
            type="button"
            role="tab"
            aria-selected={reportMode === 'client'}
            className={reportMode === 'client' ? 'is-active' : ''}
            onClick={() => setReportMode('client')}
          >
            Client-wise Summary ({reportData?.clientRows?.length || 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reportMode === 'invoice'}
            className={reportMode === 'invoice' ? 'is-active' : ''}
            onClick={() => setReportMode('invoice')}
          >
            Invoice-wise Detailed Statement ({reportData?.invoiceRows?.length || 0})
          </button>
        </div>
      </div>

      {/* Statement Table */}
      <OutstandingStatementTable
        reportMode={reportMode}
        clientRows={reportData?.clientRows || []}
        invoiceRows={reportData?.invoiceRows || []}
        summary={summary}
        onViewClient={(cId) => navigate(`/billing/recovery/clients/${cId}`)}
        onViewInvoice={navigateToInvoice}
        onAddFollowUp={(cId, invIds) =>
          setFollowUpModal({ open: true, clientId: cId, invoiceIds: invIds || [] })
        }
      />

      {/* Statement A4 Print / Preview Modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Outstanding Statement — Print & Preview"
        size="xl"
      >
        <div className="screen-rec-stmt__print-acts no-print">
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print A4 Statement
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Download}
            onClick={() => downloadOutstandingStatementPdf(statementModel)}
          >
            Download PDF
          </Button>
        </div>
        <OutstandingStatementDocument model={statementModel} />
      </Modal>

      <CollectionFollowUpForm
        isOpen={followUpModal.open}
        onClose={() => setFollowUpModal({ open: false, clientId: '', invoiceIds: [] })}
        companyId={companyId}
        defaultBranchId={appliedFilters.branchId}
        initialClientId={followUpModal.clientId}
        initialInvoiceIds={followUpModal.invoiceIds}
        clients={lookups.clients || []}
        onSaved={() =>
          addToast({
            type: 'success',
            title: 'Follow-up Created',
            message: 'Collection follow-up saved cleanly.',
          })
        }
      />
    </div>
  );
}

export default OutstandingStatement;
