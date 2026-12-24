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

public interface IPayrollService
{
    Task<PayrollDashboardResponseDto> GetDashboardAsync(PayrollDashboardQueryDto query, CancellationToken ct = default);
    Task<PayrollConfigDto> GetConfigAsync(string companyId, CancellationToken ct = default);
    Task<PayrollConfigDto> UpdateConfigAsync(string companyId, UpdatePayrollConfigRequestDto request, string actor, CancellationToken ct = default);

    Task<EmployeeMastersResponseDto> GetEmployeeMastersAsync(string companyId, CancellationToken ct = default);
    Task<string> GenerateNextEmployeeCodeAsync(string companyId, CancellationToken ct = default);
    Task<IReadOnlyList<EmployeeDto>> GetEmployeesAsync(EmployeeQueryDto query, CancellationToken ct = default);
    Task<EmployeeSummaryDto> GetEmployeeSummaryAsync(EmployeeQueryDto query, CancellationToken ct = default);
    Task<EmployeeDto> GetEmployeeByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<EmployeeDto> CreateEmployeeAsync(CreateEmployeeRequestDto request, string companyId, string actor, CancellationToken ct = default);
    Task<EmployeeDto> UpdateEmployeeAsync(string id, UpdateEmployeeRequestDto request, string? companyId, string? ifMatch, string actor, CancellationToken ct = default);
    Task<EmployeeDto> UpdateEmployeeStatusAsync(string id, UpdateEmployeeStatusRequestDto request, string? companyId, string actor, CancellationToken ct = default);
    Task<(string FileName, byte[] Content)> ExportEmployeesCsvAsync(EmployeeQueryDto query, CancellationToken ct = default);

    Task<IReadOnlyList<PendingLeaveApprovalItemDto>> GetLeaveApprovalsAsync(string companyId, string? branchId, string? departmentId, string? status, CancellationToken ct = default);
    Task<PendingLeaveApprovalItemDto> ApproveLeaveAsync(string id, LeaveDecisionRequestDto request, string actor, CancellationToken ct = default);
    Task<PendingLeaveApprovalItemDto> RejectLeaveAsync(string id, LeaveDecisionRequestDto request, string actor, CancellationToken ct = default);

    Task<AttendanceSnapshotDto> GetAttendanceSnapshotAsync(PayrollDashboardQueryDto query, CancellationToken ct = default);
    Task<IReadOnlyList<HolidayDto>> GetHolidaysAsync(string companyId, string? branchId, int? year, string? upcomingFrom, CancellationToken ct = default);
}

public sealed partial class PayrollService : IPayrollService
{
    public static readonly string[] EmploymentTypes = ["Permanent", "Contract", "Temporary", "Intern", "Part-time"];
    public static readonly string[] EmployeeStatuses = ["Active", "On Notice", "Inactive", "Resigned"];

    private static readonly HashSet<string> ValidEmploymentTypes = new(EmploymentTypes, StringComparer.OrdinalIgnoreCase);
    private static readonly HashSet<string> ValidStatuses = new(EmployeeStatuses, StringComparer.OrdinalIgnoreCase);
    private static readonly HashSet<string> ValidProrationBases = new(StringComparer.OrdinalIgnoreCase) { "CALENDAR_DAYS", "FIXED_30", "WORKING_DAYS" };

    private static readonly Regex CodeSuffixRegex = BuildCodeSuffixRegex();
    private static readonly Regex SimpleEmailRegex = BuildEmailRegex();

    private readonly AppDbContext _db;

    public PayrollService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PayrollDashboardResponseDto> GetDashboardAsync(
        PayrollDashboardQueryDto query,
        CancellationToken ct = default)
    {
        var companyId = RequireCompanyId(query.CompanyId);
        var branchFilter = NormalizeBranchFilter(query.BranchId);
        var departmentId = TrimOrNull(query.DepartmentId);
        var date = ParseDateOrDefault(query.Date, GetTodayIst(), "date");

        var config = await GetConfigAsync(companyId, ct);

        var departments = await _db.HrDepartments
            .AsNoTracking()
            .Where(d => d.CompanyId == companyId && d.IsActive)
            .OrderBy(d => d.Name)
            .Select(d => new DepartmentDto
            {
                Id = d.Id,
                CompanyId = d.CompanyId,
                Code = d.Code,
                Name = d.Name,
                Status = d.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);

        var empQuery = _db.HrEmployees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId && (e.Status == "Active" || e.Status == "On Notice"));

        if (branchFilter is not null)
        {
            empQuery = empQuery.Where(e => e.BranchId == branchFilter);
        }
        if (departmentId is not null)
        {
            empQuery = empQuery.Where(e => e.DepartmentId == departmentId);
        }

        var activeEmployees = await empQuery
            .OrderBy(e => e.Code)
            .ToListAsync(ct);

        var empIds = activeEmployees.Select(e => e.Id).ToHashSet(StringComparer.OrdinalIgnoreCase);

        var attendanceForDate = await _db.HrAttendanceRecords
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.AttendanceDate == date)
            .ToListAsync(ct);
        var attendanceMap = attendanceForDate
            .Where(a => empIds.Contains(a.EmployeeId))
            .ToDictionary(a => a.EmployeeId, a => a.Status, StringComparer.OrdinalIgnoreCase);

