import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Download,
  IndianRupee,
  Mail,
  MessageSquarePlus,
  Printer,
  Receipt,
  Wallet,
} from 'lucide-react';
import {
  AgeingDistributionChart,
  Breadcrumbs,
  Button,
  ClientInvoiceDocument,
  ClientOutstandingSummary,
  CollectionFollowUpForm,
  EmptyState,
  Modal,
  OutstandingInvoicesTable,
  OutstandingStatementDocument,
  PaymentReminderModal,
  RecoveryStatusBadge,
  RecoverySummaryCards,
  StatusBadge,
} from '../../../components';
import { clientOutstandingService } from '../../../services/clientOutstandingService';
import { recoveryService } from '../../../services/recoveryService';
import {
  buildCanonicalStatementModel,
  downloadOutstandingStatementPdf,
} from '../../../services/recoveryDocumentService';
import { invoiceDocumentService } from '../../../services/invoiceDocumentService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { getLocalTodayISO } from '../../../utils/recoveryCalculationUtils';
import './ClientOutstandingDetails.css';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'outstanding', label: 'Outstanding Invoices' },
  { key: 'all', label: 'All Invoices' },
  { key: 'payments', label: 'Payment History' },
  { key: 'ageing', label: 'Ageing Analysis' },
  { key: 'followups', label: 'Collection Follow-ups' },
];

