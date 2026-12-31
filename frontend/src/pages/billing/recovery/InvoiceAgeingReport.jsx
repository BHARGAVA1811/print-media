import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Info,
  Printer,
  Users,
} from 'lucide-react';
import {
  AgeingDistributionChart,
  AgeingReportTable,
  Breadcrumbs,
  Button,
  RecoveryFilters,
  RecoverySummaryCards,
  SearchableDropdown,
} from '../../../components';
import { recoveryGatewayService } from '../../../services/recoveryGatewayService';
import { downloadAgeingReportPdf } from '../../../services/recoveryDocumentService';
import { getBranchOperationalKey } from '../../../models/branchModel';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { RECOVERY_AGEING_BUCKETS, getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './InvoiceAgeingReport.css';

export function InvoiceAgeingReport() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [draftFilters, setDraftFilters] = useState(() => ({
    branchId: activeBranch || 'ALL',
    clientId: '',
    asOnDate: getLocalTodayISO(),
    ageingBasis: 'Due Date',
    ageingRange: 'all',
    mediaType: 'All',
    stateId: '',
    minOutstanding: '',
    d1End: 30,
    d2End: 60,
    d3End: 90,
  }));
  const [appliedFilters, setAppliedFilters] = useState(draftFilters);
  const [viewMode, setViewMode] = useState('client');
  const [lookups, setLookups] = useState({ clients: [], states: [] });
  const [reportData, setReportData] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [runTick, setRunTick] = useState(0);

  const requestKey = `${companyId}|${financialYearId}|${JSON.stringify(appliedFilters)}|${runTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    const { d1End, d2End, d3End, ...rest } = appliedFilters;
    const customRanges =
      Number(d1End) === 30 && Number(d2End) === 60 && Number(d3End) === 90
        ? null
        : { d1End: Number(d1End) || 30, d2End: Number(d2End) || 60, d3End: Number(d3End) || 90 };

    Promise.all([
      recoveryGatewayService.getAgeingReport({
        companyId,
        financialYearId,
        customRanges,
        ...rest,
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
  }, [companyId, financialYearId, appliedFilters, requestKey]);

  const handleRun = () => {
    setAppliedFilters({ ...draftFilters });
    setRunTick((t) => t + 1);
  };

  const handleReset = () => {
    const clean = {
      branchId: activeBranch || 'ALL',
      clientId: '',
      asOnDate: getLocalTodayISO(),
      ageingBasis: 'Due Date',
      ageingRange: 'all',
      mediaType: 'All',
      stateId: '',
      minOutstanding: '',
      d1End: 30,
      d2End: 60,
      d3End: 90,
    };
    setDraftFilters(clean);
    setAppliedFilters(clean);
    setRunTick((t) => t + 1);
  };

  const totals = reportData?.totals || {};
  const bucketMeta = reportData?.ageingSummary?.buckets || RECOVERY_AGEING_BUCKETS;

  const summaryCards = [
    {
      id: 'out',
      label: 'Total Outstanding',
      value: totals.totalOutstanding || 0,
      isCurrency: true,
      icon: IndianRupee,
      tone: (totals.totalOutstanding || 0) > 0 ? 'warning' : 'success',
      caption: 'Sum across all ageing buckets',
    },
    {
      id: 'over',
      label: 'Total Overdue',
      value: totals.totalOverdue || 0,
      isCurrency: true,
      icon: AlertTriangle,
      tone: (totals.totalOverdue || 0) > 0 ? 'danger' : 'success',
      caption: `Due earlier than ${formatDateDDMMYYYY(appliedFilters.asOnDate)}`,
    },
    {
      id: 'clients',
      label: 'Clients',
      value: totals.clientCount || 0,
      icon: Users,
      tone: 'info',
      caption: `${totals.invoiceCount || 0} open invoice(s)`,
    },
    {
      id: 'above90',
      label: `Above ${appliedFilters.d3End} Days`,
      value: totals.buckets?.above_90 || 0,
      isCurrency: true,
      icon: AlertTriangle,
      tone: (totals.buckets?.above_90 || 0) > 0 ? 'danger' : 'success',
      caption: 'Highest ageing risk tier',
    },
  ];

  const navigateToInvoice = (inv) => {
    const seg = inv.mediaType === 'Electronic' ? 'electronic' : 'print';
    navigate(`/billing/client-bills/${seg}/${inv.id}`);
  };

  return (
    <div className="screen-rec-ageing">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Invoice Ageing Report' },
        ]}
      />

      <header className="screen-rec-ageing__header">
        <div>
          <h1>Invoice Ageing Report</h1>
        </div>

        <div className="screen-rec-ageing__acts no-print">
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            onClick={() => {
              downloadAgeingReportPdf({
                company: selectedCompany,
                asOnDate: appliedFilters.asOnDate,
                ageingBasis: appliedFilters.ageingBasis,
                branchId: appliedFilters.branchId,
                clientRows: reportData?.clientRows || [],
                totals,
              });
              addToast({
                type: 'success',
                title: 'Ageing PDF Downloaded',
                message: `Landscape Ageing Report as on ${formatDateDDMMYYYY(appliedFilters.asOnDate)}.`,
              });
            }}
          >
            PDF Download
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileSpreadsheet}
            onClick={async () => {
              try {
                await recoveryGatewayService.exportAgeingReport({
                  companyId,
                  financialYearId,
                  ...appliedFilters,
                  clientRows: reportData?.clientRows || [],
                  invoiceRows: reportData?.invoiceRows || [],
                  mode: viewMode,
                });
                addToast({
                  type: 'success',
                  title: 'CSV Exported',
                  message: 'Ageing report exported cleanly as CSV.',
                });
              } catch (err) {
                addToast({ type: 'error', title: 'Export Failed', message: err.message });
              }
            }}
          >
            CSV Export
          </Button>
        </div>
      </header>

      <div className="no-print">
        <RecoveryFilters
          onRun={handleRun}
          onReset={handleReset}
          runLabel="Run Report"
          loading={loading}
          primaryControls={
            <>
              <label className="ui-rec-filters__ctrl">
                <span>Branch</span>
                <select
                  value={draftFilters.branchId}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, branchId: e.target.value }))}
                >
                  <option value="ALL">All Authorized Branches</option>
                  {companyBranches.map((b) => (
                    <option key={b.id} value={getBranchOperationalKey(b)}>
                      {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>As On Date</span>
                <input
                  type="date"
                  value={draftFilters.asOnDate}
                  onChange={(e) =>
                    setDraftFilters((p) => ({ ...p, asOnDate: e.target.value || getLocalTodayISO() }))
                  }
                />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Ageing Basis</span>
                <select
                  value={draftFilters.ageingBasis}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, ageingBasis: e.target.value }))}
                >
                  <option value="Due Date">Due Date (Overdue Days)</option>
                  <option value="Invoice Date">Invoice Date (Invoice Age)</option>
                </select>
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
            </>
          }
          advancedControls={
            <>
              <label className="ui-rec-filters__ctrl">
                <span>Ageing Range Filter</span>
                <select
                  value={draftFilters.ageingRange}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, ageingRange: e.target.value }))}
                >
                  <option value="all">All Buckets</option>
                  {RECOVERY_AGEING_BUCKETS.map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>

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

              <label className="ui-rec-filters__ctrl">
                <span>State</span>
                <select
                  value={draftFilters.stateId}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, stateId: e.target.value }))}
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
                <span>Minimum Outstanding (₹)</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={draftFilters.minOutstanding}
                  onChange={(e) =>
                    setDraftFilters((p) => ({ ...p, minOutstanding: e.target.value }))
                  }
                />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Bucket 1 Max (Days)</span>
                <input
                  type="number"
                  min="1"
                  value={draftFilters.d1End}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, d1End: Number(e.target.value) || 30 }))}
                />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Bucket 2 Max (Days)</span>
                <input
                  type="number"
                  min="2"
                  value={draftFilters.d2End}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, d2End: Number(e.target.value) || 60 }))}
                />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Bucket 3 Max (Days)</span>
                <input
                  type="number"
                  min="3"
                  value={draftFilters.d3End}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, d3End: Number(e.target.value) || 90 }))}
                />
              </label>
            </>
          }
        />
      </div>

      <div className="screen-rec-ageing__basis-note">
        <Info size={15} />
        <span>
          <strong>Reporting Basis:</strong> Calculated on{' '}
          <strong>
            {appliedFilters.ageingBasis === 'Invoice Date'
              ? 'Invoice Date (total invoice age in calendar days)'
              : 'Due Date (invoices due on As On Date count as Current / Due Today; missing due dates fall into "Due Date Not Available")'}
          </strong>
          . Bucket sum equals total reportable outstanding.
        </span>
      </div>

      <RecoverySummaryCards cards={summaryCards} columns={4} />

      <div className="no-print">
        <AgeingDistributionChart
          title={`Ageing Distribution (${appliedFilters.ageingBasis} Basis)`}
          ageing={{ ...reportData?.ageingSummary, asOnDate: appliedFilters.asOnDate }}
          loading={loading}
        />
      </div>

      <div className="screen-rec-ageing__mode no-print">
        <div className="screen-rec-ageing__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'client'}
            className={viewMode === 'client' ? 'is-active' : ''}
            onClick={() => setViewMode('client')}
          >
            Client-wise Matrix ({reportData?.clientRows?.length || 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'invoice'}
            className={viewMode === 'invoice' ? 'is-active' : ''}
            onClick={() => setViewMode('invoice')}
          >
            Invoice-wise Detailed View ({reportData?.invoiceRows?.length || 0})
          </button>
        </div>
      </div>

      <AgeingReportTable
        viewMode={viewMode}
        ageingBasis={appliedFilters.ageingBasis}
        bucketMeta={bucketMeta}
        clientRows={reportData?.clientRows || []}
        invoiceRows={reportData?.invoiceRows || []}
        totals={totals}
        onViewClient={(cId) => navigate(`/billing/recovery/clients/${cId}`)}
        onViewInvoice={navigateToInvoice}
      />
    </div>
  );
}

export default InvoiceAgeingReport;
