/**
 * @typedef {Object} ClientModel
 * @property {string} id
 * @property {string} clientCode
 * @property {string} name
 * @property {string} [legalName]
 * @property {string} [gstin]
 * @property {string} [pan]
 * @property {string} [clientGroup]
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [state]
 * @property {string} [stateCode]
 * @property {string} [pincode]
 * @property {string} [contactPerson]
 * @property {string} [phone]
 * @property {string} [email]
 * @property {number} creditDays
 * @property {number} creditLimit
 * @property {number} [openingBalance]
 * @property {string} [branch]
 * @property {'Active'|'Inactive'|'Blocked'} status
 * @property {string} [rowVersion]
 * @property {string} [updatedAt]
 */

export const CLIENT_DEFAULT_MODEL = {
  id: '',
  clientCode: '',
  name: '',
  gstin: '',
  pan: '',
  creditDays: 30,
  creditLimit: 0,
  openingBalance: 0,
  status: 'Active',
  rowVersion: '',
};
