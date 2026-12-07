/**
 * @typedef {Object} PublisherModel
 * @property {string} id
 * @property {string} code
 * @property {string} name
 * @property {'Print'|'Electronic'|'Digital'|'Outdoor'} mediaType
 * @property {string} [edition]
 * @property {string} [language]
 * @property {string} [gstin]
 * @property {string} [pan]
 * @property {number} defaultCommissionPct
 * @property {string} [bankAccountNumber]
 * @property {string} [ifscCode]
 * @property {string} [branch]
 * @property {'Active'|'Inactive'} status
 * @property {string} [rowVersion]
 */

export const PUBLISHER_DEFAULT_MODEL = {
  id: '',
  code: '',
  name: '',
  mediaType: 'Print',
  edition: '',
  gstin: '',
  defaultCommissionPct: 15,
  status: 'Active',
  rowVersion: '',
};
