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
  InvoiceAllocationModal,
  VoucherFormHeader,
  VoucherTransactionTable,
} from '../../../../components/accounts';
import { cashReceiptService } from '../../../../services/cashReceiptService';
import { paymentAllocationService } from '../../../../services/paymentAllocationService';
import { useVoucherFormController } from '../../../../hooks/useVoucherFormController';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { PAYMENT_MODES } from '../../../../utils/accountingCalculationUtils';
import { formatCurrencyINR } from '../../../../utils/formatters';
import './CashReceiptForm.css';

export function CashReceiptForm() {
  const ctrl = useVoucherFormController({
    voucherType: 'Cash Receipt',
    defaultPaymentMode: 'Cash',
    listPath: '/accounts/vouchers/cash-receipts',
    favoriteMeta: {
      label: 'New Cash Receipt',
      path: '/accounts/vouchers/cash-receipts/create',
      module: 'Accounts',
      icon: 'IndianRupee',
    },
  });

  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [openInvoices, setOpenInvoices] = useState([]);
  const [allocContextTotal, setAllocContextTotal] = useState(0);

  const primaryAccountOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => ['Cash', 'Bank'].includes(a.accountCategory))
        .map((a) => ({ value: a.id, label: `${a.name} (${a.accountCategory})` })),
    [ctrl.accounts]
  );

  const partyAccountOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => !['Cash', 'Bank'].includes(a.accountCategory))
        .map((a) => ({ value: a.id, label: `${a.name} — ${a.accountCategory}` })),
    [ctrl.accounts]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'None / Direct Office' },
      ...ctrl.employees.map((e) => ({ value: e.id, label: `${e.name} (${e.code})` })),
    ],
    [ctrl.employees]
  );

  const selectedPrimary = ctrl.accounts.find((a) => a.id === ctrl.form.primaryAccountId);
  const isCheque = ctrl.form.paymentMode === 'Cheque';

  const handleOpenInvoiceAllocation = async (row) => {
    const acc = ctrl.accounts.find((a) => a.id === row.accountId);
    const clientId = acc?.linkedClientId || '';
    const invoices = await paymentAllocationService.getOutstandingClientInvoices({
      companyId: ctrl.companyId,
      clientId,
      branchId: 'ALL',
    });
    setOpenInvoices(invoices);
    setAllocContextTotal(Number(row.amount || 0) || ctrl.grandTotal);
    setAllocModalOpen(true);
  };

  if (ctrl.loading) {
    return <div className="screen-acc-cr-form">Loading cash receipt draft...</div>;
  }

  return (
    <div className="screen-acc-cr-form">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers', to: '/accounts/vouchers' },
          { label: 'Cash Receipts', to: '/accounts/vouchers/cash-receipts' },
          { label: ctrl.isEdit ? 'Edit Draft' : 'Create Cash Receipt' },
        ]}
      />

      <VoucherFormHeader
        title="Cash Receipts Entry"
        subtitle="Record client recoveries and office cash receipts against Cash-in-Hand or Bank."
        voucherNumber={ctrl.isEdit ? ctrl.form.voucherNumber : `Next Post: ${ctrl.numberPreview.nextPostedNumber || ctrl.numberPreview.draftNumber}`}
        status={ctrl.form.status}
        isFavorited={ctrl.favActive}
        onToggleFavorite={ctrl.toggleFavorite}
        onGoToList={ctrl.goToList}
      />

      <div className="screen-acc-cr-form__top-grid">
        <div className="screen-acc-cr-form__fields">
          <FormSection title="Voucher Header & Receiving Account">
            <div className="screen-acc-cr-form__grid">
              <InputField label="Transaction Type *" value="Cash Receipt" disabled />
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
                label="Receiving Account (Cash/Bank) *"
                clearable={false}
                options={primaryAccountOptions}
                value={ctrl.form.primaryAccountId}
                error={ctrl.fieldErrors.primaryAccountId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, primaryAccountId: v || '' }))}
                placeholder="Select Cash / Bank account..."
              />
              <SearchableDropdown
                label="Payment Mode *"
                clearable={false}
                options={PAYMENT_MODES.map((m) => ({ value: m, label: m }))}
                value={ctrl.form.paymentMode}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, paymentMode: v || 'Cash' }))}
              />
              <SearchableDropdown
                label="Executive"
                clearable={false}
                options={employeeOptions}
                value={ctrl.form.executiveId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, executiveId: v || '' }))}
              />
              {!isCheque && ctrl.form.paymentMode !== 'Cash' && (
                <InputField
                  label="UTR / Reference Number"
                  value={ctrl.form.referenceNumber}
                  onChange={(e) => ctrl.setForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                  placeholder="NEFT / UPI Reference..."
                />
              )}
            </div>
          </FormSection>
        </div>

        <AccountBalanceCard
          label="Cur. Bal (Receiving Account)"
          accountName={selectedPrimary?.name || 'Select Primary Account'}
          balance={ctrl.primaryBalance.closingBalance}
          drCr={ctrl.primaryBalance.closingDrCr}
        />
      </div>

      <FormSection title="Receipt Particulars & Client Allocations">
        <VoucherTransactionTable
          rows={ctrl.rows}
          accountOptions={partyAccountOptions}
          rowErrors={ctrl.rowErrors}
          onChangeRows={ctrl.setRows}
          onOpenAllocation={handleOpenInvoiceAllocation}
          allocationLabel="Allocate Invoices"
        />
        {ctrl.fieldErrors.rows && <p className="screen-acc-cr-form__err">{ctrl.fieldErrors.rows}</p>}
        {ctrl.fieldErrors.allocations && <p className="screen-acc-cr-form__err">{ctrl.fieldErrors.allocations}</p>}

        {ctrl.allocations.length > 0 && (
          <div className="screen-acc-cr-form__alloc-summary">
            <strong>Linked Client Invoices ({ctrl.allocations.length}):</strong>
            <div className="screen-acc-cr-form__alloc-chips">
              {ctrl.allocations.map((a) => (
                <span key={a.clientBillId}>
                  {a.billNumber}: {formatCurrencyINR(a.amount)}
                </span>
              ))}
            </div>
          </div>
        )}
      </FormSection>

      {isCheque && (
        <FormSection title="Cheque Details">
          <div className="screen-acc-cr-form__grid">
            <InputField
              label="Cheque Number *"
              value={ctrl.form.chequeNumber}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeNumber: e.target.value }))}
              placeholder="e.g. CHQ-884210"
            />
            <DatePicker
              label="Cheque Date *"
              value={ctrl.form.chequeDate}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeDate: e.target.value }))}
            />
            <InputField
              label="Drawn Bank"
              value={ctrl.form.chequeBank}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeBank: e.target.value }))}
              placeholder="Client Bank Name"
            />
            <InputField
              label="Branch / Place"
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
          placeholder="Being receipt from client towards media release invoices..."
        />
        <AccountingEntryPreview preview={ctrl.accountingPreview} />
      </FormSection>

      <div className="screen-acc-cr-form__actions">
        <Button variant="outline" icon={Ban} onClick={ctrl.goToList} disabled={ctrl.saving}>
          Cancel
        </Button>
        <div className="screen-acc-cr-form__actions-right">
          <Button
            variant="outline"
            icon={Save}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(cashReceiptService, { post: false })}
          >
            Save Draft
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(cashReceiptService, { post: true, openPrint: true })}
          >
            Save &amp; Print
          </Button>
          <Button
            icon={CheckCircle2}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(cashReceiptService, { post: true })}
          >
            Post Voucher
          </Button>
        </div>
      </div>

      <InvoiceAllocationModal
        isOpen={allocModalOpen}
        onClose={() => setAllocModalOpen(false)}
        invoices={openInvoices}
        receiptAmount={allocContextTotal || ctrl.grandTotal}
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
        documentType="cash-receipt"
        documentId={ctrl.printVoucher?.id}
        companyId={ctrl.companyId}
        rawRecord={ctrl.printVoucher}
      />
    </div>
  );
}

export default CashReceiptForm;
