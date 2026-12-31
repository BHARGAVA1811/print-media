using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Payroll;

public sealed class PayrollConfigDto
{
    public string CompanyId { get; init; } = string.Empty;
    public bool SalaryModuleEnabled { get; init; }
    public string DefaultProrationBasis { get; init; } = "CALENDAR_DAYS";
    public IReadOnlyList<int> WeeklyOffDays { get; init; } = [0];
    public string LeavePolicyPeriod { get; init; } = "2026-2027";
}

public sealed class UpdatePayrollConfigRequestDto
{
    public string? CompanyId { get; init; }
    public bool? SalaryModuleEnabled { get; init; }
    public string? DefaultProrationBasis { get; init; }
    public IReadOnlyList<int>? WeeklyOffDays { get; init; }
    public string? LeavePolicyPeriod { get; init; }
}

public sealed class PayrollBranchOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string BranchRecordId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public bool IsDefault { get; init; }
}

public sealed class DepartmentDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
}

public sealed class DesignationDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
}

public sealed class WorkShiftDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string StartTime { get; init; } = string.Empty;
    public string EndTime { get; init; } = string.Empty;
    public int GraceInMinutes { get; init; }
    public int GraceOutMinutes { get; init; }
    public int BreakMinutes { get; init; }
    public bool IsOvernight { get; init; }
}

public sealed class EmployeeMastersResponseDto
{
    public IReadOnlyList<PayrollBranchOptionDto> Branches { get; init; } = [];
    public IReadOnlyList<DepartmentDto> Departments { get; init; } = [];
    public IReadOnlyList<DesignationDto> Designations { get; init; } = [];
    public IReadOnlyList<WorkShiftDto> Shifts { get; init; } = [];
    public IReadOnlyList<string> EmploymentTypes { get; init; } = [];
    public IReadOnlyList<string> Statuses { get; init; } = [];
}

public sealed class EmployeeQueryDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? DepartmentId { get; init; }
    public string? Designation { get; init; }
    public string? EmploymentType { get; init; }
    public string? Status { get; init; }
    public string? Search { get; init; }
}

public sealed class EmployeeSummaryDto
{
    public int MatchingProfiles { get; init; }
    public int ActiveOrOnNotice { get; init; }
    public int OnNoticeCount { get; init; }
    public int LeaveEligibleCount { get; init; }
}

public sealed class EmployeeDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string BranchName { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string DepartmentId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = string.Empty;
    public string? Designation { get; init; }
    public string EmploymentType { get; init; } = "Permanent";
    public string JoiningDate { get; init; } = string.Empty;
    public string ShiftId { get; init; } = string.Empty;
    public string ShiftName { get; init; } = string.Empty;
    public WorkShiftDto? Shift { get; init; }
    public string? ReportingManagerId { get; init; }
    public string ReportingManagerName { get; init; } = "—";
    public string Status { get; init; } = "Active";
    public string? ExitDate { get; init; }
    public string? Email { get; init; }
    public string? Mobile { get; init; }
    public string? Address { get; init; }
    public bool LeaveEligible { get; init; }
    public bool PayrollEligible { get; init; }
    public bool OptionalHolidayEligible { get; init; }
    public bool HasHistoricalRecords { get; init; }
    public string? CreatedBy { get; init; }
    public string CreatedAtUtc { get; init; } = string.Empty;
    public string? UpdatedBy { get; init; }
    public string? UpdatedAtUtc { get; init; }
    public string RowVersion { get; init; } = string.Empty;
}

public sealed class CreateEmployeeRequestDto
{
    public string? CompanyId { get; init; }

    [MaxLength(32)]
    public string? Code { get; init; }

    [Required(ErrorMessage = "Full Name is required.")]
    [MaxLength(150)]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "Branch is required.")]
    [MaxLength(64)]
    public string BranchId { get; init; } = string.Empty;

    [Required(ErrorMessage = "Department is required.")]
    [MaxLength(64)]
    public string DepartmentId { get; init; } = string.Empty;

    [MaxLength(120)]
    public string? Designation { get; init; }

    [MaxLength(32)]
    public string? EmploymentType { get; init; } = "Permanent";

    [Required(ErrorMessage = "Joining Date is required.")]
    public string JoiningDate { get; init; } = string.Empty;

    [MaxLength(64)]
    public string? ShiftId { get; init; } = "SHF-DAY";

    [MaxLength(64)]
    public string? ReportingManagerId { get; init; }

    [MaxLength(32)]
    public string? Status { get; init; } = "Active";

    public string? ExitDate { get; init; }

    [MaxLength(200)]
    public string? Email { get; init; }

    [MaxLength(32)]
    public string? Mobile { get; init; }

    [MaxLength(500)]
    public string? Address { get; init; }

    public bool LeaveEligible { get; init; } = true;
    public bool PayrollEligible { get; init; } = true;
    public bool? OptionalHolidayEligible { get; init; }
}

