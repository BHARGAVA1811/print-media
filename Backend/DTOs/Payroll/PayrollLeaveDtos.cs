using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Payroll;

public sealed class DepartmentDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public bool IsActive { get; init; } = true;
}

public sealed class EmployeeProfileDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string DepartmentId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = string.Empty;
    public string Designation { get; init; } = string.Empty;
    public string EmploymentType { get; init; } = "Permanent";
    public string JoiningDate { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
}

public sealed class LeavePolicyDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string LeaveTypeCode { get; init; } = string.Empty;
    public string LeaveTypeName { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string PolicyPeriod { get; init; } = "2026-2027";
    public decimal AnnualEntitlement { get; init; }
    public string AccrualFrequency { get; init; } = "Annual";
    public bool IsPaid { get; init; } = true;
    public bool AllowHalfDay { get; init; } = true;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
}

public sealed class UpsertLeavePolicyRequestDto
{
    public string? CompanyId { get; set; }

    [Required]
    [StringLength(16)]
    public string LeaveTypeCode { get; set; } = string.Empty;

    [Required]
    [StringLength(100)]
    public string LeaveTypeName { get; set; } = string.Empty;

    [Required]
    [StringLength(120)]
    public string Name { get; set; } = string.Empty;

    public string? PolicyPeriod { get; set; }

    [Range(0, 365)]
    public decimal AnnualEntitlement { get; set; }

    public string? AccrualFrequency { get; set; }
    public bool IsPaid { get; set; } = true;
    public bool AllowHalfDay { get; set; } = true;
    public string? Status { get; set; }
}

public sealed class LeaveBalanceRowDto
{
    public string EmployeeId { get; init; } = string.Empty;
    public string EmployeeCode { get; init; } = string.Empty;
    public string EmployeeName { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = string.Empty;
    public string LeaveTypeCode { get; init; } = string.Empty;
    public string LeaveTypeName { get; init; } = string.Empty;
    public decimal Credits { get; init; }
    public decimal Taken { get; init; }
    public decimal Pending { get; init; }
    public decimal Available { get; init; }
}

public sealed class LeaveLedgerEntryDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string EmployeeId { get; init; } = string.Empty;
    public string LeaveTypeCode { get; init; } = string.Empty;
    public string PolicyPeriod { get; init; } = string.Empty;
    public string TransactionDate { get; init; } = string.Empty;
    public string TransactionType { get; init; } = string.Empty;
    public decimal Days { get; init; }
    public string ApplicationId { get; init; } = string.Empty;
    public string Remarks { get; init; } = string.Empty;
}

public sealed class LeaveApplicationDto
{
    public string Id { get; init; } = string.Empty;
    public string ApplicationNumber { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string DepartmentId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = string.Empty;
    public string EmployeeId { get; init; } = string.Empty;
    public string EmployeeCode { get; init; } = string.Empty;
    public string EmployeeName { get; init; } = string.Empty;
    public string LeaveTypeCode { get; init; } = string.Empty;
    public string LeaveTypeName { get; init; } = string.Empty;
    public string ApplicationDate { get; init; } = string.Empty;
    public string FromDate { get; init; } = string.Empty;
    public string ToDate { get; init; } = string.Empty;
    public bool IsHalfDay { get; init; }
    public string HalfDaySession { get; init; } = string.Empty;
    public decimal RequestedDays { get; init; }
    public decimal PaidDays { get; init; }
    public decimal LopDays { get; init; }
    public string Reason { get; init; } = string.Empty;
    public string AddressDuringLeave { get; init; } = string.Empty;
    public string ContactPhone { get; init; } = string.Empty;
    public string Status { get; init; } = "Pending Approval";
    public string ApprovedDate { get; init; } = string.Empty;
    public string ApprovedBy { get; init; } = string.Empty;
    public string ApprovalRemarks { get; init; } = string.Empty;
}

public sealed class CalculateLeaveDaysRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? EmployeeId { get; set; }
    public string LeaveTypeCode { get; set; } = "CL";
    public string FromDate { get; set; } = string.Empty;
    public string ToDate { get; set; } = string.Empty;
    public bool IsHalfDay { get; set; }
}

