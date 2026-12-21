import { Building2, Mail, Phone, Briefcase, Calendar } from 'lucide-react';
import { PayrollStatusBadge } from './PayrollStatusBadge';
import './EmployeeProfileHeader.css';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'EM';
}

export function EmployeeProfileHeader({
  employee,
  branchName = '',
  departmentName = '',
  shiftName = '',
  managerName = '',
  actions = null,
}) {
  if (!employee) return null;

  return (
    <div className="ui-pay-emp-header">
      <div className="ui-pay-emp-header__identity">
        <div className="ui-pay-emp-header__avatar" aria-hidden="true">
          {getInitials(employee.name)}
        </div>
        <div className="ui-pay-emp-header__info">
          <div className="ui-pay-emp-header__title-row">
            <h2 className="ui-pay-emp-header__name">{employee.name}</h2>
            <span className="ui-pay-emp-header__code">{employee.code || employee.id}</span>
            <PayrollStatusBadge status={employee.status || 'Active'} />
            <span className="ui-pay-emp-header__chip">{employee.employmentType || 'Permanent'}</span>
          </div>
          <div className="ui-pay-emp-header__meta">
            <span>
              <Briefcase size={14} />
              {employee.designation || employee.role || 'Staff'} • {departmentName || employee.departmentName || 'General'}
            </span>
            <span>
              <Building2 size={14} />
              {branchName || employee.branchId || 'Main Branch'}
            </span>
            {employee.joiningDate && (
              <span>
                <Calendar size={14} />
                Joined {employee.joiningDate}
              </span>
            )}
            {shiftName && <span>Shift: {shiftName}</span>}
            {managerName && managerName !== '—' && <span>Reports to: {managerName}</span>}
          </div>
          <div className="ui-pay-emp-header__contact">
            {employee.email && (
              <span>
                <Mail size={13} />
                {employee.email}
              </span>
            )}
            {(employee.mobile || employee.phone) && (
              <span>
                <Phone size={13} />
                {employee.mobile || employee.phone}
              </span>
            )}
          </div>
        </div>
      </div>
      {actions && <div className="ui-pay-emp-header__actions">{actions}</div>}
    </div>
  );
}

export default EmployeeProfileHeader;
