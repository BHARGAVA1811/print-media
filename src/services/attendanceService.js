import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import {
  calculateMonthlyAttendanceSummary,
  resolveEffectiveAttendanceStatus,
} from '../utils/attendanceCalculationUtils';
import {
  buildMonthDateList,
  getPayrollTodayISO,
  isEmployeeActiveOnDate,
  isEmployeeEligibleInMonth,
} from '../utils/payrollDateUtils';

const COLLECTION = 'attendanceRecords';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

function buildHolidayLookup(holidays = [], branchId = '') {
  const map = new Map();
  for (const h of holidays) {
    if (h.status === 'Inactive' || h.holidayType === 'Optional Holiday') continue;
    const branches = h.applicableBranches || ['ALL'];
    if (branchId && branchId !== 'ALL' && !branches.includes('ALL') && !branches.includes(branchId)) {
      continue;
    }
    map.set(h.date, h);
  }
  return map;
}

export const attendanceService = {
  async getDailyAttendance({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    shiftId = '',
    date = getPayrollTodayISO(),
    search = '',
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/attendance/daily', {
        params: { companyId, branchId, departmentId, shiftId, date, search },
      });
    }

    const db = mockDataService.getDatabase();
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const shiftMap = Object.fromEntries((db.workShifts || []).map((s) => [s.id, s]));
    const weeklyOffDays = db.payrollConfig?.weeklyOffDays || [0];

    const q = String(search || '').trim().toLowerCase();

    const employees = (db.executives || [])
      .filter((e) => !companyId || e.companyId === companyId)
      .filter((e) => isEmployeeActiveOnDate(e, date))
      .filter((e) => !branchId || branchId === 'ALL' || e.branchId === branchId)
      .filter((e) => !departmentId || e.departmentId === departmentId)
      .filter((e) => !shiftId || e.shiftId === shiftId)
      .filter((e) => {
        if (!q) return true;
        return (
          String(e.name || '').toLowerCase().includes(q) ||
          String(e.code || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));

    const recordsByEmp = new Map();
    for (const r of db[COLLECTION] || []) {
      if (r.companyId === companyId && r.date === date) {
        recordsByEmp.set(r.employeeId, r);
      }
    }

    const approvedLeaves = (db.leaveApplications || []).filter(
      (l) => l.companyId === companyId && l.status === 'Approved' && l.fromDate <= date && l.toDate >= date
    );
    const approvedOptHolidays = (db.optionalHolidayApplications || []).filter(
      (o) => o.companyId === companyId && o.status === 'Approved' && o.holidayDate === date
    );
    const holidays = (db.holidayCalendar || []).filter((h) => h.companyId === companyId);

    const rows = employees.map((emp) => {
      const shift = shiftMap[emp.shiftId] || null;
      const recordedRecord = recordsByEmp.get(emp.id) || null;
      const approvedLeave = approvedLeaves.find((l) => l.employeeId === emp.id) || null;
      const approvedOptionalHoliday = approvedOptHolidays.find((o) => o.employeeId === emp.id) || null;
      const holidayMap = buildHolidayLookup(holidays, emp.branchId);
      const publicHoliday = holidayMap.get(date) || null;

      const resolved = resolveEffectiveAttendanceStatus({
        dateISO: date,
        employee: emp,
        recordedRecord,
        approvedLeave,
        approvedOptionalHoliday,
        publicHoliday,
        weeklyOffDays,
        shift,
      });

      return {
        employeeId: emp.id,
        employeeCode: emp.code,
        employeeName: emp.name,
        branchId: emp.branchId,
        departmentId: emp.departmentId,
        departmentName: deptMap[emp.departmentId]?.name || emp.departmentName || '—',
        shiftId: emp.shiftId,
        shiftName: shift?.name || 'Not Configured',
        shift,
        date,
        status: resolved.effectiveStatus,
        recordedStatus: resolved.recordedStatus,
        checkInTime: resolved.checkInTime,
        checkOutTime: resolved.checkOutTime,
        remarks: resolved.remarks,
        workingHours: resolved.workingHours,
        punctuality: resolved.punctuality,
        hasLeaveConflict: resolved.hasLeaveConflict,
        isCalendarProtected: resolved.isCalendarProtected,
        lockedReason: resolved.lockedReason,
        recordId: resolved.recordId,
      };
    });

    const summary = {
      scheduled: rows.length,
      present: rows.filter((r) => ['Present', 'Work From Home', 'On Duty'].includes(r.status)).length,
      absent: rows.filter((r) => r.status === 'Absent').length,
      approvedLeave: rows.filter((r) => r.status === 'Approved Leave').length,
      halfDay: rows.filter((r) => r.status === 'Half Day').length,
      notMarked: rows.filter((r) => r.status === 'Not Marked').length,
      holidayOrOff: rows.filter((r) => r.status === 'Holiday' || r.status === 'Weekly Off').length,
    };

    return mockDelay({ date, rows, summary }, 50);
  },

  async saveAttendance({ companyId, records = [] }) {
    if (!USE_MOCK_API) {
      return apiClient.post('/payroll/attendance/save', { companyId, records });
    }
    const db = mockDataService.getDatabase();
    const existing = db[COLLECTION] || [];
    const shiftMap = Object.fromEntries((db.workShifts || []).map((s) => [s.id, s]));
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const actor = getActor();
    const nowIso = new Date().toISOString();

    const byCompositeKey = new Map();
    existing.forEach((rec) => {
      byCompositeKey.set(`${rec.companyId}::${rec.employeeId}::${rec.date}`, rec);
    });

    for (const item of records) {
      const emp = empMap[item.employeeId];
      if (!emp || emp.companyId !== companyId) {
        throw new Error(`Invalid employee "${item.employeeId}" for selected company.`);
      }
      if (!isEmployeeActiveOnDate(emp, item.date)) {
        throw new Error(`Cannot mark attendance for ${emp.name} outside employment period on ${item.date}.`);
      }

      const shift = shiftMap[emp.shiftId];
      if (item.checkInTime && item.checkOutTime && item.checkOutTime < item.checkInTime && !shift?.isOvernight) {
        throw new Error(
          `Check-out (${item.checkOutTime}) cannot precede Check-in (${item.checkInTime}) for ${emp.name} on a day shift.`
        );
      }

      const key = `${companyId}::${item.employeeId}::${item.date}`;
      const prev = byCompositeKey.get(key);

      if (item.status === 'Not Marked' && !item.checkInTime && !item.checkOutTime && !item.remarks) {
        byCompositeKey.delete(key);
        continue;
      }

      byCompositeKey.set(key, {
        id: prev?.id || `ATT-${item.employeeId}-${item.date.replace(/-/g, '')}`,
        companyId,
        employeeId: item.employeeId,
        branchId: emp.branchId,
        date: item.date,
        status: item.status || 'Not Marked',
        checkInTime: item.checkInTime || '',
        checkOutTime: item.checkOutTime || '',
        remarks: String(item.remarks || '').trim(),
        createdBy: prev?.createdBy || actor,
        createdAt: prev?.createdAt || nowIso,
        updatedBy: actor,
        updatedAt: nowIso,
      });
    }

    const updated = Array.from(byCompositeKey.values());
    mockDataService.saveCollection(COLLECTION, updated);
    return mockDelay({ savedCount: records.length }, 60);
  },

  async saveBulkAttendance({ companyId, date, rows = [], targetStatus = 'Present' }) {
    // Strictly skip approved leaves, holidays, weekly offs, or employees inactive on date
    const eligible = rows
      .filter((r) => !r.isCalendarProtected && r.status === 'Not Marked')
      .map((r) => ({
        employeeId: r.employeeId,
        date,
        status: targetStatus,
        checkInTime: r.checkInTime || r.shift?.startTime || '',
        checkOutTime: r.checkOutTime || r.shift?.endTime || '',
        remarks: r.remarks || 'Marked via bulk action',
      }));

    if (eligible.length === 0) {
      throw new Error(
        'No eligible Not Marked employees found in the current scope (approved leaves, holidays & weekly offs are protected).'
      );
    }

    return this.saveAttendance({ companyId, records: eligible });
  },

  async getMonthlyAttendance({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    statusFilter = 'all',
    year,
    month,
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/attendance/monthly', {
        params: { companyId, branchId, departmentId, employeeId, year, month },
      });
    }

    const db = mockDataService.getDatabase();
    const days = buildMonthDateList(year, month);
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const shiftMap = Object.fromEntries((db.workShifts || []).map((s) => [s.id, s]));
    const weeklyOffDays = db.payrollConfig?.weeklyOffDays || [0];

    const employees = (db.executives || [])
      .filter((e) => !companyId || e.companyId === companyId)
      .filter((e) => isEmployeeEligibleInMonth(e, year, month))
      .filter((e) => !branchId || branchId === 'ALL' || e.branchId === branchId)
      .filter((e) => !departmentId || e.departmentId === departmentId)
      .filter((e) => !employeeId || e.id === employeeId)
      .sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));

    const recordMap = new Map();
    for (const r of db[COLLECTION] || []) {
      if (r.companyId === companyId) {
        recordMap.set(`${r.employeeId}::${r.date}`, r);
      }
    }

    const approvedLeaves = (db.leaveApplications || []).filter(
      (l) => l.companyId === companyId && l.status === 'Approved'
    );
    const approvedOptHolidays = (db.optionalHolidayApplications || []).filter(
      (o) => o.companyId === companyId && o.status === 'Approved'
    );
    const holidays = (db.holidayCalendar || []).filter((h) => h.companyId === companyId);

    const matrixRows = employees
      .map((emp) => {
        const shift = shiftMap[emp.shiftId] || null;
        const holidayMap = buildHolidayLookup(holidays, emp.branchId);
        const empLeaves = approvedLeaves.filter((l) => l.employeeId === emp.id);
        const empOpts = approvedOptHolidays.filter((o) => o.employeeId === emp.id);

        const cells = days.map((d) => {
          const rec = recordMap.get(`${emp.id}::${d.iso}`) || null;
          const leave = empLeaves.find((l) => l.fromDate <= d.iso && l.toDate >= d.iso) || null;
          const opt = empOpts.find((o) => o.holidayDate === d.iso) || null;
          const pubHol = holidayMap.get(d.iso) || null;

          return resolveEffectiveAttendanceStatus({
            dateISO: d.iso,
            employee: emp,
            recordedRecord: rec,
            approvedLeave: leave,
            approvedOptionalHoliday: opt,
            publicHoliday: pubHol,
            weeklyOffDays,
            shift,
          });
        });

        const summary = calculateMonthlyAttendanceSummary(cells);
        return {
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.name,
          branchId: emp.branchId,
          departmentId: emp.departmentId,
          departmentName: deptMap[emp.departmentId]?.name || emp.departmentName || '—',
          shift,
          cells,
          summary,
        };
      })
      .filter((row) => {
        if (!statusFilter || statusFilter === 'all') return true;
        return row.cells.some((c) => c.effectiveStatus === statusFilter);
      });

    return mockDelay({ year, month, days, rows: matrixRows }, 65);
  },

  async getEmployeeAttendanceHistory(employeeId, companyId, year, month) {
    const res = await this.getMonthlyAttendance({
      companyId,
      employeeId,
      year,
      month,
    });
    return res.rows[0] || null;
  },
};
