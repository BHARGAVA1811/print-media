import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, Printer } from 'lucide-react';
import {
  Button,
  ClientBillReportFilters,
  ClientBillStatusBadge,
  ClientInvoiceDocument,
  EmptyState,
  Pagination,
  SearchableDropdown,
} from '../../../../components';
import { clientBillReportService, triggerCsvDownload } from '../../../../services/clientBillReportService';
import { invoiceDocumentService } from '../../../../services/invoiceDocumentService';
import { accountService } from '../../../../services/accountService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { usePagination } from '../../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './PrintBillsForClient.css';

const DATE_PRESETS = [
  { value: 'this_fy', label: 'All FY Dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'custom', label: 'Custom Date Range' },
];

export function PrintBillsForClient() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [datePreset, setDatePreset] = useState('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [clientId, setClientId] = useState('');
  const [mediaType, setMediaType] = useState('All');
  const [billNumber, setBillNumber] = useState('');
  const [lifecycleStatus, setLifecycleStatus] = useState('Issued');
  const [paymentStatus, setPaymentStatus] = useState('all');

  const [clients, setClients] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ count: 0, totalBilled: 0, totalOutstanding: 0 });
  const [loading, setLoading] = useState(true);
  const [hasRun, setHasRun] = useState(false);
  const [runTick, setRunTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [previewList, setPreviewList] = useState([]);

  useEffect(() => {
    let active = true;
    if (!companyId) return undefined;
    accountService.getAll({ companyId, accountCategory: 'Client', status: 'all' }).then((c) => {
      if (active) setClients(c);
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
      .getBillsForClientReport({
        companyId,
        branchId: branchFilter,
        financialYearId,
        fy: selectedFY,
        datePreset,
        customStart,
        customEnd,
        clientId,
        mediaType,
        billNumber,
        lifecycleStatus,
        paymentStatus,
      })
      .then((res) => {
        if (!active) return;
        setRows(res.rows);
        setSummary(res.summary);
        setSelectedIds([]);
        setHasRun(true);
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
    selectedFY,
    datePreset,
    customStart,
    customEnd,
    clientId,
    mediaType,
    billNumber,
    lifecycleStatus,
    paymentStatus,
    runTick,
    addToast,
  ]);

  const { currentPage, pageSize, totalItems, pagedItems, setCurrentPage, setPageSize } =
    usePagination(rows, 25);

  const selectedBills = useMemo(
    () => rows.filter((r) => selectedIds.includes(r.id)),
    [rows, selectedIds]
  );

  const toggleRow = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAllVisible = () => {
    const issuedVisible = pagedItems.filter((r) => r.lifecycleStatus === 'Issued').map((r) => r.id);
    if (issuedVisible.length > 0 && issuedVisible.every((id) => selectedIds.includes(id))) {
      setSelectedIds((prev) => prev.filter((id) => !issuedVisible.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...issuedVisible])));
    }
  };

  const handleBatchPrint = () => {
    const issuedSelected = selectedBills.filter((b) => b.lifecycleStatus === 'Issued');
    if (issuedSelected.length === 0) {
      addToast({
        type: 'warning',
        title: 'Select Issued Invoices',
        message: 'Select one or more Issued invoices to batch print.',
      });
      return;
    }
    setPreviewList(issuedSelected);
  };

  const handleBatchPdf = () => {
    const issuedSelected = selectedBills.filter((b) => b.lifecycleStatus === 'Issued');
    if (issuedSelected.length === 0) return;
    invoiceDocumentService.downloadBatchInvoicesPdf(issuedSelected, selectedCompany);
    addToast({
      type: 'success',
      title: 'Batch PDF Downloaded',
      message: `${issuedSelected.length} invoice(s) compiled into separate A4 pages.`,
    });
  };

  const handleExportCsv = () => {
    const headers = [
      'Bill Number',
      'Bill Date',
      'Client',
      'Branch',
      'Media Type',
      'Due Date',
      'Total Amount',
      'Outstanding Amount',
      'Bill Status',
      'Payment Status',
    ];
    const csvRows = rows.map((r) => [
      r.billNumber,
      r.billDate,
      r.clientName,
      r.branchId,
      r.mediaType,
      r.dueDate,
      r.grandTotal,
      r.outstandingAmount,
      r.lifecycleStatus,
      r.paymentStatus,
    ]);
    triggerCsvDownload(`Print_Bills_For_Client_${companyId}_${financialYearId}.csv`, headers, csvRows);
  };

  return (
    <div className="screen-pbfc">
      <ClientBillReportFilters
        title="Print Bills For Client"
        subtitle="Filter issued Print & Electronic Client Bills by branch and date range for individual or multi-page batch printing."
        docPage="Doc p.9–10"
        loading={loading}
        hasRows={rows.length > 0}
        onRun={handleRun}
        onReset={() => {
          setBranchOverride('ALL');
          setDatePreset('this_fy');
          setCustomStart('');
          setCustomEnd('');
          setClientId('');
          setMediaType('All');
          setBillNumber('');
          setLifecycleStatus('Issued');
          setPaymentStatus('all');
        }}
        onBack={() => navigate('/billing/client-bills')}
        onExportCsv={handleExportCsv}
        extraActions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Download}
              disabled={selectedBills.filter((b) => b.lifecycleStatus === 'Issued').length === 0}
              onClick={handleBatchPdf}
            >
              Batch PDF ({selectedBills.filter((b) => b.lifecycleStatus === 'Issued').length})
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Printer}
              disabled={selectedBills.filter((b) => b.lifecycleStatus === 'Issued').length === 0}
              onClick={handleBatchPrint}
            >
              Batch Print ({selectedBills.filter((b) => b.lifecycleStatus === 'Issued').length})
            </Button>
          </>
        }
      >
        <label className="screen-pbfc__field">
          <span>
            Branch <em>*</em>
          </span>
          <select value={branchFilter} onChange={(e) => setBranchOverride(e.target.value)}>
            <option value="ALL">All Branches</option>
            {companyBranches.map((b) => (
              <option key={b.id} value={getBranchOperationalKey(b)}>
                {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="screen-pbfc__field">
          <span>
            Date Range (Bill Date) <em>*</em>
          </span>
          <select value={datePreset} onChange={(e) => setDatePreset(e.target.value)}>
            {DATE_PRESETS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        {datePreset === 'custom' ? (
          <>
            <label className="screen-pbfc__field">
              <span>From Date</span>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            </label>
            <label className="screen-pbfc__field">
              <span>To Date</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </label>
          </>
        ) : null}

        <div className="screen-pbfc__field">
          <SearchableDropdown
            label="Client"
            options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={clientId}
            onChange={setClientId}
            placeholder="All Clients..."
          />
        </div>

        <label className="screen-pbfc__field">
          <span>Media Type</span>
          <select value={mediaType} onChange={(e) => setMediaType(e.target.value)}>
            <option value="All">All Media</option>
            <option value="Print">Print Media</option>
            <option value="Electronic">Electronic Media</option>
          </select>
        </label>

        <label className="screen-pbfc__field">
          <span>Bill Number</span>
          <input
            type="text"
            placeholder="e.g. GST/BHM..."
            value={billNumber}
            onChange={(e) => setBillNumber(e.target.value)}
          />
        </label>

        <label className="screen-pbfc__field">
          <span>Bill Status</span>
          <select value={lifecycleStatus} onChange={(e) => setLifecycleStatus(e.target.value)}>
            <option value="Issued">Issued Only</option>
            <option value="all">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>

        <label className="screen-pbfc__field">
          <span>Payment Status</span>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
            <option value="all">All Payments</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Paid">Paid</option>
            <option value="Overdue">Overdue</option>
          </select>
        </label>
      </ClientBillReportFilters>

      <section className="screen-pbfc__summary">
        <div>
          <span>Invoices Matched</span>
          <strong>{summary.count}</strong>
        </div>
        <div>
          <span>Total Billed Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalBilled)}</strong>
        </div>
        <div>
          <span>Total Outstanding</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOutstanding)}</strong>
        </div>
      </section>

      <section className="screen-pbfc__table-card">
        {loading ? (
          <div className="screen-pbfc__state">Running report...</div>
        ) : !hasRun || pagedItems.length === 0 ? (
          <EmptyState
            title="No Client Bills Found"
            description="No invoices match the selected filters. Adjust Branch, Date Range, or Status and click Run."
          />
        ) : (
          <div className="screen-pbfc__scroll">
            <table className="screen-pbfc__table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>
                    <input
                      type="checkbox"
                      aria-label="Select visible issued invoices"
                      checked={
                        pagedItems.some((r) => r.lifecycleStatus === 'Issued') &&
                        pagedItems
                          .filter((r) => r.lifecycleStatus === 'Issued')
                          .every((r) => selectedIds.includes(r.id))
                      }
                      onChange={toggleAllVisible}
                    />
                  </th>
                  <th>Bill Number</th>
                  <th>Bill Date</th>
                  <th>Client</th>
                  <th>Branch</th>
                  <th>Media Type</th>
                  <th>Due Date</th>
                  <th className="is-num">Total Amount</th>
                  <th className="is-num">Outstanding</th>
                  <th>Status</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((bill) => {
                  const isIssued = bill.lifecycleStatus === 'Issued';
                  return (
                    <tr key={bill.id}>
                      <td>
                        <input
                          type="checkbox"
                          disabled={!isIssued}
                          checked={selectedIds.includes(bill.id)}
                          onChange={() => toggleRow(bill.id)}
                        />
                      </td>
                      <td>
                        <strong>{bill.billNumber}</strong>
                      </td>
                      <td>{formatDateDDMMYYYY(bill.billDate)}</td>
                      <td>{bill.clientName}</td>
                      <td>{bill.branchId}</td>
                      <td>{bill.mediaType}</td>
                      <td>{formatDateDDMMYYYY(bill.dueDate)}</td>
                      <td className="is-num tabular-nums">
                        <strong>{formatCurrencyINR(bill.grandTotal)}</strong>
                      </td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(bill.outstandingAmount)}</td>
                      <td>
                        <ClientBillStatusBadge
                          status={isIssued ? bill.paymentStatus : bill.lifecycleStatus}
                          isOverdue={bill.isOverdue}
                          overdueDays={bill.overdueDays}
                        />
                      </td>
                      <td className="is-actions">
                        <div className="screen-pbfc__row-acts">
                          <button
                            type="button"
                            className="screen-pbfc__ibtn"
                            title="Preview Invoice"
                            onClick={() => setPreviewList([bill])}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="screen-pbfc__ibtn"
                            title="Print Invoice"
                            onClick={() => setPreviewList([bill])}
                          >
                            <Printer size={14} />
                          </button>
                          <button
                            type="button"
                            className="screen-pbfc__ibtn"
                            title="Download PDF"
                            onClick={() => {
                              invoiceDocumentService.downloadInvoicePdf(bill, selectedCompany);
                              addToast({
                                type: 'success',
                                title: 'PDF Downloaded',
                                message: `${bill.billNumber}.pdf`,
                              });
                            }}
                          >
                            <Download size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalItems > 0 ? (
          <div className="screen-pbfc__pagination">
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

      <ClientInvoiceDocument
        isOpen={previewList.length > 0}
        bills={previewList}
        company={selectedCompany}
        onClose={() => setPreviewList([])}
      />
    </div>
  );
}

export default PrintBillsForClient;
