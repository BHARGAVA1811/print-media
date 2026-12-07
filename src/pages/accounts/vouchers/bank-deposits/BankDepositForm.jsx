import { useMemo } from 'react';
import { Ban, CheckCircle2, Info, Printer, Save } from 'lucide-react';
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
  VoucherFormHeader,
  VoucherTransactionTable,
} from '../../../../components/accounts';
import { bankDepositService } from '../../../../services/bankDepositService';
import { useVoucherFormController } from '../../../../hooks/useVoucherFormController';
import { MOCK_BRANCHES } from '../../../../mock/branches';
import { DEPOSIT_TYPES } from '../../../../utils/accountingCalculationUtils';
import './BankDepositForm.css';

export function BankDepositForm() {
  const ctrl = useVoucherFormController({
    voucherType: 'Bank Deposit',
    defaultPaymentMode: 'Cash',
    defaultDepositType: 'Cash Deposit',
    listPath: '/accounts/vouchers/bank-deposits',
    favoriteMeta: {
      label: 'New Bank Deposit',
      path: '/accounts/vouchers/bank-deposits/create',
      module: 'Accounts',
      icon: 'Landmark',
    },
  });

  const bankOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => a.accountCategory === 'Bank')
        .map((a) => ({ value: a.id, label: `${a.name} (${a.maskedAccountRef || a.code})` })),
    [ctrl.accounts]
  );

  const sourceOptions = useMemo(
    () =>
      ctrl.accounts
        .filter((a) => ['Cash', 'Bank'].includes(a.accountCategory) && a.id !== ctrl.form.primaryAccountId)
        .map((a) => ({ value: a.id, label: `${a.name} (${a.accountCategory})` })),
    [ctrl.accounts, ctrl.form.primaryAccountId]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'None / Branch Office' },
      ...ctrl.employees.map((e) => ({ value: e.id, label: `${e.name} (${e.code})` })),
    ],
    [ctrl.employees]
  );

  const selectedBank = ctrl.accounts.find((a) => a.id === ctrl.form.primaryAccountId);
  const isChequeDeposit = ctrl.form.depositType === 'Cheque Deposit';

  if (ctrl.loading) {
    return <div className="screen-acc-bd-form">Loading bank deposit draft...</div>;
  }

  return (
    <div className="screen-acc-bd-form">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Vouchers', to: '/accounts/vouchers' },
          { label: 'Bank Deposits Entry', to: '/accounts/vouchers/bank-deposits' },
          { label: ctrl.isEdit ? 'Edit Draft' : 'Create Bank Deposit' },
        ]}
      />

      <VoucherFormHeader
        title="Bank Deposits Entry"
        subtitle="Internal cash-to-bank contra transfer or cheque deposit. Does not count as agency income."
        voucherNumber={ctrl.isEdit ? ctrl.form.voucherNumber : `Next Post: ${ctrl.numberPreview.nextPostedNumber || ctrl.numberPreview.draftNumber}`}
        status={ctrl.form.status}
        isFavorited={ctrl.favActive}
        onToggleFavorite={ctrl.toggleFavorite}
        onGoToList={ctrl.goToList}
      />

      <div className="screen-acc-bd-form__contra-banner">
        <Info size={16} />
        <span>
          <strong>Contra Rule:</strong> Moving funds from Cash-in-Hand into Bank keeps total Cash &amp; Bank assets balanced and never inflates revenue.
        </span>
      </div>

      <div className="screen-acc-bd-form__top-grid">
        <div className="screen-acc-bd-form__fields">
          <FormSection title="Destination Bank & Deposit Header">
            <div className="screen-acc-bd-form__grid">
              <InputField label="Transaction Type *" value="Bank Deposit" disabled />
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
                label="Deposit Type *"
                clearable={false}
                options={DEPOSIT_TYPES.map((d) => ({ value: d, label: d }))}
                value={ctrl.form.depositType}
                onChange={(v) =>
                  ctrl.setForm((p) => ({
                    ...p,
                    depositType: v || 'Cash Deposit',
                    paymentMode: v === 'Cheque Deposit' ? 'Cheque' : 'Cash',
                  }))
                }
              />
              <SearchableDropdown
                label="Destination Bank Account *"
                clearable={false}
                options={bankOptions}
                value={ctrl.form.primaryAccountId}
                error={ctrl.fieldErrors.primaryAccountId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, primaryAccountId: v || '' }))}
                placeholder="Select destination bank..."
              />
              <SearchableDropdown
                label="Deposited By (Executive)"
                clearable={false}
                options={employeeOptions}
                value={ctrl.form.executiveId}
                onChange={(v) => ctrl.setForm((p) => ({ ...p, executiveId: v || '' }))}
              />
              <InputField
                label="Deposit Slip / Reference No"
                value={ctrl.form.referenceNumber}
                onChange={(e) => ctrl.setForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                placeholder="Pay-in slip reference..."
              />
            </div>
          </FormSection>
        </div>

        <AccountBalanceCard
          label="Cur. Bal (Destination Bank)"
          accountName={selectedBank?.name || 'Select Bank Account'}
          balance={ctrl.primaryBalance.closingBalance}
          drCr={ctrl.primaryBalance.closingDrCr}
        />
      </div>

      <FormSection title="Source Cash / Clearing Account Lines">
        <VoucherTransactionTable
          rows={ctrl.rows}
          accountOptions={sourceOptions}
          rowErrors={ctrl.rowErrors}
          showChequeColumns={isChequeDeposit}
          onChangeRows={ctrl.setRows}
        />
        {ctrl.fieldErrors.rows && <p className="screen-acc-bd-form__err">{ctrl.fieldErrors.rows}</p>}
      </FormSection>

      {isChequeDeposit && (
        <FormSection title="Cheque Details">
          <div className="screen-acc-bd-form__grid">
            <InputField
              label="Cheque Number *"
              value={ctrl.form.chequeNumber}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeNumber: e.target.value }))}
              placeholder="Cheque No"
            />
            <DatePicker
              label="Cheque Date *"
              value={ctrl.form.chequeDate}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeDate: e.target.value }))}
            />
            <InputField
              label="Origin Bank"
              value={ctrl.form.chequeBank}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequeBank: e.target.value }))}
              placeholder="Issuing Bank"
            />
            <InputField
              label="Place"
              value={ctrl.form.chequePlace}
              onChange={(e) => ctrl.setForm((p) => ({ ...p, chequePlace: e.target.value }))}
              placeholder="Clearing Place"
            />
          </div>
        </FormSection>
      )}

      <FormSection title="Narration & Double-Entry Contra Preview">
        <InputField
          label="Voucher Narration"
          value={ctrl.form.narration}
          onChange={(e) => ctrl.setForm((p) => ({ ...p, narration: e.target.value }))}
          placeholder="Being branch cash deposited into bank via pay-in slip..."
        />
        <AccountingEntryPreview preview={ctrl.accountingPreview} />
      </FormSection>

      <div className="screen-acc-bd-form__actions">
        <Button variant="outline" icon={Ban} onClick={ctrl.goToList} disabled={ctrl.saving}>
          Cancel
        </Button>
        <div className="screen-acc-bd-form__actions-right">
          <Button
            variant="outline"
            icon={Save}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(bankDepositService, { post: false })}
          >
            Save Draft
          </Button>
          <Button
            variant="outline"
            icon={Printer}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(bankDepositService, { post: true, openPrint: true })}
          >
            Save &amp; Print
          </Button>
          <Button
            icon={CheckCircle2}
            disabled={ctrl.saving}
            onClick={() => ctrl.submitWithService(bankDepositService, { post: true })}
          >
            Post Contra Deposit
          </Button>
        </div>
      </div>

      <DocumentPreviewModal
        isOpen={Boolean(ctrl.printVoucher)}
        onClose={() => {
          const vid = ctrl.printVoucher?.id;
          ctrl.setPrintVoucher(null);
          if (vid) ctrl.goToVoucherDetail(vid);
        }}
        documentType="bank-deposit"
        documentId={ctrl.printVoucher?.id}
        companyId={ctrl.companyId}
        rawRecord={ctrl.printVoucher}
      />
    </div>
  );
}

export default BankDepositForm;