export function ClientOutstandingDetails() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const branchId = activeBranch || 'ALL';

  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');
  const [asOnDate, setAsOnDate] = useState(() => getLocalTodayISO());
  const [details, setDetails] = useState(null);
  const [clientsLookup, setClientsLookup] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [statementPreviewOpen, setStatementPreviewOpen] = useState(false);
  const [invoicePreviewBill, setInvoicePreviewBill] = useState(null);
  const [allocModalInv, setAllocModalInv] = useState(null);
  const [followUpModal, setFollowUpModal] = useState({ open: false, invoiceIds: [] });
  const [reminderOpen, setReminderOpen] = useState(false);

  const requestKey = `${companyId}|${clientId}|${branchId}|${financialYearId}|${asOnDate}|${reloadTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId || !clientId) return undefined;
    let active = true;
    Promise.all([
      clientOutstandingService.getClientOutstandingDetails({
        companyId,
        clientId,
        branchId,
        financialYearId,
        asOnDate,
      }),
      recoveryService.getReferenceLookups(companyId),
    ])
      .then(([res, ref]) => {
        if (!active) return;
        setDetails(res);
        setClientsLookup(ref.clients || []);
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [companyId, clientId, branchId, financialYearId, asOnDate, requestKey]);

  const summary = useMemo(() => details?.summary || {}, [details]);
  const client = useMemo(() => details?.client || {}, [details]);

  const statementModel = useMemo(
    () =>
      buildCanonicalStatementModel({
        company: selectedCompany,
        branchId,
        asOnDate,
        client,
        reportMode: 'invoice',
        invoiceRows: details?.outstandingInvoices || [],
        summary: {
          totalBilled: summary.totalBilled || 0,
          totalReceived: summary.totalReceived || 0,
          totalCreditAdjustments: summary.totalCreditAdjustments || 0,
          totalOutstanding: summary.outstandingAmount || 0,
          totalOverdue: summary.overdueAmount || 0,
          totalUnappliedAdvance: summary.unappliedAdvance || 0,
        },
        ageingSummary: details?.ageingDistribution,
        populationLabel: `Open Outstanding Invoices for ${client.name || clientId}`,
      }),
    [selectedCompany, branchId, asOnDate, client, clientId, details, summary]
  );

  if (loading && !details) {
    return (
      <div className="screen-rec-cdetails__state">Loading client receivable profile...</div>
    );
  }

  if (!details) {
    return (
      <div className="screen-rec-cdetails__state">
        <p>Client account was not found in the active company.</p>
        <Button variant="outline" onClick={() => navigate('/billing/recovery/clients')}>
          Back to Client Outstanding List
        </Button>
      </div>
    );
  }

  const navigateToInvoice = (inv) => {
    const seg = inv.mediaType === 'Electronic' ? 'electronic' : 'print';
    navigate(`/billing/client-bills/${seg}/${inv.id}`);
  };

  const kpiCards = [
    {
      id: 'billed',
      label: 'Total Billed',
      value: summary.totalBilled || 0,
      isCurrency: true,
      icon: Receipt,
      tone: 'info',
      caption: `${summary.totalInvoices || 0} active invoice(s)`,
    },
    {
      id: 'received',
      label: 'Total Received',
      value: summary.totalReceived || 0,
      isCurrency: true,
      icon: Wallet,
      tone: 'success',
      caption: summary.lastPaymentDate ? `Last payment ${formatDateDDMMYYYY(summary.lastPaymentDate)}` : 'No receipt allocations yet',
    },
    {
      id: 'outstanding',
      label: 'Outstanding Amount',
      value: summary.outstandingAmount || 0,
      isCurrency: true,
      icon: IndianRupee,
      tone: (summary.outstandingAmount || 0) > 0 ? 'warning' : 'success',
      caption: `${summary.outstandingInvoiceCount || 0} unpaid invoice(s)`,
    },
    {
      id: 'overdue',
      label: 'Overdue Amount',
      value: summary.overdueAmount || 0,
      isCurrency: true,
      icon: AlertTriangle,
      tone: (summary.overdueAmount || 0) > 0 ? 'danger' : 'success',
      caption: 'Past invoice Due Date',
    },
    {
      id: 'advance',
      label: 'Unapplied Advance',
      value: summary.unappliedAdvance || 0,
      isCurrency: true,
      icon: CalendarClock,
      tone: 'neutral',
      caption: 'Separate unallocated receipts',
    },
  ];

  return (
    <div className="screen-rec-cdetails">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Billing' },
          { label: 'Recovery', to: '/billing/recovery' },
          { label: 'Client Outstanding', to: '/billing/recovery/clients' },
          { label: client.name || clientId },
        ]}
      />

      <header className="screen-rec-cdetails__header">
        <div>
          <div className="screen-rec-cdetails__title-row">
            <h1>{client.name}</h1>
            <StatusBadge status={client.status || 'Active'} />
          </div>
          <p className="screen-rec-cdetails__meta">
            Code: <strong className="is-mono">{client.code || clientId}</strong> · Branch:{' '}
            <strong>{summary.branchId || branchId}</strong> · As On{' '}
            <strong>{formatDateDDMMYYYY(asOnDate)}</strong>
          </p>
        </div>

        <div className="screen-rec-cdetails__acts">
          <label className="screen-rec-cdetails__date">
            <span>As On</span>
            <input
              type="date"
              value={asOnDate}
              onChange={(e) => setAsOnDate(e.target.value || getLocalTodayISO())}
            />
          </label>
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/billing/recovery/clients')}
          >
            Back to List
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Mail}
            onClick={() => setReminderOpen(true)}
          >
            Prepare Reminder
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Printer}
            onClick={() => setStatementPreviewOpen(true)}
          >
            Print Statement
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            onClick={() => {
              downloadOutstandingStatementPdf(
                statementModel,
                `statement-${client.code || clientId}-${asOnDate}.pdf`
              );
              addToast({
                type: 'success',
                title: 'Statement PDF Downloaded',
                message: client.name,
              });
            }}
          >
            Download Statement
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={MessageSquarePlus}
            onClick={() => setFollowUpModal({ open: true, invoiceIds: [] })}
          >
            Add Follow-up
          </Button>
        </div>
      </header>

      <RecoverySummaryCards cards={kpiCards} columns={5} />

      <div className="screen-rec-cdetails__tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            className={activeTab === t.key ? 'is-active' : ''}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
            {t.key === 'outstanding' ? ` (${details.outstandingInvoices.length})` : ''}
            {t.key === 'all' ? ` (${details.allInvoices.length})` : ''}
            {t.key === 'payments' ? ` (${details.receipts.length})` : ''}
            {t.key === 'followups' ? ` (${details.followUps.length})` : ''}
          </button>
        ))}
      </div>

      {activeTab === 'overview' ? (
        <div className="screen-rec-cdetails__stack">
          <ClientOutstandingSummary
            client={client}
            ledgerOpeningBalances={details.ledgerOpeningBalances}
          />
          <div className="screen-rec-cdetails__two-col">
            <AgeingDistributionChart
              title="Client Ageing Analysis"
              ageing={details.ageingDistribution}
              loading={loading}
            />
            <div className="screen-rec-cdetails__card">
              <div className="screen-rec-cdetails__card-head">
                <h3>Recent Collection Follow-ups</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('followups')}
                >
                  View All
                </Button>
              </div>
              {details.followUps.length === 0 ? (
                <EmptyState
                  icon={CalendarClock}
                  title="No Follow-ups Scheduled"
                  description="Log a call, meeting, or reminder to track client payment commitments."
                />
              ) : (
                <ul className="screen-rec-cdetails__fu-mini">
                  {details.followUps.slice(0, 4).map((fu) => (
                    <li key={fu.id}>
                      <div>
                        <button
                          type="button"
                          className="screen-rec-cdetails__link"
                          onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                        >
                          {fu.id} · {formatDateDDMMYYYY(fu.followUpDate)}
                        </button>
                        <p>{fu.discussionNotes || 'No notes recorded.'}</p>
                      </div>
                      <RecoveryStatusBadge status={fu.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === 'outstanding' ? (
        <OutstandingInvoicesTable
          invoices={details.outstandingInvoices}
          emptyTitle="No Outstanding Invoices"
          emptyDescription="All active invoices for this client are settled as of the reporting date."
          onViewInvoice={navigateToInvoice}
          onPrintInvoice={(inv) => setInvoicePreviewBill(inv)}
          onDownloadInvoice={(inv) => {
            invoiceDocumentService.downloadInvoicePdf(inv, selectedCompany);
            addToast({ type: 'success', title: 'PDF Downloaded', message: `${inv.billNumber}.pdf` });
          }}
          onViewAllocations={(inv) => setAllocModalInv(inv)}
          onAddFollowUp={(inv) => setFollowUpModal({ open: true, invoiceIds: [inv.id] })}
        />
      ) : null}

      {activeTab === 'all' ? (
        <OutstandingInvoicesTable
          invoices={details.allInvoices}
          emptyTitle="No Invoices Found"
          emptyDescription="No issued Client Bills found for this client."
          onViewInvoice={navigateToInvoice}
          onPrintInvoice={(inv) => setInvoicePreviewBill(inv)}
          onDownloadInvoice={(inv) => {
            invoiceDocumentService.downloadInvoicePdf(inv, selectedCompany);
            addToast({ type: 'success', title: 'PDF Downloaded', message: `${inv.billNumber}.pdf` });
          }}
          onViewAllocations={(inv) => setAllocModalInv(inv)}
          onAddFollowUp={(inv) => setFollowUpModal({ open: true, invoiceIds: [inv.id] })}
        />
      ) : null}

      {activeTab === 'payments' ? (
        <section className="screen-rec-cdetails__card">
          <div className="screen-rec-cdetails__card-head">
            <h3>Payment &amp; Receipt Allocations</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/billing/recovery/collection-history?clientId=${clientId}`)}
            >
              Open Full Collection History
            </Button>
          </div>
          {details.receipts.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No Client Receipts Found"
              description="Official receipt vouchers posted via Accounts will appear here automatically."
            />
          ) : (
            <div className="screen-rec-cdetails__table-wrap">
              <table className="screen-rec-cdetails__table">
                <thead>
                  <tr>
                    <th>Receipt Voucher</th>
                    <th>Receipt Date</th>
                    <th>Branch</th>
                    <th>Payment Method</th>
                    <th className="is-num">Receipt Amount</th>
                    <th className="is-num">Allocated</th>
                    <th className="is-num">Unallocated</th>
                    <th>Applied Invoices</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {details.receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="is-mono">{r.voucherNo || r.id}</td>
                      <td>{formatDateDDMMYYYY(r.receiptDate)}</td>
                      <td>{r.branchId}</td>
                      <td>{r.paymentMethod}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(r.amount)}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(r.allocatedAmount)}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(r.unallocatedAmount)}</td>
                      <td>
                        {r.allocations.map((a) => `${a.billNumber} (${formatCurrencyINR(a.amount)})`).join(', ') ||
                          'Unallocated Advance'}
                      </td>
                      <td>
                        <RecoveryStatusBadge status={r.status || 'Posted'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === 'ageing' ? (
        <div className="screen-rec-cdetails__stack">
          <AgeingDistributionChart
            title="Client Receivable Ageing Breakdown"
            ageing={details.ageingDistribution}
            loading={loading}
          />
          <OutstandingInvoicesTable
            invoices={details.outstandingInvoices}
            onViewInvoice={navigateToInvoice}
            onPrintInvoice={(inv) => setInvoicePreviewBill(inv)}
            onDownloadInvoice={(inv) => invoiceDocumentService.downloadInvoicePdf(inv, selectedCompany)}
            onViewAllocations={(inv) => setAllocModalInv(inv)}
            onAddFollowUp={(inv) => setFollowUpModal({ open: true, invoiceIds: [inv.id] })}
          />
        </div>
      ) : null}

      {activeTab === 'followups' ? (
        <section className="screen-rec-cdetails__card">
          <div className="screen-rec-cdetails__card-head">
            <h3>Collection Follow-up History</h3>
            <Button
              variant="primary"
              size="sm"
              icon={MessageSquarePlus}
              onClick={() => setFollowUpModal({ open: true, invoiceIds: [] })}
            >
              Add Follow-up
            </Button>
          </div>
          {details.followUps.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No Collection Follow-ups"
              description="Schedule a collection call or payment commitment follow-up for this client."
            />
          ) : (
            <div className="screen-rec-cdetails__table-wrap">
              <table className="screen-rec-cdetails__table">
                <thead>
                  <tr>
                    <th>Follow-up ID</th>
                    <th>Date &amp; Time</th>
                    <th>Method</th>
                    <th>Assigned To</th>
                    <th>Priority</th>
                    <th className="is-num">Promised Amt</th>
                    <th>Promised Date</th>
                    <th>Status</th>
                    <th className="is-actions">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {details.followUps.map((fu) => (
                    <tr key={fu.id}>
                      <td>
                        <button
                          type="button"
                          className="screen-rec-cdetails__link is-mono"
                          onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                        >
                          {fu.id}
                        </button>
                      </td>
                      <td>
                        {formatDateDDMMYYYY(fu.followUpDate)} {fu.followUpTime || ''}
                      </td>
                      <td>{fu.followUpMethod}</td>
                      <td>{fu.assignedUserName || fu.assignedUserId}</td>
                      <td>
                        <RecoveryStatusBadge status={fu.priority} />
                      </td>
                      <td className="is-num tabular-nums">
                        {fu.promisedPaymentAmount > 0 ? formatCurrencyINR(fu.promisedPaymentAmount) : '—'}
                      </td>
                      <td>{fu.promisedPaymentDate ? formatDateDDMMYYYY(fu.promisedPaymentDate) : '—'}</td>
                      <td>
                        <RecoveryStatusBadge
                          status={fu.status}
                          isOverdue={fu.displayState?.isOverdue}
                        />
                      </td>
                      <td className="is-actions">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/billing/recovery/follow-ups/${fu.id}`)}
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Statement Print Modal */}
      <Modal
        isOpen={statementPreviewOpen}
        onClose={() => setStatementPreviewOpen(false)}
        title={`Client Statement — ${client.name}`}
        size="xl"
      >
        <div className="screen-rec-cdetails__print-bar no-print">
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Print Statement
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Download}
            onClick={() => downloadOutstandingStatementPdf(statementModel)}
          >
            Download PDF
          </Button>
        </div>
        <OutstandingStatementDocument model={statementModel} />
      </Modal>

      {/* Reuse Existing Phase 7 Client Invoice Document Modal */}
      <ClientInvoiceDocument
        isOpen={Boolean(invoicePreviewBill)}
        bill={invoicePreviewBill}
        company={selectedCompany}
        onClose={() => setInvoicePreviewBill(null)}
      />

      {/* Receipt Allocations Modal */}
      <Modal
        isOpen={Boolean(allocModalInv)}
        onClose={() => setAllocModalInv(null)}
        title={`Receipt Allocations — ${allocModalInv?.billNumber || ''}`}
        size="md"
      >
        {allocModalInv ? (
          <div className="screen-rec-cdetails__allocs">
            <p>
              Invoice Net Total: <strong className="tabular-nums">{formatCurrencyINR(allocModalInv.invoiceAmount)}</strong>{' '}
              · Outstanding Balance:{' '}
              <strong className="tabular-nums">{formatCurrencyINR(allocModalInv.outstandingAmount)}</strong>
            </p>
            {(allocModalInv.allocations || []).length === 0 ? (
              <p className="screen-rec-cdetails__muted">
                No posted receipt allocations linked to this invoice up to {formatDateDDMMYYYY(asOnDate)}.
              </p>
            ) : (
              <table className="screen-rec-cdetails__table">
                <thead>
                  <tr>
                    <th>Receipt Voucher</th>
                    <th>Allocation Date</th>
                    <th>Method</th>
                    <th className="is-num">Allocated Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {allocModalInv.allocations.map((a) => (
                    <tr key={a.id}>
                      <td className="is-mono">{a.voucherNo}</td>
                      <td>{formatDateDDMMYYYY(a.effectiveDate)}</td>
                      <td>{a.paymentMethod}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : null}
      </Modal>

      <CollectionFollowUpForm
        isOpen={followUpModal.open}
        onClose={() => setFollowUpModal({ open: false, invoiceIds: [] })}
        companyId={companyId}
        defaultBranchId={summary.branchId === 'Multiple' ? branchId : summary.branchId || branchId}
        initialClientId={clientId}
        initialInvoiceIds={followUpModal.invoiceIds}
        clients={clientsLookup}
        onSaved={() => {
          addToast({ type: 'success', title: 'Follow-up Saved', message: 'Recorded cleanly.' });
          setReloadTick((t) => t + 1);
        }}
      />

      <PaymentReminderModal
        isOpen={reminderOpen}
        onClose={() => setReminderOpen(false)}
        companyId={companyId}
        company={selectedCompany}
        clientId={clientId}
        invoiceIds={details.outstandingInvoices.map((i) => i.id)}
        asOnDate={asOnDate}
      />
    </div>
  );
}

export default ClientOutstandingDetails;