public sealed class UpdateEmployeeRequestDto
{
    [Required(ErrorMessage = "Employee Code is required.")]
    [MaxLength(32)]
    public string Code { get; init; } = string.Empty;

    [Required(ErrorMessage = "Full Name is required.")]
    [MaxLength(150)]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "Branch is required.")]
    [MaxLength(64)]
    public string BranchId { get; init; } = string.Empty;

    [Required(ErrorMessage = "Department is required.")]
    [MaxLength(64)]
    public string DepartmentId { get; init; } = string.Empty;

    [MaxLength(120)]
    public string? Designation { get; init; }

    [MaxLength(32)]
    public string? EmploymentType { get; init; } = "Permanent";

    [Required(ErrorMessage = "Joining Date is required.")]
    public string JoiningDate { get; init; } = string.Empty;

    [MaxLength(64)]
    public string? ShiftId { get; init; }

    [MaxLength(64)]
    public string? ReportingManagerId { get; init; }

    [MaxLength(32)]
    public string? Status { get; init; } = "Active";

    public string? ExitDate { get; init; }

    [MaxLength(200)]
    public string? Email { get; init; }

    [MaxLength(32)]
    public string? Mobile { get; init; }

    [MaxLength(500)]
    public string? Address { get; init; }

    public bool LeaveEligible { get; init; } = true;
    public bool PayrollEligible { get; init; } = true;
    public bool? OptionalHolidayEligible { get; init; }
    public string? RowVersion { get; init; }
}

public sealed class UpdateEmployeeStatusRequestDto
{
    public string? Status { get; init; }
    public string? ExitDate { get; init; }
}

public sealed class PayrollDashboardQueryDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? DepartmentId { get; init; }
    public string? Date { get; init; }
}

public sealed class PayrollDashboardKpisDto
{
    public int TotalActiveEmployees { get; init; }
    public int PresentToday { get; init; }
    public int AbsentToday { get; init; }
    public int EmployeesOnLeave { get; init; }
    public int AttendanceNotMarked { get; init; }
    public int PendingLeaveApprovals { get; init; }
    public int PendingOptionalHolidayApprovals { get; init; }
    public decimal EstimatedPayroll { get; init; }
    public string PayrollProcessingStatus { get; init; } = "Not Processed";
}

public sealed class DepartmentSplitItemDto
{
    public string Department { get; init; } = string.Empty;
    public int Count { get; init; }
}

public sealed class AttendanceSnapshotDto
{
    public string Date { get; init; } = string.Empty;
    public int Scheduled { get; init; }
    public int Present { get; init; }
    public int ApprovedLeave { get; init; }
    public int Absent { get; init; }
    public int NotMarked { get; init; }
}

public sealed class PendingLeaveApprovalItemDto
{
    public string Id { get; init; } = string.Empty;
    public string ApplicationNumber { get; init; } = string.Empty;
    public string? EmployeeId { get; init; }
    public string EmployeeName { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string? DepartmentId { get; init; }
    public string LeaveTypeCode { get; init; } = string.Empty;
    public string LeaveTypeName { get; init; } = string.Empty;
    public string FromDate { get; init; } = string.Empty;
    public string ToDate { get; init; } = string.Empty;
    public decimal RequestedDays { get; init; }
    public bool IsHalfDay { get; init; }
    public string Status { get; init; } = "Pending Approval";
    public string? Reason { get; init; }
    public string? ApprovedDate { get; init; }
    public string? ApprovedBy { get; init; }
    public string? ApprovalRemarks { get; init; }
}

public sealed class LeaveDecisionRequestDto
{
    public string? ApprovedDate { get; set; }
    [MaxLength(500)]
    public string? Remarks { get; set; }
}

public sealed class HolidayDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string Date { get; init; } = string.Empty;
    public string HolidayType { get; init; } = "Public Holiday";
    public IReadOnlyList<string> ApplicableBranches { get; init; } = ["ALL"];
    public string? Description { get; init; }
}

