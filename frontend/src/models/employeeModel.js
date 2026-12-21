/**
 * @typedef {Object} EmployeeModel
 * @property {string} id
 * @property {string} empCode
 * @property {string} fullName
 * @property {string} department
 * @property {string} designation
 * @property {string} branch
 * @property {string} joiningDate
 * @property {number} basicSalary
 * @property {number} hra
 * @property {number} conveyanceAllowance
 * @property {number} otherAllowances
 * @property {number} grossSalary
 * @property {number} pfDeduction
 * @property {number} ptDeduction
 * @property {number} tdsDeduction
 * @property {number} netSalary
 * @property {'Active'|'On Leave'|'Resigned'} status
 * @property {string} [rowVersion]
 */

export const EMPLOYEE_DEFAULT_MODEL = {
  id: '',
  empCode: '',
  fullName: '',
  department: '',
  designation: '',
  branch: '',
  joiningDate: '',
  basicSalary: 0,
  hra: 0,
  conveyanceAllowance: 0,
  otherAllowances: 0,
  grossSalary: 0,
  pfDeduction: 0,
  ptDeduction: 0,
  tdsDeduction: 0,
  netSalary: 0,
  status: 'Active',
  rowVersion: '',
};
