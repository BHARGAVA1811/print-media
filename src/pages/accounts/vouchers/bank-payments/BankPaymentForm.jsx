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
import { bankPaymentService } from '../../../../services/bankPaymentService';
import { paymentAllocationService } from '../../../../services/paymentAllocationService';
import { useVoucherFormController } from '../../../../hooks/useVoucherFormController';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { BANK_PAYMENT_MODES } from '../../../../utils/accountingCalculationUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './BankPaymentForm.css';

export function BankPaymentForm() {
  const ctrl = useVoucherFormController({
    voucherType: 'Bank Payment',
    defaultPaymentMode: 'NEFT',
    listPath: '/accounts/vouchers/bank-payments',
    favoriteMeta: {
      label: 'New Bank Payment',
      path: '/accounts/vouchers/bank-payments/create',
      module: 'Accounts',
      icon: 'CreditCard',
    },
  });

  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [openBills, setOpenBills] = useState([]);
  const [allocContextTotal, setAllocContextTotal] = useState(0);

  const bankOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => a.accountCategory === 'Bank')
        .map((a) => ({ value: a.id, label: `${a.name} (${a.maskedAccountRef || a.code})` })),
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
      { value: '', label: 'None / Accounts Desk' },
      ...ctrl.employees.map((e) => ({ value: e.id, label: `${e.name} (${e.code})` })),
    ],
    [ctrl.employees]
  );

  const selectedBank = ctrl.accounts.find((a) => a.id === ctrl.form.primaryAccountId);
  const isCheque = ctrl.form.paymentMode === 'Cheque';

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
    return <div className="screen-acc-bp-form">Loading bank payment draft...</div>;
  }

  return (
    <div className="screen-acc-bp-form">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers', to: '/accounts/vouchers' },
          { label: 'Bank Payments', to: '/accounts/vouchers/bank-payments' },
          { label: ctrl.isEdit ? 'Edit Draft' : 'Create Bank Payment' },
        ]}
      />

      <VoucherFormHeader
        title="Bank Payments Entry"
        subtitle="Settle publisher & TV channel bills, statutory dues, or vendor accounts via Cheque / NEFT / RTGS."
        voucherNumber={ctrl.isEdit ? ctrl.form.voucherNumber : `Next Post: ${ctrl.numberPreview.nextPostedNumber || ctrl.numberPreview.draftNumber}`}
        status={ctrl.form.status}
        isFavorited={ctrl.favActive}
        onToggleFavorite={ctrl.toggleFavorite}
        onGoToList={ctrl.goToList}
      />

      <div className="screen-acc-bp-form__top-grid">
        <div className="screen-acc-bp-form__fields">
          <FormSection title="Voucher Header & Paying Bank Account">
            <div className="screen-acc-bp-form__grid">
              <InputField label="Transaction Type *" value="Bank Payment" disabled />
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
                label="Paying Bank Account *"
                clearable={false}
                options={bankOptions}
                value={ctrl.form.primaryAccountId}
                error={ctrl.fieldErrors.primaryAccountId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, primaryAccountId: v || '' }))}
                placeholder="Select paying bank..."
              />
              <SearchableDropdown
                label="Payment Mode *"
                clearable={false}
                options={BANK_PAYMENT_MODES.map((m) => ({ value: m, label: m }))}
                value={ctrl.form.paymentMode}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, paymentMode: v || 'NEFT' }))}
              />
              <SearchableDropdown
                label="Executive / Approved By"
                clearable={false}
                options={employeeOptions}
                value={ctrl.form.executiveId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, executiveId: v || '' }))}
              />
              {!isCheque && (
                <InputField
                  label="UTR / Electronic Reference No"
                  value={ctrl.form.referenceNumber}
                  onChange={(e) => ctrl.setForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                  placeholder="UTR / RTGS / IMPS Reference..."
                />
              )}
            </div>
          </FormSection>
        </div>

        <AccountBalanceCard
          label="Cur. Bal (Paying Bank)"
          accountName={selectedBank?.name || 'Select Bank Account'}
          balance={ctrl.primaryBalance.closingBalance}
          drCr={ctrl.primaryBalance.closingDrCr}
        />
      </div>

      <FormSection title="Supplier / Expense Particulars & Bill Allocations">
        <VoucherTransactionTable
          rows={ctrl.rows}
          accountOptions={payeeOptions}
          rowErrors={ctrl.rowErrors}
          onChangeRows={ctrl.setRows}
          onOpenAllocation={handleOpenBillAllocation}
          allocationLabel="Allocate Bills"
        />
        {ctrl.fieldErrors.rows && <p className="screen-acc-bp-form__err">{ctrl.fieldErrors.rows}</p>}
        {ctrl.fieldErrors.allocations && <p className="screen-acc-bp-form__err">{ctrl.fieldErrors.allocations}</p>}

        {ctrl.allocations.length > 0 && (
          <div className="screen-acc-bp-form__alloc-summary">
            <strong>Allocated Publisher / Channel Bills ({ctrl.allocations.length}):</strong>
            <div className="screen-acc-bp-form__alloc-chips">
              {ctrl.allocations.map((a) => (
                <span key={a.supplierBillId}>
                  {a.billNumber}: {formatCurrencyINR(a.amount)}
                </span>
              ))}
            </div>
          </div>
        )}
      </FormSection>

      {isCheque && (
        <FormSection title="Cheque Details">
          <div className="screen-acc-bp-form__grid">
            <InputField
              label="Cheque Number *"
              value={ctrl.form.chequeNumber}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeNumber: e.target.value }))}
              placeholder="e.g. CHQ-550120"
            />
            <DatePicker
              label="Cheque Date *"
              value={ctrl.form.chequeDate}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeDate: e.target.value }))}
            />
            <InputField
              label="Issuing Bank Branch"
              value={ctrl.form.chequeBank}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeBank: e.target.value }))}
              placeholder="e.g. HDFC Vijayawada"
            />
            <InputField
              label="Place"
              value={ctrl.form.chequePlace}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequePlace: e.target.value }))}
              placeholder="City / Clearing Place"
            />
          </div>
        </FormSection>
      )}

      <FormSection title="Narration & Double-Entry Preview">
        <InputField
          label="Voucher Narration"
          value={ctrl.form.narration}
          onChange={(e) => ctrl.setForm((p) => ({ ...p, narration: e.target.value }))}
          placeholder="Being bank payment towards publisher / channel media settlement..."
        />
        <AccountingEntryPreview preview={ctrl.accountingPreview} />
      </FormSection>

      <div className="screen-acc-bp-form__actions">
        <Button variant="outline" icon={Ban} onClick={ctrl.goToList} disabled={ctrl.saving}>
          Cancel
        </Button>
        <div className="screen-acc-bp-form__actions-right">
          <Button
            variant="outline"
            icon={Save}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(bankPaymentService, { post: false })}
          >
            Save Draft
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(bankPaymentService, { post: true, openPrint: true })}
          >
            Save &amp; Print
          </Button>
          <Button
            icon={CheckCircle2}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(bankPaymentService, { post: true })}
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
        documentType="bank-payment"
        documentId={ctrl.printVoucher?.id}
        companyId={ctrl.companyId}
        rawRecord={ctrl.printVoucher}
      />
    </div>
  );
}

export default BankPaymentForm;
