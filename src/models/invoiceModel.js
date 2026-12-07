/**
 * @typedef {Object} ClientInvoiceModel
 * @property {string} id
 * @property {string} billNumber
 * @property {string} billDate
 * @property {string} [dueDate]
 * @property {string} clientId
 * @property {string} clientName
 * @property {string} [clientGstin]
 * @property {string[]} releaseOrderIds
 * @property {number} taxableValue
 * @property {number} cgstAmount
 * @property {number} sgstAmount
 * @property {number} igstAmount
 * @property {number} roundOff
 * @property {number} netAmount
 * @property {number} collectedAmount
 * @property {number} balanceAmount
 * @property {'Draft'|'Finalized'|'Partially Paid'|'Paid'|'Reversed'|'Cancelled'} status
 * @property {boolean} isPostedToLedger
 * @property {string} branch
 * @property {string} [rowVersion]
 */

export const INVOICE_DEFAULT_MODEL = {
  id: '',
  billNumber: '',
  billDate: '',
  clientId: '',
  clientName: '',
  releaseOrderIds: [],
  taxableValue: 0,
  cgstAmount: 0,
  sgstAmount: 0,
  igstAmount: 0,
  roundOff: 0,
  netAmount: 0,
  collectedAmount: 0,
  balanceAmount: 0,
  status: 'Draft',
  isPostedToLedger: false,
  branch: '',
  rowVersion: '',
};
