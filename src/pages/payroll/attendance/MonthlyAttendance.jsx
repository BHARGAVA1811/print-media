import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck2, FileSpreadsheet } from 'lucide-react';
import { Breadcrumbs, Button, SearchableDropdown } from '../../../components';
import { AttendanceEditModal, AttendanceMatrix } from '../../../components/payroll';
import { attendanceService } from '../../../services/attendanceService';
import { triggerCsvDownload } from '../../../services/clientBillReportService';
import { employeeService } from '../../../services/employeeService';
import { ATTENDANCE_SHORT_CODES, ATTENDANCE_STATUSES } from '../../../utils/attendanceCalculationUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import './MonthlyAttendance.css';

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export function MonthlyAttendance() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [baseYear] = useState(() => Number(getPayrollTodayISO().slice(0, 4)));
  const [year, setYear] = useState(() => Number(getPayrollTodayISO().slice(0, 4)));
  const [month, setMonth] = useState(() => Number(getPayrollTodayISO().slice(5, 7)));
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingCell, setEditingCell] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [], shifts: [] });
  const [matrix, setMatrix] = useState({ days: [], rows: [] });

  const requestKey = `${companyId}|${year}|${month}|${branchId}|${departmentId}|${statusFilter}|${refreshTick}`;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      attendanceService.getMonthlyAttendance({
        companyId,
        branchId,
        departmentId,
        statusFilter,
        year,
        month,
      }),
    ])
      .then(([masterRes, matrixRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setMatrix(matrixRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, departmentId, statusFilter, year, month, requestKey, addToast]);

  const handleCellClick = (row, cell) => {
    setEditingCell({
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      employeeName: row.employeeName,
      date: cell.dateISO,
      status: cell.effectiveStatus,
      checkInTime: cell.checkInTime || '',
      checkOutTime: cell.checkOutTime || '',
      remarks: cell.remarks || '',
      hasLeaveConflict: cell.hasLeaveConflict,
      shift: row.shift,
      lockDate: true,
    });
  };

  const handleSaveCell = async (updated) => {
    try {
      await attendanceService.saveAttendance({
        companyId,
        records: [
          {
            employeeId: updated.employeeId,
            date: updated.date,
            status: updated.status,
            checkInTime: updated.checkInTime,
            checkOutTime: updated.checkOutTime,
            remarks: updated.remarks,
          },
        ],
      });
      addToast({ title: 'Cell Updated', message: `${updated.employeeName} on ${updated.date}`, type: 'success' });
      setEditingCell(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  const handleExportMuster = () => {
    triggerCsvDownload(
      `monthly-muster-${year}-${String(month).padStart(2, '0')}.csv`,
      ['Code', 'Employee', 'Department', 'Present', 'Absent', 'Leave', 'Half Day', 'Not Marked'],
      (matrix.rows || []).map((r) => [
        r.employeeCode,
        r.employeeName,
        r.departmentName,
        r.summary?.presentDays ?? 0,
        r.summary?.absentDays ?? 0,
        r.summary?.leaveDays ?? 0,
        r.summary?.halfDays ?? 0,
        r.summary?.unmarkedDays ?? 0,
      ])
    );
  };

  return (
    <div className="screen-pay-monthly-att">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Monthly Attendance' },
        ]}
      />

      <div className="screen-pay-monthly-att__header">
        <div>
          <h1>Monthly Attendance Matrix</h1>
          <p>
            Click any eligible calendar cell to record or regularize attendance. Unmarked days stay
            &ldquo;NM&rdquo; until explicitly recorded.
          </p>
        </div>
        <div className="screen-pay-monthly-att__actions">
          <Button variant="outline" icon={CalendarCheck2} onClick={() => navigate('/payroll/attendance/daily')}>
            Daily Register
          </Button>
          <Button variant="primary" icon={FileSpreadsheet} onClick={handleExportMuster}>
            Export CSV
          </Button>
        </div>
      </div>

      <div className="screen-pay-monthly-att__filters">
        <SearchableDropdown
          label="Month"
          clearable={false}
          options={MONTH_OPTIONS}
          value={month}
          onChange={(val) => setMonth(Number(val) || 1)}
        />
        <SearchableDropdown
          label="Year"
          clearable={false}
          options={[
            { value: baseYear - 1, label: String(baseYear - 1) },
            { value: baseYear, label: String(baseYear) },
            { value: baseYear + 1, label: String(baseYear + 1) },
          ]}
          value={year}
          onChange={(val) => setYear(Number(val) || baseYear)}
        />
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
          label="Filter by Status Match"
          clearable={false}
          options={[
            { value: 'all', label: 'All Employees' },
            ...ATTENDANCE_STATUSES.map((s) => ({ value: s, label: s })),
          ]}
          value={statusFilter}
          onChange={(val) => setStatusFilter(val || 'all')}
        />
      </div>

      <div className="screen-pay-monthly-att__legend">
        {Object.entries(ATTENDANCE_SHORT_CODES).map(([label, code]) => (
          <span key={label}>
            <b>{code}</b> {label}
          </span>
        ))}
      </div>

      <AttendanceMatrix
        days={matrix.days}
        rows={matrix.rows}
        onCellClick={handleCellClick}
      />

      <AttendanceEditModal
        isOpen={Boolean(editingCell)}
        row={editingCell}
        onClose={() => setEditingCell(null)}
        onSave={handleSaveCell}
      />
    </div>
  );
}

export default MonthlyAttendance;
