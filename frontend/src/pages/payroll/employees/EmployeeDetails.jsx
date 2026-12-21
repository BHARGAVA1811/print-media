import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, Edit3, Wallet } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable, EmptyState } from '../../../components';
import {
  AttendanceStatusBadge,
  EmployeeProfileHeader,
  LeaveBalanceCards,
  PayrollStatusBadge,
} from '../../../components/payroll';
import { employeeService } from '../../../services/employeeService';
import { attendanceService } from '../../../services/attendanceService';
import { leaveBalanceService } from '../../../services/leaveBalanceService';
import { leaveService } from '../../../services/leaveService';
import { salaryAssignmentService } from '../../../services/salaryAssignmentService';
import { payrollService } from '../../../services/payrollService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { formatCurrencyINR } from '../../../utils/formatters';
import './EmployeeDetails.css';

export function EmployeeDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const salaryEnabled = payrollService.getConfigSync().salaryModuleEnabled;

  const [state, setState] = useState({
    employee: null,
    masters: { branches: [], departments: [], shifts: [] },
    attendanceRow: null,
    balances: [],
    leaves: [],
    assignment: null,
    loadedId: '',
  });

  useEffect(() => {
    if (!companyId || !id) return undefined;
    let active = true;
    const now = new Date();
    Promise.all([
      employeeService.getEmployeeById(id, companyId),
      employeeService.getMasters(companyId),
      attendanceService.getEmployeeAttendanceHistory(id, companyId, now.getFullYear(), now.getMonth() + 1),
      leaveBalanceService.getLeaveBalance({ companyId, employeeId: id }),
      leaveService.getLeaveApplications({ companyId, employeeId: id }),
      salaryEnabled ? salaryAssignmentService.getActiveAssignment(id, companyId) : Promise.resolve(null),
    ])
      .then(([emp, masterRes, attRow, balRes, leaveRes, assignRes]) => {
        if (!active) return;
        setState({
          employee: emp,
          masters: masterRes,
          attendanceRow: attRow,
          balances: Array.isArray(balRes) ? balRes : balRes ? [balRes] : [],
          leaves: leaveRes,
          assignment: assignRes,
          loadedId: id,
        });
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, id, salaryEnabled, addToast]);

  const { employee, masters, attendanceRow, balances, leaves, assignment, loadedId } = state;

  if (loadedId === id && !employee) {
    return (
      <EmptyState
        title="Employee not found"
        description="The selected employee profile does not belong to the active company."
        actionLabel="Back to Directory"
        onAction={() => navigate('/payroll/employees')}
      />
    );
  }

  const branchName = (masters.branches || []).find((b) => b.id === employee?.branchId)?.name || '';
  const departmentName =
    (masters.departments || []).find((d) => d.id === employee?.departmentId)?.name || '';
  const shiftObj = (masters.shifts || []).find((s) => s.id === employee?.shiftId);

  const markedCells = (attendanceRow?.cells || []).filter(
    (c) => c.effectiveStatus && c.effectiveStatus !== 'Not Applicable' && c.effectiveStatus !== 'Not Marked'
  );

  return (
    <div className="screen-pay-emp-det">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Employees', to: '/payroll/employees' },
          { label: employee?.name || id },
        ]}
      />

      <div className="screen-pay-emp-det__topbar">
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/payroll/employees')}>
          Back to Employees
        </Button>
      </div>

      <EmployeeProfileHeader
        employee={employee}
        branchName={branchName}
        departmentName={departmentName}
        shiftName={shiftObj ? `${shiftObj.name} (${shiftObj.startTime}-${shiftObj.endTime})` : ''}
        managerName={employee?.reportingManagerName}
        actions={
          <>
            <Button
              variant="outline"
              icon={CalendarPlus}
              onClick={() => navigate(`/payroll/leave/apply?employeeId=${id}`)}
            >
              Apply Leave
            </Button>
            <Button
              variant="primary"
              icon={Edit3}
              onClick={() => navigate(`/payroll/employees/${id}/edit`)}
            >
              Edit Profile
            </Button>
          </>
        }
      />

      <Card title="Live Leave Balances" subtitle="Calculated from the append-only leave ledger">
        <LeaveBalanceCards balances={balances} />
      </Card>

      {salaryEnabled && (
        <Card
          title="Salary Assignment (Demo)"
          subtitle="Active salary structure assignment"
          headerActions={
            <Button
              size="sm"
              variant="outline"
              icon={Wallet}
              onClick={() => navigate('/payroll/salary/assignments')}
            >
              Manage Assignments
            </Button>
          }
        >
          {assignment ? (
            <div className="screen-pay-emp-det__salary-box">
              <div>
                <span>Structure</span>
                <strong>{assignment.structureName}</strong>
              </div>
              <div>
                <span>Monthly Gross</span>
                <strong>{formatCurrencyINR(assignment.monthlyGrossSalary)}</strong>
              </div>
              <div>
                <span>Effective From</span>
                <strong>{assignment.effectiveFrom}</strong>
              </div>
            </div>
          ) : (
            <p className="screen-pay-emp-det__muted">
              No active salary structure assigned to this employee yet.
            </p>
          )}
        </Card>
      )}

      <div className="screen-pay-emp-det__grid">
        <Card title="Monthly Attendance Activity" subtitle="Recorded punches &amp; approved calendar entries">
          <DataTable
            columns={[
              { key: 'dateISO', header: 'Date', sortable: true },
              {
                key: 'effectiveStatus',
                header: 'Status',
                render: (_, row) => (
                  <AttendanceStatusBadge status={row.effectiveStatus} conflict={row.hasLeaveConflict} />
                ),
              },
              { key: 'checkInTime', header: 'In', render: (_, r) => r.checkInTime || '—' },
              { key: 'checkOutTime', header: 'Out', render: (_, r) => r.checkOutTime || '—' },
              {
                key: 'workingHours',
                header: 'Hours',
                render: (_, r) => r.workingHours?.formatted || '—',
              },
            ]}
            data={markedCells}
            rowKey="dateISO"
            emptyTitle="No marked punches this month"
          />
        </Card>

        <Card title="Employee Leave Applications" subtitle="Full approval and cancellation history">
          <DataTable
            columns={[
              { key: 'applicationNumber', header: 'App #', sortable: true },
              { key: 'leaveTypeCode', header: 'Type' },
              {
                key: 'fromDate',
                header: 'Period',
                render: (_, r) => `${r.fromDate} → ${r.toDate} (${r.requestedDays}d)`,
              },
              {
                key: 'status',
                header: 'Status',
                render: (_, r) => <PayrollStatusBadge status={r.status} />,
              },
            ]}
            data={leaves}
            rowKey="id"
            emptyTitle="No leave applications filed"
          />
        </Card>
      </div>
    </div>
  );
}

export default EmployeeDetails;
