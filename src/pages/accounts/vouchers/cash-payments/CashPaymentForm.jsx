import { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Printer, Save } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  DatePicker,
  DocumentPreviewModal,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../../components';
import {
  AccountBalanceCard,
  AccountingEntryPreview,
  BillAllocationModal,
  VoucherFormHeader,
  VoucherTransactionTable,
} from '../../../../components/accounts';
import { cashPaymentService } from '../../../../services/cashPaymentService';
import { paymentAllocationService } from '../../../../services/paymentAllocationService';
import { useVoucherFormController } from '../../../../hooks/useVoucherFormController';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './CashPaymentForm.css';

export function CashPaymentForm() {
  const ctrl = useVoucherFormController({
    voucherType: 'Cash Payment',
    defaultPaymentMode: 'Cash',
    listPath: '/accounts/vouchers/cash-payments',
    favoriteMeta: {
      label: 'New Cash Payment',
      path: '/accounts/vouchers/cash-payments/create',
      module: 'Accounts',
      icon: 'Wallet',
    },
  });

  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [openBills, setOpenBills] = useState([]);
  const [allocContextTotal, setAllocContextTotal] = useState(0);

  const cashOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => a.accountCategory === 'Cash')
        .map((a) => ({ value: a.id, label: `${a.name} (${a.code})` })),
    [ctrl.accounts]
  );

  const payeeOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => !['Cash', 'Bank'].includes(a.accountCategory))
        .map((a) => ({ value: a.id, label: `${a.name} — ${a.accountCategory}` })),
    [ctrl.accounts]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'None / Office Cashier' },
      ...ctrl.employees.map((e) => ({ value: e.id, label: `${e.name} (${e.code})` })),
    ],
    [ctrl.employees]
  );

  const selectedCash = ctrl.accounts.find((a) => a.id === ctrl.form.primaryAccountId);
  const insufficientCashWarning =
    ctrl.form.primaryAccountId && ctrl.grandTotal > Math.max(0, ctrl.primaryBalance.signedClosing)
      ? `Payment (${formatCurrencyINR(ctrl.grandTotal)}) exceeds available Cash-in-Hand (${formatCurrencyINR(Math.max(0, ctrl.primaryBalance.signedClosing))}).`
      : '';

  const handleOpenBillAllocation = async (row) => {
    const acc = ctrl.accounts.find((a) => a.id === row.accountId);
    const supplierId = acc?.linkedSupplierId || '';
    const bills = await paymentAllocationService.getOutstandingPublisherBills({
      companyId: ctrl.companyId,
      supplierId,
      branchId: 'ALL',
    });
    setOpenBills(bills);
    setAllocContextTotal(Number(row.amount || 0) || ctrl.grandTotal);
    setAllocModalOpen(true);
  };

  if (ctrl.loading) {
    return <div className="screen-acc-cp-form">Loading cash payment draft...</div>;
  }

  return (
    <div className="screen-acc-cp-form">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers', to: '/accounts/vouchers' },
          { label: 'Cash Payments', to: '/accounts/vouchers/cash-payments' },
          { label: ctrl.isEdit ? 'Edit Draft' : 'Create Cash Payment' },
        ]}
      />

      <VoucherFormHeader
        title="Cash Payments Entry"
        subtitle="Petty cash expenses, branch disbursements, and direct supplier cash payouts."
        voucherNumber={ctrl.isEdit ? ctrl.form.voucherNumber : `Next Post: ${ctrl.numberPreview.nextPostedNumber || ctrl.numberPreview.draftNumber}`}
        status={ctrl.form.status}
        isFavorited={ctrl.favActive}
        onToggleFavorite={ctrl.toggleFavorite}
        onGoToList={ctrl.goToList}
      />

      <div className="screen-acc-cp-form__top-grid">
        <div className="screen-acc-cp-form__fields">
          <FormSection title="Voucher Header & Paying Cash Account">
            <div className="screen-acc-cp-form__grid">
              <InputField label="Transaction Type *" value="Cash Payment" disabled />
              <DatePicker
                label="Transaction Date *"
                value={ctrl.form.transactionDate}
                error={ctrl.fieldErrors.transactionDate}
                onChange={(e) => ctrl.setForm((p) => ({ ...p, transactionDate: e.target.value }))}
              />
              <SearchableDropdown
                label="Branch *"
                clearable={false}
                options={MOCK_BRANCHES.map((b) => ({ value: b.name, label: b.name }))}
                value={ctrl.form.branchId}
                error={ctrl.fieldErrors.branchId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, branchId: v || '' }))}
              />
              <InputField
                label="Voucher No (Auto on Post)"
                value={ctrl.isEdit ? ctrl.form.voucherNumber : ctrl.numberPreview.nextPostedNumber || ctrl.numberPreview.draftNumber}
                disabled
              />
              <SearchableDropdown
                label="Paying Cash Account *"
                clearable={false}
                options={cashOptions}
                value={ctrl.form.primaryAccountId}
                error={ctrl.fieldErrors.primaryAccountId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, primaryAccountId: v || '' }))}
                placeholder="Select Cash-in-Hand account..."
              />
              <SearchableDropdown
                label="Executive / Handled By"
                clearable={false}
                options={employeeOptions}
                value={ctrl.form.executiveId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, executiveId: v || '' }))}
              />
              <InputField
                label="Voucher / Bill Ref No"
                value={ctrl.form.referenceNumber}
                onChange={(e) => ctrl.setForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                placeholder="Receipt / Petty voucher ref..."
              />
            </div>
          </FormSection>
        </div>

        <AccountBalanceCard
          label="Cur. Bal (Cash-in-Hand)"
          accountName={selectedCash?.name || 'Select Cash Account'}
          balance={ctrl.primaryBalance.closingBalance}
          drCr={ctrl.primaryBalance.closingDrCr}
          warning={insufficientCashWarning}
        />
      </div>

      <FormSection title="Payee / Expense Particulars">
        <VoucherTransactionTable
          rows={ctrl.rows}
          accountOptions={payeeOptions}
          rowErrors={ctrl.rowErrors}
          onChangeRows={ctrl.setRows}
          onOpenAllocation={handleOpenBillAllocation}
          allocationLabel="Link Bills"
        />
        {ctrl.fieldErrors.rows && <p className="screen-acc-cp-form__err">{ctrl.fieldErrors.rows}</p>}
        {ctrl.fieldErrors.allocations && <p className="screen-acc-cp-form__err">{ctrl.fieldErrors.allocations}</p>}

        {ctrl.allocations.length > 0 && (
          <div className="screen-acc-cp-form__alloc-summary">
            <strong>Linked Supplier Bills ({ctrl.allocations.length}):</strong>
            <div className="screen-acc-cp-form__alloc-chips">
              {ctrl.allocations.map((a) => (
                <span key={a.supplierBillId}>
                  {a.billNumber}: {formatCurrencyINR(a.amount)}
                </span>
              ))}
            </div>
          </div>
        )}
      </FormSection>

      <FormSection title="Narration & Double-Entry Preview">
        <InputField
          label="Voucher Narration"
          value={ctrl.form.narration}
          onChange={(e) => ctrl.setForm((p) => ({ ...p, narration: e.target.value }))}
          placeholder="Being cash paid towards branch expenses / vendor bill..."
        />
        <AccountingEntryPreview preview={ctrl.accountingPreview} />
      </FormSection>

      <div className="screen-acc-cp-form__actions">
        <Button variant="outline" icon={Ban} onClick={ctrl.goToList} disabled={ctrl.saving}>
          Cancel
        </Button>
        <div className="screen-acc-cp-form__actions-right">
          <Button
            variant="outline"
            icon={Save}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(cashPaymentService, { post: false })}
          >
            Save Draft
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(cashPaymentService, { post: true, openPrint: true })}
          >
            Save &amp; Print
          </Button>
          <Button
            icon={CheckCircle2}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(cashPaymentService, { post: true })}
          >
            Post Voucher
          </Button>
        </div>
      </div>

      <BillAllocationModal
        isOpen={allocModalOpen}
        onClose={() => setAllocModalOpen(false)}
        bills={openBills}
        paymentAmount={allocContextTotal || ctrl.grandTotal}
        existingAllocations={ctrl.allocations}
        onApply={(list) => {
          ctrl.setAllocations(list);
          setAllocModalOpen(false);
        }}
      />

      <DocumentPreviewModal
        isOpen={Boolean(ctrl.printVoucher)}
        onClose={() => {
          const vid = ctrl.printVoucher?.id;
          ctrl.setPrintVoucher(null);
          if (vid) ctrl.goToVoucherDetail(vid);
        }}
        documentType="cash-payment"
        documentId={ctrl.printVoucher?.id}
        companyId={ctrl.companyId}
        rawRecord={ctrl.printVoucher}
      />
    </div>
  );
}

export default CashPaymentForm;
