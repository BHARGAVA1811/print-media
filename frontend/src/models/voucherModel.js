/**
 * @typedef {Object} VoucherLineModel
 * @property {string} accountId
 * @property {string} accountName
 * @property {'DR'|'CR'} drCr
 * @property {number} amount
 * @property {string} [lineNarration]
 */

/**
 * @typedef {Object} AccountingVoucherModel
 * @property {string} id
 * @property {string} voucherNumber
 * @property {'CashReceipt'|'BankDeposit'|'JournalVoucher'|'ContraVoucher'|'DebitNote'|'CreditNote'|'PaymentVoucher'} voucherType
 * @property {string} voucherDate
 * @property {number} totalDebit
 * @property {number} totalCredit
 * @property {string} narration
 * @property {VoucherLineModel[]} lines
 * @property {'Draft'|'Posted'|'Reversed'} status
 * @property {string} branch
 * @property {string} [financialYear]
 * @property {string} [rowVersion]
 */

export const VOUCHER_DEFAULT_MODEL = {
  id: '',
  voucherNumber: '',
  voucherType: 'JournalVoucher',
  voucherDate: '',
  totalDebit: 0,
  totalCredit: 0,
  narration: '',
  lines: [],
  status: 'Draft',
  branch: '',
  rowVersion: '',
};
