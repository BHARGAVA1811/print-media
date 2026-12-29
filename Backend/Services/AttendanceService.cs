using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Payroll;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IAttendanceService
{
    Task<DailyAttendanceResponseDto> GetDailyAttendanceAsync(DailyAttendanceQueryDto query, CancellationToken ct = default);
    Task<SaveAttendanceResponseDto> SaveAttendanceAsync(SaveAttendanceRequestDto request, string companyId, string actor, CancellationToken ct = default);
    Task<BulkAttendanceResponseDto> SaveBulkAttendanceAsync(BulkAttendanceRequestDto request, string companyId, string actor, CancellationToken ct = default);
    IReadOnlyList<AttendanceStatusOptionDto> GetStatuses();
    Task<DailyAttendanceFiltersResponseDto> GetDailyFiltersAsync(string companyId, CancellationToken ct = default);

    Task<MonthlyAttendanceResponseDto> GetMonthlyAttendanceAsync(MonthlyAttendanceQueryDto query, CancellationToken ct = default);
    Task<(string FileName, byte[] Content)> ExportMonthlyAttendanceCsvAsync(MonthlyAttendanceQueryDto query, CancellationToken ct = default);
    Task<MonthlyAttendanceFiltersResponseDto> GetMonthlyFiltersAsync(string companyId, CancellationToken ct = default);
    IReadOnlyList<AttendanceReportTypeOptionDto> GetReportTypes();
    Task<AttendanceReportResponseDto> GetAttendanceReportAsync(AttendanceReportQueryDto query, CancellationToken ct = default);
    Task<(string FileName, byte[] Content)> ExportAttendanceReportCsvAsync(AttendanceReportQueryDto query, CancellationToken ct = default);
}

public sealed partial class AttendanceService : IAttendanceService
{
    private static readonly (string Status, string ShortCode)[] StatusCatalog =
    [
        ("Not Marked", "NM"),
        ("Present", "P"),
        ("Absent", "A"),
        ("Half Day", "HD"),
        ("Approved Leave", "L"),
        ("Weekly Off", "WO"),
        ("Holiday", "H"),
        ("Work From Home", "WFH"),
        ("On Duty", "OD")
    ];

    private static readonly Dictionary<string, string> ShortCodeMap =
        StatusCatalog.ToDictionary(x => x.Status, x => x.ShortCode, StringComparer.OrdinalIgnoreCase);

    private static readonly HashSet<string> ValidStatuses =
        new(StatusCatalog.Select(x => x.Status), StringComparer.OrdinalIgnoreCase);

    private static readonly HashSet<string> WorkingStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Present", "Work From Home", "On Duty", "Half Day" };

    private static readonly HashSet<string> AutoPunchStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Present", "Work From Home", "On Duty" };

    private static readonly (string Value, string Label)[] ReportTypesCatalog =
    [
        ("daily", "Daily Attendance Report"),
        ("monthly", "Monthly Attendance Report"),
        ("employee", "Employee-wise Attendance Report"),
        ("department", "Department-wise Attendance Report"),
        ("late", "Late Arrival Report"),
        ("absent", "Absence Report"),
        ("unmarked", "Unmarked Attendance Report")
    ];

    private static readonly HashSet<string> ValidReportTypes =
        new(ReportTypesCatalog.Select(x => x.Value), StringComparer.OrdinalIgnoreCase);

    private static readonly Regex TimeRegex = BuildTimeRegex();

    private readonly AppDbContext _db;

    public AttendanceService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<DailyAttendanceResponseDto> GetDailyAttendanceAsync(
        DailyAttendanceQueryDto query,
        CancellationToken ct = default)
    {
        var companyId = string.IsNullOrWhiteSpace(query.CompanyId) ? "KCPL" : query.CompanyId.Trim();
        var branchFilter = NormalizeBranchFilter(query.BranchId);
        var departmentId = TrimOrNull(query.DepartmentId);
        var shiftId = TrimOrNull(query.ShiftId);
        var search = TrimOrNull(query.Search);
        var date = ParseDateOrDefault(query.Date, GetTodayIst(), "date");

        var empQuery = _db.HrEmployees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId);

        if (branchFilter is not null) empQuery = empQuery.Where(e => e.BranchId == branchFilter);
        if (departmentId is not null) empQuery = empQuery.Where(e => e.DepartmentId == departmentId);
        if (shiftId is not null) empQuery = empQuery.Where(e => e.ShiftId == shiftId);

        var allCompanyEmployees = await empQuery.OrderBy(e => e.Code).ToListAsync(ct);

        var employees = allCompanyEmployees
            .Where(e => IsEmployeeActiveOnDate(e, date))
            .Where(e =>
                search is null ||
                e.Name.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                e.Code.Contains(search, StringComparison.OrdinalIgnoreCase))
            .ToList();

        var ctx = await LoadDayContextAsync(companyId, date, ct);
        var rows = employees.Select(emp => BuildRow(emp, date, ctx)).ToList();

        var summary = new DailyAttendanceSummaryDto
        {
            Scheduled = rows.Count,
            Present = rows.Count(r => r.Status is "Present" or "Work From Home" or "On Duty"),
            Absent = rows.Count(r => r.Status == "Absent"),
            ApprovedLeave = rows.Count(r => r.Status == "Approved Leave"),
            HalfDay = rows.Count(r => r.Status == "Half Day"),
            NotMarked = rows.Count(r => r.Status == "Not Marked"),
            HolidayOrOff = rows.Count(r => r.Status is "Holiday" or "Weekly Off")
        };

