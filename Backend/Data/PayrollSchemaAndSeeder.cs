using Microsoft.EntityFrameworkCore;
using Printmedia.Models.Entities;

namespace Printmedia.Data;

public static class PayrollSchemaAndSeeder
{
    private static readonly string[] CreateTableStatements =
    [
        """
        CREATE TABLE IF NOT EXISTS `payroll_configs` (
            `CompanyId` varchar(32) NOT NULL,
            `SalaryModuleEnabled` tinyint(1) NOT NULL DEFAULT 0,
            `DefaultProrationBasis` varchar(32) NOT NULL DEFAULT 'CALENDAR_DAYS',
            `WeeklyOffDaysJson` json NOT NULL,
            `LeavePolicyPeriod` varchar(32) NOT NULL DEFAULT '2026-2027',
            `UpdatedAtUtc` datetime(6) NOT NULL,
            `UpdatedBy` varchar(100) NULL,
            PRIMARY KEY (`CompanyId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `hr_departments` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_hr_departments_CompanyId_Code` (`CompanyId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `hr_designations` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_hr_designations_CompanyId_Name` (`CompanyId`, `Name`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `hr_work_shifts` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `StartTime` varchar(16) NOT NULL,
            `EndTime` varchar(16) NOT NULL,
            `GraceInMinutes` int NOT NULL DEFAULT 15,
            `GraceOutMinutes` int NOT NULL DEFAULT 10,
            `BreakMinutes` int NOT NULL DEFAULT 60,
            `IsOvernight` tinyint(1) NOT NULL DEFAULT 0,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_hr_work_shifts_CompanyId_Code` (`CompanyId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `hr_employees` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `DepartmentId` varchar(64) NOT NULL,
            `DepartmentName` varchar(150) NOT NULL,
            `Designation` varchar(120) NULL,
            `EmploymentType` varchar(32) NOT NULL DEFAULT 'Permanent',
            `JoiningDate` date NOT NULL,
            `ShiftId` varchar(64) NOT NULL,
            `ReportingManagerId` varchar(64) NULL,
            `Status` varchar(32) NOT NULL DEFAULT 'Active',
            `ExitDate` date NULL,
            `Email` varchar(200) NULL,
            `Mobile` varchar(32) NULL,
            `Address` varchar(500) NULL,
            `LeaveEligible` tinyint(1) NOT NULL DEFAULT 1,
            `PayrollEligible` tinyint(1) NOT NULL DEFAULT 1,
            `OptionalHolidayEligible` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedBy` varchar(100) NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedBy` varchar(100) NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            `RowVersion` varchar(64) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_hr_employees_CompanyId_Code` (`CompanyId`, `Code`),
            KEY `IX_hr_employees_Scope` (`CompanyId`, `BranchId`, `DepartmentId`, `Status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `hr_attendance_records` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `EmployeeId` varchar(64) NOT NULL,
            `AttendanceDate` date NOT NULL,
            `Status` varchar(32) NOT NULL,
            `Remarks` varchar(500) NULL,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            `UpdatedBy` varchar(100) NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_hr_attendance_records_EmployeeId_Date` (`EmployeeId`, `AttendanceDate`),
            KEY `IX_hr_attendance_records_Scope` (`CompanyId`, `BranchId`, `AttendanceDate`),
            CONSTRAINT `FK_hr_attendance_records_hr_employees_EmployeeId` FOREIGN KEY (`EmployeeId`) REFERENCES `hr_employees` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `hr_holidays` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Name` varchar(180) NOT NULL,
            `HolidayDate` date NOT NULL,
            `HolidayType` varchar(32) NOT NULL,
            `ApplicableBranchesJson` json NOT NULL,
            `Description` varchar(500) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_hr_holidays_CompanyId_Date` (`CompanyId`, `HolidayDate`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """
    ];

    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("leave_applications", "ApplicationNumber", "ALTER TABLE `leave_applications` ADD COLUMN `ApplicationNumber` varchar(64) NULL;"),
        ("leave_applications", "DepartmentId", "ALTER TABLE `leave_applications` ADD COLUMN `DepartmentId` varchar(64) NULL;"),
        ("leave_applications", "EmployeeId", "ALTER TABLE `leave_applications` ADD COLUMN `EmployeeId` varchar(64) NULL;"),
        ("leave_applications", "LeaveTypeCode", "ALTER TABLE `leave_applications` ADD COLUMN `LeaveTypeCode` varchar(16) NULL;"),
        ("leave_applications", "RequestedDays", "ALTER TABLE `leave_applications` ADD COLUMN `RequestedDays` decimal(6,2) NOT NULL DEFAULT 0.00;"),
        ("leave_applications", "IsHalfDay", "ALTER TABLE `leave_applications` ADD COLUMN `IsHalfDay` tinyint(1) NOT NULL DEFAULT 0;"),
        ("leave_applications", "Reason", "ALTER TABLE `leave_applications` ADD COLUMN `Reason` varchar(500) NULL;"),
        ("leave_applications", "ApprovedDate", "ALTER TABLE `leave_applications` ADD COLUMN `ApprovedDate` date NULL;"),
        ("leave_applications", "ApprovedBy", "ALTER TABLE `leave_applications` ADD COLUMN `ApprovedBy` varchar(100) NULL;"),
        ("leave_applications", "ApprovalRemarks", "ALTER TABLE `leave_applications` ADD COLUMN `ApprovalRemarks` varchar(500) NULL;"),