        var leaveQuery = _db.LeaveApplications
            .AsNoTracking()
            .Where(l => l.CompanyId == companyId);
        if (branchFilter is not null)
        {
            leaveQuery = leaveQuery.Where(l => l.BranchId == branchFilter);
        }
        if (departmentId is not null)
        {
            leaveQuery = leaveQuery.Where(l => l.DepartmentId == departmentId);
        }
        var leaveApps = await leaveQuery.ToListAsync(ct);

        var approvedLeaveEmpIdsToday = leaveApps
            .Where(l => l.Status == "Approved" && l.FromDate <= date && l.ToDate >= date && !string.IsNullOrWhiteSpace(l.EmployeeId))
            .Select(l => l.EmployeeId!)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        int present = 0, absent = 0, approvedLeave = 0, notMarked = 0;
        var unmarked = new List<UnmarkedEmployeeDto>();

        foreach (var emp in activeEmployees)
        {
            string effectiveStatus;
            if (attendanceMap.TryGetValue(emp.Id, out var markedStatus) && !string.IsNullOrWhiteSpace(markedStatus))
            {
                effectiveStatus = markedStatus;
            }
            else if (approvedLeaveEmpIdsToday.Contains(emp.Id))
            {
                effectiveStatus = "Approved Leave";
            }
            else
            {
                effectiveStatus = "Not Marked";
            }

            if (effectiveStatus is "Present" or "Work From Home" or "On Duty" or "Half Day")
            {
                present++;
            }
            else if (effectiveStatus == "Absent")
            {
                absent++;
            }
            else if (effectiveStatus == "Approved Leave")
            {
                approvedLeave++;
            }
            else
            {
                notMarked++;
                unmarked.Add(new UnmarkedEmployeeDto
                {
                    EmployeeId = emp.Id,
                    EmployeeCode = emp.Code,
                    EmployeeName = emp.Name,
                    BranchId = emp.BranchId,
                    DepartmentName = emp.DepartmentName,
                    Status = "Not Marked"
                });
            }
        }

        var pendingLeaves = leaveApps
            .Where(l => l.Status == "Pending Approval")
            .OrderBy(l => l.FromDate)
            .ThenBy(l => l.EmployeeName)
            .Select(MapLeaveDto)
            .ToList();

        var ohQuery = _db.OptionalHolidayApplications
            .AsNoTracking()
            .Where(o => o.CompanyId == companyId && o.Status == "Pending Approval");
        if (branchFilter is not null)
        {
            ohQuery = ohQuery.Where(o => o.BranchId == branchFilter);
        }
        if (departmentId is not null)
        {
            ohQuery = ohQuery.Where(o => o.DepartmentId == departmentId);
        }
        var pendingOhCount = await ohQuery.CountAsync(ct);

        var upcomingHolidays = await GetHolidaysAsync(companyId, branchFilter, null, date.ToString("yyyy-MM-dd"), ct);

        var deptDistribution = activeEmployees
            .GroupBy(e => string.IsNullOrWhiteSpace(e.DepartmentName) ? "General" : e.DepartmentName)
            .OrderBy(g => g.Key)
            .Select(g => new DepartmentSplitItemDto
            {
                Department = g.Key,
                Count = g.Count()
            })
            .ToList();

