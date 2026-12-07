import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { attendanceService } from './attendanceService';
import { leaveService } from './leaveService';
import { optionalHolidayService } from './optionalHolidayService';
import { holidayCalendarService } from './holidayCalendarService';
import { payrollProcessingService } from './payrollProcessingService';
import { getPayrollTodayISO } from '../utils/payrollDateUtils';

export const payrollService = {
  getConfigSync() {
    const db = mockDataService.getDatabase();
    return {
      salaryModuleEnabled: Boolean(db.payrollConfig?.salaryModuleEnabled),
      defaultProrationBasis: db.payrollConfig?.defaultProrationBasis || 'CALENDAR_DAYS',
      weeklyOffDays: db.payrollConfig?.weeklyOffDays || [0],
      leavePolicyPeriod: db.payrollConfig?.leavePolicyPeriod || '2026-2027',
    };
  },

  async setSalaryModuleEnabled(enabled) {
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      payrollConfig: {
        ...(cur.payrollConfig || {}),
        salaryModuleEnabled: Boolean(enabled),
      },
    }));
    const nextConfig = this.getConfigSync();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pay-config-changed', { detail: nextConfig }));
    }
    return mockDelay(nextConfig, 30);
  },

  async getPayrollDashboardSummary({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    date = getPayrollTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/dashboard', { params: { companyId, branchId, departmentId, date } });
    }

    const db = mockDataService.getDatabase();
    const config = this.getConfigSync();
    const dt = new Date(`${date}T00:00:00`);
    const year = dt.getFullYear();
    const month = dt.getMonth() + 1;

    const [daily, monthly, leaveApps, optApps, holidays, batches] = await Promise.all([
      attendanceService.getDailyAttendance({ companyId, branchId, departmentId, date }),
      attendanceService.getMonthlyAttendance({ companyId, branchId, departmentId, year, month }),
      leaveService.getLeaveApplications({ companyId, branchId, departmentId }),
      optionalHolidayService.getOptionalHolidayApplications({ companyId, branchId, departmentId }),
      holidayCalendarService.getHolidayCalendar({ companyId, branchId, year: String(year) }),
      payrollProcessingService.getPayrollBatches({ companyId, branchId, year, month }),
    ]);

    const pendingLeaves = leaveApps.filter((a) => a.status === 'Pending Approval');
    const pendingOptHolidays = optApps.filter((o) => o.status === 'Pending Approval');
    const unmarkedEmployees = daily.rows.filter((r) => r.status === 'Not Marked');
    const upcomingHolidays = holidays.filter((h) => h.date >= date).slice(0, 6);

    // Department distribution across scheduled active employees
    const deptCounts = new Map();
    for (const row of daily.rows) {
      const name = row.departmentName || 'General';
      deptCounts.set(name, (deptCounts.get(name) || 0) + 1);
    }
    const departmentDistribution = Array.from(deptCounts.entries()).map(([department, count]) => ({
      department,
      count,
    }));

    // Leave type distribution across applications
    const leaveTypeCounts = new Map();
    for (const app of leaveApps) {
      const k = app.leaveTypeName || app.leaveTypeCode || 'Other';
      leaveTypeCounts.set(k, (leaveTypeCounts.get(k) || 0) + 1);
    }
    const leaveTypeDistribution = Array.from(leaveTypeCounts.entries()).map(([leaveType, count]) => ({
      leaveType,
      count,
    }));

    // Weekly attendance overview (up to 7 days ending on `date`)
    const weekDays = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(dt.getTime());
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleString('en-IN', { weekday: 'short', day: '2-digit' });
      const dayMatches = monthly.rows
        .map((r) => r.cells.find((c) => c.dateISO === iso))
        .filter(Boolean);
      weekDays.push({
        date: iso,
        label,
        present: dayMatches.filter((c) => ['Present', 'Work From Home', 'On Duty'].includes(c.effectiveStatus)).length,
        absent: dayMatches.filter((c) => c.effectiveStatus === 'Absent').length,
        leave: dayMatches.filter((c) => c.effectiveStatus === 'Approved Leave').length,
        unmarked: dayMatches.filter((c) => c.effectiveStatus === 'Not Marked').length,
      });
    }

    // Monthly attendance trend across days of current month up to selected date
    const monthlyTrend = monthly.days
      .filter((d) => d.iso <= date)
      .slice(-14)
      .map((d) => {
        const dayCells = monthly.rows.map((r) => r.cells.find((c) => c.dateISO === d.iso)).filter(Boolean);
        return {
          day: String(d.day).padStart(2, '0'),
          present: dayCells.filter((c) => ['Present', 'Work From Home', 'On Duty'].includes(c.effectiveStatus)).length,
          leave: dayCells.filter((c) => c.effectiveStatus === 'Approved Leave').length,
          absent: dayCells.filter((c) => c.effectiveStatus === 'Absent').length,
        };
      });

    // Monthly leave applications grouped by month
    const monthLeaveMap = new Map();
    for (const app of leaveApps) {
      const ym = String(app.applicationDate || app.fromDate || '').slice(0, 7);
      if (!ym) continue;
      monthLeaveMap.set(ym, (monthLeaveMap.get(ym) || 0) + 1);
    }
    const monthlyLeaveApplications = Array.from(monthLeaveMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([monthKey, applications]) => ({ monthKey, applications }));

    // Optional salary metrics only calculated if salaryModuleEnabled
    const latestBatch = batches[0] || null;
    let estimatedPayroll = 0;
    if (config.salaryModuleEnabled) {
      if (latestBatch) {
        estimatedPayroll = Number(latestBatch.summary?.netPayable || 0);
      } else {
        const preview = await payrollProcessingService.calculatePayroll({
          companyId,
          branchId,
          departmentId,
          year,
          month,
        });
        estimatedPayroll = Number(preview.summary?.netPayable || 0);
      }
    }

    return mockDelay(
      {
        date,
        config,
        departments: (db.departments || []).filter((d) => !companyId || d.companyId === companyId),
        kpis: {
          totalActiveEmployees: daily.summary.scheduled,
          presentToday: daily.summary.present,
          absentToday: daily.summary.absent,
          employeesOnLeave: daily.summary.approvedLeave,
          attendanceNotMarked: daily.summary.notMarked,
          pendingLeaveApprovals: pendingLeaves.length,
          pendingOptionalHolidayApprovals: pendingOptHolidays.length,
          estimatedPayroll,
          payrollProcessingStatus: latestBatch?.status || 'Not Processed',
        },
        weeklyOverview: weekDays,
        monthlyTrend,
        departmentDistribution,
        leaveTypeDistribution,
        monthlyLeaveApplications,
        payrollBatches: config.salaryModuleEnabled ? batches : [],
        recentLeaveApplications: leaveApps.slice(0, 6),
        pendingLeaveApprovals: pendingLeaves.slice(0, 6),
        upcomingHolidays,
        unmarkedEmployees,
        lastUpdated: new Date().toISOString(),
      },
      75
    );
  },

  // Backward-compatible wrapper signatures preserved cleanly
  getAttendance: attendanceService.getDailyAttendance.bind(attendanceService),
  getLeaveApplications: leaveService.getLeaveApplications.bind(leaveService),
  getOptionalHolidayApplications:
    optionalHolidayService.getOptionalHolidayApplications.bind(optionalHolidayService),
};
