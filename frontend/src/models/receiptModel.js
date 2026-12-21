/**
 * @typedef {Object} RecoveryReceiptModel
 * @property {string} id
 * @property {string} receiptNumber
 * @property {string} receiptDate
 * @property {string} clientId
 * @property {string} clientName
 * @property {'Cheque'|'NEFT'|'RTGS'|'UPI'|'Cash'|'DD'} paymentMode
 * @property {string} [instrumentNumber]
 * @property {string} [bankName]
 * @property {number} receivedAmount
 * @property {number} tdsDeducted
 * @property {number} totalSettled
 * @property {Array<{billId: string, billNumber: string, allocatedAmount: number}>} allocations
 * @property {'Recorded'|'Posted'|'Bounced'|'Cancelled'} status
 * @property {string} branch
 * @property {string} [rowVersion]
 */

export const RECEIPT_DEFAULT_MODEL = {
  id: '',
  receiptNumber: '',
  receiptDate: '',
  clientId: '',
  clientName: '',
  paymentMode: 'NEFT',
  receivedAmount: 0,
  tdsDeducted: 0,
  totalSettled: 0,
  allocations: [],
  status: 'Recorded',
  branch: '',
  rowVersion: '',
};