public sealed class UnmarkedEmployeeDto
{
    public string EmployeeId { get; init; } = string.Empty;
    public string EmployeeCode { get; init; } = string.Empty;
    public string EmployeeName { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = string.Empty;
    public string Status { get; init; } = "Not Marked";
}

public sealed class PayrollDashboardResponseDto
{
    public string Date { get; init; } = string.Empty;
    public PayrollConfigDto Config { get; init; } = new();
    public IReadOnlyList<DepartmentDto> Departments { get; init; } = [];
    public PayrollDashboardKpisDto Kpis { get; init; } = new();
    public AttendanceSnapshotDto AttendanceSnapshot { get; init; } = new();
    public IReadOnlyList<DepartmentSplitItemDto> DepartmentDistribution { get; init; } = [];
    public IReadOnlyList<PendingLeaveApprovalItemDto> PendingLeaveApprovals { get; init; } = [];
    public IReadOnlyList<HolidayDto> UpcomingHolidays { get; init; } = [];
    public IReadOnlyList<UnmarkedEmployeeDto> UnmarkedEmployees { get; init; } = [];
    public string LastUpdated { get; init; } = string.Empty;
}

// ----------------------------------------------------------------------
// Daily Attendance Register & Edit Attendance Modal DTOs
// ----------------------------------------------------------------------

public sealed class DailyAttendanceQueryDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? DepartmentId { get; init; }
    public string? ShiftId { get; init; }
    public string? Date { get; init; }
    public string? Search { get; init; }
}

public sealed class WorkingHoursDto
{
    public bool Available { get; init; }
    public decimal? Hours { get; init; }
    public int? Minutes { get; init; }
    public string Formatted { get; init; } = "—";
    public bool IsIncomplete { get; init; }
    public string? Error { get; init; }
}

public sealed class PunctualityDto
{
    public bool Available { get; init; }
    public bool IsLateArrival { get; init; }
    public int LateMinutes { get; init; }
    public bool IsEarlyDeparture { get; init; }
    public int EarlyMinutes { get; init; }
}

public sealed class DailyAttendanceRowDto
{
    public string EmployeeId { get; init; } = string.Empty;
    public string EmployeeCode { get; init; } = string.Empty;
    public string EmployeeName { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string DepartmentId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = "—";
    public string ShiftId { get; init; } = string.Empty;
    public string ShiftName { get; init; } = "Not Configured";
    public WorkShiftDto? Shift { get; init; }
    public string Date { get; init; } = string.Empty;
    public string Status { get; init; } = "Not Marked";
    public string RecordedStatus { get; init; } = "Not Marked";
    public string ShortCode { get; init; } = "NM";
    public string CheckInTime { get; init; } = string.Empty;
    public string CheckOutTime { get; init; } = string.Empty;
    public string Remarks { get; init; } = string.Empty;
    public WorkingHoursDto WorkingHours { get; init; } = new();
    public PunctualityDto Punctuality { get; init; } = new();
    public bool HasLeaveConflict { get; init; }
    public bool IsCalendarProtected { get; init; }
    public string LockedReason { get; init; } = string.Empty;
    public string? RecordId { get; init; }
}

public sealed class DailyAttendanceSummaryDto
{
    public int Scheduled { get; init; }
    public int Present { get; init; }
    public int Absent { get; init; }
    public int ApprovedLeave { get; init; }
    public int HalfDay { get; init; }
    public int NotMarked { get; init; }
    public int HolidayOrOff { get; init; }
}

public sealed class DailyAttendanceResponseDto
{
    public string Date { get; init; } = string.Empty;
    public IReadOnlyList<DailyAttendanceRowDto> Rows { get; init; } = [];
    public DailyAttendanceSummaryDto Summary { get; init; } = new();
}

public sealed class AttendanceRecordInputDto
{
    [Required(ErrorMessage = "Employee ID is required.")]
    public string EmployeeId { get; init; } = string.Empty;

    [Required(ErrorMessage = "Attendance Date is required.")]
    public string Date { get; init; } = string.Empty;

    [Required(ErrorMessage = "Attendance Status is required.")]
    public string Status { get; init; } = "Not Marked";

    public string? CheckInTime { get; init; }
    public string? CheckOutTime { get; init; }