        return new PayrollDashboardResponseDto
        {
            Date = date.ToString("yyyy-MM-dd"),
            Config = config,
            Departments = departments,
            Kpis = new PayrollDashboardKpisDto
            {
                TotalActiveEmployees = activeEmployees.Count,
                PresentToday = present,
                AbsentToday = absent,
                EmployeesOnLeave = approvedLeave,
                AttendanceNotMarked = notMarked,
                PendingLeaveApprovals = pendingLeaves.Count,
                PendingOptionalHolidayApprovals = pendingOhCount,
                EstimatedPayroll = 0m,
                PayrollProcessingStatus = "Not Processed"
            },
            AttendanceSnapshot = new AttendanceSnapshotDto
            {
                Date = date.ToString("yyyy-MM-dd"),
                Scheduled = activeEmployees.Count,
                Present = present,
                ApprovedLeave = approvedLeave,
                Absent = absent,
                NotMarked = notMarked
            },
            DepartmentDistribution = deptDistribution,
            PendingLeaveApprovals = pendingLeaves.Take(6).ToList(),
            UpcomingHolidays = upcomingHolidays.Take(6).ToList(),
            UnmarkedEmployees = unmarked,
            LastUpdated = DateTime.UtcNow.ToString("O")
        };
    }

    public async Task<PayrollConfigDto> GetConfigAsync(string companyId, CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);
        var cfg = await _db.PayrollConfigs.AsNoTracking().FirstOrDefaultAsync(x => x.CompanyId == cid, ct);
        if (cfg is null)
        {
            return new PayrollConfigDto
            {
                CompanyId = cid,
                SalaryModuleEnabled = false,
                DefaultProrationBasis = "CALENDAR_DAYS",
                WeeklyOffDays = [0],
                LeavePolicyPeriod = "2026-2027"
            };
        }

        return MapConfigDto(cfg);
    }

    public async Task<PayrollConfigDto> UpdateConfigAsync(
        string companyId,
        UpdatePayrollConfigRequestDto request,
        string actor,
        CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);
        var cfg = await _db.PayrollConfigs.FirstOrDefaultAsync(x => x.CompanyId == cid, ct);
        if (cfg is null)
        {
            cfg = new PayrollConfig { CompanyId = cid };
            _db.PayrollConfigs.Add(cfg);
        }

        if (request.SalaryModuleEnabled.HasValue)
        {
            cfg.SalaryModuleEnabled = request.SalaryModuleEnabled.Value;
        }
        if (!string.IsNullOrWhiteSpace(request.DefaultProrationBasis))
        {
            var basis = request.DefaultProrationBasis.Trim().ToUpperInvariant();
            if (!ValidProrationBases.Contains(basis))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_PRORATION_BASIS",
                    $"Unsupported defaultProrationBasis '{request.DefaultProrationBasis}'. Allowed: CALENDAR_DAYS, FIXED_30, WORKING_DAYS.");
            }
            cfg.DefaultProrationBasis = basis;
        }
        if (request.WeeklyOffDays is not null)
        {
            if (request.WeeklyOffDays.Any(d => d is < 0 or > 6))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_WEEKLY_OFF",
                    "weeklyOffDays entries must be integers from 0 (Sunday) through 6 (Saturday).");
            }
            cfg.WeeklyOffDaysJson = JsonSerializer.Serialize(request.WeeklyOffDays.Distinct().Order().ToArray());
        }
        if (!string.IsNullOrWhiteSpace(request.LeavePolicyPeriod))
        {
            cfg.LeavePolicyPeriod = request.LeavePolicyPeriod.Trim();
        }

        cfg.UpdatedAtUtc = DateTime.UtcNow;
        cfg.UpdatedBy = actor;
        await _db.SaveChangesAsync(ct);
        return MapConfigDto(cfg);
    }

    public async Task<EmployeeMastersResponseDto> GetEmployeeMastersAsync(string companyId, CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);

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

        var designations = await _db.HrDesignations
            .AsNoTracking()
            .Where(d => d.CompanyId == cid && d.IsActive)
            .OrderBy(d => d.Name)
            .Select(d => new DesignationDto
            {
                Id = d.Id,
                CompanyId = d.CompanyId,
                Name = d.Name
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

        return new EmployeeMastersResponseDto
        {
            Branches = branches,
            Departments = departments,
            Designations = designations,
            Shifts = shifts,
            EmploymentTypes = EmploymentTypes,
            Statuses = EmployeeStatuses
        };
    }

    public async Task<string> GenerateNextEmployeeCodeAsync(string companyId, CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);
        var codes = await _db.HrEmployees
            .AsNoTracking()
            .Where(e => e.CompanyId == cid)
            .Select(e => e.Code)
            .ToListAsync(ct);

        var maxNum = 0;
        foreach (var code in codes)
        {
            var match = CodeSuffixRegex.Match(code ?? string.Empty);
            if (match.Success && int.TryParse(match.Groups[1].Value, out var num) && num > maxNum)
            {
                maxNum = num;
            }
        }

        return $"EX-{(maxNum + 1):D3}";
    }

    public async Task<IReadOnlyList<EmployeeDto>> GetEmployeesAsync(EmployeeQueryDto query, CancellationToken ct = default)
    {
        var cid = TrimOrNull(query.CompanyId);
        var branchFilter = NormalizeBranchFilter(query.BranchId);
        var departmentId = TrimOrNull(query.DepartmentId);
        var designation = TrimOrNull(query.Designation);
        var status = NormalizeAllFilter(query.Status);
        var empType = NormalizeAllFilter(query.EmploymentType);
        var search = TrimOrNull(query.Search)?.ToLowerInvariant();

        var q = _db.HrEmployees.AsNoTracking();
        if (cid is not null) q = q.Where(e => e.CompanyId == cid);
        if (branchFilter is not null) q = q.Where(e => e.BranchId == branchFilter);
        if (departmentId is not null) q = q.Where(e => e.DepartmentId == departmentId);
        if (designation is not null) q = q.Where(e => e.Designation == designation);
        if (status is not null) q = q.Where(e => e.Status == status);
        if (empType is not null) q = q.Where(e => e.EmploymentType == empType);

        var employees = await q.OrderBy(e => e.Code).ToListAsync(ct);

        if (search is not null)
        {
            employees = employees.Where(e =>
                e.Name.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                e.Code.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                (e.Designation?.Contains(search, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (e.Email?.Contains(search, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (e.Mobile?.Contains(search, StringComparison.OrdinalIgnoreCase) ?? false)).ToList();
        }

        var deptMap = await _db.HrDepartments.AsNoTracking().ToDictionaryAsync(d => d.Id, d => d.Name, StringComparer.OrdinalIgnoreCase, ct);
        var shiftMap = await _db.HrWorkShifts.AsNoTracking().ToDictionaryAsync(s => s.Id, StringComparer.OrdinalIgnoreCase, ct);
        var allNames = await _db.HrEmployees.AsNoTracking()
            .Where(e => cid == null || e.CompanyId == cid)
            .Select(e => new { e.Id, e.Name })
            .ToDictionaryAsync(x => x.Id, x => x.Name, StringComparer.OrdinalIgnoreCase, ct);

        return employees
            .Select(e => MapEmployeeDto(e, deptMap, shiftMap, allNames, includeShiftDetail: false, hasHistory: false))
            .ToList();
    }

    public async Task<EmployeeSummaryDto> GetEmployeeSummaryAsync(EmployeeQueryDto query, CancellationToken ct = default)
    {
        var list = await GetEmployeesAsync(query, ct);
        return new EmployeeSummaryDto
        {
            MatchingProfiles = list.Count,
            ActiveOrOnNotice = list.Count(e => e.Status is "Active" or "On Notice"),
            OnNoticeCount = list.Count(e => e.Status == "On Notice"),
            LeaveEligibleCount = list.Count(e => e.LeaveEligible && e.Status != "Inactive" && e.Status != "Resigned")
        };
    }

    public async Task<EmployeeDto> GetEmployeeByIdAsync(string id, string? companyId, CancellationToken ct = default)
    {
        var empId = id?.Trim() ?? string.Empty;
        var emp = await _db.HrEmployees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == empId, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND", $"Employee '{empId}' was not found.");

        if (!string.IsNullOrWhiteSpace(companyId) && !string.Equals(emp.CompanyId, companyId.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND", $"Employee '{empId}' was not found in company '{companyId}'.");
        }

        var deptMap = await _db.HrDepartments.AsNoTracking().ToDictionaryAsync(d => d.Id, d => d.Name, StringComparer.OrdinalIgnoreCase, ct);
        var shiftMap = await _db.HrWorkShifts.AsNoTracking().ToDictionaryAsync(s => s.Id, StringComparer.OrdinalIgnoreCase, ct);
        var mgrNames = string.IsNullOrWhiteSpace(emp.ReportingManagerId)
            ? new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            : await _db.HrEmployees.AsNoTracking()
                .Where(e => e.Id == emp.ReportingManagerId)
                .ToDictionaryAsync(e => e.Id, e => e.Name, StringComparer.OrdinalIgnoreCase, ct);

        var hasAttendance = await _db.HrAttendanceRecords.AsNoTracking().AnyAsync(a => a.EmployeeId == emp.Id, ct);
        var hasLeaves = await _db.LeaveApplications.AsNoTracking().AnyAsync(l => l.EmployeeId == emp.Id, ct);
        var hasOh = await _db.OptionalHolidayApplications.AsNoTracking().AnyAsync(o => o.EmployeeId == emp.Id, ct);

        return MapEmployeeDto(emp, deptMap, shiftMap, mgrNames, includeShiftDetail: true, hasHistory: hasAttendance || hasLeaves || hasOh);
    }

    public async Task<EmployeeDto> CreateEmployeeAsync(
        CreateEmployeeRequestDto request,
        string companyId,
        string actor,
        CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateNextEmployeeCodeAsync(cid, ct)
            : request.Code.Trim().ToUpperInvariant();

        var fieldErrors = new Dictionary<string, string[]>();

        var name = request.Name.Trim();
        var branchId = request.BranchId.Trim().ToUpperInvariant();
        var deptId = request.DepartmentId.Trim();
        var empType = string.IsNullOrWhiteSpace(request.EmploymentType) ? "Permanent" : request.EmploymentType.Trim();
        var status = string.IsNullOrWhiteSpace(request.Status) ? "Active" : request.Status.Trim();
        var email = TrimOrNull(request.Email);
        var mobile = TrimOrNull(request.Mobile);
        var managerId = TrimOrNull(request.ReportingManagerId);

        if (string.IsNullOrWhiteSpace(name)) fieldErrors["name"] = ["Full Name is required."];
        if (!ValidEmploymentTypes.Contains(empType)) fieldErrors["employmentType"] = [$"Allowed values: {string.Join(", ", EmploymentTypes)}."];
        if (!ValidStatuses.Contains(status)) fieldErrors["status"] = [$"Allowed values: {string.Join(", ", EmployeeStatuses)}."];

        if (!TryParseIsoDate(request.JoiningDate, out var joiningDate))
            fieldErrors["joiningDate"] = ["Joining Date must be a valid YYYY-MM-DD date."];

        DateOnly? exitDate = null;
        if (!string.IsNullOrWhiteSpace(request.ExitDate))
        {
            if (!TryParseIsoDate(request.ExitDate, out var parsedExit))
                fieldErrors["exitDate"] = ["Exit Date must be a valid YYYY-MM-DD date."];
            else if (joiningDate != default && parsedExit < joiningDate)
                fieldErrors["exitDate"] = ["Exit Date cannot be earlier than Joining Date."];
            else
                exitDate = parsedExit;
        }

        if (email is not null && !SimpleEmailRegex.IsMatch(email))
            fieldErrors["email"] = ["Enter a valid email address."];

        if (fieldErrors.Count > 0)
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "Please fix the highlighted employee fields.", fieldErrors);

        var duplicateCode = await _db.HrEmployees.AsNoTracking()
            .AnyAsync(e => e.CompanyId == cid && e.Code == code, ct);
        if (duplicateCode)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_EMPLOYEE_CODE",
                $"Employee code '{code}' already exists in company '{cid}'.",
                new Dictionary<string, string[]> { ["code"] = [$"Employee code '{code}' is already in use."] });
        }

        var dept = await _db.HrDepartments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == deptId, ct);
        if (managerId is not null)
        {
            var mgrExists = await _db.HrEmployees.AsNoTracking().AnyAsync(e => e.Id == managerId && e.CompanyId == cid, ct);
            if (!mgrExists)
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_MANAGER",
                    $"Reporting manager '{managerId}' was not found in company '{cid}'.");
            }
        }

        var shiftId = string.IsNullOrWhiteSpace(request.ShiftId) ? "SHF-DAY" : request.ShiftId.Trim();
        var employee = new HrEmployee
        {
            Id = $"EXC-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}-{Guid.NewGuid().ToString("N")[..3].ToUpperInvariant()}",
            CompanyId = cid,
            BranchId = branchId,
            Code = code,
            Name = name,
            DepartmentId = deptId,
            DepartmentName = dept?.Name ?? deptId,
            Designation = TrimOrNull(request.Designation),
            EmploymentType = EmploymentTypes.First(t => string.Equals(t, empType, StringComparison.OrdinalIgnoreCase)),
            JoiningDate = joiningDate,
            ShiftId = shiftId,
            ReportingManagerId = managerId,
            Status = EmployeeStatuses.First(s => string.Equals(s, status, StringComparison.OrdinalIgnoreCase)),
            ExitDate = exitDate,
            Email = email,
            Mobile = mobile,
            Address = TrimOrNull(request.Address),
            LeaveEligible = request.LeaveEligible,
            PayrollEligible = request.PayrollEligible,
            OptionalHolidayEligible = request.OptionalHolidayEligible ?? request.LeaveEligible,
            CreatedBy = actor,
            CreatedAtUtc = DateTime.UtcNow,
            RowVersion = Guid.NewGuid().ToString("N")
        };

        _db.HrEmployees.Add(employee);
        await _db.SaveChangesAsync(ct);
        return await GetEmployeeByIdAsync(employee.Id, cid, ct);
    }

    public async Task<EmployeeDto> UpdateEmployeeAsync(
        string id,
        UpdateEmployeeRequestDto request,
        string? companyId,
        string? ifMatch,
        string actor,
        CancellationToken ct = default)
    {
        var empId = id?.Trim() ?? string.Empty;
        var emp = await _db.HrEmployees.FirstOrDefaultAsync(e => e.Id == empId, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND", $"Employee '{empId}' was not found.");

        if (!string.IsNullOrWhiteSpace(companyId) && !string.Equals(emp.CompanyId, companyId.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND", $"Employee '{empId}' was not found.");
        }

        var expectedToken = CleanEtag(ifMatch) ?? TrimOrNull(request.RowVersion);
        if (expectedToken is not null && !string.Equals(emp.RowVersion, expectedToken, StringComparison.Ordinal))
        {
            throw new AppException(StatusCodes.Status412PreconditionFailed, "CONCURRENCY_CONFLICT",
                "This employee profile was modified by another session. Reload and try again.");
        }

        var fieldErrors = new Dictionary<string, string[]>();
        var code = request.Code.Trim().ToUpperInvariant();
        var name = request.Name.Trim();
        var empType = string.IsNullOrWhiteSpace(request.EmploymentType) ? emp.EmploymentType : request.EmploymentType.Trim();
        var status = string.IsNullOrWhiteSpace(request.Status) ? emp.Status : request.Status.Trim();
        var email = TrimOrNull(request.Email);
        var managerId = TrimOrNull(request.ReportingManagerId);

        if (string.IsNullOrWhiteSpace(code)) fieldErrors["code"] = ["Employee Code is required."];
        if (string.IsNullOrWhiteSpace(name)) fieldErrors["name"] = ["Full Name is required."];
        if (!ValidEmploymentTypes.Contains(empType)) fieldErrors["employmentType"] = [$"Allowed values: {string.Join(", ", EmploymentTypes)}."];
        if (!ValidStatuses.Contains(status)) fieldErrors["status"] = [$"Allowed values: {string.Join(", ", EmployeeStatuses)}."];
        if (managerId is not null && string.Equals(managerId, emp.Id, StringComparison.OrdinalIgnoreCase))
            fieldErrors["reportingManagerId"] = ["An employee cannot report to themselves."];

        if (!TryParseIsoDate(request.JoiningDate, out var joiningDate))
            fieldErrors["joiningDate"] = ["Joining Date must be a valid YYYY-MM-DD date."];

        DateOnly? exitDate = null;
        if (!string.IsNullOrWhiteSpace(request.ExitDate))
        {
            if (!TryParseIsoDate(request.ExitDate, out var parsedExit))
                fieldErrors["exitDate"] = ["Exit Date must be a valid YYYY-MM-DD date."];
            else if (joiningDate != default && parsedExit < joiningDate)
                fieldErrors["exitDate"] = ["Exit Date cannot be earlier than Joining Date."];
            else
                exitDate = parsedExit;
        }

        if (email is not null && !SimpleEmailRegex.IsMatch(email))
            fieldErrors["email"] = ["Enter a valid email address."];

        if (fieldErrors.Count > 0)
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "Please fix the highlighted employee fields.", fieldErrors);

        var duplicateCode = await _db.HrEmployees.AsNoTracking()
            .AnyAsync(e => e.CompanyId == emp.CompanyId && e.Code == code && e.Id != emp.Id, ct);
        if (duplicateCode)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_EMPLOYEE_CODE",
                $"Employee code '{code}' already exists.",
                new Dictionary<string, string[]> { ["code"] = [$"Employee code '{code}' is already in use."] });
        }

        if (managerId is not null)
        {
            var mgrExists = await _db.HrEmployees.AsNoTracking().AnyAsync(e => e.Id == managerId && e.CompanyId == emp.CompanyId, ct);
            if (!mgrExists)
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_MANAGER",
                    $"Reporting manager '{managerId}' was not found.");
            }
        }

        var dept = await _db.HrDepartments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == request.DepartmentId.Trim(), ct);

        emp.Code = code;
        emp.Name = name;
        emp.BranchId = request.BranchId.Trim().ToUpperInvariant();
        emp.DepartmentId = request.DepartmentId.Trim();
        emp.DepartmentName = dept?.Name ?? request.DepartmentId.Trim();
        emp.Designation = TrimOrNull(request.Designation);
        emp.EmploymentType = EmploymentTypes.First(t => string.Equals(t, empType, StringComparison.OrdinalIgnoreCase));
        emp.JoiningDate = joiningDate;
        emp.ShiftId = string.IsNullOrWhiteSpace(request.ShiftId) ? emp.ShiftId : request.ShiftId.Trim();
        emp.ReportingManagerId = managerId;
        emp.Status = EmployeeStatuses.First(s => string.Equals(s, status, StringComparison.OrdinalIgnoreCase));
        emp.ExitDate = exitDate;
        emp.Email = email;
        emp.Mobile = TrimOrNull(request.Mobile);
        emp.Address = TrimOrNull(request.Address);
        emp.LeaveEligible = request.LeaveEligible;
        emp.PayrollEligible = request.PayrollEligible;
        emp.OptionalHolidayEligible = request.OptionalHolidayEligible ?? request.LeaveEligible;
        emp.UpdatedBy = actor;
        emp.UpdatedAtUtc = DateTime.UtcNow;
        emp.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);
        return await GetEmployeeByIdAsync(emp.Id, emp.CompanyId, ct);
    }

    public async Task<EmployeeDto> UpdateEmployeeStatusAsync(
        string id,
        UpdateEmployeeStatusRequestDto request,
        string? companyId,
        string actor,
        CancellationToken ct = default)
    {
        var empId = id?.Trim() ?? string.Empty;
        var emp = await _db.HrEmployees.FirstOrDefaultAsync(e => e.Id == empId, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND", $"Employee '{empId}' was not found.");

        if (!string.IsNullOrWhiteSpace(companyId) && !string.Equals(emp.CompanyId, companyId.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status404NotFound, "EMPLOYEE_NOT_FOUND", $"Employee '{empId}' was not found.");
        }

        string nextStatus;
        if (string.IsNullOrWhiteSpace(request.Status))
        {
            nextStatus = emp.Status == "Inactive" ? "Active" : "Inactive";
        }
        else
        {
            if (!ValidStatuses.Contains(request.Status.Trim()))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS",
                    $"Unsupported status '{request.Status}'. Allowed: {string.Join(", ", EmployeeStatuses)}.");
            }
            nextStatus = EmployeeStatuses.First(s => string.Equals(s, request.Status.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        emp.Status = nextStatus;
        if (nextStatus is "Inactive" or "Resigned")
        {
            if (!string.IsNullOrWhiteSpace(request.ExitDate) && TryParseIsoDate(request.ExitDate, out var parsedExit))
                emp.ExitDate = parsedExit;
            else
                emp.ExitDate ??= GetTodayIst();
        }
        else if (nextStatus == "Active")
        {
            emp.ExitDate = null;
        }

        emp.UpdatedBy = actor;
        emp.UpdatedAtUtc = DateTime.UtcNow;
        emp.RowVersion = Guid.NewGuid().ToString("N");
        await _db.SaveChangesAsync(ct);

        return await GetEmployeeByIdAsync(emp.Id, emp.CompanyId, ct);
    }

    public async Task<(string FileName, byte[] Content)> ExportEmployeesCsvAsync(EmployeeQueryDto query, CancellationToken ct = default)
    {
        var rows = await GetEmployeesAsync(query, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Employee Code,Employee Name,Branch,Department,Designation,Mobile,Email,Joining Date,Employment Type,Reporting Manager,Status");

        foreach (var e in rows)
        {
            sb.AppendLine(string.Join(",",
                CsvCell(e.Code),
                CsvCell(e.Name),
                CsvCell(e.BranchName),
                CsvCell(e.DepartmentName),
                CsvCell(e.Designation),
                CsvCell(e.Mobile),
                CsvCell(e.Email),
                CsvCell(e.JoiningDate),
                CsvCell(e.EmploymentType),
                CsvCell(e.ReportingManagerName),
                CsvCell(e.Status)));
        }

        var fileName = $"employee-directory-{GetTodayIst():yyyy-MM-dd}.csv";
        return (fileName, Encoding.UTF8.GetBytes(sb.ToString()));
    }

    public async Task<IReadOnlyList<PendingLeaveApprovalItemDto>> GetLeaveApprovalsAsync(
        string companyId,
        string? branchId,
        string? departmentId,
        string? status,
        CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);
        var branchFilter = NormalizeBranchFilter(branchId);
        var deptId = TrimOrNull(departmentId);
        var statusFilter = NormalizeAllFilter(status);

        var q = _db.LeaveApplications.AsNoTracking().Where(l => l.CompanyId == cid);
        if (branchFilter is not null) q = q.Where(l => l.BranchId == branchFilter);
        if (deptId is not null) q = q.Where(l => l.DepartmentId == deptId);
        if (statusFilter is not null) q = q.Where(l => l.Status == statusFilter);

        var rows = await q.OrderBy(l => l.FromDate).ThenBy(l => l.EmployeeName).ToListAsync(ct);
        return rows.Select(MapLeaveDto).ToList();
    }

    public async Task<PendingLeaveApprovalItemDto> ApproveLeaveAsync(
        string id,
        LeaveDecisionRequestDto request,
        string actor,
        CancellationToken ct = default)
    {
        var app = await _db.LeaveApplications.FirstOrDefaultAsync(l => l.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' was not found.");

        if (!string.Equals(app.Status, "Pending Approval", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_LEAVE_STATE",
                $"Leave application '{id}' is currently '{app.Status}' and cannot be approved.");
        }

        app.Status = "Approved";
        app.ApprovedDate = ParseDateOrDefault(request.ApprovedDate, GetTodayIst(), "approvedDate");
        app.ApprovedBy = actor;
        app.ApprovalRemarks = TrimOrNull(request.Remarks);
        await _db.SaveChangesAsync(ct);
        return MapLeaveDto(app);
    }

    public async Task<PendingLeaveApprovalItemDto> RejectLeaveAsync(
        string id,
        LeaveDecisionRequestDto request,
        string actor,
        CancellationToken ct = default)
    {
        var app = await _db.LeaveApplications.FirstOrDefaultAsync(l => l.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' was not found.");

        if (!string.Equals(app.Status, "Pending Approval", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_LEAVE_STATE",
                $"Leave application '{id}' is currently '{app.Status}' and cannot be rejected.");
        }

        app.Status = "Rejected";
        app.ApprovedDate = ParseDateOrDefault(request.ApprovedDate, GetTodayIst(), "approvedDate");
        app.ApprovedBy = actor;
        app.ApprovalRemarks = TrimOrNull(request.Remarks);
        await _db.SaveChangesAsync(ct);
        return MapLeaveDto(app);
    }

    public async Task<AttendanceSnapshotDto> GetAttendanceSnapshotAsync(PayrollDashboardQueryDto query, CancellationToken ct = default)
    {
        var dash = await GetDashboardAsync(query, ct);
        return dash.AttendanceSnapshot;
    }

    public async Task<IReadOnlyList<HolidayDto>> GetHolidaysAsync(
        string companyId,
        string? branchId,
        int? year,
        string? upcomingFrom,
        CancellationToken ct = default)
    {
        var cid = RequireCompanyId(companyId);
        var branchFilter = NormalizeBranchFilter(branchId);

        var q = _db.HrHolidays.AsNoTracking().Where(h => h.CompanyId == cid && h.IsActive);

        if (year.HasValue)
        {
            var start = new DateOnly(year.Value, 1, 1);
            var end = new DateOnly(year.Value, 12, 31);
            q = q.Where(h => h.HolidayDate >= start && h.HolidayDate <= end);
        }
        if (!string.IsNullOrWhiteSpace(upcomingFrom))
        {
            if (!TryParseIsoDate(upcomingFrom, out var fromDate))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE",
                    "upcomingFrom must be a valid YYYY-MM-DD date.");
            }
            q = q.Where(h => h.HolidayDate >= fromDate);
        }

        var rows = await q.OrderBy(h => h.HolidayDate).ToListAsync(ct);

        var result = new List<HolidayDto>();
        foreach (var h in rows)
        {
            var branches = ParseStringArray(h.ApplicableBranchesJson);
            if (branchFilter is not null &&
                !branches.Any(b => string.Equals(b, "ALL", StringComparison.OrdinalIgnoreCase) ||
                                   string.Equals(b, branchFilter, StringComparison.OrdinalIgnoreCase)))
            {
                continue;
            }

            result.Add(new HolidayDto
            {
                Id = h.Id,
                CompanyId = h.CompanyId,
                Name = h.Name,
                Date = h.HolidayDate.ToString("yyyy-MM-dd"),
                HolidayType = h.HolidayType,
                ApplicableBranches = branches,
                Description = h.Description
            });
        }

        return result;
    }

    private static PayrollConfigDto MapConfigDto(PayrollConfig cfg) =>
        new()
        {
            CompanyId = cfg.CompanyId,
            SalaryModuleEnabled = cfg.SalaryModuleEnabled,
            DefaultProrationBasis = cfg.DefaultProrationBasis,
            WeeklyOffDays = ParseIntArray(cfg.WeeklyOffDaysJson),
            LeavePolicyPeriod = cfg.LeavePolicyPeriod
        };

    private static EmployeeDto MapEmployeeDto(
        HrEmployee e,
        IReadOnlyDictionary<string, string> deptMap,
        IReadOnlyDictionary<string, HrWorkShift> shiftMap,
        IReadOnlyDictionary<string, string> nameMap,
        bool includeShiftDetail,
        bool hasHistory)
    {
        shiftMap.TryGetValue(e.ShiftId, out var shift);
        var deptName = deptMap.TryGetValue(e.DepartmentId, out var dn) ? dn : e.DepartmentName;
        var mgrName = !string.IsNullOrWhiteSpace(e.ReportingManagerId) && nameMap.TryGetValue(e.ReportingManagerId, out var mn)
            ? mn
            : "—";

        return new EmployeeDto
        {
            Id = e.Id,
            CompanyId = e.CompanyId,
            BranchId = e.BranchId,
            BranchName = e.BranchId,
            Code = e.Code,
            Name = e.Name,
            DepartmentId = e.DepartmentId,
            DepartmentName = string.IsNullOrWhiteSpace(deptName) ? "—" : deptName,
            Designation = e.Designation,
            EmploymentType = e.EmploymentType,
            JoiningDate = e.JoiningDate.ToString("yyyy-MM-dd"),
            ShiftId = e.ShiftId,
            ShiftName = shift?.Name ?? "Not Assigned",
            Shift = includeShiftDetail && shift is not null
                ? new WorkShiftDto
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
                }
                : null,
            ReportingManagerId = e.ReportingManagerId,
            ReportingManagerName = mgrName,
            Status = e.Status,
            ExitDate = e.ExitDate?.ToString("yyyy-MM-dd"),
            Email = e.Email,
            Mobile = e.Mobile,
            Address = e.Address,
            LeaveEligible = e.LeaveEligible,
            PayrollEligible = e.PayrollEligible,
            OptionalHolidayEligible = e.OptionalHolidayEligible,
            HasHistoricalRecords = hasHistory,
            CreatedBy = e.CreatedBy,
            CreatedAtUtc = e.CreatedAtUtc.ToString("O"),
            UpdatedBy = e.UpdatedBy,
            UpdatedAtUtc = e.UpdatedAtUtc?.ToString("O"),
            RowVersion = e.RowVersion
        };
    }

    private static PendingLeaveApprovalItemDto MapLeaveDto(LeaveApplication l)
    {
        var days = l.RequestedDays > 0m
            ? l.RequestedDays
            : l.IsHalfDay
                ? 0.5m
                : Math.Max(0.5m, l.ToDate.DayNumber - l.FromDate.DayNumber + 1);

        var code = !string.IsNullOrWhiteSpace(l.LeaveTypeCode)
            ? l.LeaveTypeCode
            : l.LeaveType.Contains("Sick", StringComparison.OrdinalIgnoreCase) ? "SL"
            : l.LeaveType.Contains("Earned", StringComparison.OrdinalIgnoreCase) ? "EL"
            : l.LeaveType.Contains("Without Pay", StringComparison.OrdinalIgnoreCase) ? "LWP"
            : "CL";

        return new PendingLeaveApprovalItemDto
        {
            Id = l.Id,
            ApplicationNumber = string.IsNullOrWhiteSpace(l.ApplicationNumber) ? l.Id : l.ApplicationNumber!,
            EmployeeId = l.EmployeeId,
            EmployeeName = l.EmployeeName,
            BranchId = l.BranchId,
            DepartmentId = l.DepartmentId,
            LeaveTypeCode = code,
            LeaveTypeName = l.LeaveType,
            FromDate = l.FromDate.ToString("yyyy-MM-dd"),
            ToDate = l.ToDate.ToString("yyyy-MM-dd"),
            RequestedDays = days,
            IsHalfDay = l.IsHalfDay,
            Status = l.Status,
            Reason = l.Reason,
            ApprovedDate = l.ApprovedDate?.ToString("yyyy-MM-dd"),
            ApprovedBy = l.ApprovedBy,
            ApprovalRemarks = l.ApprovalRemarks
        };
    }

    private static string RequireCompanyId(string? companyId)
    {
        if (string.IsNullOrWhiteSpace(companyId))
        {
            return "KCPL";
        }
        return companyId.Trim();
    }

    private static string? NormalizeBranchFilter(string? branchId)
    {
        var trimmed = TrimOrNull(branchId);
        if (trimmed is null || string.Equals(trimmed, "ALL", StringComparison.OrdinalIgnoreCase))
            return null;
        return trimmed.ToUpperInvariant();
    }

    private static string? NormalizeAllFilter(string? value)
    {
        var trimmed = TrimOrNull(value);
        if (trimmed is null || string.Equals(trimmed, "all", StringComparison.OrdinalIgnoreCase))
            return null;
        return trimmed;
    }

    private static DateOnly ParseDateOrDefault(string? raw, DateOnly fallback, string fieldName)
    {
        if (string.IsNullOrWhiteSpace(raw)) return fallback;
        if (!TryParseIsoDate(raw, out var parsed))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE",
                $"{fieldName} must be a valid calendar date in YYYY-MM-DD format.");
        }
        return parsed;
    }

    private static bool TryParseIsoDate(string? raw, out DateOnly result) =>
        DateOnly.TryParseExact(raw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out result);

    private static DateOnly GetTodayIst() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? CleanEtag(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().Trim('"');

    private static string CsvCell(string? value)
    {
        var text = value ?? string.Empty;
        // Neutralize spreadsheet formula injection
        if (text.Length > 0 && (text[0] == '=' || text[0] == '+' || text[0] == '-' || text[0] == '@' || text[0] == '\t' || text[0] == '\r'))
        {
            text = "'" + text;
        }
        return $"\"{text.Replace("\"", "\"\"")}\"";
    }

    private static IReadOnlyList<int> ParseIntArray(string? json)
    {
        try
        {
            var arr = JsonSerializer.Deserialize<int[]>(json ?? "[]");
            return arr ?? [0];
        }
        catch
        {
            return [0];
        }
    }

    private static IReadOnlyList<string> ParseStringArray(string? json)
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

    [GeneratedRegex(@"(\d+)$")]
    private static partial Regex BuildCodeSuffixRegex();

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex BuildEmailRegex();
}
