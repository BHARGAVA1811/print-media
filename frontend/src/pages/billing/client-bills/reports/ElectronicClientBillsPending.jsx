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
import { clientBillReportGatewayService } from '../../../../services/clientBillReportGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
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

  const [pagedItems, setPagedItems] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(25);
  const [summary, setSummary] = useState({
    unbilledEntries: 0,
    clientsPending: 0,
    estimatedUnbilledValue: 0,
    snapshotNote: '',
  });
  const [loading, setLoading] = useState(true);
  const [runTick, setRunTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);

  const setPageSize = (sz) => {
    setPageSizeState(sz);
    setCurrentPage(1);
  };

  useEffect(() => {
    let active = true;
    if (!companyId) return undefined;
    Promise.all([
      billingMasterService.getClients({ companyId, status: 'all' }),
      billingMasterService.getPublishers({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getEditions({ companyId }),
    ])
      .then(([c, s, p, e]) => {
        if (!active) return;
        setClients(Array.isArray(c) ? c : []);
        setSuppliers(Array.isArray(s) ? s : []);
        setChannels(Array.isArray(p) ? p : []);
        setProgrammes(Array.isArray(e) ? e : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [companyId]);

  const handleRun = useCallback(() => {
    setLoading(true);
    setCurrentPage(1);
    setRunTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    setLoading(true);
    clientBillReportGatewayService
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
        page: currentPage,
        pageSize,
      })
      .then((res) => {
        if (!active) return;
        setPagedItems(res.rows || []);
        setAllRows(res.allRows || res.rows || []);
        setTotalItems(Number(res.totalCount ?? 0));
        setSummary(
          res.summary || {
            unbilledEntries: 0,
            clientsPending: 0,
            estimatedUnbilledValue: 0,
            snapshotNote: '',
          }
        );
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
    currentPage,
    pageSize,
    runTick,
    addToast,
  ]);

  const selectedEntries = useMemo(
    () => pagedItems.filter((r) => selectedIds.includes(r.releaseOrderEntryId)),
    [pagedItems, selectedIds]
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

  const handleExportCsv = async () => {
    try {
      const count = await clientBillReportGatewayService.exportPendingElectronicBillsCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          clientId,
          asOnDate,
          supplierAccountId,
          publicationId,
          programmeId,
          roNumber,
        },
        allRows
      );
      addToast({
        type: 'success',
        title: 'CSV Exported',
        message: count >= 0 ? `${count} record(s) downloaded.` : 'Pending electronic bills CSV downloaded.',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  };

  return (
    <div className="screen-ecbp">
      <ClientBillReportFilters
        title="Electronic — Client Bills Pending"
        subtitle="Review Telecast Electronic Media RO entries awaiting Client Bill creation filtered up to As On Date."
        docPage="Doc p.10"
        loading={loading}
        hasRows={totalItems > 0}
        onRun={handleRun}
        onReset={() => {
          setBranchOverride('ALL');
          setClientId('');
          setSupplierAccountId('');
          setPublicationId('');
          setProgrammeId('');
          setRoNumber('');
          setCurrentPage(1);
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
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchOverride(e.target.value);
              setCurrentPage(1);
            }}
          >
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
            onChange={(val) => {
              setClientId(val);
              setCurrentPage(1);
            }}
            placeholder="All Clients..."
          />
        </div>

        <label className="screen-ecbp__field">
          <span>
            As On Date <em>*</em>
          </span>
          <input
            type="date"
            value={asOnDate}
            onChange={(e) => {
              setAsOnDate(e.target.value);
              setCurrentPage(1);
            }}
          />
        </label>

        <label className="screen-ecbp__field">
          <span>Media Company</span>
          <select
            value={supplierAccountId}
            onChange={(e) => {
              setSupplierAccountId(e.target.value);
              setCurrentPage(1);
            }}
          >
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
          <select
            value={publicationId}
            onChange={(e) => {
              setPublicationId(e.target.value);
              setCurrentPage(1);
            }}
          >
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
          <select
            value={programmeId}
            onChange={(e) => {
              setProgrammeId(e.target.value);
              setCurrentPage(1);
            }}
          >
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
            onChange={(e) => {
              setRoNumber(e.target.value);
              setCurrentPage(1);
            }}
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