public sealed class CalculateLeaveDaysResponseDto
{
    public decimal RequestedDays { get; init; }
    public decimal AvailableBalance { get; init; }
    public decimal PaidDays { get; init; }
    public decimal LopDays { get; init; }
    public int ExcludedWeekOffs { get; init; }
    public int ExcludedHolidays { get; init; }
}

public sealed class UpsertLeaveApplicationRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? DepartmentId { get; set; }

    [Required(ErrorMessage = "Employee is required.")]
    public string EmployeeId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Leave type is required.")]
    public string LeaveTypeCode { get; set; } = string.Empty;

    public string? ApplicationDate { get; set; }

    [Required(ErrorMessage = "Leave From Date is required.")]
    public string FromDate { get; set; } = string.Empty;

    [Required(ErrorMessage = "Leave To Date is required.")]
    public string ToDate { get; set; } = string.Empty;

    public bool IsHalfDay { get; set; }
    public string? HalfDaySession { get; set; }

    [Required(ErrorMessage = "Reason is required.")]
    [StringLength(500)]
    public string Reason { get; set; } = string.Empty;

    [StringLength(300)]
    public string? AddressDuringLeave { get; set; }

    [StringLength(32)]
    public string? ContactPhone { get; set; }

    public bool SaveAsDraft { get; set; }
}

public sealed class LeaveDecisionRequestDto
{
    public string? ApprovedDate { get; set; }
    public string? Remarks { get; set; }
}

public sealed class BulkLeaveDecisionRequestDto
{
    [MinLength(1)]
    public List<string> ApplicationIds { get; set; } = [];
    public string Decision { get; set; } = "Approve"; // Approve | Reject
    public string? ApprovedDate { get; set; }
    public string? Remarks { get; set; }
}

public sealed class HolidayCalendarDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string Date { get; init; } = string.Empty;
    public string HolidayType { get; init; } = "Public Holiday";
    public string ApplicableBranches { get; init; } = "ALL";
    public bool IsOptionalQuota { get; init; }
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
}

public sealed class UpsertHolidayRequestDto
{
    public string? CompanyId { get; set; }

    [Required(ErrorMessage = "Holiday name is required.")]
    [StringLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Holiday date is required.")]
    public string Date { get; set; } = string.Empty;

    public string? HolidayType { get; set; }
    public string? ApplicableBranches { get; set; }
    public bool IsOptionalQuota { get; set; }
    public string? Status { get; set; }
}

public sealed class OptionalHolidayApplicationDto
{
    public string Id { get; init; } = string.Empty;
    public string ApplicationNumber { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string DepartmentId { get; init; } = string.Empty;
    public string DepartmentName { get; init; } = string.Empty;
    public string EmployeeId { get; init; } = string.Empty;
    public string EmployeeCode { get; init; } = string.Empty;
    public string EmployeeName { get; init; } = string.Empty;
    public string HolidayId { get; init; } = string.Empty;
    public string HolidayName { get; init; } = string.Empty;
    public string HolidayDate { get; init; } = string.Empty;
    public string ApplicationDate { get; init; } = string.Empty;
    public string Remarks { get; init; } = string.Empty;
    public string Status { get; init; } = "Pending Approval";
    public string ApprovedDate { get; init; } = string.Empty;
    public string ApprovedBy { get; init; } = string.Empty;
    public string ApprovalRemarks { get; init; } = string.Empty;
}

public sealed class CreateOptionalHolidayRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? DepartmentId { get; set; }

    [Required]
    public string EmployeeId { get; set; } = string.Empty;

    [Required]
    public string HolidayId { get; set; } = string.Empty;

    [StringLength(300)]
    public string? Remarks { get; set; }
}

public sealed class OptionalHolidayBalanceDto
{
    public decimal Entitlement { get; init; }
    public decimal Used { get; init; }
    public decimal AvailableBalance { get; init; }
}

public sealed class LeaveHubSummaryDto
{
    public int PendingLeaveApprovals { get; init; }
    public int ApprovedLeaves { get; init; }
    public int TotalLeaveApplications { get; init; }
    public int OptionalHolidayQueue { get; init; }
    public int ActiveHolidays { get; init; }
    public IReadOnlyList<LeaveBalanceRowDto> SampleEmployeeBalances { get; init; } = [];
    public IReadOnlyList<LeaveApplicationDto> RecentApplications { get; init; } = [];
}

public sealed class StatusToggleRequestDto
{
    public string Status { get; set; } = "Active";
}
