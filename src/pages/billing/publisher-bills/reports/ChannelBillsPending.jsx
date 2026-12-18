import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, FileSpreadsheet, Info } from 'lucide-react';
import {
  Button,
  EmptyState,
  Pagination,
  SearchableDropdown,
  SupplierBillReportFilters,
  SupplierBillStatusBadge,
} from '../../../../components';
import { supplierBillReportService } from '../../../../services/supplierBillReportService';
import { triggerCsvDownload } from '../../../../services/clientBillReportService';
import { accountService } from '../../../../services/accountService';
import { publicationService } from '../../../../services/publicationService';
import { editionService } from '../../../../services/editionService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { usePagination } from '../../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ChannelBillsPending.css';

export function ChannelBillsPending() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [supplierId, setSupplierId] = useState('');
  const [asOnDate, setAsOnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [channelId, setChannelId] = useState('');
  const [clientId, setClientId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [roNumber, setRoNumber] = useState('');

  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [clients, setClients] = useState([]);
  const [programmes, setProgrammes] = useState([]);

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    pendingEntries: 0,
    suppliersPending: 0,
    estimatedUnrecordedCost: 0,
    snapshotNote: '',
  });
  const [loading, setLoading] = useState(true);
  const [runTick, setRunTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    let active = true;
    if (!companyId) return undefined;
    Promise.all([
      accountService.getSupplierAccounts({ companyId, mediaType: 'Electronic Media' }),
      publicationService.getAll({ companyId, mediaType: 'Electronic Media' }),
      accountService.getAll({ companyId, accountCategory: 'Client', status: 'all' }),
      editionService.getAll({ companyId, mediaType: 'Electronic Media' }),
    ]).then(([s, ch, c, p]) => {
      if (!active) return;
      setSuppliers(s);
      setChannels(ch);
      setClients(c);
      setProgrammes(p);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  const handleRun = useCallback(() => {
    setLoading(true);
    setRunTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    supplierBillReportService
      .getChannelBillsPending({
        companyId,
        branchId: branchFilter,
        financialYearId,
        supplierId,
        asOnDate,
        channelId,
        clientId,
        programmeId,
        roNumber,
      })
      .then((res) => {
        if (!active) return;
        setRows(res.rows);
        setSummary(res.summary);
        setSelectedIds([]);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        addToast({ type: 'error', title: 'Report Error', message: err.message });
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    supplierId,
    asOnDate,
    channelId,
    clientId,
    programmeId,
    roNumber,
    runTick,
    addToast,
  ]);

  const { currentPage, pageSize, totalItems, pagedItems, setCurrentPage, setPageSize } =
    usePagination(rows, 25);

  const selectedEntries = useMemo(
    () => rows.filter((r) => selectedIds.includes(r.releaseOrderEntryId)),
    [rows, selectedIds]
  );

  const toggleRow = (entryId) => {
    setSelectedIds((prev) =>
      prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId]
    );
  };

  const handleRecordBill = (targetRows) => {
    const list = targetRows && targetRows.length > 0 ? targetRows : selectedEntries;
    if (list.length === 0) return;

    const uniqueSups = new Set(list.map((r) => r.supplierId));
    const uniqueBranches = new Set(list.map((r) => r.branchId));
    if (uniqueSups.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Media Companies Selected',
        message: 'Select entries for one Media Company at a time before recording a Channel Bill.',
      });
      return;
    }
    if (uniqueBranches.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Branches Selected',
        message: 'Select entries belonging to one billing Branch.',
      });
      return;
    }

    const first = list[0];
    const params = new URLSearchParams({
      supplierId: first.supplierId,
      branchId: first.branchId,
      roEntryIds: list.map((r) => r.releaseOrderEntryId).join(','),
    });
    const uniqueClients = new Set(list.map((r) => r.clientId).filter(Boolean));
    if (uniqueClients.size === 1) params.set('clientId', first.clientId);
    navigate(`/billing/publisher-bills/channel/create?${params.toString()}`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Media Company',
      'Channel',
      'Client',
      'RO Number',
      'Programme',
      'Telecast Date',
      'Spot',
      'Duration (s)',
      'Expected Media Cost',
      'Billing Status',
    ];
    const csvRows = rows.map((r) => [
      r.supplierName,
      r.channelName,
      r.clientName,
      r.roNumber,
      r.programmeName,
      r.telecastDate,
      r.spotName,
      r.durationSeconds,
      r.expectedSupplierCost,
      r.publisherBillingStatus,
    ]);
    triggerCsvDownload(`Channel_Bills_Pending_${companyId}_${asOnDate}.csv`, headers, csvRows);
  };

  return (
    <div className="screen-cbp">
      <SupplierBillReportFilters
        title="Electronic — Channel Bill Pending"
        subtitle="Telecast Electronic Media RO entries awaiting Channel Bill recording filtered by As On Date (legacy Publisher filter mapped to Media Company)."
        docPage="Doc p.13"
        loading={loading}
        hasRows={rows.length > 0}
        onRun={handleRun}
        onReset={() => {
          setBranchOverride('ALL');
          setSupplierId('');
          setChannelId('');
          setClientId('');
          setProgrammeId('');
          setRoNumber('');
        }}
        onBack={() => navigate('/billing/publisher-bills')}
        onPrintReport={() => window.print()}
        onExportCsv={handleExportCsv}
        extraActions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={FileSpreadsheet}
            disabled={selectedEntries.length === 0}
            onClick={() => handleRecordBill(selectedEntries)}
          >
            Record Channel Bill ({selectedEntries.length})
          </Button>
        }
      >
        <label className="screen-cbp__field">
          <span>Branch</span>
          <select value={branchFilter} onChange={(e) => setBranchOverride(e.target.value)}>
            <option value="ALL">All Branches</option>
            {companyBranches.map((b) => (
              <option key={b.id} value={getBranchOperationalKey(b)}>
                {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
        </label>

        <div className="screen-cbp__field">
          <SearchableDropdown
            label="Media Company (Legacy: Publisher)"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierId}
            onChange={setSupplierId}
            placeholder="All Media Companies..."
          />
        </div>

        <label className="screen-cbp__field">
          <span>
            As On Date <em>*</em>
          </span>
          <input type="date" value={asOnDate} onChange={(e) => setAsOnDate(e.target.value)} />
        </label>

        <label className="screen-cbp__field">
          <span>Channel</span>
          <select value={channelId} onChange={(e) => setChannelId(e.target.value)}>
            <option value="">All Channels</option>
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>
        </label>

        <div className="screen-cbp__field">
          <SearchableDropdown
            label="Client"
            options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={clientId}
            onChange={setClientId}
            placeholder="All Clients..."
          />
        </div>

        <label className="screen-cbp__field">
          <span>Programme</span>
          <select value={programmeId} onChange={(e) => setProgrammeId(e.target.value)}>
            <option value="">All Programmes</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-cbp__field">
          <span>RO Number</span>
          <input
            type="text"
            placeholder="Search RO No..."
            value={roNumber}
            onChange={(e) => setRoNumber(e.target.value)}
          />
        </label>
      </SupplierBillReportFilters>

      {summary.snapshotNote ? (
        <div className="screen-cbp__snapshot-note">
          <Info size={16} />
          <span>{summary.snapshotNote}</span>
        </div>
      ) : null}

      <section className="screen-cbp__summary">
        <div>
          <span>Pending Telecast Entries</span>
          <strong>{summary.pendingEntries}</strong>
        </div>
        <div>
          <span>Media Companies Pending Billing</span>
          <strong>{summary.suppliersPending}</strong>
        </div>
        <div>
          <span>Estimated Unrecorded Media Cost</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.estimatedUnrecordedCost)}</strong>
        </div>
      </section>

      <section className="screen-cbp__table-card">
        {loading ? (
          <div className="screen-cbp__state">Scanning Telecast Electronic ROs...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Unrecorded Telecast Entries"
            description="No unrecorded Telecast RO entries exist up to the selected As On Date."
          />
        ) : (
          <div className="screen-cbp__scroll">
            <table className="screen-cbp__table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>Select</th>
                  <th>Media Company</th>
                  <th>Channel</th>
                  <th>Client</th>
                  <th>RO Number</th>
                  <th>Programme</th>
                  <th>Telecast Date</th>
                  <th>Spot</th>
                  <th className="is-num">Duration</th>
                  <th className="is-num">Expected Media Cost</th>
                  <th>Billing Status</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((row) => (
                  <tr key={row.releaseOrderEntryId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.releaseOrderEntryId)}
                        onChange={() => toggleRow(row.releaseOrderEntryId)}
                      />
                    </td>
                    <td>
                      <strong>{row.supplierName}</strong>
                      <div className="screen-cbp__sub">{row.branchId}</div>
                    </td>
                    <td>{row.channelName}</td>
                    <td>{row.clientName}</td>
                    <td>{row.roNumber}</td>
                    <td>{row.programmeName}</td>
                    <td>{formatDateDDMMYYYY(row.telecastDate)}</td>
                    <td>{row.spotName}</td>
                    <td className="is-num tabular-nums">{row.durationSeconds}s</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(row.expectedSupplierCost)}</strong>
                    </td>
                    <td>
                      <SupplierBillStatusBadge status={row.publisherBillingStatus} />
                    </td>
                    <td className="is-actions">
                      <div className="screen-cbp__row-acts">
                        <button
                          type="button"
                          className="screen-cbp__ibtn"
                          title="View Release Order"
                          onClick={() => navigate(`/billing/release-orders/electronic/${row.roId}`)}
                        >
                          <ExternalLink size={14} />
                        </button>
                        <button
                          type="button"
                          className="screen-cbp__ibtn is-primary"
                          title="Record Channel Bill"
                          onClick={() => handleRecordBill([row])}
                        >
                          <FileSpreadsheet size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalItems > 0 ? (
          <div className="screen-cbp__pagination">
            <Pagination
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default ChannelBillsPending;
