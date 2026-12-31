import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Eye } from 'lucide-react';
import {
  EmptyState,
  ROReportFilters,
  ROStatusBadge,
  SearchableDropdown,
} from '../../../../components';
import { roReportGatewayService } from '../../../../services/roReportGatewayService';
import { resolveDiaryDateRange } from '../../../../services/roDiaryService';
import { RO_LIFECYCLE_STATUSES } from '../../../../services/releaseOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { formatTime12Hour } from '../../../../utils/orderCalculationUtils';
import './ElectronicRORegister.css';

export function ElectronicRORegister() {
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [executiveFilter, setExecutiveFilter] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [roNumberSearch, setRoNumberSearch] = useState('');

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [executives, setExecutives] = useState([]);
  const [report, setReport] = useState(null);
  const [expandedRoIds, setExpandedRoIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const range = useMemo(
    () => resolveDiaryDateRange(datePreset, customStart, customEnd, selectedFY),
    [datePreset, customStart, customEnd, selectedFY]
  );

  const runReport = useCallback(() => {
    setLoading(true);
    roReportGatewayService
      .generateElectronicRORegister({
        companyId,
        branchId: branchFilter,
        financialYearId,
        datePreset,
        roStartDate: range.startDate,
        roEndDate: range.endDate,
        clientId: clientFilter,
        supplierAccountId: supplierFilter,
        publicationId: channelFilter,
        executiveId: executiveFilter,
        lifecycleStatus: lifecycleFilter,
        roNumberSearch,
      })
      .then((res) => {
        setReport(res);
        setLoading(false);
      })
      .catch((err) => {
        addToast({ type: 'error', title: 'Report Error', message: err.message });
        setLoading(false);
      });
  }, [
    companyId,
    branchFilter,
    financialYearId,
    datePreset,
    range.startDate,
    range.endDate,
    clientFilter,
    supplierFilter,
    channelFilter,
    executiveFilter,
    lifecycleFilter,
    roNumberSearch,
    addToast,
  ]);

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterService.getClients({ companyId }),
      billingMasterService.getPublishers({
        companyId,
        mediaType: 'Electronic Media',
        includeInactive: true,
      }),
      billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getExecutives({ companyId, includeInactive: true }),
    ]).then(([cls, sups, chns, exs]) => {
      if (!active) return;
      setClients(cls);
      setSuppliers(sups);
      setChannels(chns);
      setExecutives(exs);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    roReportGatewayService
      .generateElectronicRORegister({
        companyId,
        branchId: branchFilter,
        financialYearId,
        datePreset,
        roStartDate: range.startDate,
        roEndDate: range.endDate,
        clientId: clientFilter,
        supplierAccountId: supplierFilter,
        publicationId: channelFilter,
        executiveId: executiveFilter,
        lifecycleStatus: lifecycleFilter,
        roNumberSearch,
      })
      .then((res) => {
        if (active) {
          setReport(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          addToast({ type: 'error', title: 'Report Error', message: err.message });
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    datePreset,
    range.startDate,
    range.endDate,
    clientFilter,
    supplierFilter,
    channelFilter,
    executiveFilter,
    lifecycleFilter,
    roNumberSearch,
    addToast,
  ]);

  const rows = report?.rows || [];
  const summary = report?.summary || {};

  const exportCols = [
    { key: 'roNumber', header: 'RO Number' },
    { key: 'roDate', header: 'RO Date' },
    { key: 'sourceOrderNumber', header: 'Order Form Number' },
    { key: 'branchId', header: 'Branch' },
    { key: 'clientName', header: 'Client' },
    { key: 'supplierName', header: 'Media Company' },
    { key: 'programmeName', header: 'Programme' },
    { key: 'entryCount', header: 'Telecast Entries' },
    { key: 'totalClientValue', header: 'Client Value' },
    { key: 'totalSupplierValue', header: 'Media Co. Value' },
    { key: 'estimatedMargin', header: 'Estimated Margin' },
    { key: 'lifecycleStatus', header: 'RO Status' },
  ];

  const toggleExpand = (roId) => {
    setExpandedRoIds((prev) =>
      prev.includes(roId) ? prev.filter((x) => x !== roId) : [...prev, roId]
    );
  };

  return (
    <div className="screen-elec-register">
      <ROReportFilters
        title="Electronic — RO Register"
        description="Header-level Electronic Media Release Order registration ledger (one row per RO; expand to inspect telecast entries without double-counting totals)."
        docRef="Doc p.6–7 (Proposed Register)"
        dateBasisLabel="RO Date"
        branchId={branchFilter}
        onBranchChange={setBranchOverride}
        datePreset={datePreset}
        onDatePresetChange={setDatePreset}
        customStart={customStart}
        customEnd={customEnd}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        onRun={runReport}
        onRefresh={runReport}
        onExportCsv={() =>
          roReportGatewayService
            .exportElectronicRegisterCsv(
              {
                companyId,
                branchId: branchFilter,
                financialYearId,
                datePreset,
                roStartDate: range.startDate,
                roEndDate: range.endDate,
                clientId: clientFilter,
                supplierAccountId: supplierFilter,
                publicationId: channelFilter,
                executiveId: executiveFilter,
                lifecycleStatus: lifecycleFilter,
                roNumberSearch,
              },
              exportCols,
              rows
            )
            .catch((err) => addToast({ type: 'error', title: 'Export Error', message: err.message }))
        }
        onPrint={() => window.print()}
        onBack={() => navigate('/billing/release-orders')}
        loading={loading}
        exportDisabled={rows.length === 0}
        extraFilters={
          <>
            <label className="ui-ro-report-filters__field">
              <span>RO Number Search</span>
              <input
                type="text"
                value={roNumberSearch}
                onChange={(e) => setRoNumberSearch(e.target.value)}
                placeholder="e.g., BHM-26-27/E"
              />
            </label>

            <SearchableDropdown
              label="Client"
              options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
              value={clientFilter}
              onChange={setClientFilter}
              placeholder="All Clients..."
            />

            <SearchableDropdown
              label="Media Company"
              options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
              value={supplierFilter}
              onChange={(v) => {
                setSupplierFilter(v);
                setChannelFilter('');
              }}
              placeholder="All Media Companies..."
            />

            <SearchableDropdown
              label="Channel"
              options={channels
                .filter((c) => !supplierFilter || c.supplierId === supplierFilter)
                .map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
              value={channelFilter}
              onChange={setChannelFilter}
              placeholder="All Channels..."
            />

            <SearchableDropdown
              label="Executive"
              options={executives.map((e) => ({ value: e.id, label: e.name, meta: e.code }))}
              value={executiveFilter}
              onChange={setExecutiveFilter}
              placeholder="All Executives..."
            />

            <label className="ui-ro-report-filters__field">
              <span>RO Status</span>
              <select
                value={lifecycleFilter}
                onChange={(e) => setLifecycleFilter(e.target.value)}
              >
                <option value="all">All RO Statuses</option>
                {RO_LIFECYCLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      />

      <div className="screen-elec-register__stats">
        <div>
          <span>Registered ROs</span>
          <strong>{summary.totalROs || 0}</strong>
        </div>
        <div>
          <span>Issued ROs</span>
          <strong>{summary.issuedROs || 0}</strong>
        </div>
        <div>
          <span>Total Spot Entries</span>
          <strong>{summary.totalEntries || 0}</strong>
        </div>
        <div>
          <span>Total Client Value (Active ROs)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalClientValue || 0)}</strong>
        </div>
        <div>
          <span>Total Media Co. Value</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(summary.totalMediaCompanyValue || 0)}
          </strong>
        </div>
        <div>
          <span>Total Estimated Margin</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(summary.totalEstimatedMargin || 0)}
          </strong>
        </div>
      </div>

      <section className="screen-elec-register__table-card">
        {loading ? (
          <div className="screen-elec-register__loading">Generating Electronic RO Register...</div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No Electronic Release Orders in Register"
            description="Adjust date or entity filters and click Run Report."
          />
        ) : (
          <div className="screen-elec-register__scroll">
            <table className="screen-elec-register__table">
              <thead>
                <tr>
                  <th style={{ width: '36px' }} />
                  <th>#</th>
                  <th>RO Number</th>
                  <th>RO Date</th>
                  <th>Order Form No</th>
                  <th>Branch</th>
                  <th>Client</th>
                  <th>Media Company</th>
                  <th>Programme</th>
                  <th className="is-num">Spots</th>
                  <th className="is-num">Client Value</th>
                  <th className="is-num">Media Co. Value</th>
                  <th className="is-num">Est. Margin</th>
                  <th>RO Status</th>
                  <th className="is-right no-print">View</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((ro, idx) => {
                  const isExpanded = expandedRoIds.includes(ro.id);
                  return (
                    <Fragment key={ro.id}>
                      <tr>
                        <td>
                          <button
                            type="button"
                            className="screen-elec-register__expand-btn"
                            onClick={() => toggleExpand(ro.id)}
                            aria-label={`Toggle spots for ${ro.roNumber}`}
                          >
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                        </td>
                        <td className="tabular-nums">{idx + 1}</td>
                        <td className="is-bold">{ro.roNumber}</td>
                        <td>{formatDateDDMMYYYY(ro.roDate)}</td>
                        <td>{ro.sourceOrderNumber || 'Direct RO'}</td>
                        <td>{ro.branchId}</td>
                        <td>{ro.clientName}</td>
                        <td>{ro.supplierName}</td>
                        <td>{ro.programmeName || '—'}</td>
                        <td className="is-num tabular-nums">{ro.entryCount}</td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(ro.totalClientValue)}
                        </td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(ro.totalSupplierValue)}
                        </td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(ro.estimatedMargin)}
                        </td>
                        <td>
                          <ROStatusBadge status={ro.lifecycleStatus} />
                        </td>
                        <td className="is-right no-print">
                          <button
                            type="button"
                            className="screen-elec-register__expand-btn"
                            title="Open RO Details"
                            onClick={() => navigate(`/billing/release-orders/electronic/${ro.id}`)}
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>

                      {isExpanded ? (
                        <tr className="screen-elec-register__detail-row">
                          <td colSpan={15}>
                            <div className="screen-elec-register__subwrap">
                              <strong>Telecast Entries under {ro.roNumber}:</strong>
                              <table className="screen-elec-register__subtable">
                                <thead>
                                  <tr>
                                    <th>Date</th>
                                    <th>Window</th>
                                    <th>Channel</th>
                                    <th>Spot</th>
                                    <th className="is-num">Dur</th>
                                    <th className="is-num">Client Val</th>
                                    <th className="is-num">Media Co. Val</th>
                                    <th>Exec Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(ro.entries || []).map((e) => (
                                    <tr key={e.id}>
                                      <td>{formatDateDDMMYYYY(e.telecastDate)}</td>
                                      <td>
                                        {formatTime12Hour(e.telecastTimeFrom)} –{' '}
                                        {formatTime12Hour(e.telecastTimeTo)}
                                      </td>
                                      <td>{e.channelName}</td>
                                      <td>{e.spotName}</td>
                                      <td className="is-num tabular-nums">{e.durationSeconds}s</td>
                                      <td className="is-num tabular-nums">
                                        {formatCurrencyINR(e.clientValue)}
                                      </td>
                                      <td className="is-num tabular-nums">
                                        {formatCurrencyINR(e.mediaCompanyValue)}
                                      </td>
                                      <td>
                                        <ROStatusBadge status={e.executionStatus} />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={9} className="is-bold">
                    Register Header Totals (Non-Cancelled ROs Only — No Spot Double Counting)
                  </td>
                  <td className="is-num is-bold tabular-nums">{summary.totalEntries || 0}</td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(summary.totalClientValue || 0)}
                  </td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(summary.totalMediaCompanyValue || 0)}
                  </td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(summary.totalEstimatedMargin || 0)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default ElectronicRORegister;