        ("optional_holiday_applications", "DepartmentId", "ALTER TABLE `optional_holiday_applications` ADD COLUMN `DepartmentId` varchar(64) NULL;"),
        ("optional_holiday_applications", "EmployeeId", "ALTER TABLE `optional_holiday_applications` ADD COLUMN `EmployeeId` varchar(64) NULL;"),
        ("optional_holiday_applications", "HolidayId", "ALTER TABLE `optional_holiday_applications` ADD COLUMN `HolidayId` varchar(64) NULL;"),
        ("optional_holiday_applications", "Remarks", "ALTER TABLE `optional_holiday_applications` ADD COLUMN `Remarks` varchar(500) NULL;"),

        ("hr_attendance_records", "CheckInTime", "ALTER TABLE `hr_attendance_records` ADD COLUMN `CheckInTime` varchar(16) NULL;"),
        ("hr_attendance_records", "CheckOutTime", "ALTER TABLE `hr_attendance_records` ADD COLUMN `CheckOutTime` varchar(16) NULL;"),
        ("hr_attendance_records", "CreatedBy", "ALTER TABLE `hr_attendance_records` ADD COLUMN `CreatedBy` varchar(100) NULL;"),
        ("hr_attendance_records", "CreatedAtUtc", "ALTER TABLE `hr_attendance_records` ADD COLUMN `CreatedAtUtc` datetime(6) NULL;")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        foreach (var sql in CreateTableStatements)
        {
            await db.Database.ExecuteSqlRawAsync(sql, ct);
        }

        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync(ct);
        }

        foreach (var (tableName, columnName, alterSql) in ColumnMigrations)
        {
            await using var checkCmd = conn.CreateCommand();
            checkCmd.CommandText =
                "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = @t AND column_name = @c;";
            var pTable = checkCmd.CreateParameter();
            pTable.ParameterName = "@t";
            pTable.Value = tableName;
            checkCmd.Parameters.Add(pTable);
            var pCol = checkCmd.CreateParameter();
            pCol.ParameterName = "@c";
            pCol.Value = columnName;
            checkCmd.Parameters.Add(pCol);

            var exists = Convert.ToInt32(await checkCmd.ExecuteScalarAsync(ct)) > 0;
            if (!exists)
            {
                await using var alterCmd = conn.CreateCommand();
                alterCmd.CommandText = alterSql;
                await alterCmd.ExecuteNonQueryAsync(ct);
            }
        }

        logger.LogInformation("Payroll, Attendance, Leave & Employee schema tables verified.");
    }

    public static async Task SeedSampleDataIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        if (!await db.PayrollConfigs.AnyAsync(ct))
        {
            db.PayrollConfigs.AddRange(
                new PayrollConfig { CompanyId = "KCPL", SalaryModuleEnabled = false, DefaultProrationBasis = "CALENDAR_DAYS", WeeklyOffDaysJson = "[0]", LeavePolicyPeriod = "2026-2027" },
                new PayrollConfig { CompanyId = "NPMP", SalaryModuleEnabled = false, DefaultProrationBasis = "CALENDAR_DAYS", WeeklyOffDaysJson = "[0]", LeavePolicyPeriod = "2026-2027" },
                new PayrollConfig { CompanyId = "CAPA", SalaryModuleEnabled = false, DefaultProrationBasis = "CALENDAR_DAYS", WeeklyOffDaysJson = "[0]", LeavePolicyPeriod = "2026-2027" },
                new PayrollConfig { CompanyId = "DSMA", SalaryModuleEnabled = false, DefaultProrationBasis = "CALENDAR_DAYS", WeeklyOffDaysJson = "[0]", LeavePolicyPeriod = "2026-2027" }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.HrDepartments.AnyAsync(ct))
        {
            db.HrDepartments.AddRange(
                new HrDepartment { Id = "DEPT-SCS", CompanyId = "KCPL", Code = "SCS", Name = "Sales & Client Servicing" },
                new HrDepartment { Id = "DEPT-MBR", CompanyId = "KCPL", Code = "MBR", Name = "Media Buying & Release" },
                new HrDepartment { Id = "DEPT-ACC", CompanyId = "KCPL", Code = "ACC", Name = "Accounts & Recovery" },
                new HrDepartment { Id = "DEPT-DES", CompanyId = "KCPL", Code = "DES", Name = "Creative & Design" },
                new HrDepartment { Id = "DEPT-HR", CompanyId = "KCPL", Code = "HR", Name = "HR & Operations" },
                new HrDepartment { Id = "DEPT-NP-OPS", CompanyId = "NPMP", Code = "OPS", Name = "Editorial & Branch Operations" },
                new HrDepartment { Id = "DEPT-CP-OPS", CompanyId = "CAPA", Code = "MP", Name = "Media Planning" }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.HrDesignations.AnyAsync(ct))
        {
            db.HrDesignations.AddRange(
                new HrDesignation { Id = "DES-01", CompanyId = "KCPL", Name = "Senior Media Executive" },
                new HrDesignation { Id = "DES-02", CompanyId = "KCPL", Name = "Client Servicing Manager" },
                new HrDesignation { Id = "DES-03", CompanyId = "KCPL", Name = "Broadcast & Electronic Executive" },
                new HrDesignation { Id = "DES-04", CompanyId = "KCPL", Name = "Regional Account Executive" },
                new HrDesignation { Id = "DES-05", CompanyId = "KCPL", Name = "Space & Print Coordinator" },
                new HrDesignation { Id = "DES-06", CompanyId = "KCPL", Name = "Recovery & Billing Executive" },
                new HrDesignation { Id = "DES-07", CompanyId = "KCPL", Name = "Creative Layout Designer" },
                new HrDesignation { Id = "DES-08", CompanyId = "KCPL", Name = "HR & Payroll Officer" },
                new HrDesignation { Id = "DES-09", CompanyId = "NPMP", Name = "Branch Executive" },
                new HrDesignation { Id = "DES-10", CompanyId = "CAPA", Name = "Media Planner" }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.HrWorkShifts.AnyAsync(ct))
        {
            db.HrWorkShifts.AddRange(
                new HrWorkShift { Id = "SHF-DAY", CompanyId = "KCPL", Code = "DAY-01", Name = "General Day Shift (09:30–18:30)", StartTime = "09:30", EndTime = "18:30", GraceInMinutes = 15, GraceOutMinutes = 10, BreakMinutes = 60, IsOvernight = false },
                new HrWorkShift { Id = "SHF-EVE", CompanyId = "KCPL", Code = "EVE-01", Name = "Broadcast Desk (13:00–21:30)", StartTime = "13:00", EndTime = "21:30", GraceInMinutes = 15, GraceOutMinutes = 10, BreakMinutes = 45, IsOvernight = false },
                new HrWorkShift { Id = "SHF-NGT", CompanyId = "KCPL", Code = "NGT-01", Name = "Night Press Desk (22:00–06:00)", StartTime = "22:00", EndTime = "06:00", GraceInMinutes = 15, GraceOutMinutes = 10, BreakMinutes = 45, IsOvernight = true },
                new HrWorkShift { Id = "SHF-NP-DAY", CompanyId = "NPMP", Code = "DAY-NP", Name = "Standard Shift (09:30–18:30)", StartTime = "09:30", EndTime = "18:30", GraceInMinutes = 15, GraceOutMinutes = 10, BreakMinutes = 60, IsOvernight = false },
                new HrWorkShift { Id = "SHF-CP-DAY", CompanyId = "CAPA", Code = "DAY-CP", Name = "Standard Shift (09:30–18:30)", StartTime = "09:30", EndTime = "18:30", GraceInMinutes = 15, GraceOutMinutes = 10, BreakMinutes = 60, IsOvernight = false }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.HrEmployees.AnyAsync(ct))
        {
            db.HrEmployees.AddRange(
                // 4 active employees in BHIMAVARAM matching the Payroll Dashboard screenshot (4 scheduled active staff)
                new HrEmployee
                {
                    Id = "EXC-01", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-001", Name = "K. Raghavendra Rao",
                    DepartmentId = "DEPT-MBR", DepartmentName = "Media Buying & Release", Designation = "Senior Media Executive",
                    EmploymentType = "Permanent", JoiningDate = new DateOnly(2021, 4, 12), ShiftId = "SHF-DAY", ReportingManagerId = "EXC-02",
                    Status = "Active", Email = "raghavendra.demo@kalyaniads.example", Mobile = "9848011101",
                    Address = "2-14-8, JP Road, Bhimavaram", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                },
                new HrEmployee
                {
                    Id = "EXC-02", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-002", Name = "M. Swathi Devi",
                    DepartmentId = "DEPT-SCS", DepartmentName = "Sales & Client Servicing", Designation = "Client Servicing Manager",
                    EmploymentType = "Permanent", JoiningDate = new DateOnly(2019, 7, 1), ShiftId = "SHF-DAY", ReportingManagerId = null,
                    Status = "Active", Email = "swathi.demo@kalyaniads.example", Mobile = "9848011102",
                    Address = "PP Road, Near Clock Tower, Bhimavaram", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                },
                new HrEmployee
                {
                    Id = "EXC-06", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-006", Name = "L. Sowjanya Reddy",
                    DepartmentId = "DEPT-ACC", DepartmentName = "Accounts & Recovery", Designation = "Recovery & Billing Executive",
                    EmploymentType = "Permanent", JoiningDate = new DateOnly(2023, 5, 10), ShiftId = "SHF-DAY", ReportingManagerId = "EXC-02",
                    Status = "Active", Email = "sowjanya.demo@kalyaniads.example", Mobile = "9848011106",
                    Address = "Main Road, Bhimavaram", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                },
                new HrEmployee
                {
                    Id = "EXC-07", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-007", Name = "P. Srinivas",
                    DepartmentId = "DEPT-DES", DepartmentName = "Creative & Design", Designation = "Creative Layout Designer",
                    EmploymentType = "Permanent", JoiningDate = new DateOnly(2023, 8, 1), ShiftId = "SHF-DAY", ReportingManagerId = "EXC-02",
                    Status = "Active", Email = "srinivas.demo@kalyaniads.example", Mobile = "9848011107",
                    Address = "Undi Road, Bhimavaram", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                },
                // 3 additional KCPL employees across other branches (total 7 matching Employee Directory screenshot -> next code EX-008)
                new HrEmployee
                {
                    Id = "EXC-03", CompanyId = "KCPL", BranchId = "VIJAYAWADA", Code = "EX-003", Name = "P. Vamsi Krishna",
                    DepartmentId = "DEPT-MBR", DepartmentName = "Media Buying & Release", Designation = "Broadcast & Electronic Executive",
                    EmploymentType = "Permanent", JoiningDate = new DateOnly(2022, 9, 15), ShiftId = "SHF-EVE", ReportingManagerId = "EXC-02",
                    Status = "Active", Email = "vamsi.demo@kalyaniads.example", Mobile = "9848011103",
                    Address = "Benz Circle, Vijayawada", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                },
                new HrEmployee
                {
                    Id = "EXC-04", CompanyId = "KCPL", BranchId = "HYDERABAD", Code = "EX-004", Name = "S. Anitha Kumari",
                    DepartmentId = "DEPT-ACC", DepartmentName = "Accounts & Recovery", Designation = "Regional Account Executive",
                    EmploymentType = "Permanent", JoiningDate = new DateOnly(2020, 11, 2), ShiftId = "SHF-DAY", ReportingManagerId = "EXC-02",
                    Status = "Active", Email = "anitha.demo@kalyaniads.example", Mobile = "9848011104",
                    Address = "Somajiguda Circle, Hyderabad", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                },
                new HrEmployee
                {
                    Id = "EXC-05", CompanyId = "KCPL", BranchId = "GUNTUR", Code = "EX-005", Name = "T. Nagaraju Varma",
                    DepartmentId = "DEPT-MBR", DepartmentName = "Media Buying & Release", Designation = "Space & Print Coordinator",
                    EmploymentType = "Contract", JoiningDate = new DateOnly(2024, 2, 1), ShiftId = "SHF-NGT", ReportingManagerId = "EXC-01",
                    Status = "Active", Email = "nagaraju.demo@kalyaniads.example", Mobile = "9848011105",
                    Address = "Brodipet 4th Lane, Guntur", LeaveEligible = true, PayrollEligible = true, OptionalHolidayEligible = true, CreatedBy = "system"
                }
            );
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Seeded 7 sample HR employees (EX-001..EX-007).");
        }

        if (!await db.HrHolidays.AnyAsync(ct))
        {
            db.HrHolidays.AddRange(
                new HrHoliday
                {
                    Id = "OHOL-2026-02", CompanyId = "KCPL", Name = "Christmas Eve Optional Observance (Sample)",
                    HolidayDate = new DateOnly(2026, 12, 24), HolidayType = "Optional Holiday",
                    ApplicableBranchesJson = "[\"ALL\"]", Description = "Sample optional holiday eligible for approved employees"
                },
                new HrHoliday
                {
                    Id = "HOL-2026-12", CompanyId = "KCPL", Name = "Christmas Day (Sample)",
                    HolidayDate = new DateOnly(2026, 12, 25), HolidayType = "Public Holiday",
                    ApplicableBranchesJson = "[\"ALL\"]", Description = "Sample public holiday"
                },
                new HrHoliday
                {
                    Id = "OHOL-2026-03", CompanyId = "KCPL", Name = "Year-End Optional Holiday (Sample)",
                    HolidayDate = new DateOnly(2026, 12, 31), HolidayType = "Optional Holiday",
                    ApplicableBranchesJson = "[\"ALL\"]", Description = "Sample year-end optional holiday"
                },
                new HrHoliday
                {
                    Id = "HOL-NP-01", CompanyId = "NPMP", Name = "Christmas Day (Sample)",
                    HolidayDate = new DateOnly(2026, 12, 25), HolidayType = "Public Holiday",
                    ApplicableBranchesJson = "[\"ALL\"]", Description = "Sample holiday for Navodaya Media"
                }
            );
            await db.SaveChangesAsync(ct);
        }

        // Enrich any existing leave_applications seeded by DashboardSchemaAndSeeder without duplicating rows
        var existingLeaves = await db.LeaveApplications.ToListAsync(ct);
        var modified = false;
        foreach (var lv in existingLeaves)
        {
            if (string.IsNullOrWhiteSpace(lv.ApplicationNumber))
            {
                lv.ApplicationNumber = lv.Id.StartsWith("LV-", StringComparison.OrdinalIgnoreCase)
                    ? $"LV-26-27-{lv.Id[3..]}"
                    : $"LV-26-27-{lv.Id}";
                modified = true;
            }
            if (string.IsNullOrWhiteSpace(lv.LeaveTypeCode))
            {
                lv.LeaveTypeCode = MapLeaveTypeCode(lv.LeaveType);
                modified = true;
            }
            if (lv.RequestedDays <= 0m)
            {
                lv.RequestedDays = Math.Max(0.5m, lv.ToDate.DayNumber - lv.FromDate.DayNumber + 1);
                modified = true;
            }
            if (string.IsNullOrWhiteSpace(lv.EmployeeId))
            {
                lv.EmployeeId = lv.EmployeeName.Contains("Raghavendra", StringComparison.OrdinalIgnoreCase) ? "EXC-01"
                    : lv.EmployeeName.Contains("Swathi", StringComparison.OrdinalIgnoreCase) ? "EXC-02"
                    : lv.EmployeeName.Contains("Sowjanya", StringComparison.OrdinalIgnoreCase) ? "EXC-06"
                    : null;
                modified = true;
            }
            if (string.IsNullOrWhiteSpace(lv.DepartmentId))
            {
                lv.DepartmentId = lv.EmployeeId switch
                {
                    "EXC-01" => "DEPT-MBR",
                    "EXC-02" => "DEPT-SCS",
                    "EXC-06" => "DEPT-ACC",
                    _ => "DEPT-MBR"
                };
                modified = true;
            }
        }
        if (modified)
        {
            await db.SaveChangesAsync(ct);
        }

        // Enrich any existing optional_holiday_applications missing EmployeeId/DepartmentId
        var existingOh = await db.OptionalHolidayApplications.ToListAsync(ct);
        var ohModified = false;
        foreach (var oh in existingOh)
        {
            if (string.IsNullOrWhiteSpace(oh.EmployeeId) && oh.EmployeeName.Contains("Srinivas", StringComparison.OrdinalIgnoreCase))
            {
                oh.EmployeeId = "EXC-07";
                oh.DepartmentId = "DEPT-DES";
                oh.HolidayId = "OHOL-2026-02";
                ohModified = true;
            }
        }
        if (ohModified)
        {
            await db.SaveChangesAsync(ct);
        }
    }

    private static string MapLeaveTypeCode(string leaveType)
    {
        var lower = (leaveType ?? string.Empty).Trim().ToLowerInvariant();
        if (lower.Contains("sick")) return "SL";
        if (lower.Contains("earned")) return "EL";
        if (lower.Contains("without pay") || lower.Contains("lop")) return "LWP";
        if (lower.Contains("optional")) return "OPT";
        return "CL";
    }
}
