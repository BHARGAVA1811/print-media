namespace Printmedia.Models.Entities;

public sealed class DepartmentMaster
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class EmployeeProfile
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string DepartmentId { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string Designation { get; set; } = string.Empty;
    public string EmploymentType { get; set; } = "Permanent"; // Permanent | Contract | Temporary | Intern | Part-time
    public DateOnly JoiningDate { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class LeavePolicy
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string LeaveTypeCode { get; set; } = string.Empty; // CL | EL | SL | LWP | OPT
    public string LeaveTypeName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string PolicyPeriod { get; set; } = "2026-2027";
    public decimal AnnualEntitlement { get; set; }
    public string AccrualFrequency { get; set; } = "Annual"; // Annual | Monthly | Quarterly | None
    public bool IsPaid { get; set; } = true;
    public bool AllowHalfDay { get; set; } = true;
    public bool IsActive { get; set; } = true;
}

public sealed class LeaveLedgerEntry
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string EmployeeId { get; set; } = string.Empty;
    public string LeaveTypeCode { get; set; } = string.Empty;
    public string PolicyPeriod { get; set; } = "2026-2027";
    public DateOnly TransactionDate { get; set; }
    public string TransactionType { get; set; } = "ENTITLEMENT"; // ENTITLEMENT | APPROVED_DEDUCTION | CANCELLATION_REVERSAL | ADJUSTMENT
    public decimal Days { get; set; }
    public string? ApplicationId { get; set; }
    public string? Remarks { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class HolidayCalendarItem
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public DateOnly Date { get; set; }
    public string HolidayType { get; set; } = "Public Holiday"; // Public Holiday | Company Holiday | Optional Holiday | Branch-specific Holiday
    public string ApplicableBranches { get; set; } = "ALL"; // ALL or branch name
    public bool IsOptionalQuota { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
