import { mockDelay } from './apiClient';
import { triggerCsvDownload } from './clientBillReportService';
import { employeeService } from './employeeService';
import { attendanceReportService } from './attendanceReportService';
import { leaveService } from './leaveService';
import { optionalHolidayService } from './optionalHolidayService';
import { leaveBalanceService } from './leaveBalanceService';
import { holidayCalendarService } from './holidayCalendarService';
import { payslipService } from './payslipService';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { getPayrollTodayISO } from '../utils/payrollDateUtils';

export const PAYROLL_REPORT_CATALOG = [
  { key: 'employee_register', label: 'Employee Register', group: 'Core HR', salaryRequired: false },
  { key: 'daily_attendance', label: 'Daily Attendance Report', group: 'Attendance', salaryRequired: false },
  { key: 'monthly_attendance', label: 'Monthly Attendance Report', group: 'Attendance', salaryRequired: false },
  { key: 'dept_attendance', label: 'Department-wise Attendance Report', group: 'Attendance', salaryRequired: false },
  { key: 'leave_applications', label: 'Leave Application Register', group: 'Leave & Holidays', salaryRequired: false },
  { key: 'leave_approvals', label: 'Leave Approval Register', group: 'Leave & Holidays', salaryRequired: false },
  { key: 'optional_holidays', label: 'Optional Holiday Register', group: 'Leave & Holidays', salaryRequired: false },
  { key: 'leave_balances', label: 'Leave Balance Report', group: 'Leave & Holidays', salaryRequired: false },
  { key: 'holiday_calendar', label: 'Holiday Calendar Report', group: 'Leave & Holidays', salaryRequired: false },
  { key: 'salary_register', label: 'Salary Register (Demo)', group: 'Salary & Payroll (Optional)', salaryRequired: true },
  { key: 'employee_salary', label: 'Employee-wise Salary Report (Demo)', group: 'Salary & Payroll (Optional)', salaryRequired: true },
  { key: 'dept_payroll', label: 'Department-wise Payroll Report (Demo)', group: 'Salary & Payroll (Optional)', salaryRequired: true },
  { key: 'earnings_deductions', label: 'Earnings & Deductions Report (Demo)', group: 'Salary & Payroll (Optional)', salaryRequired: true },
  { key: 'loss_of_pay', label: 'Loss of Pay Report (Demo)', group: 'Salary & Payroll (Optional)', salaryRequired: true },
  { key: 'payroll_summary', label: 'Payroll Summary Report (Demo)', group: 'Salary & Payroll (Optional)', salaryRequired: true },
];

