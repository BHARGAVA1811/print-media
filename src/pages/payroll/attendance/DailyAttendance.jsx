import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Edit3, Search, UserCheck, UserMinus } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  DataTable,
  DatePicker,
  InputField,
  SearchableDropdown,
} from '../../../components';
import {
  AttendanceEditModal,
  AttendanceStatusBadge,
  PayrollSummaryCards,
} from '../../../components/payroll';
import { attendanceService } from '../../../services/attendanceService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import './DailyAttendance.css';

export function DailyAttendance() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [date, setDate] = useState(() => getPayrollTodayISO());
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [editingRow, setEditingRow] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [], shifts: [] });
  const [data, setData] = useState({ date: '', rows: [], summary: {} });

  const requestKey = `${companyId}|${date}|${branchId}|${departmentId}|${shiftId}|${search}|${refreshTick}`;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      attendanceService.getDailyAttendance({
        companyId,
        branchId,
        departmentId,
        shiftId,
        date,
        search,
      }),
    ])
      .then(([masterRes, dailyRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setData(dailyRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, departmentId, shiftId, date, search, requestKey, addToast]);

  const handleBulkMark = async (targetStatus) => {
    const selectedRows = (data.rows || []).filter((r) => selectedKeys.includes(r.employeeId));
    if (!selectedRows.length) {
      addToast({ title: 'Select employees', message: 'Choose at least one row to mark.', type: 'warning' });
      return;
    }
    try {
      await attendanceService.saveBulkAttendance({
        companyId,
        date,
        rows: selectedRows,
        targetStatus,
      });
      addToast({
        title: `Marked ${targetStatus}`,
        message: `Updated ${selectedRows.length} eligible Not Marked record(s) for ${date}.`,
        type: 'success',
      });
      setSelectedKeys([]);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Bulk update failed', message: err.message, type: 'error' });
    }
  };

  const handleSaveSingle = async (updated) => {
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
      addToast({
        title: 'Attendance Saved',
        message: `${updated.employeeName} — ${updated.status} on ${updated.date}`,
        type: 'success',
      });
      setEditingRow(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Save failed', message: err.message, type: 'error' });
    }
  };

  const summary = data.summary || {};

  const columns = [
    {
      key: 'employeeName',
      header: 'Employee',
      sortable: true,
      render: (_, row) => (
        <div className="screen-pay-daily-att__emp">
          <strong>{row.employeeName}</strong>
          <span>
            {row.employeeCode} • {row.departmentName}
          </span>
        </div>
      ),
    },
    {
      key: 'shiftName',
      header: 'Shift',
      render: (_, row) => (
        <span className="screen-pay-daily-att__shift">
          {row.shift ? `${row.shift.name} (${row.shift.startTime}-${row.shift.endTime})` : '—'}
        </span>
      ),
    },
    {
      key: 'checkInTime',
      header: 'In / Out',
      render: (_, row) => (
        <span className="screen-pay-daily-att__punch">
          {row.checkInTime || '—'} / {row.checkOutTime || '—'}
          {row.punctuality?.isLateArrival ? ' • Late' : ''}
        </span>
      ),
    },
    {
      key: 'workingHours',
      header: 'Hours',
      render: (_, row) => row.workingHours?.formatted || '—',
    },
    {
      key: 'status',
      header: 'Effective Status',
      sortable: true,
      render: (_, row) => (
        <AttendanceStatusBadge status={row.status} conflict={row.hasLeaveConflict} />
      ),
    },
    {
      key: 'remarks',
      header: 'Notes',
      render: (_, row) => row.remarks || row.lockedReason || '—',
    },
    {
      key: 'actions',
      header: 'Action',
      render: (_, row) => (
        <Button
          size="sm"
          variant="outline"
          icon={Edit3}
          onClick={(e) => {
            e.stopPropagation();
            setEditingRow({ ...row, lockDate: true });
          }}
        >
          Mark / Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="screen-pay-daily-att">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Daily Attendance' },
        ]}
      />

      <div className="screen-pay-daily-att__header">
        <div>
          <h1>Daily Attendance Register</h1>
          <p>
            Explicit punch tracking for {date}. Unmarked records stay &ldquo;Not Marked&rdquo; until
            explicitly recorded; approved leaves and holidays are protected from bulk overwrite.
          </p>
        </div>
        <div className="screen-pay-daily-att__header-actions">
          <Button variant="outline" icon={CalendarDays} onClick={() => navigate('/payroll/attendance/monthly')}>
            Monthly Matrix
          </Button>
        </div>
      </div>

      <PayrollSummaryCards
        columns={4}
        cards={[
          {
            key: 'present',
            label: 'Present / WFH / OD',
            value: summary.present || 0,
            subtext: `${summary.halfDay || 0} Half Day`,
            icon: 'present',
            tone: 'success',
          },
          {
            key: 'leave',
            label: 'Leave / Holiday / WO',
            value: (summary.approvedLeave || 0) + (summary.holidayOrOff || 0),
            subtext: `${summary.approvedLeave || 0} Approved Leave`,
            icon: 'holiday',
            tone: 'info',
          },
          {
            key: 'absent',
            label: 'Absent',
            value: summary.absent || 0,
            subtext: 'Confirmed absences',
            icon: 'absent',
            tone: 'danger',
          },
          {
            key: 'notmarked',
            label: 'Not Marked',
            value: summary.notMarked || 0,
            subtext: 'Awaiting punch or mark',
            icon: 'pending',
            tone: 'warning',
          },
        ]}
      />

      <div className="screen-pay-daily-att__filters">
        <DatePicker
          label="Attendance Date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setSelectedKeys([]);
          }}
          helperText=""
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
          label="Shift"
          clearable={false}
          options={[
            { value: '', label: 'All Shifts' },
            ...(masters.shifts || []).map((s) => ({ value: s.id, label: s.name })),
          ]}
          value={shiftId}
          onChange={(val) => setShiftId(val || '')}
        />
        <InputField
          label="Search Staff"
          icon={Search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name or employee code..."
        />
      </div>

      <div className="screen-pay-daily-att__bulk">
        <span>{selectedKeys.length} employee(s) selected</span>
        <div className="screen-pay-daily-att__bulk-btns">
          <Button size="sm" variant="primary" icon={UserCheck} onClick={() => handleBulkMark('Present')}>
            Mark Selected Present
          </Button>
          <Button size="sm" variant="danger" icon={UserMinus} onClick={() => handleBulkMark('Absent')}>
            Mark Selected Absent
          </Button>
          <Button size="sm" variant="outline" icon={CheckCircle2} onClick={() => handleBulkMark('Weekly Off')}>
            Mark Weekly Off
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data.rows || []}
        rowKey="employeeId"
        selectable
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        onRowClick={(row) => setEditingRow({ ...row, lockDate: true })}
        emptyTitle="No active employees on this date"
      />

      <AttendanceEditModal
        isOpen={Boolean(editingRow)}
        row={editingRow}
        onClose={() => setEditingRow(null)}
        onSave={handleSaveSingle}
      />
    </div>
  );
}

export default DailyAttendance;
