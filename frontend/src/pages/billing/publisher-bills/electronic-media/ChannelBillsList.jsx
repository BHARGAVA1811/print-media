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
import { channelBillGatewayService } from '../../../../services/channelBillGatewayService';
import { billingMasterService } from '../../../../services/billingMasterService';
import { supplierBillAttachmentService } from '../../../../services/supplierBillAttachmentService';
import { supplierBillDocumentService } from '../../../../services/supplierBillDocumentService';
import { locationService } from '../../../../services/locationService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './ChannelBillsList.css';

export function ChannelBillsList() {
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchFilter = branchOverride ?? (activeBranch || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [billNumberFilter, setBillNumberFilter] = useState('');
  const [refFilter, setRefFilter] = useState('');
  const [billStartDate, setBillStartDate] = useState('');
  const [billEndDate, setBillEndDate] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [sortBy, setSortBy] = useState('billDate');
  const [sortDir, setSortDir] = useState('desc');

  const [suppliers, setSuppliers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [clients, setClients] = useState([]);
  const [states, setStates] = useState([]);
  const [pagedItems, setPagedItems] = useState([]);
  const [allFiltered, setAllFiltered] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [summary, setSummary] = useState({
    totalBills: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    totalOverdue: 0,
    recordedCount: 0,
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

  const triggerReload = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      billingMasterService.getPublishers({
        companyId,
        mediaType: 'Electronic Media',
        includeInactive: true,
      }),
      billingMasterService.getPublications({ companyId, mediaType: 'Electronic Media' }),
      billingMasterService.getClients({ companyId, status: 'all' }),
      locationService.getStates(),
    ])
      .then(([sups, chns, clis, sts]) => {
        if (!active) return;
        setSuppliers(Array.isArray(sups) ? sups : []);
        setChannels(Array.isArray(chns) ? chns : []);
        setClients(Array.isArray(clis) ? clis : []);
        setStates(Array.isArray(sts) ? sts : []);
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
    channelBillGatewayService
      .listPaged({
        companyId,
        branchId: branchFilter,
        financialYearId,
        search: searchQuery,
        supplierId: supplierFilter,
        channelId: channelFilter,
        clientId: clientFilter,
        state: stateFilter,
        supplierBillNumber: billNumberFilter,
        internalReferenceNumber: refFilter,
        billStartDate,
        billEndDate,
        lifecycleStatus: lifecycleFilter,
        paymentStatus: paymentFilter,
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
            totalBills: 0,
            totalPaid: 0,
            totalOutstanding: 0,
            totalOverdue: 0,
            recordedCount: 0,
          }
        );
        setErrorMsg('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to load Channel Bills.');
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
    supplierFilter,
    channelFilter,
    clientFilter,
    stateFilter,
    billNumberFilter,
    refFilter,
    billStartDate,
    billEndDate,
    lifecycleFilter,
    paymentFilter,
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
    if (sortBy === col) setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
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
      await channelBillGatewayService.cancel(cancelTarget.id, reason);
      addToast({ type: 'info', title: 'Channel Bill Cancelled', message: cancelTarget.internalReferenceNumber });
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
      await channelBillGatewayService.deleteDraft(deleteTarget.id);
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
    try {
      const atts = await supplierBillAttachmentService.getAttachmentsByIds(bill.attachmentIds);
      if (!atts?.length) {
        addToast({ type: 'warning', title: 'No Attachment', message: 'Metadata not found.' });
        return;
      }
      await supplierBillAttachmentService.downloadAttachment(atts[0]);
    } catch (err) {
      addToast({ type: 'error', title: 'Attachment Unavailable', message: err.message });
    }
  };

  const handleExportCsv = async () => {
    try {
      const count = await channelBillGatewayService.exportCsv(
        {
          companyId,
          branchId: branchFilter,
          financialYearId,
          search: searchQuery,
          supplierId: supplierFilter,
          channelId: channelFilter,
          clientId: clientFilter,
          state: stateFilter,
          supplierBillNumber: billNumberFilter,
          internalReferenceNumber: refFilter,
          billStartDate,
          billEndDate,
          lifecycleStatus: lifecycleFilter,
          paymentStatus: paymentFilter,
        },
        filteredAndSorted
      );
      addToast({
        type: 'success',
        title: 'CSV Exported',
        message: count >= 0 ? `${count} record(s) downloaded.` : 'Channel bills CSV downloaded.',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  };

  return (
    <div className="screen-cb-list">
      <SupplierBillHeader
        title="Channel Bills — Electronic Media"
        mediaType="Electronic"
        docPage="Doc p.13–14"
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={triggerReload}>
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
              onClick={() => navigate('/billing/publisher-bills/channel/create')}
            >
              Record Channel Bill
            </Button>
          </>
        }
      />

      <section className="screen-cb-list__cards">
        <div className="screen-cb-list__card">
          <span>Total Channel Bills ({summary.recordedCount} Recorded)</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalBills)}</strong>
          <small>Excludes Draft &amp; Cancelled records</small>
        </div>
        <div className="screen-cb-list__card is-ok">
          <span>Amount Paid</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalPaid)}</strong>
          <small>Valid supplier payment allocations</small>
        </div>
        <div className="screen-cb-list__card is-warn">
          <span>Outstanding Payable</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOutstanding)}</strong>
          <small>Active Media Company payables</small>
        </div>
        <div className="screen-cb-list__card is-danger">
          <span>Overdue Payable</span>
          <strong className="tabular-nums">{formatCurrencyINR(summary.totalOverdue)}</strong>
          <small>Recorded payables past Due Date</small>
        </div>
      </section>

      <section className="screen-cb-list__filters">
        <div className="screen-cb-list__filter-top">
          <div className="screen-cb-list__search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search Reference, Supplier Bill No, Media Company..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <label className="screen-cb-list__fctrl">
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

          <label className="screen-cb-list__fctrl">
            <span>Bill Status</span>
            <select
              value={lifecycleFilter}
              onChange={(e) => {
                setLifecycleFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="Recorded">Recorded</option>
              <option value="Draft">Draft</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>

          <label className="screen-cb-list__fctrl">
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
          <div className="screen-cb-list__adv">
            <div className="screen-cb-list__fctrl">
              <SearchableDropdown
                label="Media Company"
                options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
                value={supplierFilter}
                onChange={(val) => {
                  setSupplierFilter(val);
                  setCurrentPage(1);
                }}
                placeholder="All Media Companies..."
              />
            </div>
            <label className="screen-cb-list__fctrl">
              <span>Channel</span>
              <select
                value={channelFilter}
                onChange={(e) => {
                  setChannelFilter(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="">All Channels</option>
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="screen-cb-list__fctrl">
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
            <label className="screen-cb-list__fctrl">
              <span>State</span>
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
            <label className="screen-cb-list__fctrl">
              <span>Bill Number</span>
              <input
                type="text"
                placeholder="Vendor bill no..."
                value={billNumberFilter}
                onChange={(e) => {
                  setBillNumberFilter(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-cb-list__fctrl">
              <span>Reference Number</span>
              <input
                type="text"
                placeholder="CHB-26-27-..."
                value={refFilter}
                onChange={(e) => {
                  setRefFilter(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="screen-cb-list__fctrl">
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
            <label className="screen-cb-list__fctrl">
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
          </div>
        ) : null}
      </section>

      <section className="screen-cb-list__table-card">
        {loading ? (
          <div className="screen-cb-list__state">Loading Channel Bills...</div>
        ) : errorMsg ? (
          <div className="screen-cb-list__error">
            <p>{errorMsg}</p>
            <Button variant="outline" size="sm" onClick={triggerReload}>
              Retry
            </Button>
          </div>
        ) : pagedItems.length === 0 ? (
          <EmptyState
            title="No Channel Bills Found"
            description="Record a new Channel Bill from Telecast Electronic Release Orders."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => navigate('/billing/publisher-bills/channel/create')}
              >
                Record Channel Bill
              </Button>
            }
          />
        ) : (
          <div className="screen-cb-list__scroll">
            <table className="screen-cb-list__table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="screen-cb-list__sort" onClick={() => toggleSort('internalReferenceNumber')}>
                      Ref No <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-cb-list__sort" onClick={() => toggleSort('supplierBillNumber')}>
                      Supplier Bill No <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="screen-cb-list__sort" onClick={() => toggleSort('supplierName')}>
                      Media Company <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Client</th>
                  <th>Branch</th>
                  <th>
                    <button type="button" className="screen-cb-list__sort" onClick={() => toggleSort('billDate')}>
                      Bill Date <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Due Date</th>
                  <th className="is-num">Telecasts</th>
                  <th className="is-num">Gross Amt</th>
                  <th className="is-num">Discount</th>
                  <th className="is-num">Tax Amt</th>
                  <th className="is-num">
                    <button type="button" className="screen-cb-list__sort" onClick={() => toggleSort('netPayable')}>
                      Net Amount <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="is-num">Paid</th>
                  <th className="is-num">
                    <button type="button" className="screen-cb-list__sort" onClick={() => toggleSort('outstandingPayable')}>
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
                        className="screen-cb-list__link"
                        onClick={() => navigate(`/billing/publisher-bills/channel/${bill.id}`)}
                      >
                        {bill.internalReferenceNumber}
                      </button>
                    </td>
                    <td>
                      <strong>{bill.supplierBillNumber}</strong>
                      <div className="screen-cb-list__sub">{bill.roNumbersLabel}</div>
                    </td>
                    <td>
                      <strong>{bill.supplierName}</strong>
                      {bill.supplierState ? (
                        <div className="screen-cb-list__sub">{bill.supplierState}</div>
                      ) : null}
                    </td>
                    <td>{bill.clientName}</td>
                    <td>{bill.branchId}</td>
                    <td>{formatDateDDMMYYYY(bill.billDate)}</td>
                    <td>{formatDateDDMMYYYY(bill.dueDate)}</td>
                    <td className="is-num tabular-nums">{bill.entryCount}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.actualGrossAmount)}</td>
                    <td className="is-num tabular-nums">{formatCurrencyINR(bill.discountAmount)}</td>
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
                      <div className="screen-cb-list__row-acts">
                        <button
                          type="button"
                          className="screen-cb-list__ibtn"
                          title="View Bill"
                          onClick={() => navigate(`/billing/publisher-bills/channel/${bill.id}`)}
                        >
                          <Eye size={14} />
                        </button>
                        {bill.lifecycleStatus === 'Draft' ? (
                          <button
                            type="button"
                            className="screen-cb-list__ibtn"
                            title="Edit Draft"
                            onClick={() => navigate(`/billing/publisher-bills/channel/${bill.id}/edit`)}
                          >
                            <Edit2 size={14} />
                          </button>
                        ) : null}

                        <div className="screen-cb-list__menu-wrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="screen-cb-list__ibtn"
                            title="More Actions"
                            aria-label="More Actions"
                            onClick={() => setOpenMenuId((cur) => (cur === bill.id ? null : bill.id))}
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openMenuId === bill.id ? (
                            <div className="screen-cb-list__menu">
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
          <div className="screen-cb-list__pagination">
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
        title="Delete Draft Channel Bill"
        message={`Delete draft "${deleteTarget?.internalReferenceNumber}" permanently?`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </div>
  );
}

export default ChannelBillsList;