export const payrollReportService = {
  async getPayrollReport({
    reportKey = 'employee_register',
    companyId,
    branchId = 'ALL',
    departmentId = '',
    fromDate = getPayrollTodayISO().slice(0, 8) + '01',
    toDate = getPayrollTodayISO(),
    year = new Date().getFullYear(),
    month = new Date().getMonth() + 1,
  }) {
    let columns = [];
    let rows = [];

    switch (reportKey) {
      case 'employee_register': {
        const list = await employeeService.getEmployees({ companyId, branchId, departmentId });
        columns = ['Code', 'Name', 'Branch', 'Department', 'Designation', 'Type', 'Joining Date', 'Status'];
        rows = list.map((e) => [e.code, e.name, e.branchId, e.departmentName, e.designation, e.employmentType, formatDateDDMMYYYY(e.joiningDate), e.status]);
        break;
      }
      case 'daily_attendance':
      case 'monthly_attendance':
      case 'dept_attendance': {
        const type =
          reportKey === 'daily_attendance'
            ? 'daily'
            : reportKey === 'dept_attendance'
              ? 'department'
              : 'monthly';
        const res = await attendanceReportService.getAttendanceReport({
          companyId,
          branchId,
          departmentId,
          fromDate,
          toDate,
          reportType: type,
        });
        if (type === 'department') {
          columns = ['Department', 'Employees', 'Present', 'Absent', 'Leave', 'Half Day', 'Late', 'Unmarked'];
          rows = res.rows.map((r) => [r.departmentName, r.employeeCount, r.present, r.absent, r.leave, r.halfDay, r.lateCount, r.unmarked]);
        } else if (type === 'monthly') {
          columns = ['Code', 'Employee', 'Branch', 'Department', 'Present', 'Absent', 'Leave', 'Half Day', 'Late', 'Unmarked'];
          rows = res.rows.map((r) => [r.employeeCode, r.employeeName, r.branchId, r.departmentName, r.present, r.absent, r.leave, r.halfDay, r.lateCount, r.unmarked]);
        } else {
          columns = ['Date', 'Code', 'Employee', 'Branch', 'Department', 'Status', 'In', 'Out', 'Hours'];
          rows = res.rows.map((r) => [formatDateDDMMYYYY(r.date), r.employeeCode, r.employeeName, r.branchId, r.departmentName, r.status, r.checkInTime || '-', r.checkOutTime || '-', r.workingHours]);
        }
        break;
      }
      case 'leave_applications':
      case 'leave_approvals': {
        const list = await leaveService.getLeaveApplications({
          companyId,
          branchId,
          departmentId,
          status: reportKey === 'leave_approvals' ? 'Approved' : 'all',
        });
        columns = ['App No', 'Employee', 'Dept', 'Leave Type', 'From', 'To', 'Days', 'Status', 'Remarks'];
        rows = list.map((l) => [l.applicationNumber, l.employeeName, l.departmentName, l.leaveTypeName, formatDateDDMMYYYY(l.fromDate), formatDateDDMMYYYY(l.toDate), l.requestedDays, l.status, l.approvalRemarks || l.reason]);
        break;
      }
      case 'optional_holidays': {
        const list = await optionalHolidayService.getOptionalHolidayApplications({ companyId, branchId, departmentId });
        columns = ['App No', 'Employee', 'Branch', 'Optional Holiday', 'Holiday Date', 'Status'];
        rows = list.map((o) => [o.applicationNumber, o.employeeName, o.branchId, o.holidayName, formatDateDDMMYYYY(o.holidayDate), o.status]);
        break;
      }
      case 'leave_balances': {
        const list = await leaveBalanceService.getLeaveBalanceReport({
          companyId,
          branchId,
          departmentId,
          asOnDate: toDate,
        });
        columns = ['Code', 'Employee', 'Department', 'Leave Type', 'Opening', 'Accrued', 'Taken', 'Pending', 'Available'];
        rows = list.map((b) => [b.employeeCode, b.employeeName, b.departmentName, b.leaveTypeName, b.openingBalance, b.accruedLeave, b.approvedTaken, b.pendingRequestedDays, b.availableBalance]);
        break;
      }
      case 'holiday_calendar': {
        const list = await holidayCalendarService.getHolidayCalendar({ companyId, branchId, year: String(year) });
        columns = ['Date', 'Holiday Name', 'Type', 'Branches', 'Description'];
        rows = list.map((h) => [formatDateDDMMYYYY(h.date), h.name, h.holidayType, (h.applicableBranches || ['ALL']).join(', '), h.description || '—']);
        break;
      }
      case 'salary_register':
      case 'employee_salary':
      case 'earnings_deductions':
      case 'loss_of_pay':
      case 'dept_payroll':
      case 'payroll_summary': {
        const slips = await payslipService.getPayslips({ companyId, branchId, departmentId, year, month });
        if (reportKey === 'dept_payroll' || reportKey === 'payroll_summary') {
          const deptAgg = new Map();
          slips.forEach((s) => {
            const key = reportKey === 'payroll_summary' ? s.periodLabel : s.departmentName;
            const cur = deptAgg.get(key) || { label: key, count: 0, gross: 0, ded: 0, net: 0 };
            cur.count += 1;
            cur.gross += Number(s.grossEarnings || 0);
            cur.ded += Number(s.totalDeductions || 0);
            cur.net += Number(s.netPay || 0);
            deptAgg.set(key, cur);
          });
          columns = [reportKey === 'payroll_summary' ? 'Payroll Period' : 'Department', 'Employees', 'Gross Earnings', 'Total Deductions', 'Net Pay'];
          rows = Array.from(deptAgg.values()).map((d) => [d.label, d.count, d.gross.toFixed(2), d.ded.toFixed(2), d.net.toFixed(2)]);
        } else {
          columns = ['Payslip No', 'Employee', 'Dept', 'Paid Days', 'Unpaid Days', 'Gross Earnings', 'Deductions', 'Net Pay', 'Status'];
          rows = slips.map((s) => [s.payslipNumber, s.employeeName, s.departmentName, s.paidDays, s.unpaidDays, s.grossEarnings.toFixed(2), s.totalDeductions.toFixed(2), s.netPay.toFixed(2), s.status]);
        }
        break;
      }
      default:
        break;
    }

    return mockDelay({ reportKey, columns, rows }, 50);
  },

  exportCsv(reportKey, columns, rows) {
    triggerCsvDownload(`payroll-${reportKey}-${getPayrollTodayISO()}.csv`, columns, rows);
  },

  async downloadPdf(company, reportTitle, columns, rows) {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 56, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — ${reportTitle}`, 28, 32);

    autoTable(doc, {
      startY: 70,
      head: [columns],
      body: rows.map((r) => r.map((c) => String(c ?? ''))),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });
    doc.save(`${reportTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
  },
};
