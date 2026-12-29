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
