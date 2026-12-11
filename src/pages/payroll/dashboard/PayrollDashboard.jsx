import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  CalendarDays,
  CheckSquare,
  FileSpreadsheet,
  Star,
  ToggleLeft,
  ToggleRight,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Breadcrumbs,
  Button,
  Card,
  DatePicker,
  EmptyState,
  SearchableDropdown,
} from '../../../components';
import {
  AttendanceStatusBadge,
  PayrollStatusBadge,
  PayrollSummaryCards,
} from '../../../components/payroll';
import { payrollService } from '../../../services/payrollService';
import { employeeService } from '../../../services/employeeService';
import { leaveApprovalService } from '../../../services/leaveApprovalService';
import { useCompany } from '../../../hooks/useCompany';
import { useApp } from '../../../hooks/useApp';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import './PayrollDashboard.css';

export function PayrollDashboard() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [date, setDate] = useState(() => getPayrollTodayISO());
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [summary, setSummary] = useState(null);
  const [salaryEnabled, setSalaryEnabled] = useState(() =>
    payrollService.getConfigSync().salaryModuleEnabled
  );
  const [loadedKey, setLoadedKey] = useState('');

  const requestKey = `${companyId}|${branchId}|${departmentId}|${date}|${refreshTick}`;
  const loading = Boolean(companyId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      payrollService.getPayrollDashboardSummary({
        companyId,
        branchId,
        departmentId,
        date,
      }),
    ])
      .then(([masterRes, summaryRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setSummary(summaryRes);
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (active) {
          addToast({ title: 'Load failed', message: err.message, type: 'error' });
          setLoadedKey(requestKey);
        }
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, departmentId, date, requestKey, addToast]);

  const handleToggleSalaryModule = async () => {
    const next = await payrollService.setSalaryModuleEnabled(!salaryEnabled);
    setSalaryEnabled(next.salaryModuleEnabled);
    addToast({
      title: next.salaryModuleEnabled ? 'Salary Demo Enabled' : 'Salary Demo Disabled',
      message: next.salaryModuleEnabled
        ? 'Optional Salary & Payslip routes are now active for demonstration.'
        : 'Core HR, Attendance, Leave & Holiday scope is active.',
      type: 'info',
    });
  };

  const handleQuickApprove = async (item) => {
    try {
      await leaveApprovalService.approveLeaveApplication(item.id, {
        approvedDate: getPayrollTodayISO(),
        remarks: 'Approved from Payroll Dashboard',
      });
      addToast({ title: 'Leave Approved', message: item.applicationNumber, type: 'success' });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Approval Failed', message: err.message, type: 'error' });
    }
  };

  const favorited = isFavorite('/payroll');

  if (!companyId) {
    return (
      <EmptyState
        title="No company selected"
        description="Select a company first to open the Payroll & HR workspace."
      />
    );
  }

  const k = summary?.kpis || {};
  const kpiCards = [
    {
      key: 'active-staff',
      label: 'Scheduled Active Staff',
      value: k.totalActiveEmployees ?? 0,
      subtext: `${(summary?.unmarkedEmployees || []).length} attendance Not Marked today`,
      icon: 'users',
      tone: 'info',
    },
    {
      key: 'present-today',
      label: 'Present Today',
      value: k.presentToday ?? 0,
      subtext: `${k.absentToday ?? 0} absent • ${k.attendanceNotMarked ?? 0} unmarked`,
      icon: 'present',
      tone: 'success',
    },
    {
      key: 'pending-leave',
      label: 'Pending Leave Approvals',
      value: k.pendingLeaveApprovals ?? 0,
      subtext: `${k.employeesOnLeave ?? 0} on approved leave today`,
      icon: 'pending',
      tone: 'warning',
    },
    {
      key: 'pending-oh',
      label: 'Pending Optional Holidays',
      value: k.pendingOptionalHolidayApprovals ?? 0,
      subtext: `${summary?.upcomingHolidays?.length || 0} upcoming holidays`,
      icon: 'holiday',
      tone: 'neutral',
    },
  ];

  const attendanceSnapshot = [
    ['Present', k.presentToday ?? 0],
    ['Approved Leave', k.employeesOnLeave ?? 0],
    ['Absent', k.absentToday ?? 0],
    ['Not Marked', k.attendanceNotMarked ?? 0],
  ];

  const branchOptions = [
    { value: 'ALL', label: 'All Branches' },
    ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
  ];
  const deptOptions = [
    { value: '', label: 'All Departments' },
    ...(masters.departments || []).map((d) => ({ value: d.id, label: d.name })),
  ];

  return (
    <div className="screen-pay-dash">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Dashboard' }]} />

      <div className="screen-pay-dash__header">
        <div>
          <h1>Payroll, Attendance &amp; Leave Hub</h1>
          <p>
            Workforce roster, daily attendance register, leave approvals, and holiday calendar for{' '}
            <strong>{selectedCompany.name}</strong>.
          </p>
        </div>
        <div className="screen-pay-dash__header-actions">
          <Button
            variant="outline"
            icon={Star}
            onClick={() =>
              toggleFavorite({
                path: '/payroll',
                label: 'Payroll Dashboard',
                module: 'Payroll',
              })
            }
          >
            {favorited ? 'Favorited' : 'Add To Favorites'}
          </Button>
          <Button variant="outline" icon={UserPlus} onClick={() => navigate('/payroll/employees/new')}>
            New Employee
          </Button>
          <Button variant="primary" icon={CalendarCheck2} onClick={() => navigate('/payroll/attendance/daily')}>
            Mark Attendance
          </Button>
        </div>
      </div>

      <div className="screen-pay-dash__controls">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={branchOptions}
          value={branchId}
          onChange={(val) => setBranchId(val || 'ALL')}
        />
        <SearchableDropdown
          label="Department"
          clearable={false}
          options={deptOptions}
          value={departmentId}
          onChange={(val) => setDepartmentId(val || '')}
        />
        <DatePicker
          label="Attendance Date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          helperText=""
        />
        <div className="screen-pay-dash__flag-box">
          <div>
            <strong>Optional Salary Processing Demo</strong>
            <span>
              {salaryEnabled
                ? 'Active — Demo salary & payslips enabled'
                : 'Disabled by default (Core HR + Leave scope)'}
            </span>
          </div>
          <Button
            size="sm"
            variant={salaryEnabled ? 'primary' : 'outline'}
            icon={salaryEnabled ? ToggleRight : ToggleLeft}
            onClick={handleToggleSalaryModule}
          >
            {salaryEnabled ? 'Disable Salary Demo' : 'Enable Salary Demo'}
          </Button>
        </div>
      </div>

      <PayrollSummaryCards cards={kpiCards} columns={4} />

      <div className="screen-pay-dash__shortcuts">
        <Button variant="secondary" icon={Users} onClick={() => navigate('/payroll/employees')}>
          Employees Directory
        </Button>
        <Button variant="secondary" icon={CalendarDays} onClick={() => navigate('/payroll/attendance/monthly')}>
          Monthly Attendance Matrix
        </Button>
        <Button variant="secondary" icon={CheckSquare} onClick={() => navigate('/payroll/leave/approvals')}>
          Leave Approval Queue
        </Button>
        <Button variant="secondary" icon={CalendarCheck2} onClick={() => navigate('/payroll/optional-holidays/apply')}>
          Optional Holiday App
        </Button>
        <Button variant="secondary" icon={FileSpreadsheet} onClick={() => navigate('/payroll/reports')}>
          HR &amp; Payroll Reports
        </Button>
        {salaryEnabled && (
          <Button variant="primary" icon={Wallet} onClick={() => navigate('/payroll/salary/process')}>
            Process Monthly Salary
          </Button>
        )}
      </div>

      <div className="screen-pay-dash__grid">
        <Card title="Department Workforce Split" subtitle={loading ? 'Refreshing...' : 'Active staff by department'}>
          <div className="screen-pay-dash__chart">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={summary?.departmentDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" />
                <XAxis dataKey="department" tick={{ fontSize: 12, fill: '#251638' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#756582' }} />
                <Tooltip />
                <Bar dataKey="count" name="Active Staff" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Pending Leave Approvals"
          subtitle="Click Approve or open the full approval queue"
          headerActions={
            <Button size="sm" variant="outline" onClick={() => navigate('/payroll/leave/approvals')}>
              View Queue
            </Button>
          }
        >
          {(summary?.pendingLeaveApprovals || []).length === 0 ? (
            <p className="screen-pay-dash__muted">No pending leave approvals.</p>
          ) : (
            <div className="screen-pay-dash__list">
              {summary.pendingLeaveApprovals.map((item) => (
                <div key={item.id} className="screen-pay-dash__list-row">
                  <div>
                    <strong>{item.employeeName}</strong>
                    <span>
                      {item.leaveTypeCode} • {item.fromDate} → {item.toDate} ({item.requestedDays}d)
                    </span>
                  </div>
                  <div className="screen-pay-dash__row-actions">
                    <PayrollStatusBadge status={item.status} />
                    <Button size="sm" variant="primary" onClick={() => handleQuickApprove(item)}>
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Attendance Status Snapshot"
          subtitle={`Counts for ${date} (Not Marked stays explicit)`}
          headerActions={
            <Button size="sm" variant="outline" onClick={() => navigate('/payroll/attendance/daily')}>
              Open Register
            </Button>
          }
        >
          <div className="screen-pay-dash__badges">
            {attendanceSnapshot.map(([statusKey, count]) => (
              <div key={statusKey} className="screen-pay-dash__badge-stat">
                <AttendanceStatusBadge status={statusKey} />
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Upcoming Holidays &amp; Optional Quota"
          subtitle="Company &amp; branch holiday calendar"
          headerActions={
            <Button size="sm" variant="outline" onClick={() => navigate('/payroll/holidays')}>
              Holiday Calendar
            </Button>
          }
        >
          {(summary?.upcomingHolidays || []).length === 0 ? (
            <p className="screen-pay-dash__muted">No upcoming holidays from {date}.</p>
          ) : (
            <div className="screen-pay-dash__list">
              {summary.upcomingHolidays.map((hol) => (
                <div key={hol.id} className="screen-pay-dash__list-row">
                  <div>
                    <strong>{hol.name}</strong>
                    <span>{hol.date}</span>
                  </div>
                  <PayrollStatusBadge
                    status={hol.holidayType}
                    tone={hol.holidayType === 'Optional Holiday' ? 'warning' : 'info'}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default PayrollDashboard;