    [MaxLength(500)]
    public string? Remarks { get; init; }
}

public sealed class SaveAttendanceRequestDto
{
    public string? CompanyId { get; init; }

    [Required(ErrorMessage = "At least one attendance record is required.")]
    [MinLength(1, ErrorMessage = "At least one attendance record is required.")]
    public IReadOnlyList<AttendanceRecordInputDto> Records { get; init; } = [];
}

public sealed class SaveAttendanceResponseDto
{
    public int SavedCount { get; init; }
    public int DeletedCount { get; init; }
    public IReadOnlyList<DailyAttendanceRowDto> UpdatedRows { get; init; } = [];
}

public sealed class BulkAttendanceRequestDto
{
    public string? CompanyId { get; init; }

    [Required(ErrorMessage = "Attendance Date is required.")]
    public string Date { get; init; } = string.Empty;

    [Required(ErrorMessage = "At least one employee must be selected.")]
    [MinLength(1, ErrorMessage = "Select at least one employee.")]
    public IReadOnlyList<string> EmployeeIds { get; init; } = [];

    [Required(ErrorMessage = "Target status is required.")]
    public string TargetStatus { get; init; } = "Present";

    [MaxLength(500)]
    public string? Remarks { get; init; }
}

public sealed class BulkAttendanceSkippedItemDto
{
    public string EmployeeId { get; init; } = string.Empty;
    public string Reason { get; init; } = string.Empty;
}

public sealed class BulkAttendanceResponseDto
{
    public string Date { get; init; } = string.Empty;
    public string TargetStatus { get; init; } = string.Empty;
    public int UpdatedCount { get; init; }
    public int SkippedCount { get; init; }
    public IReadOnlyList<BulkAttendanceSkippedItemDto> Skipped { get; init; } = [];
}

public sealed class AttendanceStatusOptionDto
{
    public string Status { get; init; } = string.Empty;
    public string ShortCode { get; init; } = string.Empty;
}

public sealed class AttendanceFinancialYearOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public string ShortLabel { get; init; } = string.Empty;
    public string StartDate { get; init; } = string.Empty;
    public string EndDate { get; init; } = string.Empty;
}

public sealed class DailyAttendanceFiltersResponseDto
{
    public IReadOnlyList<PayrollBranchOptionDto> Branches { get; init; } = [];
    public IReadOnlyList<DepartmentDto> Departments { get; init; } = [];
    public IReadOnlyList<WorkShiftDto> Shifts { get; init; } = [];
    public IReadOnlyList<AttendanceStatusOptionDto> Statuses { get; init; } = [];
    public IReadOnlyList<AttendanceFinancialYearOptionDto> FinancialYears { get; init; } = [];
}

// ----------------------------------------------------------------------
// Monthly Attendance Matrix & Attendance Report DTOs
// ----------------------------------------------------------------------

public sealed class MonthlyAttendanceQueryDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? DepartmentId { get; init; }
    public string? EmployeeId { get; init; }
    public string? StatusFilter { get; init; } = "all";
    public int? Year { get; init; }
    public int? Month { get; init; }
}

public sealed class MonthDayInfoDto
{
    public int Day { get; init; }
    public string Iso { get; init; } = string.Empty;
    public string Weekday { get; init; } = string.Empty;
    public bool IsWeekend { get; init; }
}

public sealed class MonthlyAttendanceCellDto
{
    public string DateISO { get; init; } = string.Empty;
    public bool ActiveOnDate { get; init; }
    public string EffectiveStatus { get; init; } = "Not Marked";
    public string RecordedStatus { get; init; } = "Not Marked";
    public string ShortCode { get; init; } = "NM";
    public string LockedReason { get; init; } = string.Empty;
    public bool IsCalendarProtected { get; init; }
    public bool HasApprovedLeave { get; init; }
    public bool HasHoliday { get; init; }
    public bool IsWeeklyOff { get; init; }
    public bool HasLeaveConflict { get; init; }
    public string CheckInTime { get; init; } = string.Empty;
    public string CheckOutTime { get; init; } = string.Empty;
    public string Remarks { get; init; } = string.Empty;
    public WorkingHoursDto WorkingHours { get; init; } = new();
    public PunctualityDto Punctuality { get; init; } = new();
    public string? RecordId { get; init; }
}

