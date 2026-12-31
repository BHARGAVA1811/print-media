import { useCallback, useEffect, useState } from 'react';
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
import { electronicClientBillGatewayService } from '../../../../services/electronicClientBillGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { invoiceDocumentService } from '../../../../services/invoiceDocumentService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ElectronicClientBillsList.css';

export function ElectronicClientBillsList() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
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
  const [pagedItems, setPagedItems] = useState([]);
  const [allFiltered, setAllFiltered] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [summary, setSummary] = useState({
    totalBilled: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    totalOverdue: 0,
    issuedCount: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(10);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [previewBill, setPreviewBill] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const setPageSize = (sz) => {
    setPageSizeState(sz);
    setCurrentPage(1);
  };

  const loadBills = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    billingMasterService
      .getClients({ companyId, status: 'all' })
      .then((clis) => {
        if (active) setClients(Array.isArray(clis) ? clis : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    setLoading(true);
    electronicClientBillGatewayService
      .listPaged({
        companyId,
        branchId: branchFilter,
        financialYearId,
        search: searchQuery,
        clientId: clientFilter,
        lifecycleStatus: lifecycleFilter,
        paymentStatus: paymentFilter,
        billStartDate,
        billEndDate,
        dueStartDate,
        dueEndDate,
        roNumber: roFilter,
        billDoneBy: billDoneByFilter,
        sortBy,
        sortDir,
        page: currentPage,
        pageSize,
      })
      .then((res) => {
        if (!active) return;
        setPagedItems(res.items || []);
        setAllFiltered(res.allFiltered || res.items || []);
        setTotalItems(Number(res.totalCount ?? 0));
        setSummary(
          res.summary || {
            totalBilled: 0,
            totalCollected: 0,
            totalOutstanding: 0,
            totalOverdue: 0,
            issuedCount: 0,
          }
        );
        setErrorMsg('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to load Electronic Client Bills.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchFilter,
    financialYearId,
    searchQuery,
    clientFilter,
    lifecycleFilter,
    paymentFilter,
    billStartDate,
    billEndDate,
    dueStartDate,
    dueEndDate,
    roFilter,
    billDoneByFilter,
    sortBy,
    sortDir,
    currentPage,
    pageSize,
    reloadTick,
  ]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const filteredAndSorted = allFiltered;

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
    setCurrentPage(1);
  };

  const handleCancelConfirm = async (reason) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await electronicClientBillGatewayService.cancel(cancelTarget.id, reason);
      addToast({ type: 'info', title: 'Invoice Cancelled', message: cancelTarget.billNumber });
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
      await electronicClientBillGatewayService.deleteDraft(deleteTarget.id);
      addToast({ type: 'success', title: 'Draft Deleted', message: deleteTarget.billNumber });
      setDeleteTarget(null);
      loadBills();
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const count = await electronicClientBillGatewayService.exportCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          search: searchQuery,
          clientId: clientFilter,
          lifecycleStatus: lifecycleFilter,
          paymentStatus: paymentFilter,
          billStartDate,
          billEndDate,
          dueStartDate,
          dueEndDate,
          roNumber: roFilter,
          billDoneBy: billDoneByFilter,
        },
        filteredAndSorted
      );
      addToast({
        type: 'success',
        title: 'CSV Exported',
        message: count >= 0 ? `${count} record(s) downloaded.` : 'Electronic client bills CSV downloaded.',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  };

  return (
    <div className="screen-elec-cb-list">
      <ClientBillHeader
        title="Client Bills — Electronic Media"
        mediaType="Electronic"
        docPage="Doc p.10"
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadBills}>
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              disabled={totalItems === 0}
              onClick={handleExportCsv}
            >
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => navigate('/billing/client-bills/electronic/create')}
            >
              Create Client Bill
            </Button>
          </>
        }
      />

      <section className="screen-elec-cb-list__cards">
        <div className="screen-elec-cb-list__card">
          <span>Total Billed Amount ({summary.issuedCount} Issued)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalBilled)}</strong>
          <small>Excludes Draft &amp; Cancelled invoices</small>
        </div>
        <div className="screen-elec-cb-list__card is-ok">
          <span>Total Collected Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalCollected)}</strong>
          <small>From valid cash/bank receipt allocations</small>
        </div>
        <div className="screen-elec-cb-list__card is-warn">
          <span>Total Outstanding Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOutstanding)}</strong>
          <small>Active Issued Electronic receivables</small>
        </div>
        <div className="screen-elec-cb-list__card is-danger">
          <span>Total Overdue Amount</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOverdue)}</strong>
          <small>Issued with positive due past Due Date</small>
        </div>
      </section>

      <section className="screen-elec-cb-list__filters">
        <div className="screen-elec-cb-list__filter-top">
          <div className="screen-elec-cb-list__search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search Bill Number, Client, or RO Number..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <label className="screen-elec-cb-list__fctrl">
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

          <label className="screen-elec-cb-list__fctrl">
            <span>Bill Status</span>
            <select
              value={lifecycleFilter}
              onChange={(e) => {
                setLifecycleFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="Issued">Issued</option>
              <option value="Draft">Draft</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>

          <label className="screen-elec-cb-list__fctrl">
            <span>Payment Status</span>
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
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
          <div className="screen-elec-cb-list__adv">
            <div className="screen-elec-cb-list__fctrl">
              <SearchableDropdown
                label="Client"
                options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                value={clientFilter}
                onChange={(val) => {
                  setClientFilter(val);
                  setCurrentPage(1);
                }}
                placeholder="All Clients..."
              />
            </div>
            <label className="screen-elec-cb-list__fctrl">
              <span>Bill Date From</span>
              <input
                type="date"
                value={billStartDate}
                onChange={(e) => {
                  setBillStartDate(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-elec-cb-list__fctrl">
              <span>Bill Date To</span>
              <input
                type="date"
                value={billEndDate}
                onChange={(e) => {
                  setBillEndDate(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-elec-cb-list__fctrl">
              <span>Due Date From</span>
              <input
                type="date"
                value={dueStartDate}
                onChange={(e) => {
                  setDueStartDate(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-elec-cb-list__fctrl">
              <span>Due Date To</span>
              <input
                type="date"
                value={dueEndDate}
                onChange={(e) => {
                  setDueEndDate(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-elec-cb-list__fctrl">
              <span>RO Number</span>
              <input
                type="text"
                placeholder="Filter by RO..."
                value={roFilter}
                onChange={(e) => {
                  setRoFilter(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-elec-cb-list__fctrl">
              <span>Bill Done By</span>
              <input
                type="text"
                placeholder="Prepared by..."
                value={billDoneByFilter}
                onChange={(e) => {
                  setBillDoneByFilter(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
          </div>
        ) : null}
      </section>

      <section className="screen-elec-cb-list__table-card">
        {loading ? (
          <div className="screen-elec-cb-list__state">Loading Electronic Client Bills...</div>
        ) : errorMsg ? (
          <div className="screen-elec-cb-list__error">
            <p>{errorMsg}</p>
            <Button variant="outline" size="sm" onClick={loadBills}>
              Retry
            </Button>
          </div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Electronic Client Bills Found"
            description="Adjust search/filters or create a new Electronic Client Bill from Telecast Release Orders."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => navigate('/billing/client-bills/electronic/create')}
              >
                Create Electronic Client Bill
              </Button>
            }
          />
        ) : (
          <div className="screen-elec-cb-list__scroll">
            <table className="screen-elec-cb-list__table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="screen-elec-cb-list__sort" onClick={() => toggleSort('billNumber')}>
                      Bill Number <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-elec-cb-list__sort" onClick={() => toggleSort('billDate')}>
                      Bill Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-elec-cb-list__sort" onClick={() => toggleSort('clientName')}>
                      Client <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Branch</th>
                  <th className="is-num">Telecast Entries</th>
                  <th>
                    <button type="button" className="screen-elec-cb-list__sort" onClick={() => toggleSort('dueDate')}>
                      Due Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">Taxable Value</th>
                  <th className="is-num">Tax Amount</th>
                  <th className="is-num">
                    <button type="button" className="screen-elec-cb-list__sort" onClick={() => toggleSort('grandTotal')}>
                      Total Amount <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">Received</th>
                  <th className="is-num">
                    <button type="button" className="screen-elec-cb-list__sort" onClick={() => toggleSort('outstandingAmount')}>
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
                        className="screen-elec-cb-list__link"
                        onClick={() => navigate(`/billing/client-bills/electronic/${bill.id}`)}
                      >
                        {bill.billNumber}
                      </button>
                      <div className="screen-elec-cb-list__sub">{bill.roNumbersLabel}</div>
                    </td>
                    <td>{formatDateDDMMYYYY(bill.billDate)}</td>
                    <td>
                      <strong>{bill.clientName}</strong>
                      {bill.clientGstinSnapshot ? (
                        <div className="screen-elec-cb-list__sub">{bill.clientGstinSnapshot}</div>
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
                      <div className="screen-elec-cb-list__row-acts">
                        <button
                          type="button"
                          className="screen-elec-cb-list__ibtn"
                          title="View Bill"
                          onClick={() => navigate(`/billing/client-bills/electronic/${bill.id}`)}
                        >
                          <Eye size={14} />
                        </button>
                        {bill.lifecycleStatus === 'Draft' ? (
                          <button
                            type="button"
                            className="screen-elec-cb-list__ibtn"
                            title="Edit Draft"
                            onClick={() => navigate(`/billing/client-bills/electronic/${bill.id}/edit`)}
                          >
                            <Edit2 size={14} />
                          </button>
                        ) : null}

                        <div
                          className="screen-elec-cb-list__menu-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="screen-elec-cb-list__ibtn"
                            title="More Actions"
                            aria-label="More Actions"
                            onClick={() => setOpenMenuId((cur) => (cur === bill.id ? null : bill.id))}
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openMenuId === bill.id ? (
                            <div className="screen-elec-cb-list__menu">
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
          <div className="screen-elec-cb-list__pagination">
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
        title="Delete Draft Electronic Client Bill"
        message={`Permanently delete Draft invoice "${deleteTarget?.billNumber}"? Source Release Order entries remain untouched.`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </div>
  );
}

export default ElectronicClientBillsList;
