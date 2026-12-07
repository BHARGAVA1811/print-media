import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, DatePicker, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { leaveBalanceService } from '../../../services/leaveBalanceService';
import { leavePolicyService } from '../../../services/leavePolicyService';
import { employeeService } from '../../../services/employeeService';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './LeaveBalanceReport.css';

export function LeaveBalanceReport() {
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [leaveTypeCode, setLeaveTypeCode] = useState('');
  const [asOnDate, setAsOnDate] = useState(() => getPayrollTodayISO());

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [employees, setEmployees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      leavePolicyService.getLeavePolicies({ companyId }),
      leaveBalanceService.getLeaveBalanceReport({
        companyId,
        branchId,
        departmentId,
        employeeId,
        leaveTypeCode,
        asOnDate,
      }),
    ])
      .then(([masterRes, empRes, polRes, balRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setPolicies(polRes);
        setRows(balRes.map((r, i) => ({ ...r, id: `${r.employeeId}-${r.leaveTypeCode}-${i}` })));
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, departmentId, employeeId, leaveTypeCode, asOnDate, addToast]);

  const columns = [
    {
      key: 'employeeName',
      header: 'Employee',
      sortable: true,
      render: (_, r) => (
        <div className="screen-pay-leave-bal__emp">
          <strong>{r.employeeName}</strong>
          <span>
            {r.employeeCode} • {r.departmentName}
          </span>
        </div>
      ),
    },
    { key: 'leaveTypeCode', header: 'Code', sortable: true },
    { key: 'leaveTypeName', header: 'Leave Type', sortable: true },
    { key: 'totalCredits', header: 'Credits', align: 'right', sortable: true },
    { key: 'approvedTaken', header: 'Taken', align: 'right', sortable: true },
    { key: 'pendingRequestedDays', header: 'Pending', align: 'right', sortable: true },
    {
      key: 'availableBalance',
      header: 'Available',
      align: 'right',
      sortable: true,
      render: (_, r) => <strong>{r.availableBalance}</strong>,
    },
  ];

  return (
    <div className="screen-pay-leave-bal">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Leave', to: '/payroll/leave' },
          { label: 'Leave Balance Report' },
        ]}
      />

      <div className="screen-pay-leave-bal__header">
        <div>
          <h1>Leave Balance Report</h1>
          <p>
            Ledger-computed opening, accrual, adjustment, deduction, and reversal balances as on{' '}
            {asOnDate}.
          </p>
        </div>
        <div className="screen-pay-leave-bal__actions">
          <Button
            variant="outline"
            icon={Download}
            onClick={() => leaveBalanceService.exportLeaveBalancesCsv(rows, asOnDate)}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            icon={Printer}
            onClick={() =>
              leaveBalanceService.downloadLeaveBalancesPdf({
                company: selectedCompany,
                rows,
                asOnDate,
              })
            }
          >
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="leave-report"
            companyId={companyId}
            branchId={branchId}
            query={{ branchId, asOnDate }}
            reportData={{ rows }}
          />
        </div>
      </div>

      <div className="screen-pay-leave-bal__filters">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
          ]}
          value={branchId}
          onChange={(val) => setBranchId(val || 'ALL')}
        />
        <SearchableDropdown
          label="Department"
          clearable={false}
          options={[
            { value: '', label: 'All Departments' },
            ...(masters.departments || []).map((d) => ({ value: d.id, label: d.name })),
          ]}
          value={departmentId}
          onChange={(val) => setDepartmentId(val || '')}
        />
        <SearchableDropdown
          label="Employee"
          clearable={false}
          options={[
            { value: '', label: 'All Employees' },
            ...employees.map((e) => ({ value: e.id, label: `${e.code} — ${e.name}` })),
          ]}
          value={employeeId}
          onChange={(val) => setEmployeeId(val || '')}
        />
        <SearchableDropdown
          label="Leave Type"
          clearable={false}
          options={[
            { value: '', label: 'All Types' },
            ...policies.map((p) => ({
              value: p.leaveTypeCode,
              label: `${p.leaveTypeCode} — ${p.leaveTypeName}`,
            })),
          ]}
          value={leaveTypeCode}
          onChange={(val) => setLeaveTypeCode(val || '')}
        />
        <DatePicker
          label="As On Date"
          value={asOnDate}
          onChange={(e) => setAsOnDate(e.target.value)}
          helperText=""
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey="id"
        emptyTitle="No leave balance entries match filters"
      />
    </div>
  );
}

export default LeaveBalanceReport;
