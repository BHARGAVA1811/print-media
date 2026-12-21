import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Copy, Download, Eye, Plus, RotateCcw, Search, XCircle } from 'lucide-react';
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
} from '../../../components';
import { VoucherStatusBadge } from '../../../components/accounts';
import { voucherService } from '../../../services/voucherService';
import { PAYMENT_MODES, VOUCHER_STATUSES, VOUCHER_TYPES } from '../../../utils/accountingCalculationUtils';
import { getBranchOperationalKey } from '../../../models/branchModel';
import { formatCurrencyINR } from '../../../utils/formatters';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './VoucherList.css';

const PAGE_SIZE = 10;

export function VoucherList() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, companyBranches } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [voucherType, setVoucherType] = useState('all');
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [status, setStatus] = useState('all');
  const [paymentMode, setPaymentMode] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const [vouchers, setVouchers] = useState([]);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [confirmPost, setConfirmPost] = useState(null);
  const [reverseModal, setReverseModal] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    voucherService
      .getVouchers({
        companyId,
        branchId,
        financialYearId,
        voucherType,
        status,
        paymentMode,
        fromDate,
        toDate,
        search,
      })
      .then((res) => {
        if (active) setVouchers(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, financialYearId, voucherType, status, paymentMode, fromDate, toDate, search, refreshTick]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return vouchers.slice(start, start + PAGE_SIZE);
  }, [vouchers, page]);

  const getEditPath = (row) => {
    if (row.voucherType === 'Cash Receipt') return `/accounts/vouchers/cash-receipts/${row.id}/edit`;
    if (row.voucherType === 'Bank Deposit') return `/accounts/vouchers/bank-deposits/${row.id}/edit`;
    if (row.voucherType === 'Cash Payment') return `/accounts/vouchers/cash-payments/${row.id}/edit`;
    return `/accounts/vouchers/bank-payments/${row.id}/edit`;
  };

  const handlePostConfirm = async () => {
    if (!confirmPost) return;
    try {
      const posted = await voucherService.postVoucher(confirmPost.id);
      addToast({ title: 'Voucher Posted', message: `${posted.voucherNumber} posted cleanly.`, type: 'success' });
      setConfirmPost(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Post Error', message: err.message, type: 'error' });
    }
  };

  const handleReverseSubmit = async (e) => {
    e.preventDefault();
    if (!reverseModal) return;
    try {
      await voucherService.reverseVoucher(reverseModal.id, { reason: reverseReason });
      addToast({ title: 'Voucher Reversed', message: `${reverseModal.voucherNumber} reversed cleanly.`, type: 'success' });
      setReverseModal(null);
      setReverseReason('');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Reversal Blocked', message: err.message, type: 'error' });
    }
  };

  const handleDuplicate = async (row) => {
    const dup = await voucherService.duplicateAsDraft(row.id);
    addToast({ title: 'Draft Duplicated', message: dup.voucherNumber, type: 'success' });
    setRefreshTick((t) => t + 1);
  };

  const handleCancelDraft = async (row) => {
    await voucherService.cancelVoucherDraft(row.id, 'Cancelled from All Vouchers list');
    addToast({ title: 'Draft Cancelled', message: row.voucherNumber, type: 'info' });
    setRefreshTick((t) => t + 1);
  };

  const columns = [
    { key: 'voucherNumber', header: 'Voucher #', sortable: true },
    {
      key: 'transactionDate',
      header: 'Date',
      sortable: true,
      render: (_, r) => formatDateDDMMYYYY(r.transactionDate),
    },
    { key: 'voucherType', header: 'Type', sortable: true },
    { key: 'branchId', header: 'Branch' },
    {
      key: 'partyName',
      header: 'Account / Counterparty',
      render: (_, r) => (
        <div className="screen-acc-vlist__party">
          <strong>{r.partyName}</strong>
          <span>via {r.primaryAccountName}</span>
        </div>
      ),
    },
    { key: 'particularsSummary', header: 'Particulars' },
    { key: 'referenceNumber', header: 'Reference' },
    {
      key: 'grandTotal',
      header: 'Amount',
      align: 'right',
      numeric: true,
      render: (_, r) => <strong>{formatCurrencyINR(r.grandTotal)}</strong>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (_, r) => <VoucherStatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, r) => (
        <div className="screen-acc-vlist__actions" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={Eye} onClick={() => navigate(`/accounts/vouchers/${r.id}`)}>
            View
          </Button>
          {r.status === 'Draft' && (
            <>
              <Button size="sm" variant="outline" onClick={() => navigate(getEditPath(r))}>
                Edit
              </Button>
              <Button size="sm" variant="primary" icon={CheckCircle2} onClick={() => setConfirmPost(r)}>
                Post
              </Button>
              <Button size="sm" variant="ghost" icon={XCircle} onClick={() => handleCancelDraft(r)}>
                Cancel
              </Button>
            </>
          )}
          {r.status === 'Posted' && (
            <Button size="sm" variant="danger" icon={RotateCcw} onClick={() => setReverseModal(r)}>
              Reverse
            </Button>
          )}
          <Button size="sm" variant="ghost" icon={Copy} onClick={() => handleDuplicate(r)} title="Duplicate as Draft" />
        </div>
      ),
    },
  ];

  return (
    <div className="screen-acc-vlist">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers', to: '/accounts/vouchers' },
          { label: 'All Vouchers' },
        ]}
      />

      <div className="screen-acc-vlist__header">
        <div>
          <h1>All Accounts Vouchers Register</h1>
        </div>
        <div className="screen-acc-vlist__header-actions">
          <Button variant="outline" icon={Download} onClick={() => voucherService.exportVouchersCsv(vouchers)}>
            Export CSV
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => setCreateMenuOpen(true)}>
            Create Voucher
          </Button>
        </div>
      </div>

      <div className="screen-acc-vlist__filters">
        <InputField
          label="Search Voucher / Account / Ref"
          icon={Search}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Voucher #, party name, ref..."
        />
        <SearchableDropdown
          label="Voucher Type"
          clearable={false}
          options={[{ value: 'all', label: 'All Types' }, ...VOUCHER_TYPES.map((t) => ({ value: t.key, label: t.label }))]}
          value={voucherType}
          onChange={(val) => {
            setVoucherType(val || 'all');
            setPage(1);
          }}
        />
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
          onChange={(val) => {
            setBranchId(val || 'ALL');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Status"
          clearable={false}
          options={[{ value: 'all', label: 'All Statuses' }, ...VOUCHER_STATUSES.map((s) => ({ value: s, label: s }))]}
          value={status}
          onChange={(val) => {
            setStatus(val || 'all');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Payment Mode"
          clearable={false}
          options={[{ value: 'all', label: 'All Modes' }, ...PAYMENT_MODES.map((m) => ({ value: m, label: m }))]}
          value={paymentMode}
          onChange={(val) => setPaymentMode(val || 'all')}
        />
        <DatePicker label="From Date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} helperText="" />
        <DatePicker label="To Date" value={toDate} onChange={(e) => setToDate(e.target.value)} helperText="" />
      </div>

      <DataTable
        columns={columns}
        data={pagedRows}
        rowKey="id"
        onRowClick={(row) => navigate(`/accounts/vouchers/${row.id}`)}
        emptyTitle="No vouchers match filters"
      />

      <Pagination currentPage={page} totalItems={vouchers.length} pageSize={PAGE_SIZE} onPageChange={setPage} />

      <Modal isOpen={createMenuOpen} onClose={() => setCreateMenuOpen(false)} title="Choose Voucher Type">
        <div className="screen-acc-vlist__create-choices">
          <Button variant="outline" onClick={() => navigate('/accounts/vouchers/cash-receipts/create')}>Cash Receipt</Button>
          <Button variant="outline" onClick={() => navigate('/accounts/vouchers/bank-deposits/create')}>Bank Deposit</Button>
          <Button variant="outline" onClick={() => navigate('/accounts/vouchers/cash-payments/create')}>Cash Payment</Button>
          <Button variant="outline" onClick={() => navigate('/accounts/vouchers/bank-payments/create')}>Bank Payment</Button>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmPost)}
        title="Post Draft Voucher to Ledger?"
        message={`Posting ${confirmPost?.voucherNumber || ''} commits balanced Debit/Credit entries and locks editing.`}
        confirmLabel="Post Voucher"
        onConfirm={handlePostConfirm}
        onCancel={() => setConfirmPost(null)}
      />

      <Modal isOpen={Boolean(reverseModal)} onClose={() => setReverseModal(null)} title={`Reverse Posted Voucher — ${reverseModal?.voucherNumber || ''}`}>
        <form className="screen-acc-vlist__rev-form" onSubmit={handleReverseSubmit}>
          <InputField
            label="Reversal Reason"
            required
            multiline
            rows={3}
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            placeholder="Mandatory explanation for audit trail..."
          />
          <div className="screen-acc-vlist__rev-btns">
            <Button variant="outline" onClick={() => setReverseModal(null)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm Reversal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default VoucherList;
