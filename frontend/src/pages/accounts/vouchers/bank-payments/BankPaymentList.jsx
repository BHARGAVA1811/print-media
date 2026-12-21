import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, Eye, Plus, RotateCcw, Search, XCircle } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  ConfirmDialog,
  DataTable,
  DatePicker,
  InputField,
  Modal,
  Pagination,
  SearchableDropdown,
} from '../../../../components';
import { VoucherStatusBadge } from '../../../../components/accounts';
import { bankPaymentService } from '../../../../services/bankPaymentService';
import { voucherService } from '../../../../services/voucherService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { BANK_PAYMENT_MODES, VOUCHER_STATUSES } from '../../../../utils/accountingCalculationUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import './BankPaymentList.css';

const PAGE_SIZE = 10;

export function BankPaymentList() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [status, setStatus] = useState('all');
  const [paymentMode, setPaymentMode] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [confirmPost, setConfirmPost] = useState(null);
  const [reverseModal, setReverseModal] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    bankPaymentService
      .getList({ companyId, branchId, financialYearId, status, paymentMode, fromDate, toDate, search })
      .then((res) => {
        if (active) setRows(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, financialYearId, status, paymentMode, fromDate, toDate, search, refreshTick]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, page]);

  const handlePostConfirm = async () => {
    if (!confirmPost) return;
    try {
      const posted = await voucherService.postVoucher(confirmPost.id);
      addToast({ title: 'Bank Payment Posted', message: `${posted.voucherNumber} posted cleanly.`, type: 'success' });
      setConfirmPost(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Error', message: err.message, type: 'error' });
    }
  };

  const handleCancelDraft = async (row) => {
    try {
      await voucherService.cancelVoucherDraft(row.id, 'Cancelled from Bank Payments register');
      addToast({ title: 'Draft Cancelled', message: `${row.voucherNumber} cancelled.`, type: 'success' });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Error', message: err.message, type: 'error' });
    }
  };

  const handleReverseSubmit = async (e) => {
    e.preventDefault();
    if (!reverseModal) return;
    try {
      const rev = await voucherService.reverseVoucher(reverseModal.id, { reason: reverseReason });
      addToast({ title: 'Bank Payment Reversed', message: `Reversal ${rev.voucherNumber} posted.`, type: 'success' });
      setReverseModal(null);
      setReverseReason('');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Error', message: err.message, type: 'error' });
    }
  };

  const columns = [
    {
      key: 'voucherNumber',
      header: 'Voucher No',
      render: (_, row) => (
        <button type="button" className="ui-acc-link-btn" onClick={() => navigate(`/accounts/vouchers/${row.id}`)}>
          {row.voucherNumber}
        </button>
      ),
    },
    { key: 'transactionDate', header: 'Date', render: (_, row) => formatDateDDMMYYYY(row.transactionDate) },
    { key: 'branchId', header: 'Branch' },
    { key: 'primaryAccountName', header: 'Bank Account' },
    { key: 'partyName', header: 'Supplier / Payee Account' },
    { key: 'paymentMode', header: 'Mode' },
    { key: 'referenceNumber', header: 'Cheque / UTR No' },
    {
      key: 'grandTotal',
      header: 'Amount',
      align: 'right',
      render: (_, row) => <strong>{formatCurrencyINR(row.grandTotal)}</strong>,
    },
    { key: 'status', header: 'Status', render: (_, row) => <VoucherStatusBadge status={row.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="screen-acc-bp-list__actions">
          <Button size="sm" variant="ghost" icon={Eye} onClick={() => navigate(`/accounts/vouchers/${row.id}`)}>
            View
          </Button>
          {row.status === 'Draft' && (
            <>
              <Button size="sm" variant="outline" onClick={() => navigate(`/accounts/vouchers/bank-payments/${row.id}/edit`)}>
                Edit
              </Button>
              <Button size="sm" icon={CheckCircle2} onClick={() => setConfirmPost(row)}>
                Post
              </Button>
              <Button size="sm" variant="ghost" icon={XCircle} onClick={() => handleCancelDraft(row)}>
                Cancel
              </Button>
            </>
          )}
          {row.status === 'Posted' && !row.reversedByVoucherId && !row.isReversal && (
            <Button size="sm" variant="outline" icon={RotateCcw} onClick={() => setReverseModal(row)}>
              Reverse
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="screen-acc-bp-list">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers', to: '/accounts/vouchers' },
          { label: 'Bank Payments' },
        ]}
      />

      <div className="screen-acc-bp-list__header">
        <div>
          <h1>Bank Payments Register</h1>
        </div>
        <div className="screen-acc-bp-list__head-actions">
          <Button
            variant="outline"
            icon={Download}
            onClick={() => voucherService.exportVouchersCsv(rows, 'bank_payments.csv')}
          >
            Export CSV
          </Button>
          <Button icon={Plus} onClick={() => navigate('/accounts/vouchers/bank-payments/create')}>
            New Bank Payment
          </Button>
        </div>
      </div>

      <div className="screen-acc-bp-list__filters">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...companyBranches.map((b) => ({
              value: getBranchOperationalKey(b),
              label:
                b.status === 'Inactive' ? `${b.name} (${b.code}) [Inactive]` : `${b.name} (${b.code})`,
            })),
          ]}
          value={branchId}
          onChange={(v) => {
            setBranchId(v || 'ALL');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Status"
          clearable={false}
          options={[{ value: 'all', label: 'All Statuses' }, ...VOUCHER_STATUSES.map((s) => ({ value: s, label: s }))]}
          value={status}
          onChange={(v) => {
            setStatus(v || 'all');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Payment Mode"
          clearable={false}
          options={[{ value: 'all', label: 'All Modes' }, ...BANK_PAYMENT_MODES.map((m) => ({ value: m, label: m }))]}
          value={paymentMode}
          onChange={(v) => {
            setPaymentMode(v || 'all');
            setPage(1);
          }}
        />
        <DatePicker label="From Date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <DatePicker label="To Date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        <InputField
          label="Search"
          icon={Search}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Voucher / Cheque / UTR / Supplier..."
        />
      </div>

      <DataTable
        columns={columns}
        data={pagedRows}
        rowKey="id"
        emptyMessage="No bank payment vouchers match the selected filters."
      />

      <Pagination page={page} totalItems={rows.length} pageSize={PAGE_SIZE} onPageChange={setPage} />

      <ConfirmDialog
        isOpen={Boolean(confirmPost)}
        onClose={() => setConfirmPost(null)}
        onConfirm={handlePostConfirm}
        title="Post Bank Payment?"
        message={`Post ${confirmPost?.voucherNumber} (${formatCurrencyINR(confirmPost?.grandTotal)})?`}
        confirmLabel="Post Payment"
      />

      <Modal isOpen={Boolean(reverseModal)} onClose={() => setReverseModal(null)} title={`Reverse ${reverseModal?.voucherNumber || ''}`}>
        <form onSubmit={handleReverseSubmit} className="screen-acc-bp-list__rev-form">
          <InputField
            label="Reversal Reason *"
            required
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            placeholder="Reason for reversal..."
          />
          <div className="screen-acc-bp-list__rev-actions">
            <Button type="button" variant="outline" onClick={() => setReverseModal(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Confirm Reversal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default BankPaymentList;
