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
import { PRINT_EXECUTION_STATUSES } from '../../../../services/releaseOrderService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './PrintRODiaryReport.css';

export function PrintRODiaryReport() {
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
  const [publisherFilter, setPublisherFilter] = useState('');
  const [publicationFilter, setPublicationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [suppliers, setSuppliers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const range = useMemo(
    () => resolveDiaryDateRange(datePreset, customStart, customEnd, selectedFY),
    [datePreset, customStart, customEnd, selectedFY]
  );

  const runReport = useCallback(() => {
    setLoading(true);
    roReportGatewayService
      .generatePrintDiaryReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        supplierAccountId: publisherFilter,
        publicationId: publicationFilter,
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
    publisherFilter,
    publicationFilter,
    statusFilter,
    datePreset,
    range.startDate,
    range.endDate,
    addToast,
  ]);

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterService.getPublishers({ companyId, mediaType: 'Print Media', includeInactive: true }),
      billingMasterService.getPublications({ companyId, mediaType: 'Print Media' }),
    ]).then(([sups, pubs]) => {
      if (!active) return;
      setSuppliers(sups);
      setPublications(pubs);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    roReportGatewayService
      .generatePrintDiaryReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        supplierAccountId: publisherFilter,
        publicationId: publicationFilter,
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
    publisherFilter,
    publicationFilter,
    statusFilter,
    datePreset,
    range.startDate,
    range.endDate,
    addToast,
  ]);

  const exportCols = [
    { key: 'publishDate', header: 'Publish Date' },
    { key: 'roNumber', header: 'RO Number' },
    { key: 'clientName', header: 'Client' },
    { key: 'supplierName', header: 'Publisher' },
    { key: 'publicationName', header: 'Publication' },
    { key: 'editionName', header: 'Edition' },
    { key: 'positionName', header: 'Position' },
    { key: 'totalColumnCM', header: 'Total Col CM' },
    { key: 'clientValue', header: 'Client Value' },
    { key: 'publisherValue', header: 'Publisher Value' },
    { key: 'executionStatus', header: 'Status' },
  ];

  const entries = report?.entries || [];
  const summary = report?.summary || {};

  return (
    <div className="screen-print-ro-report">
      <ROReportFilters
        title="Print — RO Diary Report"
        description="Chronological schedule & execution report derived from issued Print Media Release Orders (columns proposed pending client sign-off)."
        docRef="Doc p.6 (Proposed Columns)"
        dateBasisLabel="Publish Date"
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
            .exportPrintDiaryCsv(
              {
                companyId,
                branchId: branchFilter,
                financialYearId,
                supplierAccountId: publisherFilter,
                publicationId: publicationFilter,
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
              label="Publisher"
              options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
              value={publisherFilter}
              onChange={(v) => {
                setPublisherFilter(v);
                setPublicationFilter('');
              }}
              placeholder="All Publishers..."
            />

            <SearchableDropdown
              label="Publication"
              options={publications
                .filter((p) => !publisherFilter || p.supplierId === publisherFilter)
                .map((p) => ({ value: p.id, label: p.name, meta: p.code }))}
              value={publicationFilter}
              onChange={setPublicationFilter}
              placeholder="All Publications..."
            />

            <label className="ui-ro-report-filters__field">
              <span>Execution Status</span>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Execution Statuses</option>
                {PRINT_EXECUTION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      />

      {/* Report Context Strip */}
      <section className="screen-print-ro-report__meta">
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
          <span>Publish Date Window</span>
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

      <div className="screen-print-ro-report__stats">
        <div>
          <span>Total Entries</span>
          <strong>{summary.totalEntries || 0}</strong>
        </div>
        <div>
          <span>Pending</span>
          <strong>{summary.pendingCount || 0}</strong>
        </div>
        <div>
          <span>Published</span>
          <strong>{summary.publishedCount || 0}</strong>
        </div>
        <div>
          <span>Cancelled</span>
          <strong>{summary.cancelledCount || 0}</strong>
        </div>
        <div>
          <span>Total Client Value</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalClientValue || 0)}</strong>
        </div>
        <div>
          <span>Total Publisher Value</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(summary.totalPublisherValue || 0)}
          </strong>
        </div>
      </div>

      <section className="screen-print-ro-report__body">
        {loading ? (
          <div className="screen-print-ro-report__loading">Generating Print RO Diary report...</div>
        ) : entries.length === 0 ? (
          <EmptyState
            title="No Print Diary Report Rows"
            description="Adjust date range or branch filters and click Run Report."
          />
        ) : (
          <div className="screen-print-ro-report__scroll">
            {(report?.groupedByDate || []).map((group) => (
              <div key={group.date} className="screen-print-ro-report__group">
                <h3 className="screen-print-ro-report__group-title">
                  Publish Date: {formatDateDDMMYYYY(group.date)} ({group.items.length} entry/ies)
                </h3>
                <table className="screen-print-ro-report__table">
                  <thead>
                    <tr>
                      <th>Publish Date</th>
                      <th>RO Number</th>
                      <th>Client</th>
                      <th>Publisher</th>
                      <th>Publication</th>
                      <th>Edition</th>
                      <th>Position</th>
                      <th className="is-num">Ad Size</th>
                      <th className="is-num">Client Value</th>
                      <th className="is-num">Publisher Value</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDateDDMMYYYY(item.publishDate)}</td>
                        <td className="is-bold">{item.roNumber}</td>
                        <td>{item.clientName}</td>
                        <td>{item.supplierName}</td>
                        <td>{item.publicationName}</td>
                        <td>{item.editionName}</td>
                        <td>{item.positionName}</td>
                        <td className="is-num tabular-nums">
                          {item.width}×{item.height} ({item.totalColumnCM})
                        </td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(item.clientValue)}
                        </td>
                        <td className="is-num tabular-nums">
                          {formatCurrencyINR(item.publisherValue)}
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

export default PrintRODiaryReport;
