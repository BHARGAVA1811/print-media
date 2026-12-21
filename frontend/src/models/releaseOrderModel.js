/**
 * @typedef {Object} ReleaseOrderModel
 * @property {string} id
 * @property {string} roNumber
 * @property {string} roDate
 * @property {'Print'|'Electronic'} mediaType
 * @property {string} [orderId]
 * @property {string} [orderNumber]
 * @property {string} clientId
 * @property {string} clientName
 * @property {string} supplierId
 * @property {string} supplierName
 * @property {string} [edition]
 * @property {string} [sizeOrDuration]
 * @property {string} [scheduledDate]
 * @property {number} grossAmount
 * @property {number} agencyDiscountAmount
 * @property {number} netPayableToSupplier
 * @property {number} billableAmount
 * @property {'Issued'|'Confirmed'|'Published'|'Billed'|'Cancelled'} executionStatus
 * @property {boolean} isClientBilled
 * @property {boolean} isSupplierBilled
 * @property {string} [cancellationReason]
 * @property {string} branch
 * @property {string} [rowVersion]
 */

export const RELEASE_ORDER_DEFAULT_MODEL = {
  id: '',
  roNumber: '',
  roDate: '',
  mediaType: 'Print',
  orderId: '',
  clientId: '',
  clientName: '',
  supplierId: '',
  supplierName: '',
  grossAmount: 0,
  agencyDiscountAmount: 0,
  netPayableToSupplier: 0,
  billableAmount: 0,
  executionStatus: 'Issued',
  isClientBilled: false,
  isSupplierBilled: false,
  branch: '',
  rowVersion: '',
};
