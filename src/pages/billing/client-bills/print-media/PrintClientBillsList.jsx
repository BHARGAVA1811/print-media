import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Ban,
  Download,
  Edit2,
  Eye,
  FileText,
  MoreVertical,
  Plus,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  Button,
  ClientBillCancelModal,
  ClientBillHeader,
  ClientBillStatusBadge,
  ClientInvoiceDocument,
  ConfirmDialog,
  EmptyState,
  Pagination,
  SearchableDropdown,
} from '../../../../components';
import { printClientBillService } from '../../../../services/printClientBillService';
import { accountService } from '../../../../services/accountService';
import { clientBillService } from '../../../../services/clientBillService';
import { triggerCsvDownload } from '../../../../services/clientBillReportService';
import { invoiceDocumentService } from '../../../../services/invoiceDocumentService';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { usePagination } from '../../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { roundCurrency } from '../../../../utils/clientBillCalculationUtils';
import './PrintClientBillsList.css';

export function PrintClientBillsList() {
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [billStartDate, setBillStartDate] = useState('');
  const [billEndDate, setBillEndDate] = useState('');
  const [dueStartDate, setDueStartDate] = useState('');
  const [dueEndDate, setDueEndDate] = useState('');
  const [roFilter, setRoFilter] = useState('');
  const [billDoneByFilter, setBillDoneByFilter] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [sortBy, setSortBy] = useState('billDate');
  const [sortDir, setSortDir] = useState('desc');

  const [clients, setClients] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [previewBill, setPreviewBill] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadBills = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      printClientBillService.list({
        companyId,
        branchId: branchFilter,
        financialYearId,
        clientId: clientFilter,
        lifecycleStatus: lifecycleFilter,
        paymentStatus: paymentFilter,
        billStartDate,
        billEndDate,
        dueStartDate,
        dueEndDate,
        roNumber: roFilter,
        billDoneBy: billDoneByFilter,
      }),
      accountService.getAll({ companyId, accountCategory: 'Client', status: 'all' }),
    ])
      .then(([list, clis]) => {
        if (!active) return;
        setBills(list);
        setClients(clis);
        setErrorMsg('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to load Print Client Bills.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    clientFilter,
    lifecycleFilter,
    paymentFilter,
    billStartDate,
    billEndDate,
    dueStartDate,
    dueEndDate,
    roFilter,
    billDoneByFilter,
    reloadTick,
  ]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bills.filter((b) => {
      if (!q) return true;
      return (
        String(b.billNumber || '').toLowerCase().includes(q) ||
        String(b.clientName || '').toLowerCase().includes(q) ||
        String(b.roNumbersLabel || '').toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'grandTotal' || sortBy === 'outstandingAmount') {
        return (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * mult;
      }
      return String(a[sortBy] || '').localeCompare(String(b[sortBy] || '')) * mult;
    });
  }, [bills, searchQuery, sortBy, sortDir]);

  // Financial KPIs strictly derived from active Issued invoices (excludes Draft & Cancelled)
  const summary = useMemo(() => {
    const issued = filteredAndSorted.filter((b) => b.lifecycleStatus === 'Issued');
    return {
      totalBilled: roundCurrency(issued.reduce((s, b) => s + Number(b.grandTotal || 0), 0)),
      totalCollected: roundCurrency(issued.reduce((s, b) => s + Number(b.receivedAmount || 0), 0)),
      totalOutstanding: roundCurrency(issued.reduce((s, b) => s + Number(b.outstandingAmount || 0), 0)),
      totalOverdue: roundCurrency(
        issued.filter((b) => b.isOverdue).reduce((s, b) => s + Number(b.outstandingAmount || 0), 0)
      ),
      issuedCount: issued.length,
    };
  }, [filteredAndSorted]);

  const {
    currentPage,
    pageSize,
    totalItems,
    pagedItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(filteredAndSorted, 10);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleCancelConfirm = async (reason) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await clientBillService.cancelClientBill(cancelTarget.id, reason);
      addToast({
        type: 'info',
        title: 'Client Bill Cancelled',
        message: `${cancelTarget.billNumber} cancelled and unallocated RO entries released.`,
      });
      setCancelTarget(null);
      loadBills();
    } catch (err) {
      addToast({ type: 'error', title: 'Cancellation Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await printClientBillService.deleteDraft(deleteTarget.id);
      addToast({
        type: 'success',
        title: 'Draft Deleted',
        message: `${deleteTarget.billNumber} removed.`,
      });
      setDeleteTarget(null);
      loadBills();
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Bill Number',
      'Bill Date',
      'Client',
      'Branch',
      'RO Entries',
      'Due Date',
      'Taxable Value',
      'Tax Amount',
      'Total Amount',
      'Received Amount',
      'Outstanding Amount',
      'Bill Status',
      'Payment Status',
    ];
    const rows = filteredAndSorted.map((b) => [
      b.billNumber,
      b.billDate,
      b.clientName,
      b.branchId,
      b.entryCount,
      b.dueDate,
      b.taxableValue,
      b.taxAmount,
      b.grandTotal,
      b.receivedAmount,
      b.outstandingAmount,
      b.lifecycleStatus,
      b.isOverdue ? `${b.paymentStatus} (Overdue)` : b.paymentStatus,
    ]);
    triggerCsvDownload(`Print_Client_Bills_${companyId}_${financialYearId}.csv`, headers, rows);
    addToast({ type: 'success', title: 'CSV Exported', message: `${rows.length} record(s) downloaded.` });
  };

  return (
    <div className="screen-print-cb-list">
      <ClientBillHeader
        title="Client Bills — Print Media"
        subtitle="Manage Print Media GST client invoices, receipts status, and A4 PDF billing documents."
        mediaType="Print"
        docPage="Doc p.9"
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadBills}>
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              disabled={filteredAndSorted.length === 0}
              onClick={handleExportCsv}
            >
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => navigate('/billing/client-bills/print/create')}
            >
              Create Client Bill
            </Button>
          </>
        }
      />

      {/* Financial Summary Cards (Active Issued Scope Only) */}
      <section className="screen-print-cb-list__cards">
        <div className="screen-print-cb-list__card">
          <span>Total Billed Amount ({summary.issuedCount} Issued)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalBilled)}</strong>
          <small>Excludes Draft &amp; Cancelled invoices</small>
        </div>
        <div className="screen-print-cb-list__card is-ok">
          <span>Total Collected Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalCollected)}</strong>
          <small>From valid cash/bank receipt allocations</small>
        </div>
        <div className="screen-print-cb-list__card is-warn">
          <span>Total Outstanding Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOutstanding)}</strong>
          <small>Active Issued client receivables</small>
        </div>
        <div className="screen-print-cb-list__card is-danger">
          <span>Total Overdue Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOverdue)}</strong>
          <small>Issued with positive due past Due Date</small>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="screen-print-cb-list__filters">
        <div className="screen-print-cb-list__filter-top">
          <div className="screen-print-cb-list__search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search Bill Number, Client, or RO Number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <label className="screen-print-cb-list__fctrl">
            <span>Branch</span>
            <select value={branchFilter} onChange={(e) => setBranchOverride(e.target.value)}>
              <option value="ALL">All Branches</option>
              {MOCK_BRANCHES.map((b) => (
                <option key={b.code} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-print-cb-list__fctrl">
            <span>Bill Status</span>
            <select value={lifecycleFilter} onChange={(e) => setLifecycleFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="Issued">Issued</option>
              <option value="Draft">Draft</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>

          <label className="screen-print-cb-list__fctrl">
            <span>Payment Status</span>
            <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
              <option value="all">All Payments</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
            </select>
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={SlidersHorizontal}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? 'Hide Filters' : 'More Filters'}
          </Button>
        </div>

        {showAdvanced ? (
          <div className="screen-print-cb-list__adv">
            <div className="screen-print-cb-list__fctrl">
              <SearchableDropdown
                label="Client"
                options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                value={clientFilter}
                onChange={setClientFilter}
                placeholder="All Clients..."
              />
            </div>
            <label className="screen-print-cb-list__fctrl">
              <span>Bill Date From</span>
              <input type="date" value={billStartDate} onChange={(e) => setBillStartDate(e.target.value)} />
            </label>
            <label className="screen-print-cb-list__fctrl">
              <span>Bill Date To</span>
              <input type="date" value={billEndDate} onChange={(e) => setBillEndDate(e.target.value)} />
            </label>
            <label className="screen-print-cb-list__fctrl">
              <span>Due Date From</span>
              <input type="date" value={dueStartDate} onChange={(e) => setDueStartDate(e.target.value)} />
            </label>
            <label className="screen-print-cb-list__fctrl">
              <span>Due Date To</span>
              <input type="date" value={dueEndDate} onChange={(e) => setDueEndDate(e.target.value)} />
            </label>
            <label className="screen-print-cb-list__fctrl">
              <span>RO Number</span>
              <input
                type="text"
                placeholder="Filter by RO..."
                value={roFilter}
                onChange={(e) => setRoFilter(e.target.value)}
              />
            </label>
            <label className="screen-print-cb-list__fctrl">
              <span>Bill Done By</span>
              <input
                type="text"
                placeholder="Prepared by..."
                value={billDoneByFilter}
                onChange={(e) => setBillDoneByFilter(e.target.value)}
              />
            </label>
          </div>
        ) : null}
      </section>

      {/* Table Section */}
      <section className="screen-print-cb-list__table-card">
        {loading ? (
          <div className="screen-print-cb-list__state">Loading Print Client Bills...</div>
        ) : errorMsg ? (
          <div className="screen-print-cb-list__error">
            <p>{errorMsg}</p>
            <Button variant="outline" size="sm" onClick={loadBills}>
              Retry
            </Button>
          </div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Print Client Bills Found"
            description="Adjust search/filters or create a new Print Client Bill from Published Release Orders."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => navigate('/billing/client-bills/print/create')}
              >
                Create Print Client Bill
              </Button>
            }
          />
        ) : (
          <div className="screen-print-cb-list__scroll">
            <table className="screen-print-cb-list__table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="screen-print-cb-list__sort" onClick={() => toggleSort('billNumber')}>
                      Bill Number <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-print-cb-list__sort" onClick={() => toggleSort('billDate')}>
                      Bill Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-print-cb-list__sort" onClick={() => toggleSort('clientName')}>
                      Client <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Branch</th>
                  <th className="is-num">RO Entries</th>
                  <th>
                    <button type="button" className="screen-print-cb-list__sort" onClick={() => toggleSort('dueDate')}>
                      Due Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">Taxable Value</th>
                  <th className="is-num">Tax Amount</th>
                  <th className="is-num">
                    <button type="button" className="screen-print-cb-list__sort" onClick={() => toggleSort('grandTotal')}>
                      Total Amount <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">Received</th>
                  <th className="is-num">
                    <button type="button" className="screen-print-cb-list__sort" onClick={() => toggleSort('outstandingAmount')}>
                      Outstanding <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Payment / Status</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((bill) => (
                  <tr key={bill.id}>
                    <td>
                      <button
                        type="button"
                        className="screen-print-cb-list__link"
                        onClick={() => navigate(`/billing/client-bills/print/${bill.id}`)}
                      >
                        {bill.billNumber}
                      </button>
                      <div className="screen-print-cb-list__sub">{bill.roNumbersLabel}</div>
                    </td>
                    <td>{formatDateDDMMYYYY(bill.billDate)}</td>
                    <td>
                      <strong>{bill.clientName}</strong>
                      {bill.clientGstinSnapshot ? (
                        <div className="screen-print-cb-list__sub">{bill.clientGstinSnapshot}</div>
                      ) : null}
                    </td>
                    <td>{bill.branchId}</td>
                    <td className="is-num tabular-nums">{bill.entryCount}</td>
                    <td>{formatDateDDMMYYYY(bill.dueDate)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.taxableValue)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.taxAmount)}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(bill.grandTotal)}</strong>
                    </td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.receivedAmount)}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(bill.outstandingAmount)}</strong>
                    </td>
                    <td>
                      <ClientBillStatusBadge
                        status={bill.lifecycleStatus === 'Issued' ? bill.paymentStatus : bill.lifecycleStatus}
                        isOverdue={bill.isOverdue}
                        overdueDays={bill.overdueDays}
                      />
                    </td>
                    <td className="is-actions">
                      <div className="screen-print-cb-list__row-acts">
                        <button
                          type="button"
                          className="screen-print-cb-list__ibtn"
                          title="View Bill"
                          onClick={() => navigate(`/billing/client-bills/print/${bill.id}`)}
                        >
                          <Eye size={14} />
                        </button>
                        {bill.lifecycleStatus === 'Draft' ? (
                          <button
                            type="button"
                            className="screen-print-cb-list__ibtn"
                            title="Edit Draft"
                            onClick={() => navigate(`/billing/client-bills/print/${bill.id}/edit`)}
                          >
                            <Edit2 size={14} />
                          </button>
                        ) : null}

                        <div
                          className="screen-print-cb-list__menu-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="screen-print-cb-list__ibtn"
                            title="More Actions"
                            aria-label="More Actions"
                            onClick={() => setOpenMenuId((cur) => (cur === bill.id ? null : bill.id))}
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openMenuId === bill.id ? (
                            <div className="screen-print-cb-list__menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setPreviewBill(bill);
                                }}
                              >
                                <FileText size={13} /> Preview Invoice
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setPreviewBill(bill);
                                }}
                              >
                                <Printer size={13} /> Print Invoice
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  invoiceDocumentService.downloadInvoicePdf(bill, selectedCompany);
                                  addToast({
                                    type: 'success',
                                    title: 'PDF Downloaded',
                                    message: `${bill.billNumber}.pdf`,
                                  });
                                }}
                              >
                                <Download size={13} /> Download PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/billing/recovery/clients/${bill.clientId}`);
                                }}
                              >
                                <Eye size={13} /> View Client Outstanding
                              </button>
                              {bill.lifecycleStatus === 'Issued' && bill.outstandingAmount > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    navigate(`/billing/recovery/clients/${bill.clientId}?tab=followups`);
                                  }}
                                >
                                  <FileText size={13} /> Add Follow-up
                                </button>
                              ) : null}
                              {bill.lifecycleStatus === 'Issued' ? (
                                <button
                                  type="button"
                                  className="is-danger"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setCancelTarget(bill);
                                  }}
                                >
                                  <Ban size={13} /> Cancel Bill
                                </button>
                              ) : null}
                              {bill.lifecycleStatus === 'Draft' ? (
                                <button
                                  type="button"
                                  className="is-danger"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(bill);
                                  }}
                                >
                                  <Trash2 size={13} /> Delete Draft
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalItems > 0 ? (
          <div className="screen-print-cb-list__pagination">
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
        isOpen={Boolean(previewBill)}
        bill={previewBill}
        company={selectedCompany}
        onClose={() => setPreviewBill(null)}
      />

      <ClientBillCancelModal
        isOpen={Boolean(cancelTarget)}
        bill={cancelTarget}
        loading={busy}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelConfirm}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Draft Client Bill"
        message={`Permanently delete Draft invoice "${deleteTarget?.billNumber}"? Source Release Order entries remain untouched.`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </div>
  );
}

export default PrintClientBillsList;