        return new DailyAttendanceResponseDto
        {
            Date = date.ToString("yyyy-MM-dd"),
            Rows = rows,
            Summary = summary
        };
    }

    public async Task<SaveAttendanceResponseDto> SaveAttendanceAsync(
        SaveAttendanceRequestDto request,
        string companyId,
        string actor,
        CancellationToken ct = default)
    {
        var cid = string.IsNullOrWhiteSpace(companyId) ? "KCPL" : companyId.Trim();
        if (request.Records is null || request.Records.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR",
                "At least one attendance record is required.");
        }

        var empIds = request.Records.Select(r => r.EmployeeId.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var employees = await _db.HrEmployees
            .AsNoTracking()
            .Where(e => e.CompanyId == cid && empIds.Contains(e.Id))
            .ToDictionaryAsync(e => e.Id, StringComparer.OrdinalIgnoreCase, ct);

        var shifts = await _db.HrWorkShifts
            .AsNoTracking()
            .Where(s => s.CompanyId == cid)
            .ToDictionaryAsync(s => s.Id, StringComparer.OrdinalIgnoreCase, ct);

        var datesToLoad = new HashSet<DateOnly>();
        var validated = new List<(HrEmployee Emp, DateOnly Date, string Status, string? CheckIn, string? CheckOut, string Remarks)>();

        foreach (var item in request.Records)
        {
            var empId = item.EmployeeId?.Trim() ?? string.Empty;
            if (!employees.TryGetValue(empId, out var emp))
            {
                throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND",
                    $"Invalid employee '{empId}' for company '{cid}'.");
            }

            var date = ParseRequiredDate(item.Date, "date");
            if (!IsEmployeeActiveOnDate(emp, date))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "EMPLOYEE_INACTIVE_ON_DATE",
                    $"Cannot mark attendance for {emp.Name} outside employment period on {date:yyyy-MM-dd}.");
            }

            var statusRaw = item.Status?.Trim() ?? "Not Marked";
            if (!ValidStatuses.Contains(statusRaw))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS",
                    $"Unsupported attendance status '{item.Status}'. Allowed: {string.Join(", ", StatusCatalog.Select(x => x.Status))}.");
            }
            var status = StatusCatalog.First(x => string.Equals(x.Status, statusRaw, StringComparison.OrdinalIgnoreCase)).Status;

            var checkIn = NormalizeOptionalTime(item.CheckInTime, "checkInTime");
            var checkOut = NormalizeOptionalTime(item.CheckOutTime, "checkOutTime");
            var remarks = item.Remarks?.Trim() ?? string.Empty;

            shifts.TryGetValue(emp.ShiftId, out var shift);
            if (checkIn is not null && checkOut is not null && shift is { IsOvernight: false })
            {
                var inMin = ParseMinutes(checkIn)!.Value;
                var outMin = ParseMinutes(checkOut)!.Value;
                if (outMin < inMin)
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_PUNCH_TIMES",
                        $"Check-out ({checkOut}) cannot precede Check-in ({checkIn}) for {emp.Name} on a day shift.");
                }
            }

            datesToLoad.Add(date);
            validated.Add((emp, date, status, checkIn, checkOut, remarks));
        }

        var existingRecords = await _db.HrAttendanceRecords
            .Where(r => r.CompanyId == cid && empIds.Contains(r.EmployeeId) && datesToLoad.Contains(r.AttendanceDate))
            .ToListAsync(ct);

        var existingByKey = existingRecords.ToDictionary(
            r => $"{r.EmployeeId.ToUpperInvariant()}::{r.AttendanceDate:yyyy-MM-dd}");

        var savedCount = 0;
        var deletedCount = 0;
        var nowUtc = DateTime.UtcNow;

        foreach (var (emp, date, status, checkIn, checkOut, remarks) in validated)
        {
            var key = $"{emp.Id.ToUpperInvariant()}::{date:yyyy-MM-dd}";
            existingByKey.TryGetValue(key, out var existing);

            if (status == "Not Marked" && checkIn is null && checkOut is null && string.IsNullOrEmpty(remarks))
            {
                if (existing is not null)
                {
                    _db.HrAttendanceRecords.Remove(existing);
                    deletedCount++;
                }
                continue;
            }

            if (existing is null)
            {
                var created = new HrAttendanceRecord
                {
                    Id = $"ATT-{emp.Id}-{date:yyyyMMdd}",
                    CompanyId = cid,
                    BranchId = emp.BranchId,
                    EmployeeId = emp.Id,
                    AttendanceDate = date,
                    Status = status,
                    CheckInTime = checkIn,
                    CheckOutTime = checkOut,
                    Remarks = string.IsNullOrEmpty(remarks) ? null : remarks,
                    CreatedBy = actor,
                    CreatedAtUtc = nowUtc,
                    UpdatedBy = actor,
                    UpdatedAtUtc = nowUtc
                };
                _db.HrAttendanceRecords.Add(created);
                existingByKey[key] = created;
            }
            else
            {
                existing.BranchId = emp.BranchId;
                existing.Status = status;
                existing.CheckInTime = checkIn;
                existing.CheckOutTime = checkOut;
                existing.Remarks = string.IsNullOrEmpty(remarks) ? null : remarks;
                existing.UpdatedBy = actor;
                existing.UpdatedAtUtc = nowUtc;
            }

            savedCount++;
        }

        await _db.SaveChangesAsync(ct);

        // Return freshly resolved rows for the affected employee/date pairs
        var updatedRows = new List<DailyAttendanceRowDto>();
        foreach (var dateGroup in validated.GroupBy(v => v.Date))
        {
            var ctx = await LoadDayContextAsync(cid, dateGroup.Key, ct);
            foreach (var item in dateGroup)
            {
                updatedRows.Add(BuildRow(item.Emp, dateGroup.Key, ctx));
            }
        }

        return new SaveAttendanceResponseDto
        {
            SavedCount = savedCount,
            DeletedCount = deletedCount,
            UpdatedRows = updatedRows
        };
    }

    public async Task<BulkAttendanceResponseDto> SaveBulkAttendanceAsync(
        BulkAttendanceRequestDto request,
        string companyId,
        string actor,
        CancellationToken ct = default)
    {
        var cid = string.IsNullOrWhiteSpace(companyId) ? "KCPL" : companyId.Trim();
        var date = ParseRequiredDate(request.Date, "date");

        var targetRaw = request.TargetStatus?.Trim() ?? "Present";
        if (!ValidStatuses.Contains(targetRaw))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS",
                $"Unsupported targetStatus '{request.TargetStatus}'. Allowed: {string.Join(", ", StatusCatalog.Select(x => x.Status))}.");
        }
        var targetStatus = StatusCatalog.First(x => string.Equals(x.Status, targetRaw, StringComparison.OrdinalIgnoreCase)).Status;

        var selectedIds = (request.EmployeeIds ?? [])
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Select(id => id.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (selectedIds.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR",
                "Select at least one employee to mark.");
        }

        var employees = await _db.HrEmployees
            .AsNoTracking()
            .Where(e => e.CompanyId == cid && selectedIds.Contains(e.Id))
            .ToDictionaryAsync(e => e.Id, StringComparer.OrdinalIgnoreCase, ct);

        var ctx = await LoadDayContextAsync(cid, date, ct);
        var toSave = new List<AttendanceRecordInputDto>();
        var skipped = new List<BulkAttendanceSkippedItemDto>();
        var remarks = TrimOrNull(request.Remarks) ?? "Marked via bulk action";

        foreach (var empId in selectedIds)
        {
            if (!employees.TryGetValue(empId, out var emp))
            {
                skipped.Add(new BulkAttendanceSkippedItemDto { EmployeeId = empId, Reason = "Employee not found in company" });
                continue;
            }
            if (!IsEmployeeActiveOnDate(emp, date))
            {
                skipped.Add(new BulkAttendanceSkippedItemDto { EmployeeId = empId, Reason = "Inactive or outside employment period" });
                continue;
            }

            var resolved = BuildRow(emp, date, ctx);
            if (resolved.IsCalendarProtected)
            {
                skipped.Add(new BulkAttendanceSkippedItemDto
                {
                    EmployeeId = empId,
                    Reason = string.IsNullOrWhiteSpace(resolved.LockedReason) ? "Protected by leave/holiday/weekly off" : resolved.LockedReason
                });
                continue;
            }
            if (resolved.Status != "Not Marked")
            {
                skipped.Add(new BulkAttendanceSkippedItemDto
                {
                    EmployeeId = empId,
                    Reason = $"Already marked as '{resolved.Status}'"
                });
                continue;
            }

            var autoPunch = AutoPunchStatuses.Contains(targetStatus);
            toSave.Add(new AttendanceRecordInputDto
            {
                EmployeeId = emp.Id,
                Date = date.ToString("yyyy-MM-dd"),
                Status = targetStatus,
                CheckInTime = autoPunch ? resolved.Shift?.StartTime : null,
                CheckOutTime = autoPunch ? resolved.Shift?.EndTime : null,
                Remarks = remarks
            });
        }

        if (toSave.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "NO_ELIGIBLE_EMPLOYEES",
                "No eligible Not Marked employees found in the selection (approved leaves, holidays, weekly offs & already-marked rows are protected).");
        }

        await SaveAttendanceAsync(new SaveAttendanceRequestDto { CompanyId = cid, Records = toSave }, cid, actor, ct);

        return new BulkAttendanceResponseDto
        {
            Date = date.ToString("yyyy-MM-dd"),
            TargetStatus = targetStatus,
            UpdatedCount = toSave.Count,
            SkippedCount = skipped.Count,
            Skipped = skipped
        };
    }

    public IReadOnlyList<AttendanceStatusOptionDto> GetStatuses() =>
        StatusCatalog.Select(x => new AttendanceStatusOptionDto
        {
            Status = x.Status,
            ShortCode = x.ShortCode
        }).ToList();

    public async Task<DailyAttendanceFiltersResponseDto> GetDailyFiltersAsync(
        string companyId,
        CancellationToken ct = default)
    {
        var cid = string.IsNullOrWhiteSpace(companyId) ? "KCPL" : companyId.Trim();

        var branches = await _db.Branches
            .AsNoTracking()
            .Where(b => b.CompanyId == cid && b.IsActive)
            .OrderByDescending(b => b.IsDefault)
            .ThenBy(b => b.Name)
            .Select(b => new PayrollBranchOptionDto
            {
                Id = string.IsNullOrWhiteSpace(b.LegacyBranchKey) ? b.Name : b.LegacyBranchKey!,
                BranchRecordId = b.Id,
                Code = b.Code,
                Name = b.Name,
                IsDefault = b.IsDefault
            })
            .ToListAsync(ct);

        var departments = await _db.HrDepartments
            .AsNoTracking()
            .Where(d => d.CompanyId == cid && d.IsActive)
            .OrderBy(d => d.Name)
            .Select(d => new DepartmentDto
            {
                Id = d.Id,
                CompanyId = d.CompanyId,
                Code = d.Code,
                Name = d.Name,
                Status = "Active"
            })
            .ToListAsync(ct);

        var shifts = await _db.HrWorkShifts
            .AsNoTracking()
            .Where(s => s.CompanyId == cid && s.IsActive)
            .OrderBy(s => s.StartTime)
            .Select(s => new WorkShiftDto
            {
                Id = s.Id,
                CompanyId = s.CompanyId,
                Code = s.Code,
                Name = s.Name,
                StartTime = s.StartTime,
                EndTime = s.EndTime,
                GraceInMinutes = s.GraceInMinutes,
                GraceOutMinutes = s.GraceOutMinutes,
                BreakMinutes = s.BreakMinutes,
                IsOvernight = s.IsOvernight
            })
            .ToListAsync(ct);

        var financialYears = await _db.FinancialYears
            .AsNoTracking()
            .Where(f => f.IsActive)
            .OrderBy(f => f.StartDate)
            .Select(f => new AttendanceFinancialYearOptionDto
            {
                Id = f.Id,
                Code = f.Code,
                Label = f.Label,
                ShortLabel = f.ShortLabel,
                StartDate = f.StartDate.ToString("yyyy-MM-dd"),
                EndDate = f.EndDate.ToString("yyyy-MM-dd")
            })
            .ToListAsync(ct);

        return new DailyAttendanceFiltersResponseDto
        {
            Branches = branches,
            Departments = departments,
            Shifts = shifts,
            Statuses = GetStatuses(),
            FinancialYears = financialYears
        };
    }

    public async Task<MonthlyAttendanceResponseDto> GetMonthlyAttendanceAsync(
        MonthlyAttendanceQueryDto query,
        CancellationToken ct = default)
    {
        var today = GetTodayIst();
        var year = query.Year ?? today.Year;
        var month = query.Month ?? today.Month;

        if (year is < 2000 or > 2100)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_YEAR",
                "year must be between 2000 and 2100.");
        }
        if (month is < 1 or > 12)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_MONTH",
                "month must be between 1 and 12.");
        }

        var companyId = string.IsNullOrWhiteSpace(query.CompanyId) ? "KCPL" : query.CompanyId.Trim();
        var branchFilter = NormalizeBranchFilter(query.BranchId);
        var departmentId = TrimOrNull(query.DepartmentId);
        var employeeId = TrimOrNull(query.EmployeeId);
        var statusFilter = NormalizeAllFilter(query.StatusFilter);

        if (statusFilter is not null && !ValidStatuses.Contains(statusFilter))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS",
                $"Unsupported statusFilter '{query.StatusFilter}'. Allowed: all, {string.Join(", ", StatusCatalog.Select(x => x.Status))}.");
        }

        var monthStart = new DateOnly(year, month, 1);
        var monthEnd = monthStart.AddMonths(1).AddDays(-1);

        var days = Enumerable.Range(1, monthEnd.Day)
            .Select(d =>
            {
                var dt = new DateOnly(year, month, d);
                return new MonthDayInfoDto
                {
                    Day = d,
                    Iso = dt.ToString("yyyy-MM-dd"),
                    Weekday = dt.ToString("ddd", CultureInfo.InvariantCulture),
                    IsWeekend = dt.DayOfWeek is DayOfWeek.Sunday or DayOfWeek.Saturday
                };
            })
            .ToList();

        var empQuery = _db.HrEmployees.AsNoTracking().Where(e => e.CompanyId == companyId);
        if (branchFilter is not null) empQuery = empQuery.Where(e => e.BranchId == branchFilter);
        if (departmentId is not null) empQuery = empQuery.Where(e => e.DepartmentId == departmentId);
        if (employeeId is not null) empQuery = empQuery.Where(e => e.Id == employeeId);

        var allEmployees = await empQuery.OrderBy(e => e.Code).ToListAsync(ct);
        var employees = allEmployees.Where(e => IsEmployeeEligibleInMonth(e, monthStart, monthEnd)).ToList();

        var ctx = await LoadRangeContextAsync(companyId, monthStart, monthEnd, ct);

        var rows = new List<MonthlyAttendanceRowDto>();
        foreach (var emp in employees)
        {
            ctx.Shifts.TryGetValue(emp.ShiftId, out var shift);
            ctx.Depts.TryGetValue(emp.DepartmentId, out var deptName);

            var cells = new List<MonthlyAttendanceCellDto>(days.Count);
            foreach (var d in days)
            {
                var dt = new DateOnly(year, month, d.Day);
                cells.Add(BuildCell(emp, dt, ctx));
            }

            if (statusFilter is not null &&
                !cells.Any(c => string.Equals(c.EffectiveStatus, statusFilter, StringComparison.OrdinalIgnoreCase)))
            {
                continue;
            }

            var summary = CalculateMonthlySummary(cells);

            rows.Add(new MonthlyAttendanceRowDto
            {
                EmployeeId = emp.Id,
                EmployeeCode = emp.Code,
                EmployeeName = emp.Name,
                BranchId = emp.BranchId,
                DepartmentId = emp.DepartmentId,
                DepartmentName = string.IsNullOrWhiteSpace(deptName) ? (string.IsNullOrWhiteSpace(emp.DepartmentName) ? "—" : emp.DepartmentName) : deptName,
                Shift = MapShiftDto(shift),
                Cells = cells,
                Summary = summary
            });
        }

        return new MonthlyAttendanceResponseDto
        {
            Year = year,
            Month = month,
            Days = days,
            Rows = rows
        };
    }

    public async Task<(string FileName, byte[] Content)> ExportMonthlyAttendanceCsvAsync(
        MonthlyAttendanceQueryDto query,
        CancellationToken ct = default)
    {
        var matrix = await GetMonthlyAttendanceAsync(query, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Code,Employee,Department,Present,Absent,Leave,Half Day,Not Marked");

        foreach (var r in matrix.Rows)
        {
            sb.AppendLine(string.Join(",",
                CsvCell(r.EmployeeCode),
                CsvCell(r.EmployeeName),
                CsvCell(r.DepartmentName),
                CsvCell(r.Summary.TotalWorkedPresent.ToString(CultureInfo.InvariantCulture)),
                CsvCell(r.Summary.AbsentDays.ToString(CultureInfo.InvariantCulture)),
                CsvCell(r.Summary.LeaveDays.ToString(CultureInfo.InvariantCulture)),
                CsvCell(r.Summary.HalfDays.ToString(CultureInfo.InvariantCulture)),
                CsvCell(r.Summary.UnmarkedDays.ToString(CultureInfo.InvariantCulture))));
        }

        var fileName = $"monthly-muster-{matrix.Year}-{matrix.Month:D2}.csv";
        return (fileName, Encoding.UTF8.GetBytes(sb.ToString()));
    }

    public async Task<MonthlyAttendanceFiltersResponseDto> GetMonthlyFiltersAsync(
        string companyId,
        CancellationToken ct = default)
    {
        var dailyFilters = await GetDailyFiltersAsync(companyId, ct);
        var currentYear = GetTodayIst().Year;
        var months = Enumerable.Range(1, 12)
            .Select(m => new MonthOptionDto
            {
                Value = m,
                Label = CultureInfo.InvariantCulture.DateTimeFormat.GetMonthName(m)
            })
            .ToList();

        return new MonthlyAttendanceFiltersResponseDto
        {
            Months = months,
            Years = [currentYear - 1, currentYear, currentYear + 1],
            Branches = dailyFilters.Branches,
            Departments = dailyFilters.Departments,
            Statuses = dailyFilters.Statuses
        };
    }

    public IReadOnlyList<AttendanceReportTypeOptionDto> GetReportTypes() =>
        ReportTypesCatalog.Select(x => new AttendanceReportTypeOptionDto
        {
            Value = x.Value,
            Label = x.Label
        }).ToList();

    public async Task<AttendanceReportResponseDto> GetAttendanceReportAsync(
        AttendanceReportQueryDto query,
        CancellationToken ct = default)
    {
        var today = GetTodayIst();
        var defaultFrom = new DateOnly(today.Year, today.Month, 1);
        var fromDate = ParseDateOrDefault(query.FromDate, defaultFrom, "fromDate");
        var toDate = ParseDateOrDefault(query.ToDate, today, "toDate");

        if (fromDate > toDate)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE_RANGE",
                "fromDate cannot be later than toDate.");
        }
        if (toDate.DayNumber - fromDate.DayNumber + 1 > 366)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "DATE_RANGE_TOO_LARGE",
                "Attendance report date range cannot exceed 366 days.");
        }

        var reportTypeRaw = string.IsNullOrWhiteSpace(query.ReportType) ? "monthly" : query.ReportType.Trim().ToLowerInvariant();
        if (!ValidReportTypes.Contains(reportTypeRaw))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_REPORT_TYPE",
                $"Unsupported reportType '{query.ReportType}'. Allowed: {string.Join(", ", ReportTypesCatalog.Select(x => x.Value))}.");
        }

        var statusRaw = TrimOrNull(query.AttendanceStatus) ?? TrimOrNull(query.Status);
        var statusFilter = NormalizeAllFilter(statusRaw);
        if (statusFilter is not null && !ValidStatuses.Contains(statusFilter))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS",
                $"Unsupported attendanceStatus '{statusRaw}'. Allowed: all, {string.Join(", ", StatusCatalog.Select(x => x.Status))}.");
        }

        var companyId = string.IsNullOrWhiteSpace(query.CompanyId) ? "KCPL" : query.CompanyId.Trim();
        var branchFilter = NormalizeBranchFilter(query.BranchId);
        var departmentId = TrimOrNull(query.DepartmentId);
        var employeeId = TrimOrNull(query.EmployeeId);

        var empQuery = _db.HrEmployees.AsNoTracking().Where(e => e.CompanyId == companyId);
        if (branchFilter is not null) empQuery = empQuery.Where(e => e.BranchId == branchFilter);
        if (departmentId is not null) empQuery = empQuery.Where(e => e.DepartmentId == departmentId);
        if (employeeId is not null) empQuery = empQuery.Where(e => e.Id == employeeId);

        var employees = await empQuery.OrderBy(e => e.Code).ToListAsync(ct);
        var ctx = await LoadRangeContextAsync(companyId, fromDate, toDate, ct);

        var detailedRows = new List<AttendanceReportRowDto>();
        for (var dt = fromDate; dt <= toDate; dt = dt.AddDays(1))
        {
            foreach (var emp in employees)
            {
                var cell = BuildCell(emp, dt, ctx);
                if (!cell.ActiveOnDate) continue;
                if (statusFilter is not null && !string.Equals(cell.EffectiveStatus, statusFilter, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                ctx.Depts.TryGetValue(emp.DepartmentId, out var deptName);
                var resolvedDept = string.IsNullOrWhiteSpace(deptName)
                    ? (string.IsNullOrWhiteSpace(emp.DepartmentName) ? "—" : emp.DepartmentName)
                    : deptName;

                detailedRows.Add(new AttendanceReportRowDto
                {
                    Id = $"{emp.Id}-{dt:yyyy-MM-dd}",
                    Date = dt.ToString("yyyy-MM-dd"),
                    EmployeeId = emp.Id,
                    EmployeeCode = emp.Code,
                    EmployeeName = emp.Name,
                    BranchId = emp.BranchId,
                    DepartmentId = emp.DepartmentId,
                    DepartmentName = resolvedDept,
                    Status = cell.EffectiveStatus,
                    CheckInTime = cell.CheckInTime,
                    CheckOutTime = cell.CheckOutTime,
                    WorkingHours = cell.WorkingHours.Formatted,
                    IsLateArrival = cell.Punctuality.IsLateArrival,
                    LateMinutes = cell.Punctuality.LateMinutes,
                    IsEarlyDeparture = cell.Punctuality.IsEarlyDeparture,
                    HasLeaveConflict = cell.HasLeaveConflict,
                    Remarks = !string.IsNullOrWhiteSpace(cell.Remarks) ? cell.Remarks : cell.LockedReason
                });
            }
        }

        IReadOnlyList<AttendanceReportRowDto> outputRows;
        if (reportTypeRaw == "late")
        {
            outputRows = detailedRows.Where(r => r.IsLateArrival == true).ToList();
        }
        else if (reportTypeRaw == "absent")
        {
            outputRows = detailedRows.Where(r => r.Status == "Absent").ToList();
        }
        else if (reportTypeRaw == "unmarked")
        {
            outputRows = detailedRows.Where(r => r.Status == "Not Marked").ToList();
        }
        else if (reportTypeRaw is "employee" or "monthly")
        {
            outputRows = detailedRows
                .GroupBy(r => r.EmployeeId!)
                .Select(g =>
                {
                    var first = g.First();
                    return new AttendanceReportRowDto
                    {
                        EmployeeId = first.EmployeeId,
                        EmployeeCode = first.EmployeeCode,
                        EmployeeName = first.EmployeeName,
                        BranchId = first.BranchId,
                        DepartmentName = first.DepartmentName,
                        Present = g.Count(r => r.Status is "Present" or "Work From Home" or "On Duty"),
                        Absent = g.Count(r => r.Status == "Absent"),
                        Leave = g.Count(r => r.Status == "Approved Leave"),
                        HalfDay = g.Count(r => r.Status == "Half Day"),
                        Unmarked = g.Count(r => r.Status == "Not Marked"),
                        LateCount = g.Count(r => r.IsLateArrival == true),
                        OffOrHoliday = g.Count(r => r.Status is "Weekly Off" or "Holiday")
                    };
                })
                .OrderBy(r => r.EmployeeCode)
                .ToList();
        }
        else if (reportTypeRaw == "department")
        {
            outputRows = detailedRows
                .GroupBy(r => r.DepartmentName)
                .Select(g => new AttendanceReportRowDto
                {
                    DepartmentName = g.Key,
                    EmployeeCount = g.Select(r => r.EmployeeId).Distinct().Count(),
                    Present = g.Count(r => r.Status is "Present" or "Work From Home" or "On Duty"),
                    Absent = g.Count(r => r.Status == "Absent"),
                    Leave = g.Count(r => r.Status == "Approved Leave"),
                    HalfDay = g.Count(r => r.Status == "Half Day"),
                    Unmarked = g.Count(r => r.Status == "Not Marked"),
                    LateCount = g.Count(r => r.IsLateArrival == true)
                })
                .OrderBy(r => r.DepartmentName)
                .ToList();
        }
        else
        {
            outputRows = detailedRows;
        }

        var totals = new AttendanceReportTotalsDto
        {
            Records = detailedRows.Count,
            Present = detailedRows.Count(r => r.Status is "Present" or "Work From Home" or "On Duty"),
            Absent = detailedRows.Count(r => r.Status == "Absent"),
            Leave = detailedRows.Count(r => r.Status == "Approved Leave"),
            HalfDay = detailedRows.Count(r => r.Status == "Half Day"),
            Unmarked = detailedRows.Count(r => r.Status == "Not Marked"),
            LateArrivals = detailedRows.Count(r => r.IsLateArrival == true)
        };

        return new AttendanceReportResponseDto
        {
            ReportType = reportTypeRaw,
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Rows = outputRows,
            Totals = totals
        };
    }

    public async Task<(string FileName, byte[] Content)> ExportAttendanceReportCsvAsync(
        AttendanceReportQueryDto query,
        CancellationToken ct = default)
    {
        var report = await GetAttendanceReportAsync(query, ct);
        var sb = new StringBuilder();

        if (report.ReportType == "department")
        {
            sb.AppendLine("Department,Employees,Present,Absent,Approved Leave,Half Day,Late Arrivals,Unmarked");
            foreach (var r in report.Rows)
            {
                sb.AppendLine(string.Join(",",
                    CsvCell(r.DepartmentName),
                    CsvCell((r.EmployeeCount ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Present ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Absent ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Leave ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.HalfDay ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.LateCount ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Unmarked ?? 0).ToString(CultureInfo.InvariantCulture))));
            }
            return ($"attendance-dept-{report.FromDate}-to-{report.ToDate}.csv", Encoding.UTF8.GetBytes(sb.ToString()));
        }

        if (report.ReportType is "employee" or "monthly")
        {
            sb.AppendLine("Code,Employee Name,Branch,Department,Present,Absent,Leave,Half Day,Late,Unmarked");
            foreach (var r in report.Rows)
            {
                sb.AppendLine(string.Join(",",
                    CsvCell(r.EmployeeCode),
                    CsvCell(r.EmployeeName),
                    CsvCell(r.BranchId),
                    CsvCell(r.DepartmentName),
                    CsvCell((r.Present ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Absent ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Leave ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.HalfDay ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.LateCount ?? 0).ToString(CultureInfo.InvariantCulture)),
                    CsvCell((r.Unmarked ?? 0).ToString(CultureInfo.InvariantCulture))));
            }
            return ($"attendance-emp-{report.FromDate}-to-{report.ToDate}.csv", Encoding.UTF8.GetBytes(sb.ToString()));
        }

        sb.AppendLine("Date,Code,Employee Name,Branch,Department,Status,Check In,Check Out,Hours,Late Arrival,Remarks");
        foreach (var r in report.Rows)
        {
            var lateText = r.IsLateArrival == true ? $"Yes ({r.LateMinutes ?? 0}m)" : "No";
            sb.AppendLine(string.Join(",",
                CsvCell(r.Date),
                CsvCell(r.EmployeeCode),
                CsvCell(r.EmployeeName),
                CsvCell(r.BranchId),
                CsvCell(r.DepartmentName),
                CsvCell(r.Status),
                CsvCell(string.IsNullOrWhiteSpace(r.CheckInTime) ? "-" : r.CheckInTime),
                CsvCell(string.IsNullOrWhiteSpace(r.CheckOutTime) ? "-" : r.CheckOutTime),
                CsvCell(r.WorkingHours),
                CsvCell(lateText),
                CsvCell(r.Remarks)));
        }

        return ($"attendance-{report.ReportType}-{report.FromDate}-to-{report.ToDate}.csv", Encoding.UTF8.GetBytes(sb.ToString()));
    }

    private async Task<RangeResolutionContext> LoadRangeContextAsync(string companyId, DateOnly startDate, DateOnly endDate, CancellationToken ct)
    {
        var cfg = await _db.PayrollConfigs.AsNoTracking().FirstOrDefaultAsync(c => c.CompanyId == companyId, ct);
        var weeklyOffDays = ParseIntArray(cfg?.WeeklyOffDaysJson);

        var depts = await _db.HrDepartments.AsNoTracking()
            .Where(d => d.CompanyId == companyId)
            .ToDictionaryAsync(d => d.Id, d => d.Name, StringComparer.OrdinalIgnoreCase, ct);

        var shifts = await _db.HrWorkShifts.AsNoTracking()
            .Where(s => s.CompanyId == companyId)
            .ToDictionaryAsync(s => s.Id, StringComparer.OrdinalIgnoreCase, ct);

        var records = await _db.HrAttendanceRecords.AsNoTracking()
            .Where(r => r.CompanyId == companyId && r.AttendanceDate >= startDate && r.AttendanceDate <= endDate)
            .ToListAsync(ct);

        var recordMap = records.ToDictionary(
            r => $"{r.EmployeeId.ToUpperInvariant()}::{r.AttendanceDate:yyyy-MM-dd}");

        var approvedLeaves = await _db.LeaveApplications.AsNoTracking()
            .Where(l => l.CompanyId == companyId && l.Status == "Approved" && l.FromDate <= endDate && l.ToDate >= startDate)
            .ToListAsync(ct);

        var approvedOh = await _db.OptionalHolidayApplications.AsNoTracking()
            .Where(o => o.CompanyId == companyId && o.Status == "Approved" && o.HolidayDate >= startDate && o.HolidayDate <= endDate)
            .ToListAsync(ct);

        var publicHolidays = await _db.HrHolidays.AsNoTracking()
            .Where(h => h.CompanyId == companyId && h.IsActive && h.HolidayDate >= startDate && h.HolidayDate <= endDate && h.HolidayType != "Optional Holiday")
            .ToListAsync(ct);

        return new RangeResolutionContext(weeklyOffDays, depts, shifts, recordMap, approvedLeaves, approvedOh, publicHolidays);
    }

    private static MonthlyAttendanceCellDto BuildCell(HrEmployee emp, DateOnly date, RangeResolutionContext ctx)
    {
        var activeOnDate = IsEmployeeActiveOnDate(emp, date);
        ctx.Shifts.TryGetValue(emp.ShiftId, out var shift);
        ctx.RecordMap.TryGetValue($"{emp.Id.ToUpperInvariant()}::{date:yyyy-MM-dd}", out var record);

        var approvedLeave = ctx.ApprovedLeaves.FirstOrDefault(l =>
            !string.IsNullOrWhiteSpace(l.EmployeeId) &&
            string.Equals(l.EmployeeId, emp.Id, StringComparison.OrdinalIgnoreCase) &&
            l.FromDate <= date && l.ToDate >= date);

        var approvedOptHol = ctx.ApprovedOptionalHolidays.FirstOrDefault(o =>
            !string.IsNullOrWhiteSpace(o.EmployeeId) &&
            string.Equals(o.EmployeeId, emp.Id, StringComparison.OrdinalIgnoreCase) &&
            o.HolidayDate == date);

        var publicHoliday = ctx.PublicHolidays.FirstOrDefault(h =>
        {
            if (h.HolidayDate != date) return false;
            var branches = ParseStringArray(h.ApplicableBranchesJson);
            return branches.Any(b => string.Equals(b, "ALL", StringComparison.OrdinalIgnoreCase) ||
                                     string.Equals(b, emp.BranchId, StringComparison.OrdinalIgnoreCase));
        });

        var isWeeklyOff = ctx.WeeklyOffDays.Contains((int)date.DayOfWeek);
        var hasApprovedLeave = approvedLeave is not null;
        var hasHoliday = publicHoliday is not null || approvedOptHol is not null;

        var recordedStatus = record?.Status ?? "Not Marked";
        var checkIn = record?.CheckInTime ?? string.Empty;
        var checkOut = record?.CheckOutTime ?? string.Empty;
        var hasPhysicalPunch = !string.IsNullOrEmpty(checkIn) || !string.IsNullOrEmpty(checkOut);
        var isWorkingRecorded = WorkingStatuses.Contains(recordedStatus);
        var hasLeaveConflict = hasApprovedLeave && !approvedLeave!.IsHalfDay && (isWorkingRecorded || hasPhysicalPunch);

        var effectiveStatus = recordedStatus;
        var lockedReason = string.Empty;

        if (!activeOnDate)
        {
            effectiveStatus = "Not Applicable";
            lockedReason = "Employee inactive or outside employment period on this date";
        }
        else if (hasApprovedLeave && !isWorkingRecorded)
        {
            effectiveStatus = approvedLeave!.IsHalfDay ? "Half Day" : "Approved Leave";
            lockedReason = $"Approved {approvedLeave.LeaveType} ({approvedLeave.ApplicationNumber ?? approvedLeave.Id})";
        }
        else if (hasHoliday && recordedStatus == "Not Marked")
        {
            effectiveStatus = "Holiday";
            lockedReason = publicHoliday?.Name ?? approvedOptHol?.HolidayName ?? "Holiday";
        }
        else if (isWeeklyOff && recordedStatus == "Not Marked")
        {
            effectiveStatus = "Weekly Off";
            lockedReason = "Scheduled Weekly Off";
        }

        return new MonthlyAttendanceCellDto
        {
            DateISO = date.ToString("yyyy-MM-dd"),
            ActiveOnDate = activeOnDate,
            EffectiveStatus = effectiveStatus,
            RecordedStatus = recordedStatus,
            ShortCode = ShortCodeMap.GetValueOrDefault(effectiveStatus, "—"),
            LockedReason = lockedReason,
            IsCalendarProtected = hasApprovedLeave || hasHoliday || isWeeklyOff,
            HasApprovedLeave = hasApprovedLeave,
            HasHoliday = hasHoliday,
            IsWeeklyOff = isWeeklyOff,
            HasLeaveConflict = hasLeaveConflict,
            CheckInTime = checkIn,
            CheckOutTime = checkOut,
            Remarks = record?.Remarks ?? string.Empty,
            WorkingHours = CalculateWorkingHours(checkIn, checkOut, shift?.BreakMinutes ?? 0, shift?.IsOvernight ?? false),
            Punctuality = DerivePunctuality(checkIn, checkOut, shift),
            RecordId = record?.Id
        };
    }

    private static MonthlyAttendanceSummaryDto CalculateMonthlySummary(IReadOnlyList<MonthlyAttendanceCellDto> cells)
    {
        int present = 0, wfh = 0, od = 0, absent = 0, leave = 0, half = 0, wo = 0, hol = 0, unmarked = 0;
        int late = 0, early = 0, activeDays = 0, conflicts = 0;

        foreach (var c in cells)
        {
            if (!c.ActiveOnDate) continue;
            activeDays++;
            if (c.HasLeaveConflict) conflicts++;
            if (c.Punctuality.IsLateArrival) late++;
            if (c.Punctuality.IsEarlyDeparture) early++;

            switch (c.EffectiveStatus)
            {
                case "Present": present++; break;
                case "Work From Home": wfh++; break;
                case "On Duty": od++; break;
                case "Absent": absent++; break;
                case "Approved Leave": leave++; break;
                case "Half Day": half++; break;
                case "Weekly Off": wo++; break;
                case "Holiday": hol++; break;
                default: unmarked++; break;
            }
        }

        var scheduledWorkingDays = Math.Max(0, activeDays - wo - hol);
        var workedEquivalent = present + wfh + od + half * 0.5m;
        var pct = scheduledWorkingDays > 0
            ? Math.Round((workedEquivalent / scheduledWorkingDays) * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;

        return new MonthlyAttendanceSummaryDto
        {
            ActiveCalendarDays = activeDays,
            ScheduledWorkingDays = scheduledWorkingDays,
            PresentDays = present,
            WfhDays = wfh,
            OnDutyDays = od,
            TotalWorkedPresent = present + wfh + od,
            AbsentDays = absent,
            LeaveDays = leave,
            HalfDays = half,
            WeeklyOffDays = wo,
            HolidayDays = hol,
            UnmarkedDays = unmarked,
            LateCount = late,
            EarlyDepartureCount = early,
            ConflictCount = conflicts,
            WorkedEquivalentDays = workedEquivalent,
            AttendancePercentage = pct,
            PercentageBasis = $"Scheduled Working Days: ({workedEquivalent} worked days ÷ {scheduledWorkingDays} scheduled working days) × 100"
        };
    }

    private static WorkShiftDto? MapShiftDto(HrWorkShift? shift) =>
        shift is null
            ? null
            : new WorkShiftDto
            {
                Id = shift.Id,
                CompanyId = shift.CompanyId,
                Code = shift.Code,
                Name = shift.Name,
                StartTime = shift.StartTime,
                EndTime = shift.EndTime,
                GraceInMinutes = shift.GraceInMinutes,
                GraceOutMinutes = shift.GraceOutMinutes,
                BreakMinutes = shift.BreakMinutes,
                IsOvernight = shift.IsOvernight
            };

    private static bool IsEmployeeEligibleInMonth(HrEmployee emp, DateOnly monthStart, DateOnly monthEnd)
    {
        if (emp.JoiningDate > monthEnd) return false;
        if (emp.ExitDate.HasValue && emp.ExitDate.Value < monthStart) return false;
        return true;
    }

    private static string? NormalizeAllFilter(string? value)
    {
        var trimmed = TrimOrNull(value);
        if (trimmed is null || string.Equals(trimmed, "all", StringComparison.OrdinalIgnoreCase)) return null;
        return trimmed;
    }

    private static string CsvCell(string? value)
    {
        var text = value ?? string.Empty;
        if (text.Length > 0 && (text[0] == '=' || text[0] == '+' || text[0] == '-' || text[0] == '@' || text[0] == '\t' || text[0] == '\r'))
        {
            text = "'" + text;
        }
        return $"\"{text.Replace("\"", "\"\"")}\"";
    }

    private sealed record RangeResolutionContext(
        int[] WeeklyOffDays,
        IReadOnlyDictionary<string, string> Depts,
        IReadOnlyDictionary<string, HrWorkShift> Shifts,
        IReadOnlyDictionary<string, HrAttendanceRecord> RecordMap,
        IReadOnlyList<LeaveApplication> ApprovedLeaves,
        IReadOnlyList<OptionalHolidayApplication> ApprovedOptionalHolidays,
        IReadOnlyList<HrHoliday> PublicHolidays);

    private async Task<DayResolutionContext> LoadDayContextAsync(string companyId, DateOnly date, CancellationToken ct)
    {
        var cfg = await _db.PayrollConfigs.AsNoTracking().FirstOrDefaultAsync(c => c.CompanyId == companyId, ct);
        var weeklyOffDays = ParseIntArray(cfg?.WeeklyOffDaysJson);

        var depts = await _db.HrDepartments.AsNoTracking()
            .Where(d => d.CompanyId == companyId)
            .ToDictionaryAsync(d => d.Id, d => d.Name, StringComparer.OrdinalIgnoreCase, ct);

        var shifts = await _db.HrWorkShifts.AsNoTracking()
            .Where(s => s.CompanyId == companyId)
            .ToDictionaryAsync(s => s.Id, StringComparer.OrdinalIgnoreCase, ct);

        var records = await _db.HrAttendanceRecords.AsNoTracking()
            .Where(r => r.CompanyId == companyId && r.AttendanceDate == date)
            .ToDictionaryAsync(r => r.EmployeeId, StringComparer.OrdinalIgnoreCase, ct);

        var approvedLeaves = await _db.LeaveApplications.AsNoTracking()
            .Where(l => l.CompanyId == companyId && l.Status == "Approved" && l.FromDate <= date && l.ToDate >= date)
            .ToListAsync(ct);

        var approvedOh = await _db.OptionalHolidayApplications.AsNoTracking()
            .Where(o => o.CompanyId == companyId && o.Status == "Approved" && o.HolidayDate == date)
            .ToListAsync(ct);

        var publicHolidays = await _db.HrHolidays.AsNoTracking()
            .Where(h => h.CompanyId == companyId && h.IsActive && h.HolidayDate == date && h.HolidayType != "Optional Holiday")
            .ToListAsync(ct);

        return new DayResolutionContext(weeklyOffDays, depts, shifts, records, approvedLeaves, approvedOh, publicHolidays);
    }

    private static DailyAttendanceRowDto BuildRow(HrEmployee emp, DateOnly date, DayResolutionContext ctx)
    {
        ctx.Depts.TryGetValue(emp.DepartmentId, out var deptName);
        ctx.Shifts.TryGetValue(emp.ShiftId, out var shift);
        ctx.Records.TryGetValue(emp.Id, out var record);

        var approvedLeave = ctx.ApprovedLeaves.FirstOrDefault(l =>
            !string.IsNullOrWhiteSpace(l.EmployeeId) && string.Equals(l.EmployeeId, emp.Id, StringComparison.OrdinalIgnoreCase));

        var approvedOptHol = ctx.ApprovedOptionalHolidays.FirstOrDefault(o =>
            !string.IsNullOrWhiteSpace(o.EmployeeId) && string.Equals(o.EmployeeId, emp.Id, StringComparison.OrdinalIgnoreCase));

        var publicHoliday = ctx.PublicHolidays.FirstOrDefault(h =>
        {
            var branches = ParseStringArray(h.ApplicableBranchesJson);
            return branches.Any(b => string.Equals(b, "ALL", StringComparison.OrdinalIgnoreCase) ||
                                     string.Equals(b, emp.BranchId, StringComparison.OrdinalIgnoreCase));
        });

        var isWeeklyOff = ctx.WeeklyOffDays.Contains((int)date.DayOfWeek);
        var hasApprovedLeave = approvedLeave is not null;
        var hasHoliday = publicHoliday is not null || approvedOptHol is not null;

        var recordedStatus = record?.Status ?? "Not Marked";
        var checkIn = record?.CheckInTime ?? string.Empty;
        var checkOut = record?.CheckOutTime ?? string.Empty;
        var hasPhysicalPunch = !string.IsNullOrEmpty(checkIn) || !string.IsNullOrEmpty(checkOut);
        var isWorkingRecorded = WorkingStatuses.Contains(recordedStatus);
        var hasLeaveConflict = hasApprovedLeave && !approvedLeave!.IsHalfDay && (isWorkingRecorded || hasPhysicalPunch);

        var effectiveStatus = recordedStatus;
        var lockedReason = string.Empty;

        if (hasApprovedLeave && !isWorkingRecorded)
        {
            effectiveStatus = approvedLeave!.IsHalfDay ? "Half Day" : "Approved Leave";
            lockedReason = $"Approved {approvedLeave.LeaveType} ({approvedLeave.ApplicationNumber ?? approvedLeave.Id})";
        }
        else if (hasHoliday && recordedStatus == "Not Marked")
        {
            effectiveStatus = "Holiday";
            lockedReason = publicHoliday?.Name ?? approvedOptHol?.HolidayName ?? "Holiday";
        }
        else if (isWeeklyOff && recordedStatus == "Not Marked")
        {
            effectiveStatus = "Weekly Off";
            lockedReason = "Scheduled Weekly Off";
        }

        var workingHours = CalculateWorkingHours(checkIn, checkOut, shift?.BreakMinutes ?? 0, shift?.IsOvernight ?? false);
        var punctuality = DerivePunctuality(checkIn, checkOut, shift);

        return new DailyAttendanceRowDto
        {
            EmployeeId = emp.Id,
            EmployeeCode = emp.Code,
            EmployeeName = emp.Name,
            BranchId = emp.BranchId,
            DepartmentId = emp.DepartmentId,
            DepartmentName = string.IsNullOrWhiteSpace(deptName) ? (string.IsNullOrWhiteSpace(emp.DepartmentName) ? "—" : emp.DepartmentName) : deptName,
            ShiftId = emp.ShiftId,
            ShiftName = shift?.Name ?? "Not Configured",
            Shift = shift is null
                ? null
                : new WorkShiftDto
                {
                    Id = shift.Id,
                    CompanyId = shift.CompanyId,
                    Code = shift.Code,
                    Name = shift.Name,
                    StartTime = shift.StartTime,
                    EndTime = shift.EndTime,
                    GraceInMinutes = shift.GraceInMinutes,
                    GraceOutMinutes = shift.GraceOutMinutes,
                    BreakMinutes = shift.BreakMinutes,
                    IsOvernight = shift.IsOvernight
                },
            Date = date.ToString("yyyy-MM-dd"),
            Status = effectiveStatus,
            RecordedStatus = recordedStatus,
            ShortCode = ShortCodeMap.GetValueOrDefault(effectiveStatus, "—"),
            CheckInTime = checkIn,
            CheckOutTime = checkOut,
            Remarks = record?.Remarks ?? string.Empty,
            WorkingHours = workingHours,
            Punctuality = punctuality,
            HasLeaveConflict = hasLeaveConflict,
            IsCalendarProtected = hasApprovedLeave || hasHoliday || isWeeklyOff,
            LockedReason = lockedReason,
            RecordId = record?.Id
        };
    }

    private static WorkingHoursDto CalculateWorkingHours(
        string checkIn,
        string checkOut,
        int breakMinutes,
        bool isOvernight)
    {
        var inMin = ParseMinutes(checkIn);
        var outMinRaw = ParseMinutes(checkOut);

        if (inMin is null || outMinRaw is null)
        {
            return new WorkingHoursDto
            {
                Available = false,
                Formatted = "—",
                IsIncomplete = inMin is not null || outMinRaw is not null
            };
        }

        var outMin = outMinRaw.Value;
        if (outMin < inMin.Value)
        {
            if (isOvernight)
            {
                outMin += 24 * 60;
            }
            else
            {
                return new WorkingHoursDto
                {
                    Available = false,
                    Formatted = "Invalid",
                    Error = "Check-out time precedes check-in time on a non-overnight shift."
                };
            }
        }

        var gross = Math.Max(0, outMin - inMin.Value);
        var deductedBreak = Math.Max(0, Math.Min(gross, breakMinutes));
        var net = Math.Max(0, gross - deductedBreak);
        var hours = Math.Round(net / 60m, 2, MidpointRounding.AwayFromZero);

        return new WorkingHoursDto
        {
            Available = true,
            Hours = hours,
            Minutes = net,
            Formatted = $"{net / 60}h {(net % 60):D2}m",
            IsIncomplete = false
        };
    }

    private static PunctualityDto DerivePunctuality(string checkIn, string checkOut, HrWorkShift? shift)
    {
        if (shift is null)
        {
            return new PunctualityDto { Available = false };
        }

        var startMin = ParseMinutes(shift.StartTime);
        var endRaw = ParseMinutes(shift.EndTime);
        if (startMin is null || endRaw is null)
        {
            return new PunctualityDto { Available = false };
        }

        var shiftEndMin = shift.IsOvernight && endRaw.Value <= startMin.Value
            ? endRaw.Value + 24 * 60
            : endRaw.Value;

        var inMin = ParseMinutes(checkIn);
        var outMinRaw = ParseMinutes(checkOut);

        var isLate = false;
        var lateMin = 0;
        if (inMin.HasValue && inMin.Value > startMin.Value + shift.GraceInMinutes)
        {
            isLate = true;
            lateMin = inMin.Value - startMin.Value;
        }

        var isEarly = false;
        var earlyMin = 0;
        if (outMinRaw.HasValue)
        {
            var outMin = outMinRaw.Value;
            if (shift.IsOvernight && ((inMin.HasValue && outMin < inMin.Value) || outMin < startMin.Value))
            {
                outMin += 24 * 60;
            }

            if (outMin < shiftEndMin - shift.GraceOutMinutes)
            {
                isEarly = true;
                earlyMin = shiftEndMin - outMin;
            }
        }

        return new PunctualityDto
        {
            Available = true,
            IsLateArrival = isLate,
            LateMinutes = lateMin,
            IsEarlyDeparture = isEarly,
            EarlyMinutes = earlyMin
        };
    }

    private static bool IsEmployeeActiveOnDate(HrEmployee emp, DateOnly date)
    {
        if (emp.JoiningDate > date) return false;
        if (emp.ExitDate.HasValue && emp.ExitDate.Value < date) return false;
        if (emp.Status is "Inactive" or "Resigned")
        {
            return emp.ExitDate.HasValue && emp.ExitDate.Value >= date;
        }
        return true;
    }

    private static string? NormalizeOptionalTime(string? raw, string fieldName)
    {
        var trimmed = TrimOrNull(raw);
        if (trimmed is null) return null;
        if (!TimeRegex.IsMatch(trimmed))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TIME_FORMAT",
                $"{fieldName} must be in 24-hour HH:mm format (e.g. 09:30 or 18:30).");
        }
        return trimmed.Length == 4 ? "0" + trimmed : trimmed;
    }

    private static int? ParseMinutes(string? time)
    {
        if (string.IsNullOrWhiteSpace(time) || !TimeRegex.IsMatch(time.Trim())) return null;
        var parts = time.Trim().Split(':');
        return int.Parse(parts[0], CultureInfo.InvariantCulture) * 60 + int.Parse(parts[1], CultureInfo.InvariantCulture);
    }

    private static DateOnly ParseRequiredDate(string? raw, string fieldName)
    {
        if (string.IsNullOrWhiteSpace(raw) ||
            !DateOnly.TryParseExact(raw.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE",
                $"{fieldName} must be a valid calendar date in YYYY-MM-DD format.");
        }
        return parsed;
    }

    private static DateOnly ParseDateOrDefault(string? raw, DateOnly fallback, string fieldName) =>
        string.IsNullOrWhiteSpace(raw) ? fallback : ParseRequiredDate(raw, fieldName);

    private static DateOnly GetTodayIst() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));

    private static string? NormalizeBranchFilter(string? branchId)
    {
        var trimmed = TrimOrNull(branchId);
        if (trimmed is null || string.Equals(trimmed, "ALL", StringComparison.OrdinalIgnoreCase)) return null;
        return trimmed.ToUpperInvariant();
    }

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static int[] ParseIntArray(string? json)
    {
        try
        {
            return JsonSerializer.Deserialize<int[]>(json ?? "[]") ?? [0];
        }
        catch
        {
            return [0];
        }
    }

    private static string[] ParseStringArray(string? json)
    {
        try
        {
            var arr = JsonSerializer.Deserialize<string[]>(json ?? "[]");
            return arr is { Length: > 0 } ? arr : ["ALL"];
        }
        catch
        {
            return ["ALL"];
        }
    }

    [GeneratedRegex(@"^([01]?\d|2[0-3]):[0-5]\d$")]
    private static partial Regex BuildTimeRegex();

    private sealed record DayResolutionContext(
        int[] WeeklyOffDays,
        IReadOnlyDictionary<string, string> Depts,
        IReadOnlyDictionary<string, HrWorkShift> Shifts,
        IReadOnlyDictionary<string, HrAttendanceRecord> Records,
        IReadOnlyList<LeaveApplication> ApprovedLeaves,
        IReadOnlyList<OptionalHolidayApplication> ApprovedOptionalHolidays,
        IReadOnlyList<HrHoliday> PublicHolidays);
}
