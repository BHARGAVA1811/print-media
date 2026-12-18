import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Info, Receipt } from 'lucide-react';
import {
  Button,
  ClientBillReportFilters,
  ClientBillStatusBadge,
  EmptyState,
  Pagination,
  SearchableDropdown,
} from '../../../../components';
import { clientBillReportService, triggerCsvDownload } from '../../../../services/clientBillReportService';
import { accountService } from '../../../../services/accountService';
import { publicationService } from '../../../../services/publicationService';
import { editionService } from '../../../../services/editionService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { usePagination } from '../../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ElectronicClientBillsPending.css';

export function ElectronicClientBillsPending() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [clientId, setClientId] = useState('');
  const [asOnDate, setAsOnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [supplierAccountId, setSupplierAccountId] = useState('');
  const [publicationId, setPublicationId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [roNumber, setRoNumber] = useState('');

  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [programmes, setProgrammes] = useState([]);

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    unbilledEntries: 0,
    clientsPending: 0,
    estimatedUnbilledValue: 0,
    snapshotNote: '',
  });
  const [loading, setLoading] = useState(true);
  const [runTick, setRunTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    let active = true;
    if (!companyId) return undefined;
    Promise.all([
      accountService.getAll({ companyId, accountCategory: 'Client', status: 'all' }),
      accountService.getSupplierAccounts({ companyId, mediaType: 'Electronic Media' }),
      publicationService.getAll({ companyId, mediaType: 'Electronic Media' }),
      editionService.getAll({ companyId }),
    ]).then(([c, s, p, e]) => {
      if (!active) return;
      setClients(c);
      setSuppliers(s);
      setChannels(p);
      setProgrammes(e);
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
    clientBillReportService
      .getPendingElectronicBillsReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        clientId,
        asOnDate,
        supplierAccountId,
        publicationId,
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
    clientId,
    asOnDate,
    supplierAccountId,
    publicationId,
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

  const handleCreateBill = (targetRows) => {
    const list = targetRows && targetRows.length > 0 ? targetRows : selectedEntries;
    if (list.length === 0) return;

    const uniqueClients = new Set(list.map((r) => r.clientId));
    const uniqueBranches = new Set(list.map((r) => r.branchId));
    if (uniqueClients.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Clients Selected',
        message: 'Select entries for one Client at a time before creating a Client Bill.',
      });
      return;
    }
    if (uniqueBranches.size > 1) {
      addToast({
        type: 'warning',
        title: 'Multiple Branches Selected',
        message: 'Select entries from a single billing Branch.',
      });
      return;
    }

    const first = list[0];
    const params = new URLSearchParams({
      clientId: first.clientId,
      branchId: first.branchId,
      roEntryIds: list.map((r) => r.releaseOrderEntryId).join(','),
    });
    navigate(`/billing/client-bills/electronic/create?${params.toString()}`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Client',
      'RO Number',
      'Branch',
      'Telecast Date',
      'Channel',
      'Programme',
      'Spot',
      'Duration (s)',
      'Client Value',
      'Billing Status',
    ];
    const csvRows = rows.map((r) => [
      r.clientName,
      r.roNumber,
      r.branchId,
      r.telecastDate,
      r.channelName,
      r.programmeName,
      r.spotName,
      r.durationSeconds,
      r.clientValue,
      r.billingStatus,
    ]);
    triggerCsvDownload(`Electronic_Client_Bills_Pending_${companyId}_${asOnDate}.csv`, headers, csvRows);
  };

  return (
    <div className="screen-ecbp">
      <ClientBillReportFilters
        title="Electronic — Client Bills Pending"
        subtitle="Review Telecast Electronic Media RO entries awaiting Client Bill creation filtered up to As On Date."
        docPage="Doc p.10"
        loading={loading}
        hasRows={rows.length > 0}
        onRun={handleRun}
        onReset={() => {
          setBranchOverride('ALL');
          setClientId('');
          setSupplierAccountId('');
          setPublicationId('');
          setProgrammeId('');
          setRoNumber('');
        }}
        onBack={() => navigate('/billing/client-bills')}
        onPrintReport={() => window.print()}
        onExportCsv={handleExportCsv}
        extraActions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Receipt}
            disabled={selectedEntries.length === 0}
            onClick={() => handleCreateBill(selectedEntries)}
          >
            Create Client Bill ({selectedEntries.length})
          </Button>
        }
      >
        <label className="screen-ecbp__field">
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

        <div className="screen-ecbp__field">
          <SearchableDropdown
            label="Client"
            options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={clientId}
            onChange={setClientId}
            placeholder="All Clients..."
          />
        </div>

        <label className="screen-ecbp__field">
          <span>
            As On Date <em>*</em>
          </span>
          <input type="date" value={asOnDate} onChange={(e) => setAsOnDate(e.target.value)} />
        </label>

        <label className="screen-ecbp__field">
          <span>Media Company</span>
          <select value={supplierAccountId} onChange={(e) => setSupplierAccountId(e.target.value)}>
            <option value="">All Media Companies</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-ecbp__field">
          <span>Channel</span>
          <select value={publicationId} onChange={(e) => setPublicationId(e.target.value)}>
            <option value="">All Channels</option>
            {channels.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-ecbp__field">
          <span>Programme</span>
          <select value={programmeId} onChange={(e) => setProgrammeId(e.target.value)}>
            <option value="">All Programmes</option>
            {programmes.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-ecbp__field">
          <span>RO Number</span>
          <input
            type="text"
            placeholder="Search RO No..."
            value={roNumber}
            onChange={(e) => setRoNumber(e.target.value)}
          />
        </label>
      </ClientBillReportFilters>

      {summary.snapshotNote ? (
        <div className="screen-ecbp__snapshot-note">
          <Info size={16} />
          <span>{summary.snapshotNote}</span>
        </div>
      ) : null}

      <section className="screen-ecbp__summary">
        <div>
          <span>Unbilled Telecast Entries</span>
          <strong>{summary.unbilledEntries}</strong>
        </div>
        <div>
          <span>Clients Pending Billing</span>
          <strong>{summary.clientsPending}</strong>
        </div>
        <div>
          <span>Estimated Unbilled Value (excl. GST)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.estimatedUnbilledValue)}</strong>
        </div>
      </section>

      <section className="screen-ecbp__table-card">
        {loading ? (
          <div className="screen-ecbp__state">Scanning Telecast RO entries...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Unbilled Telecast Entries"
            description="No unbilled Telecast Electronic RO entries exist up to the chosen As On Date."
          />
        ) : (
          <div className="screen-ecbp__scroll">
            <table className="screen-ecbp__table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>Select</th>
                  <th>Client</th>
                  <th>RO Number</th>
                  <th>Telecast Date</th>
                  <th>Channel</th>
                  <th>Programme</th>
                  <th>Spot</th>
                  <th className="is-num">Duration</th>
                  <th className="is-num">Client Value</th>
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
                      <strong>{row.clientName}</strong>
                      <div className="screen-ecbp__sub">{row.branchId}</div>
                    </td>
                    <td>{row.roNumber}</td>
                    <td>{formatDateDDMMYYYY(row.telecastDate)}</td>
                    <td>{row.channelName}</td>
                    <td>{row.programmeName}</td>
                    <td>{row.spotName}</td>
                    <td className="is-num tabular-nums">{row.durationSeconds}s</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(row.clientValue)}</strong>
                    </td>
                    <td>
                      <ClientBillStatusBadge status={row.billingStatus} />
                    </td>
                    <td className="is-actions">
                      <div className="screen-ecbp__row-acts">
                        <button
                          type="button"
                          className="screen-ecbp__ibtn"
                          title="View Release Order"
                          onClick={() => navigate(`/billing/release-orders/electronic/${row.roId}`)}
                        >
                          <ExternalLink size={14} />
                        </button>
                        <button
                          type="button"
                          className="screen-ecbp__ibtn is-primary"
                          title="Create Electronic Client Bill"
                          onClick={() => handleCreateBill([row])}
                        >
                          <Receipt size={14} />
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
          <div className="screen-ecbp__pagination">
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

export default ElectronicClientBillsPending;
