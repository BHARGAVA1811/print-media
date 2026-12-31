import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  EmptyState,
  ROReportFilters,
  ROStatusBadge,
  SearchableDropdown,
} from '../../../../components';
import { roReportGatewayService } from '../../../../services/roReportGatewayService';
import { resolveDiaryDateRange } from '../../../../services/roDiaryService';
import { ELECTRONIC_EXECUTION_STATUSES } from '../../../../services/releaseOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { formatTime12Hour } from '../../../../utils/orderCalculationUtils';
import './ElectronicRODiaryReport.css';

export function ElectronicRODiaryReport() {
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
  const [supplierFilter, setSupplierFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [programmeFilter, setProgrammeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const range = useMemo(
    () => resolveDiaryDateRange(datePreset, customStart, customEnd, selectedFY),
    [datePreset, customStart, customEnd, selectedFY]
  );

  const runReport = useCallback(() => {
    setLoading(true);
    roReportGatewayService
      .generateElectronicDiaryReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        supplierAccountId: supplierFilter,
        publicationId: channelFilter,
        programmeId: programmeFilter,
        executionStatus: statusFilter,
        datePreset,
        startDate: range.startDate,
        endDate: range.endDate,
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
    supplierFilter,
    channelFilter,
    programmeFilter,
    statusFilter,
    datePreset,
    range.startDate,
    range.endDate,
    addToast,
  ]);

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterService.getPublishers({
        companyId,
        mediaType: 'Electronic Media',
        includeInactive: true,
      }),
      billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getEditions({ companyId, mediaType: 'Electronic Media' }),
    ]).then(([sups, chns, prgs]) => {
      if (!active) return;
      setSuppliers(sups);
      setChannels(chns);
      setProgrammes(prgs);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    roReportGatewayService
      .generateElectronicDiaryReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        supplierAccountId: supplierFilter,
        publicationId: channelFilter,
        programmeId: programmeFilter,
        executionStatus: statusFilter,
        datePreset,
        startDate: range.startDate,
        endDate: range.endDate,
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
    supplierFilter,
    channelFilter,
    programmeFilter,
    statusFilter,
    datePreset,
    range.startDate,
    range.endDate,
    addToast,
  ]);

  const exportCols = [
    { key: 'telecastDate', header: 'Telecast Date' },
    { key: 'telecastTimeFrom', header: 'Time From' },
    { key: 'telecastTimeTo', header: 'Time To' },
    { key: 'roNumber', header: 'RO Number' },
    { key: 'clientName', header: 'Client' },
    { key: 'supplierName', header: 'Media Company' },
    { key: 'channelName', header: 'Channel' },
    { key: 'programmeName', header: 'Programme' },
    { key: 'spotName', header: 'Spot' },
    { key: 'durationSeconds', header: 'Duration (s)' },
    { key: 'clientValue', header: 'Client Value' },
    { key: 'mediaCompanyValue', header: 'Media Co. Value' },
    { key: 'executionStatus', header: 'Status' },
  ];

  const entries = report?.entries || [];
  const summary = report?.summary || {};

  return (
    <div className="screen-elec-ro-report">
      <ROReportFilters
        title="Electronic RO Diary Report"
        description="Date-wise telecast spot schedule and broadcast execution report from Electronic Media Release Orders."
        docRef="Doc p.8 (Proposed Columns)"
        dateBasisLabel="Telecast Date"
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
            .exportElectronicDiaryCsv(
              {
                companyId,
                branchId: branchFilter,
                financialYearId,
                supplierAccountId: supplierFilter,
                publicationId: channelFilter,
                programmeId: programmeFilter,
                executionStatus: statusFilter,
                datePreset,
                startDate: range.startDate,
                endDate: range.endDate,
              },
              exportCols,
              entries
            )
            .catch((err) => addToast({ type: 'error', title: 'Export Error', message: err.message }))
        }
        onPrint={() => window.print()}
        onBack={() => navigate('/billing/release-orders')}
        loading={loading}
        exportDisabled={entries.length === 0}
        extraFilters={
          <>
            <SearchableDropdown
              label="Media Company"
              options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
              value={supplierFilter}
              onChange={(v) => {
                setSupplierFilter(v);
                setChannelFilter('');
                setProgrammeFilter('');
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
              label="Programme"
              options={programmes
                .filter((p) => !channelFilter || p.publicationId === channelFilter)
                .map((p) => ({ value: p.id, label: p.name, meta: p.code }))}
              value={programmeFilter}
              onChange={setProgrammeFilter}
              placeholder="All Programmes..."
            />

            <label className="ui-ro-report-filters__field">
              <span>Execution Status</span>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                {ELECTRONIC_EXECUTION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      />

      <section className="screen-elec-ro-report__meta">
        <div>
          <span>Company</span>
          <strong>{selectedCompany?.name}</strong>
        </div>
        <div>
          <span>Financial Year</span>
          <strong>{selectedFY?.shortLabel || financialYearId}</strong>
        </div>
        <div>
          <span>Branch</span>
          <strong>{branchFilter === 'ALL' ? 'All Authorized Branches' : branchFilter}</strong>
        </div>
        <div>
          <span>Telecast Date Window</span>
          <strong>
            {range.startDate ? formatDateDDMMYYYY(range.startDate) : 'Start'} →{' '}
            {range.endDate ? formatDateDDMMYYYY(range.endDate) : 'End'}
          </strong>
        </div>
        <div>
          <span>Generated At</span>
          <strong>{report?.generatedAt ? formatDateDDMMYYYY(report.generatedAt) : '—'}</strong>
        </div>
      </section>

      <div className="screen-elec-ro-report__stats">
        <div>
          <span>Total Spots</span>
          <strong>{summary.totalEntries || 0}</strong>
        </div>
        <div>
          <span>Pending</span>
          <strong>{summary.pendingCount || 0}</strong>
        </div>
        <div>
          <span>Telecast</span>
          <strong>{summary.telecastCount || 0}</strong>
        </div>
        <div>
          <span>Not Telecast</span>
          <strong>{summary.notTelecastCount || 0}</strong>
        </div>
        <div>
          <span>Client Value</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalClientValue || 0)}</strong>
        </div>
        <div>
          <span>Media Co. Value</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(summary.totalMediaCompanyValue || 0)}
          </strong>
        </div>
      </div>

      <section className="screen-elec-ro-report__body">
        {loading ? (
          <div className="screen-elec-ro-report__loading">Generating Electronic RO Diary...</div>
        ) : entries.length === 0 ? (
          <EmptyState
            title="No Electronic Telecast Entries Found"
            description="Adjust date range, channel, or status filters and click Run Report."
          />
        ) : (
          <div className="screen-elec-ro-report__scroll">
            {(report?.groupedByDate || []).map((group) => (
              <div key={group.date} className="screen-elec-ro-report__group">
                <h3 className="screen-elec-ro-report__group-title">
                  Telecast Date: {formatDateDDMMYYYY(group.date)} ({group.items.length} spot(s))
                </h3>
                <table className="screen-elec-ro-report__table">
                  <thead>
                    <tr>
                      <th>Telecast Date</th>
                      <th>Time From</th>
                      <th>Time To</th>
                      <th>RO Number</th>
                      <th>Client</th>
                      <th>Media Company</th>
                      <th>Channel</th>
                      <th>Programme</th>
                      <th>Spot</th>
                      <th className="is-num">Dur</th>
                      <th className="is-num">Client Value</th>
                      <th className="is-num">Media Co. Value</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDateDDMMYYYY(item.telecastDate)}</td>
                        <td>{formatTime12Hour(item.telecastTimeFrom)}</td>
                        <td>{formatTime12Hour(item.telecastTimeTo)}</td>
                        <td className="is-bold">{item.roNumber}</td>
                        <td>{item.clientName}</td>
                        <td>{item.supplierName}</td>
                        <td>{item.channelName}</td>
                        <td>{item.programmeName || '—'}</td>
                        <td>{item.spotName}</td>
                        <td className="is-num tabular-nums">{item.durationSeconds}s</td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(item.clientValue)}
                        </td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(item.mediaCompanyValue)}
                        </td>
                        <td>
                          <ROStatusBadge status={item.executionStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ElectronicRODiaryReport;
