import SearchableDropdown from '../SearchableDropdown';
import DatePicker from '../DatePicker';
import Button from '../Button';
import { RotateCcw } from 'lucide-react';
import './PayrollReportFilters.css';

export function PayrollReportFilters({
  branches = [],
  departments = [],
  employees = [],
  filters = {},
  onChange,
  onReset,
  showDateRange = true,
  showEmployee = false,
  showStatus = false,
  statusOptions = [],
}) {
  const branchOptions = [
    { value: '', label: 'All Branches' },
    ...branches.map((b) => ({ value: b.id, label: b.name })),
  ];
  const deptOptions = [
    { value: '', label: 'All Departments' },
    ...departments.map((d) => ({ value: d.id, label: d.name })),
  ];
  const empOptions = [
    { value: '', label: 'All Employees' },
    ...employees.map((e) => ({ value: e.id, label: `${e.employeeCode || e.id} — ${e.name}` })),
  ];

  return (
    <div className="ui-pay-report-filters">
      <SearchableDropdown
        label="Branch"
        clearable={false}
        options={branchOptions}
        value={filters.branchId || ''}
        onChange={(val) => onChange?.({ ...filters, branchId: val || '' })}
      />
      <SearchableDropdown
        label="Department"
        clearable={false}
        options={deptOptions}
        value={filters.departmentId || ''}
        onChange={(val) => onChange?.({ ...filters, departmentId: val || '' })}
      />
      {showEmployee && (
        <SearchableDropdown
          label="Employee"
          clearable={false}
          options={empOptions}
          value={filters.employeeId || ''}
          onChange={(val) => onChange?.({ ...filters, employeeId: val || '' })}
        />
      )}
      {showStatus && (
        <SearchableDropdown
          label="Status"
          clearable={false}
          options={[{ value: '', label: 'All Statuses' }, ...statusOptions]}
          value={filters.status || ''}
          onChange={(val) => onChange?.({ ...filters, status: val || '' })}
        />
      )}
      {showDateRange && (
        <>
          <DatePicker
            label="From Date"
            value={filters.fromDate || ''}
            onChange={(e) => onChange?.({ ...filters, fromDate: e.target.value })}
            helperText=""
          />
          <DatePicker
            label="To Date"
            value={filters.toDate || ''}
            onChange={(e) => onChange?.({ ...filters, toDate: e.target.value })}
            helperText=""
          />
        </>
      )}
      {onReset && (
        <div className="ui-pay-report-filters__reset">
          <Button variant="outline" icon={RotateCcw} onClick={onReset}>
            Reset
          </Button>
        </div>
      )}
    </div>
  );
}

export default PayrollReportFilters;
