import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { triggerCsvDownload } from './clientBillReportService';
import { attendanceService } from './attendanceService';
import { resolveEffectiveAttendanceStatus } from '../utils/attendanceCalculationUtils';
import { enumerateDateRangeISO, getPayrollTodayISO } from '../utils/payrollDateUtils';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

export const ATTENDANCE_REPORT_TYPES = [
  { value: 'daily', label: 'Daily Attendance Report' },
  { value: 'monthly', label: 'Monthly Attendance Report' },
  { value: 'employee', label: 'Employee-wise Attendance Report' },
  { value: 'department', label: 'Department-wise Attendance Report' },
  { value: 'late', label: 'Late Arrival Report' },
  { value: 'absent', label: 'Absence Report' },
  { value: 'unmarked', label: 'Unmarked Attendance Report' },
];

export const attendanceReportService = {
  async getAttendanceReport({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    fromDate = getPayrollTodayISO().slice(0, 8) + '01',
    toDate = getPayrollTodayISO(),
    attendanceStatus = 'all',
    reportType = 'employee',
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/attendance/reports', {
        params: { companyId, branchId, departmentId, employeeId, fromDate, toDate, reportType },
      });
    }

    const db = mockDataService.getDatabase();
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const shiftMap = Object.fromEntries((db.workShifts || []).map((s) => [s.id, s]));
    const weeklyOffDays = db.payrollConfig?.weeklyOffDays || [0];

    const dates = enumerateDateRangeISO(fromDate, toDate);
    const employees = (db.executives || [])
      .filter((e) => !companyId || e.companyId === companyId)
      .filter((e) => !branchId || branchId === 'ALL' || e.branchId === branchId)
      .filter((e) => !departmentId || e.departmentId === departmentId)
      .filter((e) => !employeeId || e.id === employeeId);

    const recordMap = new Map();
    for (const r of db.attendanceRecords || []) {
      if (r.companyId === companyId) recordMap.set(`${r.employeeId}::${r.date}`, r);
    }
    const approvedLeaves = (db.leaveApplications || []).filter(
      (l) => l.companyId === companyId && l.status === 'Approved'
    );
    const approvedOpts = (db.optionalHolidayApplications || []).filter(
      (o) => o.companyId === companyId && o.status === 'Approved'
    );
    const holidays = (db.holidayCalendar || []).filter(
      (h) => h.companyId === companyId && h.status !== 'Inactive' && h.holidayType !== 'Optional Holiday'
    );

    const detailedRows = [];
    for (const dateISO of dates) {
      for (const emp of employees) {
        const shift = shiftMap[emp.shiftId] || null;
        const pubHol = holidays.find(
          (h) =>
            h.date === dateISO &&
            ((h.applicableBranches || ['ALL']).includes('ALL') ||
              (h.applicableBranches || []).includes(emp.branchId))
        );
        const rec = recordMap.get(`${emp.id}::${dateISO}`) || null;
        const leave = approvedLeaves.find(
          (l) => l.employeeId === emp.id && l.fromDate <= dateISO && l.toDate >= dateISO
        );
        const opt = approvedOpts.find(
          (o) => o.employeeId === emp.id && o.holidayDate === dateISO
        );

        const resolved = resolveEffectiveAttendanceStatus({
          dateISO,
          employee: emp,
          recordedRecord: rec,
          approvedLeave: leave,
          approvedOptionalHoliday: opt,
          publicHoliday: pubHol,
          weeklyOffDays,
          shift,
        });
        if (!resolved.activeOnDate) continue;
        if (attendanceStatus !== 'all' && resolved.effectiveStatus !== attendanceStatus) continue;

        detailedRows.push({
          id: `${emp.id}-${dateISO}`,
          date: dateISO,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.name,
          branchId: emp.branchId,
          departmentId: emp.departmentId,
          departmentName: deptMap[emp.departmentId]?.name || emp.departmentName || '—',
          status: resolved.effectiveStatus,
          checkInTime: resolved.checkInTime,
          checkOutTime: resolved.checkOutTime,
          workingHours: resolved.workingHours.formatted,
          isLateArrival: resolved.punctuality.isLateArrival,
          lateMinutes: resolved.punctuality.lateMinutes,
          isEarlyDeparture: resolved.punctuality.isEarlyDeparture,
          hasLeaveConflict: resolved.hasLeaveConflict,
          remarks: resolved.remarks || resolved.lockedReason || '',
        });
      }
    }

    let outputRows = detailedRows;

    if (reportType === 'late') {
      outputRows = detailedRows.filter((r) => r.isLateArrival);
    } else if (reportType === 'absent') {
      outputRows = detailedRows.filter((r) => r.status === 'Absent');
    } else if (reportType === 'unmarked') {
      outputRows = detailedRows.filter((r) => r.status === 'Not Marked');
    } else if (reportType === 'employee' || reportType === 'monthly') {
      const grouped = new Map();
      for (const r of detailedRows) {
        const g = grouped.get(r.employeeId) || {
          employeeId: r.employeeId,
          employeeCode: r.employeeCode,
          employeeName: r.employeeName,
          branchId: r.branchId,
          departmentName: r.departmentName,
          present: 0,
          absent: 0,
          leave: 0,
          halfDay: 0,
          unmarked: 0,
          lateCount: 0,
          offOrHoliday: 0,
        };
        if (['Present', 'Work From Home', 'On Duty'].includes(r.status)) g.present += 1;
        else if (r.status === 'Absent') g.absent += 1;
        else if (r.status === 'Approved Leave') g.leave += 1;
        else if (r.status === 'Half Day') g.halfDay += 1;
        else if (r.status === 'Not Marked') g.unmarked += 1;
        else g.offOrHoliday += 1;
        if (r.isLateArrival) g.lateCount += 1;
        grouped.set(r.employeeId, g);
      }
      outputRows = Array.from(grouped.values());
    } else if (reportType === 'department') {
      const grouped = new Map();
      for (const r of detailedRows) {
        const g = grouped.get(r.departmentName) || {
          departmentName: r.departmentName,
          employees: new Set(),
          present: 0,
          absent: 0,
          leave: 0,
          halfDay: 0,
          unmarked: 0,
          lateCount: 0,
        };
        g.employees.add(r.employeeId);
        if (['Present', 'Work From Home', 'On Duty'].includes(r.status)) g.present += 1;
        else if (r.status === 'Absent') g.absent += 1;
        else if (r.status === 'Approved Leave') g.leave += 1;
        else if (r.status === 'Half Day') g.halfDay += 1;
        else if (r.status === 'Not Marked') g.unmarked += 1;
        if (r.isLateArrival) g.lateCount += 1;
        grouped.set(r.departmentName, g);
      }
      outputRows = Array.from(grouped.values()).map((d) => ({
        ...d,
        employeeCount: d.employees.size,
        employees: undefined,
      }));
    }

    const totals = {
      records: detailedRows.length,
      present: detailedRows.filter((r) => ['Present', 'Work From Home', 'On Duty'].includes(r.status)).length,
      absent: detailedRows.filter((r) => r.status === 'Absent').length,
      leave: detailedRows.filter((r) => r.status === 'Approved Leave').length,
      halfDay: detailedRows.filter((r) => r.status === 'Half Day').length,
      unmarked: detailedRows.filter((r) => r.status === 'Not Marked').length,
      lateArrivals: detailedRows.filter((r) => r.isLateArrival).length,
    };

    return mockDelay({ reportType, fromDate, toDate, rows: outputRows, totals }, 60);
  },

  exportReportCsv({ reportType, rows = [], fromDate, toDate }) {
    if (reportType === 'department') {
      triggerCsvDownload(
        `attendance-dept-${fromDate}-to-${toDate}.csv`,
        ['Department', 'Employees', 'Present', 'Absent', 'Approved Leave', 'Half Day', 'Late Arrivals', 'Unmarked'],
        rows.map((r) => [r.departmentName, r.employeeCount, r.present, r.absent, r.leave, r.halfDay, r.lateCount, r.unmarked])
      );
      return;
    }
    if (reportType === 'employee' || reportType === 'monthly') {
      triggerCsvDownload(
        `attendance-emp-${fromDate}-to-${toDate}.csv`,
        ['Code', 'Employee Name', 'Branch', 'Department', 'Present', 'Absent', 'Leave', 'Half Day', 'Late', 'Unmarked'],
        rows.map((r) => [r.employeeCode, r.employeeName, r.branchId, r.departmentName, r.present, r.absent, r.leave, r.halfDay, r.lateCount, r.unmarked])
      );
      return;
    }
    triggerCsvDownload(
      `attendance-${reportType}-${fromDate}-to-${toDate}.csv`,
      ['Date', 'Code', 'Employee Name', 'Branch', 'Department', 'Status', 'Check In', 'Check Out', 'Hours', 'Late Arrival', 'Remarks'],
      rows.map((r) => [
        formatDateDDMMYYYY(r.date),
        r.employeeCode,
        r.employeeName,
        r.branchId,
        r.departmentName,
        r.status,
        r.checkInTime || '-',
        r.checkOutTime || '-',
        r.workingHours,
        r.isLateArrival ? `Yes (${r.lateMinutes}m)` : 'No',
        r.remarks,
      ])
    );
  },

  async downloadReportPdf({ company, reportType, rows = [], fromDate, toDate }) {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 56, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — ${ATTENDANCE_REPORT_TYPES.find((t) => t.value === reportType)?.label || 'Attendance Report'}`, 28, 25);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Period: ${formatDateDDMMYYYY(fromDate)} to ${formatDateDDMMYYYY(toDate)}`, 28, 42);

    const isEmp = reportType === 'employee' || reportType === 'monthly';
    const isDept = reportType === 'department';
    const head = isDept
      ? [['Department', 'Employees', 'Present', 'Absent', 'Leave', 'Half Day', 'Late Arrivals', 'Unmarked']]
      : isEmp
        ? [['Code', 'Employee', 'Branch', 'Department', 'Present', 'Absent', 'Leave', 'Half Day', 'Late', 'Unmarked']]
        : [['Date', 'Code', 'Employee', 'Branch', 'Department', 'Status', 'In', 'Out', 'Hours', 'Remarks']];
    const body = isDept
      ? rows.map((r) => [r.departmentName, String(r.employeeCount), String(r.present), String(r.absent), String(r.leave), String(r.halfDay), String(r.lateCount), String(r.unmarked)])
      : isEmp
        ? rows.map((r) => [r.employeeCode, r.employeeName, r.branchId, r.departmentName, String(r.present), String(r.absent), String(r.leave), String(r.halfDay), String(r.lateCount), String(r.unmarked)])
        : rows.map((r) => [formatDateDDMMYYYY(r.date), r.employeeCode, r.employeeName, r.branchId, r.departmentName, r.status, r.checkInTime || '-', r.checkOutTime || '-', r.workingHours, r.remarks]);

    autoTable(doc, {
      startY: 72,
      head,
      body,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });

    doc.save(`attendance-${reportType}-${fromDate}.pdf`);
  },

  getMonthlyMatrixData: attendanceService.getMonthlyAttendance.bind(attendanceService),
};
