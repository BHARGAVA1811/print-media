/**
 * @typedef {Object} ReportFilterModel
 * @property {string} reportType
 * @property {string} [fromDate]
 * @property {string} [toDate]
 * @property {string} [branch]
 * @property {string} [clientId]
 * @property {string} [supplierId]
 * @property {string} [accountId]
 * @property {string} [financialYear]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @typedef {Object} ReportResultModel
 * @property {string} reportTitle
 * @property {string} generatedAt
 * @property {Array<Object>} rows
 * @property {Object} summaryTotals
 * @property {Object} [pagination]
 */

export const REPORT_DEFAULT_FILTER = {
  reportType: '',
  fromDate: '',
  toDate: '',
  branch: 'All',
  page: 1,
  pageSize: 50,
};
