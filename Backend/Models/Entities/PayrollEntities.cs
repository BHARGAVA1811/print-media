namespace Printmedia.Models.Entities;

public sealed class PayrollConfig
{
    public string CompanyId { get; set; } = string.Empty;
    public bool SalaryModuleEnabled { get; set; }
    public string DefaultProrationBasis { get; set; } = "CALENDAR_DAYS";
    public string WeeklyOffDaysJson { get; set; } = "[0]";
    public string LeavePolicyPeriod { get; set; } = "2026-2027";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? UpdatedBy { get; set; }
}

public sealed class HrDepartment
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class HrDesignation
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class HrWorkShift
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string StartTime { get; set; } = "09:30";
    public string EndTime { get; set; } = "18:30";
    public int GraceInMinutes { get; set; } = 15;
    public int GraceOutMinutes { get; set; } = 10;
    public int BreakMinutes { get; set; } = 60;
    public bool IsOvernight { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class HrEmployee
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string DepartmentId { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string? Designation { get; set; }
    public string EmploymentType { get; set; } = "Permanent"; // Permanent | Contract | Temporary | Intern | Part-time
    public DateOnly JoiningDate { get; set; }
    public string ShiftId { get; set; } = "SHF-DAY";
    public string? ReportingManagerId { get; set; }
    public string Status { get; set; } = "Active"; // Active | On Notice | Inactive | Resigned
    public DateOnly? ExitDate { get; set; }
    public string? Email { get; set; }
    public string? Mobile { get; set; }
    public string? Address { get; set; }
    public bool LeaveEligible { get; set; } = true;
    public bool PayrollEligible { get; set; } = true;
    public bool OptionalHolidayEligible { get; set; } = true;
    public string? CreatedBy { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? UpdatedBy { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public string RowVersion { get; set; } = Guid.NewGuid().ToString("N");
}

public sealed class HrAttendanceRecord
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string EmployeeId { get; set; } = string.Empty;
    public HrEmployee? Employee { get; set; }
    public DateOnly AttendanceDate { get; set; }
    public string Status { get; set; } = "Present"; // Not Marked | Present | Absent | Half Day | Approved Leave | Weekly Off | Holiday | Work From Home | On Duty
    public string? CheckInTime { get; set; } // HH:mm
    public string? CheckOutTime { get; set; } // HH:mm
    public string? Remarks { get; set; }
    public string? CreatedBy { get; set; }
    public DateTime? CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? UpdatedBy { get; set; }
}

public sealed class HrHoliday
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public DateOnly HolidayDate { get; set; }
    public string HolidayType { get; set; } = "Public Holiday"; // Public Holiday | Optional Holiday
    public string ApplicableBranchesJson { get; set; } = "[\"ALL\"]";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
}
