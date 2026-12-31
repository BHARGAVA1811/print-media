import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import {
  EmptyState,
  Pagination,
  SearchableDropdown,
  SupplierBillReportFilters,
  SupplierBillStatusBadge,
} from '../../../../components';
import { supplierBillReportGatewayService } from '../../../../services/supplierBillReportGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { supplierBillDocumentService } from '../../../../services/supplierBillDocumentService';
import { locationService } from '../../../../services/locationService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './PublisherBillsRegister.css';

const DATE_PRESETS = [
  { value: 'this_fy', label: 'All FY Dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Previous Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

export function PublisherBillsRegister() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [stateFilter, setStateFilter] = useState('');
  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [supplierId, setSupplierId] = useState('');
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [clientId, setClientId] = useState('');
  const [supplierBillNumber, setSupplierBillNumber] = useState('');
  const [internalReferenceNumber, setInternalReferenceNumber] = useState('');
  const [lifecycleStatus, setLifecycleStatus] = useState('Recorded');
  const [paymentStatus, setPaymentStatus] = useState('all');

  const [states, setStates] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [clients, setClients] = useState([]);
  const [pagedItems, setPagedItems] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(25);
  const [summary, setSummary] = useState({
    count: 0,
    grossAmount: 0,
    totalDiscounts: 0,
    totalTax: 0,
    netPayable: 0,
    paidAmount: 0,
    outstandingPayable: 0,
  });
  const [loading, setLoading] = useState(true);
  const [runTick, setRunTick] = useState(0);

  const setPageSize = (sz) => {
    setPageSizeState(sz);
    setCurrentPage(1);
  };

  useEffect(() => {
    let active = true;
    if (!companyId) return undefined;
    Promise.all([
      locationService.getStates(),
      billingMasterService.getPublishers({
        companyId,
        mediaType: 'Print Media',
        includeInactive: true,
      }),
      billingMasterService.getClients({ companyId, status: 'all' }),
    ])
      .then(([st, s, c]) => {
        if (!active) return;
        setStates(Array.isArray(st) ? st : []);
        setSuppliers(Array.isArray(s) ? s : []);
        setClients(Array.isArray(c) ? c : []);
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
    supplierBillReportGatewayService
      .getPublisherBillsRegister({
        companyId,
        state: stateFilter,
        branchId: branchFilter,
        financialYearId,
        fy: selectedFY,
        datePreset,
        customStart,
        customEnd,
        supplierId,
        clientId,
        supplierBillNumber,
        internalReferenceNumber,
        lifecycleStatus,
        paymentStatus,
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
            count: 0,
            grossAmount: 0,
            totalDiscounts: 0,
            totalTax: 0,
            netPayable: 0,
            paidAmount: 0,
            outstandingPayable: 0,
          }
        );
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        addToast({ type: 'error', title: 'Register Error', message: err.message });
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    stateFilter,
    branchFilter,
    financialYearId,
    selectedFY,
    datePreset,
    customStart,
    customEnd,
    supplierId,
    clientId,
    supplierBillNumber,
    internalReferenceNumber,
    lifecycleStatus,
    paymentStatus,
    currentPage,
    pageSize,
    runTick,
    addToast,
  ]);

  const handleExportCsv = async () => {
    try {
      const count = await supplierBillReportGatewayService.exportPublisherBillsRegisterCsv(
        {
          companyId,
          state: stateFilter,
          branchId: branchFilter,
          financialYearId,
          fy: selectedFY,
          datePreset,
          customStart,
          customEnd,
          supplierId,
          clientId,
          supplierBillNumber,
          internalReferenceNumber,
          lifecycleStatus,
          paymentStatus,
        },
        allRows
      );
      addToast({
        type: 'success',
        title: 'CSV Exported',
        message: count >= 0 ? `${count} record(s) downloaded.` : 'Publisher bills register CSV downloaded.',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  };

  return (
    <div className="screen-pbr">
      <SupplierBillReportFilters
        title="Print — Publisher Bills Register"
        subtitle="Audit register filtered by Publisher Billing State (default interpretation), Branch, Publisher, and Supplier Bill Date. Excludes Draft & Cancelled bills from active financial totals."
        docPage="Doc p.14"
        loading={loading}
        hasRows={totalItems > 0}
        onRun={handleRun}
        onReset={() => {
          setStateFilter('');
          setBranchOverride('ALL');
          setSupplierId('');
          setClientId('');
          setDatePreset('this_fy');
          setCustomStart('');
          setCustomEnd('');
          setSupplierBillNumber('');
          setInternalReferenceNumber('');
          setLifecycleStatus('Recorded');
          setPaymentStatus('all');
          setCurrentPage(1);
        }}
        onBack={() => navigate('/billing/publisher-bills')}
        onPrintReport={() => window.print()}
        onDownloadPdf={() =>
          supplierBillDocumentService.downloadSupplierRegisterPdf(
            allRows.filter((r) => r.lifecycleStatus === 'Recorded'),
            'Print_Publisher_Bills_Register',
            selectedCompany
          )
        }
        onExportCsv={handleExportCsv}
      >
        <label className="screen-pbr__field">
          <span>State (Publisher Billing State)</span>
          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">All States</option>
            {states.map((st) => (
              <option key={st.id} value={st.name}>
                {st.name}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-pbr__field">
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

        <div className="screen-pbr__field">
          <SearchableDropdown
            label="Publisher"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={supplierId}
            onChange={(val) => {
              setSupplierId(val);
              setCurrentPage(1);
            }}
            placeholder="All Publishers..."
          />
        </div>

        <label className="screen-pbr__field">
          <span>Date Range (Bill Date)</span>
          <select
            value={datePreset}
            onChange={(e) => {
              setDatePreset(e.target.value);
              setCurrentPage(1);
            }}
          >
            {DATE_PRESETS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        {datePreset === 'custom' ? (
          <>
            <label className="screen-pbr__field">
              <span>From Date</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-pbr__field">
              <span>To Date</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
          </>
        ) : null}

        <div className="screen-pbr__field">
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

        <label className="screen-pbr__field">
          <span>Supplier Bill No</span>
          <input
            type="text"
            placeholder="Search vendor bill..."
            value={supplierBillNumber}
            onChange={(e) => {
              setSupplierBillNumber(e.target.value);
              setCurrentPage(1);
            }}
          />
        </label>

        <label className="screen-pbr__field">
          <span>Reference Number</span>
          <input
            type="text"
            placeholder="PB-26-27-..."
            value={internalReferenceNumber}
            onChange={(e) => {
              setInternalReferenceNumber(e.target.value);
              setCurrentPage(1);
            }}
          />
        </label>

        <label className="screen-pbr__field">
          <span>Bill Status</span>
          <select
            value={lifecycleStatus}
            onChange={(e) => {
              setLifecycleStatus(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="Recorded">Recorded Only</option>
            <option value="all">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>

        <label className="screen-pbr__field">
          <span>Payment Status</span>
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All Payments</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Paid">Paid</option>
            <option value="Overdue">Overdue</option>
          </select>
        </label>
      </SupplierBillReportFilters>

      <section className="screen-pbr__summary">
        <div>
          <span>Recorded Bills</span>
          <strong>{summary.count}</strong>
        </div>
        <div>
          <span>Gross Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.grossAmount)}</strong>
        </div>
        <div>
          <span>Total Discounts</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalDiscounts)}</strong>
        </div>
        <div>
          <span>Total Tax</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalTax)}</strong>
        </div>
        <div>
          <span>Net Payable</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.netPayable)}</strong>
        </div>
      </section>

      <section className="screen-pbr__table-card">
        {loading ? (
          <div className="screen-pbr__state">Running Publisher Bills Register...</div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Publisher Bills Matched"
            description="Adjust State, Branch, Publisher, or Date Range and click Run."
          />
        ) : (
          <div className="screen-pbr__scroll">
            <table className="screen-pbr__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Bill Date</th>
                  <th>Supplier Bill No</th>
                  <th>Ref No</th>
                  <th>Publisher</th>
                  <th>Client</th>
                  <th>Branch</th>
                  <th className="is-num">Gross</th>
                  <th className="is-num">Trade Disc.</th>
                  <th className="is-num">Addl. Disc.</th>
                  <th className="is-num">Box &amp; Post.</th>
                  <th className="is-num">Tax</th>
                  <th className="is-num">Net Amt</th>
                  <th className="is-num">Paid</th>
                  <th className="is-num">Outstanding</th>
                  <th>Status</th>
                  <th className="is-actions">View</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((b, idx) => (
                  <tr key={b.id}>
                    <td>{(currentPage - 1) * pageSize + idx + 1}</td>
                    <td>{formatDateDDMMYYYY(b.billDate)}</td>
                    <td>
                      <strong>{b.supplierBillNumber}</strong>
                    </td>
                    <td>{b.internalReferenceNumber}</td>
                    <td>{b.supplierName}</td>
                    <td>{b.clientName}</td>
                    <td>{b.branchId}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.actualGrossAmount)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.tradeDiscountAmount)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.additionalDiscountAmount)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.boxAndPostage)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.taxAmount)}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(b.netPayable)}</strong>
                    </td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.paidAmount)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(b.outstandingPayable)}</td>
                    <td>
                      <SupplierBillStatusBadge
                        status={b.lifecycleStatus === 'Recorded' ? b.paymentStatus : b.lifecycleStatus}
                        isOverdue={b.isOverdue}
                        overdueDays={b.overdueDays}
                      />
                    </td>
                    <td className="is-actions">
                      <button
                        type="button"
                        className="screen-pbr__ibtn"
                        title="View Bill"
                        onClick={() => navigate(`/billing/publisher-bills/print/${b.id}`)}
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={7}>
                    <strong>Recorded Totals ({summary.count} Active Bills)</strong>
                  </td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(summary.grossAmount)}</strong>
                  </td>
                  <td colSpan={2} className="is-num tabular-nums">
                    <strong>Disc: {formatCurrencyINR(summary.totalDiscounts)}</strong>
                  </td>
                  <td />
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(summary.totalTax)}</strong>
                  </td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(summary.netPayable)}</strong>
                  </td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(summary.paidAmount)}</strong>
                  </td>
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(summary.outstandingPayable)}</strong>
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {!loading && totalItems > 0 ? (
          <div className="screen-pbr__pagination">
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

export default PublisherBillsRegister;
