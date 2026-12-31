import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Printer,
  Receipt,
  RotateCw,
  Wallet,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  EmptyState,
  Modal,
  Pagination,
  RecoveryFilters,
  RecoveryStatusBadge,
  RecoverySummaryCards,
  SearchableDropdown,
} from '../../../components';
import { recoveryGatewayService } from '../../../services/recoveryGatewayService';
import { getBranchOperationalKey } from '../../../models/branchModel';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { usePagination } from '../../../hooks/usePagination';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import './CollectionHistory.css';

export function CollectionHistory() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectedCompany, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';

  const [branchOverride, setBranchOverride] = useState(null);
  const branchId = branchOverride ?? (activeBranch || 'ALL');
  const [clientId, setClientId] = useState(searchParams.get('clientId') || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [status, setStatus] = useState('all');

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalCollections: 0,
    receiptCount: 0,
    allocatedAmount: 0,
    unallocatedAmount: 0,
    reversedAmount: 0,
  });
  const [clients, setClients] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const requestKey = `${companyId}|${branchId}|${clientId}|${dateFrom}|${dateTo}|${receiptNumber}|${invoiceNumber}|${paymentMethod}|${status}|${reloadTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      recoveryGatewayService.getCollectionHistory({
        companyId,
        branchId,
        clientId,
        dateFrom,
        dateTo,
        receiptNumber,
        invoiceNumber,
        paymentMethod,
        status,
      }),
      recoveryGatewayService.getReferenceLookups(companyId),
    ])
      .then(([res, ref]) => {
        if (!active) return;
        setRows(res.rows || []);
        setSummary(res.summary || {});
        setClients(ref.clients || []);
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [
    companyId,
    branchId,
    clientId,
    dateFrom,
    dateTo,
    receiptNumber,
    invoiceNumber,
    paymentMethod,
    status,
    requestKey,
  ]);

  const {
    currentPage,
    pageSize,
    totalItems,
    pagedItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(rows, 25);

  const handleReset = () => {
    setBranchOverride(null);
    setClientId('');
    setDateFrom('');
    setDateTo('');
    setReceiptNumber('');
    setInvoiceNumber('');
    setPaymentMethod('all');
    setStatus('all');
    setReloadTick((t) => t + 1);
  };

  const cards = [
    {
      id: 'col',
      label: 'Total Collections',
      value: summary.totalCollections || 0,
      isCurrency: true,
      icon: Wallet,
      tone: 'success',
      caption: 'Valid non-reversed receipt vouchers',
    },
    {
      id: 'cnt',
      label: 'Number of Receipts',
      value: summary.receiptCount || 0,
      icon: Receipt,
      tone: 'info',
      caption: 'Matching receipt vouchers',
    },
    {
      id: 'alloc',
      label: 'Allocated Amount',
      value: summary.allocatedAmount || 0,
      isCurrency: true,
      icon: CheckCircle2,
      tone: 'success',
      caption: 'Applied against Client Bills',
    },
    {
      id: 'unalloc',
      label: 'Unallocated Amount',
      value: summary.unallocatedAmount || 0,
      isCurrency: true,
      icon: Receipt,
      tone: 'warning',
      caption: 'On-account / unapplied client advances',
    },
    {
      id: 'rev',
      label: 'Reversed Amount',
      value: summary.reversedAmount || 0,
      isCurrency: true,
      icon: Ban,
      tone: (summary.reversedAmount || 0) > 0 ? 'danger' : 'neutral',
      caption: 'Reversed receipt transactions',
    },
  ];

  return (
    <div className="screen-rec-history">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Collection History' },
        ]}
      />

      <header className="screen-rec-history__header">
        <div>
          <h1>Collection History</h1>
        </div>

        <div className="screen-rec-history__acts no-print">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            loading={loading}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Refresh
          </Button>
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print Report
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileSpreadsheet}
            onClick={async () => {
              try {
                await recoveryGatewayService.exportCollectionHistory(rows, {
                  companyId,
                  branchId,
                  clientId,
                  dateFrom,
                  dateTo,
                  receiptNumber,
                  invoiceNumber,
                  paymentMethod,
                  status,
                });
                addToast({
                  type: 'success',
                  title: 'CSV Exported',
                  message: `Exported ${rows.length} collection record(s).`,
                });
              } catch (err) {
                addToast({ type: 'error', title: 'Export Failed', message: err.message });
              }
            }}
          >
            Export CSV
          </Button>
        </div>
      </header>

      <RecoverySummaryCards cards={cards} columns={5} />

      <div className="no-print">
        <RecoveryFilters
          onReset={handleReset}
          primaryControls={
            <>
              <label className="ui-rec-filters__ctrl">
                <span>Branch</span>
                <select value={branchId} onChange={(e) => setBranchOverride(e.target.value)}>
                  <option value="ALL">All Authorized Branches</option>
                  {companyBranches.map((b) => (
                    <option key={b.id} value={getBranchOperationalKey(b)}>
                      {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <div className="ui-rec-filters__ctrl">
                <SearchableDropdown
                  label="Client"
                  options={clients.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                  value={clientId}
                  onChange={setClientId}
                  placeholder="All Clients..."
                />
              </div>

              <label className="ui-rec-filters__ctrl">
                <span>Receipt Number</span>
                <input
                  type="text"
                  placeholder="BHM/CR/..."
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Transaction Status</span>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="all">All Statuses</option>
                  <option value="Posted">Posted</option>
                  <option value="Reversed">Reversed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </label>
            </>
          }
          advancedControls={
            <>
              <label className="ui-rec-filters__ctrl">
                <span>Receipt Date From</span>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Receipt Date To</span>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Linked Invoice Number</span>
                <input
                  type="text"
                  placeholder="GST/BHM..."
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                />
              </label>

              <label className="ui-rec-filters__ctrl">
                <span>Payment Method</span>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="all">All Methods</option>
                  <option value="Cash / Cheque">Cash / Cheque</option>
                  <option value="Bank / Cash">Bank / Cash</option>
                </select>
              </label>
            </>
          }
        />
      </div>

      <section className="screen-rec-history__card">
        {loading ? (
          <div className="screen-rec-history__state">Loading client receipt transactions...</div>
        ) : pagedItems.length === 0 ? (
          <div className="screen-rec-history__empty">
            <EmptyState
              icon={Wallet}
              title="No Client Receipt Vouchers in Scope"
              description="Actual client collections and receipt voucher allocations created in the Accounts module will appear here automatically."
            />
          </div>
        ) : (
          <>
            <div className="screen-rec-history__table-wrap">
              <table className="screen-rec-history__table">
                <thead>
                  <tr>
                    <th>Receipt Number</th>
                    <th>Receipt Date</th>
                    <th>Client Name</th>
                    <th>Branch</th>
                    <th>Payment Method</th>
                    <th>Ref / Linked Invoices</th>
                    <th className="is-num">Receipt Amt</th>
                    <th className="is-num">Allocated Amt</th>
                    <th className="is-num">Unallocated Amt</th>
                    <th>Status</th>
                    <th className="is-actions no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <button
                          type="button"
                          className="screen-rec-history__link is-mono"
                          onClick={() => setSelectedReceipt(r)}
                        >
                          {r.receiptNumber}
                        </button>
                      </td>
                      <td>{formatDateDDMMYYYY(r.receiptDate)}</td>
                      <td>
                        <button
                          type="button"
                          className="screen-rec-history__link"
                          onClick={() => navigate(`/billing/recovery/clients/${r.clientId}`)}
                        >
                          {r.clientName}
                        </button>
                        <div className="screen-rec-history__sub">{r.clientCode}</div>
                      </td>
                      <td>{r.branchId}</td>
                      <td>{r.paymentMethod}</td>
                      <td>
                        <div>{r.invoiceNumbersLabel}</div>
                        {r.transactionReference && r.transactionReference !== '—' ? (
                          <div className="screen-rec-history__sub">Ref: {r.transactionReference}</div>
                        ) : null}
                      </td>
                      <td className="is-num tabular-nums">
                        <strong>{formatCurrencyINR(r.receiptAmount)}</strong>
                      </td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(r.allocatedAmount)}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(r.unallocatedAmount)}</td>
                      <td>
                        <RecoveryStatusBadge status={r.status} />
                      </td>
                      <td className="is-actions no-print">
                        <div className="screen-rec-history__row-acts">
                          <button
                            type="button"
                            className="screen-rec-history__ibtn"
                            title="View Receipt & Allocations"
                            onClick={() => setSelectedReceipt(r)}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="screen-rec-history__ibtn"
                            title="Open Receipt Document (A4 / A5 Print & PDF)"
                            onClick={() => navigate(`/documents/recovery-receipt/${r.id}`)}
                          >
                            <Printer size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="screen-rec-history__pager no-print">
              <Pagination
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          </>
        )}
      </section>

      <Modal
        isOpen={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        title={`Receipt & Invoice Allocations — ${selectedReceipt?.receiptNumber || ''}`}
        size="md"
      >
        {selectedReceipt ? (
          <div className="screen-rec-history__modal">
            <div className="screen-rec-history__modal-meta">
              <div>
                <span>Client</span>
                <strong>{selectedReceipt.clientName}</strong>
              </div>
              <div>
                <span>Receipt Date</span>
                <strong>{formatDateDDMMYYYY(selectedReceipt.receiptDate)}</strong>
              </div>
              <div>
                <span>Receipt Amount</span>
                <strong className="tabular-nums">
                  {formatCurrencyINR(selectedReceipt.receiptAmount)}
                </strong>
              </div>
              <div>
                <span>Unallocated Balance</span>
                <strong className="tabular-nums">
                  {formatCurrencyINR(selectedReceipt.unallocatedAmount)}
                </strong>
              </div>
            </div>

            {selectedReceipt.allocations?.length === 0 ? (
              <p className="screen-rec-history__muted">
                This receipt is currently an unallocated advance / on-account receipt.
              </p>
            ) : (
              <table className="screen-rec-history__table">
                <thead>
                  <tr>
                    <th>Invoice Number</th>
                    <th>Invoice Date</th>
                    <th>Allocation Date</th>
                    <th className="is-num">Applied Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedReceipt.allocations.map((a) => (
                    <tr key={a.id}>
                      <td className="is-mono">{a.billNumber}</td>
                      <td>{formatDateDDMMYYYY(a.billDate)}</td>
                      <td>{formatDateDDMMYYYY(a.allocationDate)}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <Button
                size="sm"
                variant="primary"
                icon={Printer}
                onClick={() => navigate(`/documents/recovery-receipt/${selectedReceipt.id}`)}
              >
                Open Canonical Receipt Document (A4 / A5)
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default CollectionHistory;