public sealed class MonthlyAttendanceSummaryDto
{
    public int ActiveCalendarDays { get; init; }
    public int ScheduledWorkingDays { get; init; }
    public int PresentDays { get; init; }
    public int WfhDays { get; init; }
    public int OnDutyDays { get; init; }
    public int TotalWorkedPresent { get; init; }
    public int AbsentDays { get; init; }
    public int LeaveDays { get; init; }
    public int HalfDays { get; init; }
    public int WeeklyOffDays { get; init; }
    public int HolidayDays { get; init; }
    public int UnmarkedDays { get; init; }
    public int LateCount { get; init; }
    public int EarlyDepartureCount { get; init; }
    public int ConflictCount { get; init; }
    public decimal WorkedEquivalentDays { get; init; }
    public decimal AttendancePercentage { get; init; }
    public string PercentageBasis { get; init; } = string.Empty;
}

public sealed class MonthlyAttendanceRowDto
{
    public string EmployeeId { get; init; } = string.Empty;
    public string EmployeeCode { get; init; } = string.Empty;
    public string EmployeeName { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string DepartmentId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = "—";
    public WorkShiftDto? Shift { get; init; }
    public IReadOnlyList<MonthlyAttendanceCellDto> Cells { get; init; } = [];
    public MonthlyAttendanceSummaryDto Summary { get; init; } = new();
}

public sealed class MonthlyAttendanceResponseDto
{
    public int Year { get; init; }
    public int Month { get; init; }
    public IReadOnlyList<MonthDayInfoDto> Days { get; init; } = [];
    public IReadOnlyList<MonthlyAttendanceRowDto> Rows { get; init; } = [];
}

public sealed class MonthOptionDto
{
    public int Value { get; init; }
    public string Label { get; init; } = string.Empty;
}

public sealed class MonthlyAttendanceFiltersResponseDto
{
    public IReadOnlyList<MonthOptionDto> Months { get; init; } = [];
    public IReadOnlyList<int> Years { get; init; } = [];
    public IReadOnlyList<PayrollBranchOptionDto> Branches { get; init; } = [];
    public IReadOnlyList<DepartmentDto> Departments { get; init; } = [];
    public IReadOnlyList<AttendanceStatusOptionDto> Statuses { get; init; } = [];
}

public sealed class AttendanceReportQueryDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? DepartmentId { get; init; }
    public string? EmployeeId { get; init; }
    public string? FromDate { get; init; }
    public string? ToDate { get; init; }
    public string? AttendanceStatus { get; init; }
    public string? Status { get; init; }
    public string? ReportType { get; init; } = "monthly";
}

public sealed class AttendanceReportTypeOptionDto
{
    public string Value { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
}

public sealed class AttendanceReportRowDto
{
    // Detailed row fields (daily / late / absent / unmarked)
    public string? Id { get; init; }
    public string? Date { get; init; }
    public string? EmployeeId { get; init; }
    public string? EmployeeCode { get; init; }
    public string? EmployeeName { get; init; }
    public string? BranchId { get; init; }
    public string? DepartmentId { get; init; }
    public string DepartmentName { get; init; } = "—";
    public string? Status { get; init; }
    public string? CheckInTime { get; init; }
    public string? CheckOutTime { get; init; }
    public string? WorkingHours { get; init; }
    public bool? IsLateArrival { get; init; }
    public int? LateMinutes { get; init; }
    public bool? IsEarlyDeparture { get; init; }
    public bool? HasLeaveConflict { get; init; }
    public string? Remarks { get; init; }

    // Aggregated row fields (monthly / employee / department)
    public int? EmployeeCount { get; init; }
    public int? Present { get; init; }
    public int? Absent { get; init; }
    public int? Leave { get; init; }
    public int? HalfDay { get; init; }
    public int? Unmarked { get; init; }
    public int? LateCount { get; init; }
    public int? OffOrHoliday { get; init; }
}

public sealed class AttendanceReportTotalsDto
{
    public int Records { get; init; }
    public int Present { get; init; }
    public int Absent { get; init; }
    public int Leave { get; init; }
    public int HalfDay { get; init; }
    public int Unmarked { get; init; }
    public int LateArrivals { get; init; }
}

public sealed class AttendanceReportResponseDto
{
    public string ReportType { get; init; } = "monthly";
    public string FromDate { get; init; } = string.Empty;
    public string ToDate { get; init; } = string.Empty;
    public IReadOnlyList<AttendanceReportRowDto> Rows { get; init; } = [];
    public AttendanceReportTotalsDto Totals { get; init; } = new();
}
