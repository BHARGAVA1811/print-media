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
  Paperclip,
  Plus,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Pagination,
  SearchableDropdown,
  SupplierBillCancelModal,
  SupplierBillDocument,
  SupplierBillHeader,
  SupplierBillStatusBadge,
} from '../../../../components';
import { publisherBillService } from '../../../../services/publisherBillService';
import { supplierBillAttachmentService } from '../../../../services/supplierBillAttachmentService';
import { supplierBillDocumentService } from '../../../../services/supplierBillDocumentService';
import { accountService } from '../../../../services/accountService';
import { locationService } from '../../../../services/locationService';
import { triggerCsvDownload } from '../../../../services/clientBillReportService';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { usePagination } from '../../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { roundCurrency } from '../../../../utils/clientBillCalculationUtils';
import './PublisherBillsList.css';

export function PublisherBillsList() {
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [supplierBillNoFilter, setSupplierBillNoFilter] = useState('');
  const [internalRefFilter, setInternalRefFilter] = useState('');
  const [roFilter, setRoFilter] = useState('');
  const [billStartDate, setBillStartDate] = useState('');
  const [billEndDate, setBillEndDate] = useState('');
  const [dueStartDate, setDueStartDate] = useState('');
  const [dueEndDate, setDueEndDate] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [sortBy, setSortBy] = useState('billDate');
  const [sortDir, setSortDir] = useState('desc');

  const [suppliers, setSuppliers] = useState([]);
  const [clients, setClients] = useState([]);
  const [states, setStates] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [previewBill, setPreviewBill] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      publisherBillService.list({
        companyId,
        branchId: branchFilter,
        financialYearId,
        supplierId: supplierFilter,
        clientId: clientFilter,
        state: stateFilter,
        supplierBillNumber: supplierBillNoFilter,
        internalReferenceNumber: internalRefFilter,
        roNumber: roFilter,
        billStartDate,
        billEndDate,
        dueStartDate,
        dueEndDate,
        lifecycleStatus: lifecycleFilter,
        paymentStatus: paymentFilter,
      }),
      accountService.getSupplierAccounts({ companyId, mediaType: 'Print Media', includeInactive: true }),
      accountService.getAll({ companyId, accountCategory: 'Client', status: 'all' }),
      locationService.getAll('states'),
    ])
      .then(([list, sups, clis, sts]) => {
        if (!active) return;
        setBills(list);
        setSuppliers(sups);
        setClients(clis);
        setStates(sts);
        setErrorMsg('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to load Publisher Bills.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    supplierFilter,
    clientFilter,
    stateFilter,
    supplierBillNoFilter,
    internalRefFilter,
    roFilter,
    billStartDate,
    billEndDate,
    dueStartDate,
    dueEndDate,
    lifecycleFilter,
    paymentFilter,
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
        String(b.internalReferenceNumber || '').toLowerCase().includes(q) ||
        String(b.supplierBillNumber || '').toLowerCase().includes(q) ||
        String(b.supplierName || '').toLowerCase().includes(q) ||
        String(b.clientName || '').toLowerCase().includes(q) ||
        String(b.roNumbersLabel || '').toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'netPayable' || sortBy === 'outstandingPayable') {
        return (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * mult;
      }
      return String(a[sortBy] || '').localeCompare(String(b[sortBy] || '')) * mult;
    });
  }, [bills, searchQuery, sortBy, sortDir]);

  // Summary totals strictly from Recorded bills (excludes Draft & Cancelled)
  const summary = useMemo(() => {
    const recorded = filteredAndSorted.filter((b) => b.lifecycleStatus === 'Recorded');
    return {
      totalBills: roundCurrency(recorded.reduce((s, b) => s + Number(b.netPayable || 0), 0)),
      totalPaid: roundCurrency(recorded.reduce((s, b) => s + Number(b.paidAmount || 0), 0)),
      totalOutstanding: roundCurrency(recorded.reduce((s, b) => s + Number(b.outstandingPayable || 0), 0)),
      totalOverdue: roundCurrency(
        recorded.filter((b) => b.isOverdue).reduce((s, b) => s + Number(b.outstandingPayable || 0), 0)
      ),
      recordedCount: recorded.length,
    };
  }, [filteredAndSorted]);

  const { currentPage, pageSize, totalItems, pagedItems, setCurrentPage, setPageSize } =
    usePagination(filteredAndSorted, 10);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleCancelConfirm = async (reason) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await publisherBillService.cancel(cancelTarget.id, reason);
      addToast({
        type: 'info',
        title: 'Publisher Bill Cancelled',
        message: `${cancelTarget.internalReferenceNumber} cancelled.`,
      });
      setCancelTarget(null);
      triggerReload();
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
      await publisherBillService.deleteDraft(deleteTarget.id);
      addToast({ type: 'success', title: 'Draft Deleted', message: deleteTarget.internalReferenceNumber });
      setDeleteTarget(null);
      triggerReload();
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenAttachment = async (bill) => {
    if (!bill.attachmentIds?.length) return;
    const atts = await supplierBillAttachmentService.getAttachmentsByIds(bill.attachmentIds);
    if (atts.length === 0) {
      addToast({ type: 'warning', title: 'No Attachment', message: 'Metadata not found.' });
      return;
    }
    try {
      await supplierBillAttachmentService.downloadAttachment(atts[0]);
    } catch (err) {
      addToast({ type: 'error', title: 'Attachment Unavailable', message: err.message });
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Internal Ref',
      'Supplier Bill No',
      'Publisher',
      'Client',
      'Branch',
      'Bill Date',
      'Due Date',
      'RO Entries',
      'Gross Amount',
      'Tax Amount',
      'Net Amount',
      'Paid Amount',
      'Outstanding Payable',
      'Bill Status',
      'Payment Status',
    ];
    const rows = filteredAndSorted.map((b) => [
      b.internalReferenceNumber,
      b.supplierBillNumber,
      b.supplierName,
      b.clientName,
      b.branchId,
      b.billDate,
      b.dueDate,
      b.entryCount,
      b.actualGrossAmount,
      b.taxAmount,
      b.netPayable,
      b.paidAmount,
      b.outstandingPayable,
      b.lifecycleStatus,
      b.isOverdue ? `${b.paymentStatus} (Overdue)` : b.paymentStatus,
    ]);
    triggerCsvDownload(`Publisher_Bills_${companyId}_${financialYearId}.csv`, headers, rows);
  };

  return (
    <div className="screen-pb-list">
      <SupplierBillHeader
        title="Publisher Bills — Print Media"
        subtitle="Record and verify Print Publisher vendor invoices independently from Client Bills."
        mediaType="Print"
        docPage="Doc p.12"
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={triggerReload}>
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
              onClick={() => navigate('/billing/publisher-bills/print/create')}
            >
              Record Publisher Bill
            </Button>
          </>
        }
      />

      <section className="screen-pb-list__cards">
        <div className="screen-pb-list__card">
          <span>Total Publisher Bills ({summary.recordedCount} Recorded)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalBills)}</strong>
          <small>Excludes Draft &amp; Cancelled records</small>
        </div>
        <div className="screen-pb-list__card is-ok">
          <span>Total Amount Paid</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalPaid)}</strong>
          <small>From valid supplier payment allocations</small>
        </div>
        <div className="screen-pb-list__card is-warn">
          <span>Outstanding Payable</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOutstanding)}</strong>
          <small>Active publisher payables owed</small>
        </div>
        <div className="screen-pb-list__card is-danger">
          <span>Overdue Payable</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOverdue)}</strong>
          <small>Recorded payables past Due Date</small>
        </div>
      </section>

      <section className="screen-pb-list__filters">
        <div className="screen-pb-list__filter-top">
          <div className="screen-pb-list__search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search Internal Ref, Supplier Bill No, Publisher, or RO..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <label className="screen-pb-list__fctrl">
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

          <label className="screen-pb-list__fctrl">
            <span>Bill Status</span>
            <select value={lifecycleFilter} onChange={(e) => setLifecycleFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="Recorded">Recorded</option>
              <option value="Draft">Draft</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>

          <label className="screen-pb-list__fctrl">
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
          <div className="screen-pb-list__adv">
            <div className="screen-pb-list__fctrl">
              <SearchableDropdown
                label="Publisher"
                options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
                value={supplierFilter}
                onChange={setSupplierFilter}
                placeholder="All Publishers..."
              />
            </div>
            <div className="screen-pb-list__fctrl">
              <SearchableDropdown
                label="Client"
                options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                value={clientFilter}
                onChange={setClientFilter}
                placeholder="All Clients..."
              />
            </div>
            <label className="screen-pb-list__fctrl">
              <span>State (Publisher State)</span>
              <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
                <option value="">All States</option>
                {states.map((st) => (
                  <option key={st.id} value={st.name}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="screen-pb-list__fctrl">
              <span>Supplier Bill No</span>
              <input
                type="text"
                placeholder="Vendor bill no..."
                value={supplierBillNoFilter}
                onChange={(e) => setSupplierBillNoFilter(e.target.value)}
              />
            </label>
            <label className="screen-pb-list__fctrl">
              <span>Internal Ref No</span>
              <input
                type="text"
                placeholder="PB-26-27-..."
                value={internalRefFilter}
                onChange={(e) => setInternalRefFilter(e.target.value)}
              />
            </label>
            <label className="screen-pb-list__fctrl">
              <span>RO Number</span>
              <input
                type="text"
                placeholder="RO no..."
                value={roFilter}
                onChange={(e) => setRoFilter(e.target.value)}
              />
            </label>
            <label className="screen-pb-list__fctrl">
              <span>Bill Date From</span>
              <input type="date" value={billStartDate} onChange={(e) => setBillStartDate(e.target.value)} />
            </label>
            <label className="screen-pb-list__fctrl">
              <span>Bill Date To</span>
              <input type="date" value={billEndDate} onChange={(e) => setBillEndDate(e.target.value)} />
            </label>
            <label className="screen-pb-list__fctrl">
              <span>Due Date From</span>
              <input type="date" value={dueStartDate} onChange={(e) => setDueStartDate(e.target.value)} />
            </label>
            <label className="screen-pb-list__fctrl">
              <span>Due Date To</span>
              <input type="date" value={dueEndDate} onChange={(e) => setDueEndDate(e.target.value)} />
            </label>
          </div>
        ) : null}
      </section>

      <section className="screen-pb-list__table-card">
        {loading ? (
          <div className="screen-pb-list__state">Loading Publisher Bills...</div>
        ) : errorMsg ? (
          <div className="screen-pb-list__error">
            <p>{errorMsg}</p>
            <Button variant="outline" size="sm" onClick={triggerReload}>
              Retry
            </Button>
          </div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Publisher Bills Found"
            description="Record a new Publisher Bill from Published Print Release Orders."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => navigate('/billing/publisher-bills/print/create')}
              >
                Record Publisher Bill
              </Button>
            }
          />
        ) : (
          <div className="screen-pb-list__scroll">
            <table className="screen-pb-list__table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('internalReferenceNumber')}>
                      Internal Ref <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('supplierBillNumber')}>
                      Supplier Bill No <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('supplierName')}>
                      Publisher <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Client</th>
                  <th>Branch</th>
                  <th>
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('billDate')}>
                      Bill Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('dueDate')}>
                      Due Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">ROs</th>
                  <th className="is-num">Gross Amt</th>
                  <th className="is-num">Tax Amt</th>
                  <th className="is-num">
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('netPayable')}>
                      Net Amount <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">Paid Amt</th>
                  <th className="is-num">
                    <button type="button" className="screen-pb-list__sort" onClick={() => toggleSort('outstandingPayable')}>
                      Outstanding <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Status</th>
                  <th className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((bill) => (
                  <tr key={bill.id}>
                    <td>
                      <button
                        type="button"
                        className="screen-pb-list__link"
                        onClick={() => navigate(`/billing/publisher-bills/print/${bill.id}`)}
                      >
                        {bill.internalReferenceNumber}
                      </button>
                    </td>
                    <td>
                      <strong>{bill.supplierBillNumber}</strong>
                      <div className="screen-pb-list__sub">{bill.roNumbersLabel}</div>
                    </td>
                    <td>
                      <strong>{bill.supplierName}</strong>
                      {bill.supplierState ? (
                        <div className="screen-pb-list__sub">{bill.supplierState}</div>
                      ) : null}
                    </td>
                    <td>{bill.clientName}</td>
                    <td>{bill.branchId}</td>
                    <td>{formatDateDDMMYYYY(bill.billDate)}</td>
                    <td>{formatDateDDMMYYYY(bill.dueDate)}</td>
                    <td className="is-num tabular-nums">{bill.entryCount}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.actualGrossAmount)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.taxAmount)}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(bill.netPayable)}</strong>
                    </td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.paidAmount)}</td>
                    <td className="is-num tabular-nums">
                      <strong>{formatCurrencyINR(bill.outstandingPayable)}</strong>
                    </td>
                    <td>
                      <SupplierBillStatusBadge
                        status={bill.lifecycleStatus === 'Recorded' ? bill.paymentStatus : bill.lifecycleStatus}
                        isOverdue={bill.isOverdue}
                        overdueDays={bill.overdueDays}
                      />
                    </td>
                    <td className="is-actions">
                      <div className="screen-pb-list__row-acts">
                        <button
                          type="button"
                          className="screen-pb-list__ibtn"
                          title="View Bill"
                          onClick={() => navigate(`/billing/publisher-bills/print/${bill.id}`)}
                        >
                          <Eye size={14} />
                        </button>
                        {bill.lifecycleStatus === 'Draft' ? (
                          <button
                            type="button"
                            className="screen-pb-list__ibtn"
                            title="Edit Draft"
                            onClick={() => navigate(`/billing/publisher-bills/print/${bill.id}/edit`)}
                          >
                            <Edit2 size={14} />
                          </button>
                        ) : null}

                        <div className="screen-pb-list__menu-wrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="screen-pb-list__ibtn"
                            title="More Actions"
                            aria-label="More Actions"
                            onClick={() => setOpenMenuId((cur) => (cur === bill.id ? null : bill.id))}
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openMenuId === bill.id ? (
                            <div className="screen-pb-list__menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setPreviewBill(bill);
                                }}
                              >
                                <FileText size={13} /> Preview Bill Record
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setPreviewBill(bill);
                                }}
                              >
                                <Printer size={13} /> Print Bill Record
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  supplierBillDocumentService.downloadSupplierBillPdf(bill, selectedCompany);
                                  addToast({
                                    type: 'success',
                                    title: 'PDF Downloaded',
                                    message: `${bill.internalReferenceNumber}.pdf`,
                                  });
                                }}
                              >
                                <Download size={13} /> Download PDF
                              </button>
                              {bill.attachmentIds?.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    handleOpenAttachment(bill);
                                  }}
                                >
                                  <Paperclip size={13} /> View Supplier Attachment
                                </button>
                              ) : null}
                              {bill.lifecycleStatus === 'Recorded' ? (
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
          <div className="screen-pb-list__pagination">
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

      <SupplierBillDocument
        isOpen={Boolean(previewBill)}
        bill={previewBill}
        company={selectedCompany}
        onClose={() => setPreviewBill(null)}
      />

      <SupplierBillCancelModal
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
        title="Delete Draft Publisher Bill"
        message={`Delete draft "${deleteTarget?.internalReferenceNumber}" permanently? Source Release Order entries stay untouched.`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </div>
  );
}

export default PublisherBillsList;
