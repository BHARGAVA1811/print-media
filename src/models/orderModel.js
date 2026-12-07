/**
 * @typedef {Object} InsertionScheduleItem
 * @property {string} insertionDate
 * @property {string} [edition]
 * @property {string} [caption]
 * @property {string} [position]
 * @property {'Scheduled'|'Published'|'Cancelled'|'Billed'} status
 */

/**
 * @typedef {Object} MediaOrderModel
 * @property {string} id
 * @property {string} orderNumber
 * @property {string} orderDate
 * @property {'Print'|'Electronic'} mediaCategory
 * @property {string} clientId
 * @property {string} clientName
 * @property {string} [brandName]
 * @property {string} [executiveName]
 * @property {string} branch
 * @property {string} [financialYear]
 * @property {number} grossAmount
 * @property {number} discountAmount
 * @property {number} commissionAmount
 * @property {number} taxAmount
 * @property {number} netAmount
 * @property {'Draft'|'Confirmed'|'Partially Released'|'Completed'|'Cancelled'} status
 * @property {InsertionScheduleItem[]} [insertions]
 * @property {string} [rowVersion]
 */

export const ORDER_DEFAULT_MODEL = {
  id: '',
  orderNumber: '',
  orderDate: '',
  mediaCategory: 'Print',
  clientId: '',
  clientName: '',
  branch: '',
  grossAmount: 0,
  discountAmount: 0,
  commissionAmount: 0,
  taxAmount: 0,
  netAmount: 0,
  status: 'Draft',
  insertions: [],
  rowVersion: '',
};
