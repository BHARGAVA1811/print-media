using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Payroll;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IPayrollLeaveService
{
    Task<IReadOnlyList<DepartmentDto>> GetDepartmentsAsync(string? companyId, CancellationToken ct = default);
    Task<IReadOnlyList<EmployeeProfileDto>> GetEmployeesAsync(string? companyId, string? branchId, string? departmentId, string? status, CancellationToken ct = default);
    Task<LeaveHubSummaryDto> GetLeaveHubAsync(string? companyId, string? branchId, CancellationToken ct = default);

    Task<IReadOnlyList<LeavePolicyDto>> GetLeavePoliciesAsync(string? companyId, bool includeInactive, CancellationToken ct = default);
    Task<LeavePolicyDto> CreateLeavePolicyAsync(UpsertLeavePolicyRequestDto request, CancellationToken ct = default);
    Task<LeavePolicyDto> UpdateLeavePolicyAsync(string id, UpsertLeavePolicyRequestDto request, CancellationToken ct = default);
    Task<LeavePolicyDto> UpdateLeavePolicyStatusAsync(string id, string status, CancellationToken ct = default);

    Task<IReadOnlyList<LeaveBalanceRowDto>> GetLeaveBalancesAsync(string? companyId, string? branchId, string? departmentId, string? employeeId, string? leaveTypeCode, string? asOnDate, CancellationToken ct = default);
    Task<IReadOnlyList<LeaveLedgerEntryDto>> GetLeaveLedgerAsync(string? companyId, string? employeeId, string? leaveTypeCode, string? policyPeriod, string? asOnDate, CancellationToken ct = default);

    Task<CalculateLeaveDaysResponseDto> CalculateLeaveDaysAsync(CalculateLeaveDaysRequestDto request, CancellationToken ct = default);
    Task<IReadOnlyList<LeaveApplicationDto>> GetLeaveApplicationsAsync(string? companyId, string? branchId, string? departmentId, string? employeeId, string? leaveTypeCode, string? status, string? fromDate, string? toDate, string? search, CancellationToken ct = default);
    Task<LeaveApplicationDto> GetLeaveApplicationByIdAsync(string id, CancellationToken ct = default);
    Task<LeaveApplicationDto> CreateLeaveApplicationAsync(UpsertLeaveApplicationRequestDto request, CancellationToken ct = default);
    Task<LeaveApplicationDto> UpdateLeaveApplicationAsync(string id, UpsertLeaveApplicationRequestDto request, CancellationToken ct = default);
    Task<LeaveApplicationDto> WithdrawLeaveApplicationAsync(string id, CancellationToken ct = default);
    Task<LeaveApplicationDto> ApproveLeaveApplicationAsync(string userId, string id, LeaveDecisionRequestDto request, CancellationToken ct = default);
    Task<LeaveApplicationDto> RejectLeaveApplicationAsync(string userId, string id, LeaveDecisionRequestDto request, CancellationToken ct = default);
    Task<IReadOnlyList<LeaveApplicationDto>> BulkDecisionAsync(string userId, BulkLeaveDecisionRequestDto request, CancellationToken ct = default);

    Task<IReadOnlyList<HolidayCalendarDto>> GetHolidayCalendarAsync(string? companyId, string? branchId, string? year, string? holidayType, bool includeInactive, CancellationToken ct = default);
    Task<HolidayCalendarDto> CreateHolidayAsync(UpsertHolidayRequestDto request, CancellationToken ct = default);
    Task<HolidayCalendarDto> UpdateHolidayAsync(string id, UpsertHolidayRequestDto request, CancellationToken ct = default);
    Task<HolidayCalendarDto> UpdateHolidayStatusAsync(string id, string status, CancellationToken ct = default);

    Task<OptionalHolidayBalanceDto> GetOptionalHolidayBalanceAsync(string? companyId, string employeeId, CancellationToken ct = default);
    Task<IReadOnlyList<OptionalHolidayApplicationDto>> GetOptionalHolidayApplicationsAsync(string? companyId, string? branchId, string? departmentId, string? status, CancellationToken ct = default);
    Task<OptionalHolidayApplicationDto> CreateOptionalHolidayApplicationAsync(CreateOptionalHolidayRequestDto request, CancellationToken ct = default);
    Task<OptionalHolidayApplicationDto> ApproveOptionalHolidayAsync(string userId, string id, LeaveDecisionRequestDto request, CancellationToken ct = default);
    Task<OptionalHolidayApplicationDto> RejectOptionalHolidayAsync(string userId, string id, LeaveDecisionRequestDto request, CancellationToken ct = default);
}

public sealed class PayrollLeaveService : IPayrollLeaveService
{
    private readonly AppDbContext _db;

    public PayrollLeaveService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<DepartmentDto>> GetDepartmentsAsync(string? companyId, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var list = await _db.Departments.AsNoTracking()
            .Where(d => d.CompanyId == compId && d.IsActive)
            .OrderBy(d => d.Name)
            .ToListAsync(ct);

        return list.Select(d => new DepartmentDto
        {
            Id = d.Id,
            CompanyId = d.CompanyId,
            Code = d.Code,
            Name = d.Name,
            IsActive = d.IsActive
        }).ToList();
    }

    public async Task<IReadOnlyList<EmployeeProfileDto>> GetEmployeesAsync(
        string? companyId,
        string? branchId,
        string? departmentId,
        string? status,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.Employees.AsNoTracking().Where(e => e.CompanyId == compId);

        if (!IsAllBranches(branchId)) q = q.Where(e => e.BranchId == branchId!.Trim());
        if (!string.IsNullOrWhiteSpace(departmentId)) q = q.Where(e => e.DepartmentId == departmentId.Trim());

        var st = (status ?? "all").Trim().ToLowerInvariant();
        if (st == "active") q = q.Where(e => e.IsActive);
        else if (st == "inactive") q = q.Where(e => !e.IsActive);

        var list = await q.OrderBy(e => e.Code).ToListAsync(ct);
        return list.Select(e => new EmployeeProfileDto
        {
            Id = e.Id,
            CompanyId = e.CompanyId,
            BranchId = e.BranchId,
            Code = e.Code,
            Name = e.Name,
            DepartmentId = e.DepartmentId,
            DepartmentName = e.DepartmentName,
            Designation = e.Designation,
            EmploymentType = e.EmploymentType,
            JoiningDate = e.JoiningDate.ToString("yyyy-MM-dd"),
            Status = e.IsActive ? "Active" : "Inactive",
            IsActive = e.IsActive
        }).ToList();
    }

    public async Task<LeaveHubSummaryDto> GetLeaveHubAsync(string? companyId, string? branchId, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var apps = await GetLeaveApplicationsAsync(compId, branchId, null, null, null, "all", null, null, null, ct);
        var optApps = await GetOptionalHolidayApplicationsAsync(compId, branchId, null, "Pending Approval", ct);
        var holidays = await GetHolidayCalendarAsync(compId, branchId, null, "all", false, ct);

        var firstEmp = await _db.Employees.AsNoTracking()
            .Where(e => e.CompanyId == compId && (IsAllBranches(branchId) || e.BranchId == branchId!.Trim()))
            .OrderBy(e => e.Code)
            .FirstOrDefaultAsync(ct);

        var sampleBalances = firstEmp is not null
            ? await GetLeaveBalancesAsync(compId, branchId, null, firstEmp.Id, null, null, ct)
            : [];

        return new LeaveHubSummaryDto
        {
            PendingLeaveApprovals = apps.Count(a => a.Status == "Pending Approval"),
            ApprovedLeaves = apps.Count(a => a.Status == "Approved"),
            TotalLeaveApplications = apps.Count,
            OptionalHolidayQueue = optApps.Count,
            ActiveHolidays = holidays.Count,
            SampleEmployeeBalances = sampleBalances,
            RecentApplications = apps.Take(8).ToList()
        };
    }

    // ---------------- LEAVE POLICIES ----------------

    public async Task<IReadOnlyList<LeavePolicyDto>> GetLeavePoliciesAsync(
        string? companyId,
        bool includeInactive,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.LeavePolicies.AsNoTracking().Where(p => p.CompanyId == compId);
        if (!includeInactive) q = q.Where(p => p.IsActive);

        var list = await q.OrderBy(p => p.LeaveTypeCode).ToListAsync(ct);
        return list.Select(MapPolicyDto).ToList();
    }

    public async Task<LeavePolicyDto> CreateLeavePolicyAsync(UpsertLeavePolicyRequestDto request, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        var code = request.LeaveTypeCode.Trim().ToUpperInvariant();
        var period = string.IsNullOrWhiteSpace(request.PolicyPeriod) ? "2026-2027" : request.PolicyPeriod.Trim();

        if (await _db.LeavePolicies.AnyAsync(p => p.CompanyId == compId && p.LeaveTypeCode == code && p.PolicyPeriod == period && p.IsActive, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_POLICY", $"Policy for Leave Type '{code}' already exists in '{period}'.");

        var entity = new LeavePolicy
        {
            Id = $"LP-{compId}-{code}-{Guid.NewGuid().ToString("N")[..4].ToUpperInvariant()}",
            CompanyId = compId,
            LeaveTypeCode = code,
            LeaveTypeName = request.LeaveTypeName.Trim(),
            Name = request.Name.Trim(),
            PolicyPeriod = period,
            AnnualEntitlement = request.AnnualEntitlement,
            AccrualFrequency = string.IsNullOrWhiteSpace(request.AccrualFrequency) ? "Annual" : request.AccrualFrequency.Trim(),
            IsPaid = request.IsPaid,
            AllowHalfDay = request.AllowHalfDay,
            IsActive = !string.Equals((request.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase)
        };
        _db.LeavePolicies.Add(entity);
        await _db.SaveChangesAsync(ct);
        return MapPolicyDto(entity);
    }

    public async Task<LeavePolicyDto> UpdateLeavePolicyAsync(string id, UpsertLeavePolicyRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.LeavePolicies.FirstOrDefaultAsync(p => p.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "POLICY_NOT_FOUND", $"Leave policy '{id}' not found.");

        var code = request.LeaveTypeCode.Trim().ToUpperInvariant();
        var period = string.IsNullOrWhiteSpace(request.PolicyPeriod) ? entity.PolicyPeriod : request.PolicyPeriod.Trim();

        if (await _db.LeavePolicies.AnyAsync(p => p.Id != entity.Id && p.CompanyId == entity.CompanyId && p.LeaveTypeCode == code && p.PolicyPeriod == period && p.IsActive, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_POLICY", $"Policy for Leave Type '{code}' already exists in '{period}'.");

        entity.LeaveTypeCode = code;
        entity.LeaveTypeName = request.LeaveTypeName.Trim();
        entity.Name = request.Name.Trim();
        entity.PolicyPeriod = period;
        entity.AnnualEntitlement = request.AnnualEntitlement;
        entity.AccrualFrequency = string.IsNullOrWhiteSpace(request.AccrualFrequency) ? entity.AccrualFrequency : request.AccrualFrequency.Trim();
        entity.IsPaid = request.IsPaid;
        entity.AllowHalfDay = request.AllowHalfDay;
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);

        await _db.SaveChangesAsync(ct);
        return MapPolicyDto(entity);
    }

    public async Task<LeavePolicyDto> UpdateLeavePolicyStatusAsync(string id, string status, CancellationToken ct = default)
    {
        var entity = await _db.LeavePolicies.FirstOrDefaultAsync(p => p.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "POLICY_NOT_FOUND", $"Leave policy '{id}' not found.");

        entity.IsActive = !string.Equals(status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);
        await _db.SaveChangesAsync(ct);
        return MapPolicyDto(entity);
    }

    // ---------------- LEAVE BALANCES & LEDGER ----------------

    public async Task<IReadOnlyList<LeaveBalanceRowDto>> GetLeaveBalancesAsync(
        string? companyId,
        string? branchId,
        string? departmentId,
        string? employeeId,
        string? leaveTypeCode,
        string? asOnDate,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var cutoff = DateOnly.TryParseExact(asOnDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            ? parsed
            : new DateOnly(2027, 3, 31);

        var empQuery = _db.Employees.AsNoTracking().Where(e => e.CompanyId == compId && e.IsActive);
        if (!IsAllBranches(branchId)) empQuery = empQuery.Where(e => e.BranchId == branchId!.Trim());
        if (!string.IsNullOrWhiteSpace(departmentId)) empQuery = empQuery.Where(e => e.DepartmentId == departmentId.Trim());
        if (!string.IsNullOrWhiteSpace(employeeId)) empQuery = empQuery.Where(e => e.Id == employeeId.Trim());
        var employees = await empQuery.OrderBy(e => e.Code).ToListAsync(ct);

        var polQuery = _db.LeavePolicies.AsNoTracking()
            .Where(p => p.CompanyId == compId && p.IsActive && p.LeaveTypeCode != "OPT");
        if (!string.IsNullOrWhiteSpace(leaveTypeCode))
            polQuery = polQuery.Where(p => p.LeaveTypeCode == leaveTypeCode.Trim().ToUpperInvariant());
        var policies = await polQuery.OrderBy(p => p.LeaveTypeCode).ToListAsync(ct);

        var ledger = await _db.LeaveLedger.AsNoTracking()
            .Where(l => l.CompanyId == compId && l.TransactionDate <= cutoff)
            .ToListAsync(ct);

        var pendingApps = await _db.LeaveApplications.AsNoTracking()
            .Where(a => a.CompanyId == compId && a.Status == "Pending Approval")
            .ToListAsync(ct);

        var rows = new List<LeaveBalanceRowDto>();
        foreach (var emp in employees)
        {
            foreach (var pol in policies)
            {
                var empLedger = ledger.Where(l => l.EmployeeId == emp.Id && l.LeaveTypeCode == pol.LeaveTypeCode).ToList();
                var credits = empLedger
                    .Where(l => l.TransactionType is "ENTITLEMENT" or "ADJUSTMENT")
                    .Sum(l => l.Days);
                var deductions = empLedger
                    .Where(l => l.TransactionType == "APPROVED_DEDUCTION")
                    .Sum(l => Math.Abs(l.Days));
                var reversals = empLedger
                    .Where(l => l.TransactionType == "CANCELLATION_REVERSAL")
                    .Sum(l => Math.Abs(l.Days));
                var taken = Math.Max(0m, deductions - reversals);
                var pending = pendingApps
                    .Where(a => a.EmployeeId == emp.Id && string.Equals(a.LeaveTypeCode, pol.LeaveTypeCode, StringComparison.OrdinalIgnoreCase))
                    .Sum(a => a.PaidDays > 0 ? a.PaidDays : a.RequestedDays);
                var available = Math.Max(0m, credits - taken);

                rows.Add(new LeaveBalanceRowDto
                {
                    EmployeeId = emp.Id,
                    EmployeeCode = emp.Code,
                    EmployeeName = emp.Name,
                    DepartmentName = emp.DepartmentName,
                    LeaveTypeCode = pol.LeaveTypeCode,
                    LeaveTypeName = pol.LeaveTypeName,
                    Credits = credits,
                    Taken = taken,
                    Pending = pending,
                    Available = available
                });
            }
        }

        return rows;
    }

    public async Task<IReadOnlyList<LeaveLedgerEntryDto>> GetLeaveLedgerAsync(
        string? companyId,
        string? employeeId,
        string? leaveTypeCode,
        string? policyPeriod,
        string? asOnDate,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.LeaveLedger.AsNoTracking().Where(l => l.CompanyId == compId);
        if (!string.IsNullOrWhiteSpace(employeeId)) q = q.Where(l => l.EmployeeId == employeeId.Trim());
        if (!string.IsNullOrWhiteSpace(leaveTypeCode)) q = q.Where(l => l.LeaveTypeCode == leaveTypeCode.Trim().ToUpperInvariant());
        if (!string.IsNullOrWhiteSpace(policyPeriod)) q = q.Where(l => l.PolicyPeriod == policyPeriod.Trim());
        if (DateOnly.TryParseExact(asOnDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var cutoff))
            q = q.Where(l => l.TransactionDate <= cutoff);

        var rows = await q.OrderByDescending(l => l.TransactionDate).ToListAsync(ct);
        return rows.Select(l => new LeaveLedgerEntryDto
        {
            Id = l.Id,
            CompanyId = l.CompanyId,
            EmployeeId = l.EmployeeId,
            LeaveTypeCode = l.LeaveTypeCode,
            PolicyPeriod = l.PolicyPeriod,
            TransactionDate = l.TransactionDate.ToString("yyyy-MM-dd"),
            TransactionType = l.TransactionType,
            Days = l.Days,
            ApplicationId = l.ApplicationId ?? string.Empty,
            Remarks = l.Remarks ?? string.Empty
        }).ToList();
    }

    // ---------------- LEAVE APPLICATIONS & APPROVALS ----------------

    public async Task<CalculateLeaveDaysResponseDto> CalculateLeaveDaysAsync(
        CalculateLeaveDaysRequestDto request,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        if (!DateOnly.TryParseExact(request.FromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var from) ||
            !DateOnly.TryParseExact(request.ToDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var to))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE", "FromDate and ToDate must use YYYY-MM-DD format.");
        }

        if (to < from)
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE_RANGE", "Leave To Date cannot be before Leave From Date.");

        var holidays = await _db.HolidayCalendar.AsNoTracking()
            .Where(h => h.CompanyId == compId && h.IsActive && !h.IsOptionalQuota && h.Date >= from && h.Date <= to)
            .ToListAsync(ct);
        var holidayDates = holidays
            .Where(h => h.ApplicableBranches == "ALL" || IsAllBranches(request.BranchId) || string.Equals(h.ApplicableBranches, request.BranchId, StringComparison.OrdinalIgnoreCase))
            .Select(h => h.Date)
            .ToHashSet();

        var excludedWeekOffs = 0;
        var excludedHolidays = 0;
        var workingDays = 0;

        for (var d = from; d <= to; d = d.AddDays(1))
        {
            if (d.DayOfWeek == DayOfWeek.Sunday)
            {
                excludedWeekOffs++;
                continue;
            }
            if (holidayDates.Contains(d))
            {
                excludedHolidays++;
                continue;
            }
            workingDays++;
        }

        var requested = request.IsHalfDay ? (workingDays > 0 ? 0.5m : 0m) : workingDays;

        decimal available = 0m;
        if (!string.IsNullOrWhiteSpace(request.EmployeeId))
        {
            var bals = await GetLeaveBalancesAsync(compId, request.BranchId, null, request.EmployeeId, request.LeaveTypeCode, null, ct);
            available = bals.FirstOrDefault()?.Available ?? 0m;
        }

        var code = request.LeaveTypeCode.Trim().ToUpperInvariant();
        decimal paidDays, lopDays;
        if (code == "LWP")
        {
            paidDays = 0m;
            lopDays = requested;
        }
        else
        {
            paidDays = Math.Min(requested, available);
            lopDays = Math.Max(0m, requested - paidDays);
        }

        return new CalculateLeaveDaysResponseDto
        {
            RequestedDays = requested,
            AvailableBalance = available,
            PaidDays = paidDays,
            LopDays = lopDays,
            ExcludedWeekOffs = excludedWeekOffs,
            ExcludedHolidays = excludedHolidays
        };
    }

    public async Task<IReadOnlyList<LeaveApplicationDto>> GetLeaveApplicationsAsync(
        string? companyId,
        string? branchId,
        string? departmentId,
        string? employeeId,
        string? leaveTypeCode,
        string? status,
        string? fromDate,
        string? toDate,
        string? search,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.LeaveApplications.AsNoTracking().Where(a => a.CompanyId == compId);

        if (!IsAllBranches(branchId)) q = q.Where(a => a.BranchId == branchId!.Trim());
        if (!string.IsNullOrWhiteSpace(departmentId)) q = q.Where(a => a.DepartmentId == departmentId.Trim());
        if (!string.IsNullOrWhiteSpace(employeeId)) q = q.Where(a => a.EmployeeId == employeeId.Trim());
        if (!string.IsNullOrWhiteSpace(leaveTypeCode))
            q = q.Where(a => a.LeaveTypeCode == leaveTypeCode.Trim().ToUpperInvariant());
        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(a => a.Status == status.Trim());
        if (DateOnly.TryParseExact(fromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fd))
            q = q.Where(a => a.FromDate >= fd);
        if (DateOnly.TryParseExact(toDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var td))
            q = q.Where(a => a.ToDate <= td);

        var rows = await q.OrderByDescending(a => a.FromDate).ThenByDescending(a => a.CreatedAtUtc).ToListAsync(ct);
        var empCodes = await _db.Employees.AsNoTracking().Where(e => e.CompanyId == compId).ToDictionaryAsync(e => e.Id, e => e.Code, ct);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            rows = rows.Where(a =>
                ContainsIgnoreCase(a.ApplicationNumber, s) ||
                ContainsIgnoreCase(a.EmployeeName, s) ||
                ContainsIgnoreCase(a.Reason, s)).ToList();
        }

        return rows.Select(a => MapLeaveAppDto(a, a.EmployeeId != null ? empCodes.GetValueOrDefault(a.EmployeeId, a.EmployeeId) : "")).ToList();
    }

    public async Task<LeaveApplicationDto> GetLeaveApplicationByIdAsync(string id, CancellationToken ct = default)
    {
        var app = await _db.LeaveApplications.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' not found.");

        var empCode = !string.IsNullOrWhiteSpace(app.EmployeeId)
            ? await _db.Employees.AsNoTracking().Where(e => e.Id == app.EmployeeId).Select(e => e.Code).FirstOrDefaultAsync(ct) ?? app.EmployeeId
            : string.Empty;

        return MapLeaveAppDto(app, empCode);
    }

    public async Task<LeaveApplicationDto> CreateLeaveApplicationAsync(UpsertLeaveApplicationRequestDto request, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == request.EmployeeId.Trim() && e.CompanyId == compId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_EMPLOYEE", $"Employee '{request.EmployeeId}' not found.");

        var code = request.LeaveTypeCode.Trim().ToUpperInvariant();
        var policy = await _db.LeavePolicies.AsNoTracking().FirstOrDefaultAsync(p => p.CompanyId == compId && p.LeaveTypeCode == code && p.IsActive, ct);

        var calc = await CalculateLeaveDaysAsync(new CalculateLeaveDaysRequestDto
        {
            CompanyId = compId,
            BranchId = request.BranchId ?? emp.BranchId,
            EmployeeId = emp.Id,
            LeaveTypeCode = code,
            FromDate = request.FromDate,
            ToDate = request.ToDate,
            IsHalfDay = request.IsHalfDay
        }, ct);

        var from = DateOnly.ParseExact(request.FromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        var to = DateOnly.ParseExact(request.ToDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        var appDate = DateOnly.TryParseExact(request.ApplicationDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ad)
            ? ad
            : DateOnly.FromDateTime(DateTime.UtcNow);

        var count = await _db.LeaveApplications.CountAsync(a => a.CompanyId == compId, ct);
        var appNum = $"LV-26-27-{(count + 1):D3}";

        var entity = new LeaveApplication
        {
            Id = $"LA-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            ApplicationNumber = appNum,
            CompanyId = compId,
            BranchId = string.IsNullOrWhiteSpace(request.BranchId) || IsAllBranches(request.BranchId) ? emp.BranchId : request.BranchId.Trim(),
            DepartmentId = emp.DepartmentId,
            DepartmentName = emp.DepartmentName,
            EmployeeId = emp.Id,
            EmployeeName = emp.Name,
            LeaveTypeCode = code,
            LeaveTypeName = policy?.LeaveTypeName ?? code,
            LeaveType = policy?.LeaveTypeName ?? code,
            ApplicationDate = appDate,
            FromDate = from,
            ToDate = to,
            IsHalfDay = request.IsHalfDay,
            HalfDaySession = request.HalfDaySession?.Trim(),
            RequestedDays = calc.RequestedDays,
            PaidDays = calc.PaidDays,
            LopDays = calc.LopDays,
            Reason = request.Reason.Trim(),
            AddressDuringLeave = request.AddressDuringLeave?.Trim(),
            ContactPhone = request.ContactPhone?.Trim(),
            Status = request.SaveAsDraft ? "Draft" : "Pending Approval",
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.LeaveApplications.Add(entity);
        await _db.SaveChangesAsync(ct);
        return MapLeaveAppDto(entity, emp.Code);
    }

    public async Task<LeaveApplicationDto> UpdateLeaveApplicationAsync(string id, UpsertLeaveApplicationRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.LeaveApplications.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' not found.");

        if (entity.Status is not ("Draft" or "Pending Approval"))
            throw new AppException(StatusCodes.Status409Conflict, "LEAVE_LOCKED", "Only Draft or Pending Approval leave applications can be edited.");

        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == request.EmployeeId.Trim() && e.CompanyId == entity.CompanyId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_EMPLOYEE", $"Employee '{request.EmployeeId}' not found.");

        var code = request.LeaveTypeCode.Trim().ToUpperInvariant();
        var policy = await _db.LeavePolicies.AsNoTracking().FirstOrDefaultAsync(p => p.CompanyId == entity.CompanyId && p.LeaveTypeCode == code && p.IsActive, ct);

        var calc = await CalculateLeaveDaysAsync(new CalculateLeaveDaysRequestDto
        {
            CompanyId = entity.CompanyId,
            BranchId = request.BranchId ?? emp.BranchId,
            EmployeeId = emp.Id,
            LeaveTypeCode = code,
            FromDate = request.FromDate,
            ToDate = request.ToDate,
            IsHalfDay = request.IsHalfDay
        }, ct);

        entity.EmployeeId = emp.Id;
        entity.EmployeeName = emp.Name;
        entity.DepartmentId = emp.DepartmentId;
        entity.DepartmentName = emp.DepartmentName;
        entity.LeaveTypeCode = code;
        entity.LeaveTypeName = policy?.LeaveTypeName ?? code;
        entity.LeaveType = policy?.LeaveTypeName ?? code;
        entity.FromDate = DateOnly.ParseExact(request.FromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        entity.ToDate = DateOnly.ParseExact(request.ToDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        entity.IsHalfDay = request.IsHalfDay;
        entity.HalfDaySession = request.HalfDaySession?.Trim();
        entity.RequestedDays = calc.RequestedDays;
        entity.PaidDays = calc.PaidDays;
        entity.LopDays = calc.LopDays;
        entity.Reason = request.Reason.Trim();
        entity.AddressDuringLeave = request.AddressDuringLeave?.Trim();
        entity.ContactPhone = request.ContactPhone?.Trim();
        entity.Status = request.SaveAsDraft ? "Draft" : "Pending Approval";
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return MapLeaveAppDto(entity, emp.Code);
    }

    public async Task<LeaveApplicationDto> WithdrawLeaveApplicationAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.LeaveApplications.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' not found.");

        if (entity.Status == "Cancelled")
            throw new AppException(StatusCodes.Status409Conflict, "ALREADY_CANCELLED", "Leave application is already cancelled.");

        if (entity.Status == "Approved" && entity.PaidDays > 0 && !string.IsNullOrWhiteSpace(entity.EmployeeId))
        {
            _db.LeaveLedger.Add(new LeaveLedgerEntry
            {
                Id = $"LL-REV-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
                CompanyId = entity.CompanyId,
                EmployeeId = entity.EmployeeId,
                LeaveTypeCode = entity.LeaveTypeCode ?? "CL",
                PolicyPeriod = "2026-2027",
                TransactionDate = DateOnly.FromDateTime(DateTime.UtcNow),
                TransactionType = "CANCELLATION_REVERSAL",
                Days = entity.PaidDays,
                ApplicationId = entity.Id,
                Remarks = $"Reversal for withdrawn leave {entity.ApplicationNumber ?? entity.Id}",
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        entity.Status = "Cancelled";
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return await GetLeaveApplicationByIdAsync(entity.Id, ct);
    }

    public async Task<LeaveApplicationDto> ApproveLeaveApplicationAsync(
        string userId,
        string id,
        LeaveDecisionRequestDto request,
        CancellationToken ct = default)
    {
        var entity = await _db.LeaveApplications.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' not found.");

        if (entity.Status != "Pending Approval")
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATUS", $"Cannot approve application in status '{entity.Status}'.");

        var appDate = DateOnly.TryParseExact(request.ApprovedDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ad)
            ? ad
            : DateOnly.FromDateTime(DateTime.UtcNow);

        entity.Status = "Approved";
        entity.ApprovedDate = appDate;
        entity.ApprovedBy = userId;
        entity.ApprovalRemarks = request.Remarks?.Trim();
        entity.UpdatedAtUtc = DateTime.UtcNow;

        if (entity.PaidDays > 0 && !string.IsNullOrWhiteSpace(entity.EmployeeId))
        {
            _db.LeaveLedger.Add(new LeaveLedgerEntry
            {
                Id = $"LL-DED-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
                CompanyId = entity.CompanyId,
                EmployeeId = entity.EmployeeId,
                LeaveTypeCode = entity.LeaveTypeCode ?? "CL",
                PolicyPeriod = "2026-2027",
                TransactionDate = appDate,
                TransactionType = "APPROVED_DEDUCTION",
                Days = -entity.PaidDays,
                ApplicationId = entity.Id,
                Remarks = $"Approved leave {entity.ApplicationNumber ?? entity.Id}",
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync(ct);
        return await GetLeaveApplicationByIdAsync(entity.Id, ct);
    }

    public async Task<LeaveApplicationDto> RejectLeaveApplicationAsync(
        string userId,
        string id,
        LeaveDecisionRequestDto request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Remarks))
            throw new AppException(StatusCodes.Status400BadRequest, "REMARKS_REQUIRED", "Remarks are mandatory when rejecting a leave application.");

        var entity = await _db.LeaveApplications.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LEAVE_NOT_FOUND", $"Leave application '{id}' not found.");

        if (entity.Status != "Pending Approval")
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATUS", $"Cannot reject application in status '{entity.Status}'.");

        var appDate = DateOnly.TryParseExact(request.ApprovedDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ad)
            ? ad
            : DateOnly.FromDateTime(DateTime.UtcNow);

        entity.Status = "Rejected";
        entity.ApprovedDate = appDate;
        entity.ApprovedBy = userId;
        entity.ApprovalRemarks = request.Remarks.Trim();
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return await GetLeaveApplicationByIdAsync(entity.Id, ct);
    }

    public async Task<IReadOnlyList<LeaveApplicationDto>> BulkDecisionAsync(
        string userId,
        BulkLeaveDecisionRequestDto request,
        CancellationToken ct = default)
    {
        var results = new List<LeaveApplicationDto>();
        var isReject = string.Equals(request.Decision, "Reject", StringComparison.OrdinalIgnoreCase);

        foreach (var appId in request.ApplicationIds)
        {
            var decReq = new LeaveDecisionRequestDto { ApprovedDate = request.ApprovedDate, Remarks = request.Remarks };
            results.Add(isReject
                ? await RejectLeaveApplicationAsync(userId, appId, decReq, ct)
                : await ApproveLeaveApplicationAsync(userId, appId, decReq, ct));
        }

        return results;
    }

    // ---------------- HOLIDAY CALENDAR ----------------

    public async Task<IReadOnlyList<HolidayCalendarDto>> GetHolidayCalendarAsync(
        string? companyId,
        string? branchId,
        string? year,
        string? holidayType,
        bool includeInactive,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.HolidayCalendar.AsNoTracking().Where(h => h.CompanyId == compId);
        if (!includeInactive) q = q.Where(h => h.IsActive);
        if (!string.IsNullOrWhiteSpace(holidayType) && !string.Equals(holidayType, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(h => h.HolidayType == holidayType.Trim());

        var rows = await q.OrderBy(h => h.Date).ToListAsync(ct);

        if (!string.IsNullOrWhiteSpace(year) && int.TryParse(year.Trim(), out var yr))
            rows = rows.Where(h => h.Date.Year == yr).ToList();

        if (!IsAllBranches(branchId))
        {
            rows = rows.Where(h =>
                h.ApplicableBranches == "ALL" ||
                string.Equals(h.ApplicableBranches, branchId!.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();
        }

        return rows.Select(MapHolidayDto).ToList();
    }

    public async Task<HolidayCalendarDto> CreateHolidayAsync(UpsertHolidayRequestDto request, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        if (!DateOnly.TryParseExact(request.Date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt))
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE", "Holiday date must use YYYY-MM-DD format.");

        var hType = string.IsNullOrWhiteSpace(request.HolidayType) ? "Public Holiday" : request.HolidayType.Trim();
        var entity = new HolidayCalendarItem
        {
            Id = $"HOL-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            CompanyId = compId,
            Name = request.Name.Trim(),
            Date = dt,
            HolidayType = hType,
            ApplicableBranches = string.IsNullOrWhiteSpace(request.ApplicableBranches) ? "ALL" : request.ApplicableBranches.Trim(),
            IsOptionalQuota = request.IsOptionalQuota || string.Equals(hType, "Optional Holiday", StringComparison.OrdinalIgnoreCase),
            IsActive = !string.Equals((request.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.HolidayCalendar.Add(entity);
        await _db.SaveChangesAsync(ct);
        return MapHolidayDto(entity);
    }

    public async Task<HolidayCalendarDto> UpdateHolidayAsync(string id, UpsertHolidayRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.HolidayCalendar.FirstOrDefaultAsync(h => h.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "HOLIDAY_NOT_FOUND", $"Holiday '{id}' not found.");

        if (!DateOnly.TryParseExact(request.Date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt))
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE", "Holiday date must use YYYY-MM-DD format.");

        var hType = string.IsNullOrWhiteSpace(request.HolidayType) ? entity.HolidayType : request.HolidayType.Trim();
        entity.Name = request.Name.Trim();
        entity.Date = dt;
        entity.HolidayType = hType;
        entity.ApplicableBranches = string.IsNullOrWhiteSpace(request.ApplicableBranches) ? entity.ApplicableBranches : request.ApplicableBranches.Trim();
        entity.IsOptionalQuota = request.IsOptionalQuota || string.Equals(hType, "Optional Holiday", StringComparison.OrdinalIgnoreCase);
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);

        await _db.SaveChangesAsync(ct);
        return MapHolidayDto(entity);
    }

    public async Task<HolidayCalendarDto> UpdateHolidayStatusAsync(string id, string status, CancellationToken ct = default)
    {
        var entity = await _db.HolidayCalendar.FirstOrDefaultAsync(h => h.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "HOLIDAY_NOT_FOUND", $"Holiday '{id}' not found.");

        entity.IsActive = !string.Equals(status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);
        await _db.SaveChangesAsync(ct);
        return MapHolidayDto(entity);
    }

    // ---------------- OPTIONAL HOLIDAYS ----------------

    public async Task<OptionalHolidayBalanceDto> GetOptionalHolidayBalanceAsync(string? companyId, string employeeId, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var entries = await _db.LeaveLedger.AsNoTracking()
            .Where(l => l.CompanyId == compId && l.EmployeeId == employeeId.Trim() && l.LeaveTypeCode == "OPT")
            .ToListAsync(ct);

        var entitlement = entries.Where(e => e.TransactionType is "ENTITLEMENT" or "ADJUSTMENT").Sum(e => e.Days);
        var used = entries.Where(e => e.TransactionType == "APPROVED_DEDUCTION").Sum(e => Math.Abs(e.Days));
        var reversed = entries.Where(e => e.TransactionType == "CANCELLATION_REVERSAL").Sum(e => Math.Abs(e.Days));
        var netUsed = Math.Max(0m, used - reversed);

        return new OptionalHolidayBalanceDto
        {
            Entitlement = entitlement,
            Used = netUsed,
            AvailableBalance = Math.Max(0m, entitlement - netUsed)
        };
    }

    public async Task<IReadOnlyList<OptionalHolidayApplicationDto>> GetOptionalHolidayApplicationsAsync(
        string? companyId,
        string? branchId,
        string? departmentId,
        string? status,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.OptionalHolidayApplications.AsNoTracking().Where(o => o.CompanyId == compId);
        if (!IsAllBranches(branchId)) q = q.Where(o => o.BranchId == branchId!.Trim());
        if (!string.IsNullOrWhiteSpace(departmentId)) q = q.Where(o => o.DepartmentId == departmentId.Trim());
        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(o => o.Status == status.Trim());

        var rows = await q.OrderByDescending(o => o.HolidayDate).ToListAsync(ct);
        var empCodes = await _db.Employees.AsNoTracking().Where(e => e.CompanyId == compId).ToDictionaryAsync(e => e.Id, e => e.Code, ct);

        return rows.Select(o => MapOptHolidayDto(o, o.EmployeeId != null ? empCodes.GetValueOrDefault(o.EmployeeId, o.EmployeeId) : "")).ToList();
    }

    public async Task<OptionalHolidayApplicationDto> CreateOptionalHolidayApplicationAsync(CreateOptionalHolidayRequestDto request, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == request.EmployeeId.Trim() && e.CompanyId == compId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_EMPLOYEE", $"Employee '{request.EmployeeId}' not found.");

        var holiday = await _db.HolidayCalendar.AsNoTracking().FirstOrDefaultAsync(h => h.Id == request.HolidayId.Trim() && h.CompanyId == compId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_HOLIDAY", $"Optional holiday '{request.HolidayId}' not found.");

        var bal = await GetOptionalHolidayBalanceAsync(compId, emp.Id, ct);
        if (bal.AvailableBalance < 1m)
            throw new AppException(StatusCodes.Status422UnprocessableEntity, "INSUFFICIENT_OPTIONAL_BALANCE", "Employee has no remaining Optional Holiday quota.");

        var count = await _db.OptionalHolidayApplications.CountAsync(o => o.CompanyId == compId, ct);
        var entity = new OptionalHolidayApplication
        {
            Id = $"OH-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            ApplicationNumber = $"OH-26-27-{(count + 1):D3}",
            CompanyId = compId,
            BranchId = string.IsNullOrWhiteSpace(request.BranchId) || IsAllBranches(request.BranchId) ? emp.BranchId : request.BranchId.Trim(),
            DepartmentId = emp.DepartmentId,
            DepartmentName = emp.DepartmentName,
            EmployeeId = emp.Id,
            EmployeeName = emp.Name,
            HolidayId = holiday.Id,
            HolidayName = holiday.Name,
            HolidayDate = holiday.Date,
            ApplicationDate = DateOnly.FromDateTime(DateTime.UtcNow),
            Remarks = request.Remarks?.Trim(),
            Status = "Pending Approval",
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.OptionalHolidayApplications.Add(entity);
        await _db.SaveChangesAsync(ct);

        return MapOptHolidayDto(entity, emp.Code);
    }

    public async Task<OptionalHolidayApplicationDto> ApproveOptionalHolidayAsync(string userId, string id, LeaveDecisionRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.OptionalHolidayApplications.FirstOrDefaultAsync(o => o.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "OPTIONAL_HOLIDAY_NOT_FOUND", $"Application '{id}' not found.");

        if (entity.Status != "Pending Approval")
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATUS", $"Cannot approve application in status '{entity.Status}'.");

        var appDate = DateOnly.TryParseExact(request.ApprovedDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ad)
            ? ad
            : DateOnly.FromDateTime(DateTime.UtcNow);

        entity.Status = "Approved";
        entity.ApprovedDate = appDate;
        entity.ApprovedBy = userId;
        entity.ApprovalRemarks = request.Remarks?.Trim();

        if (!string.IsNullOrWhiteSpace(entity.EmployeeId))
        {
            _db.LeaveLedger.Add(new LeaveLedgerEntry
            {
                Id = $"LL-OPT-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
                CompanyId = entity.CompanyId,
                EmployeeId = entity.EmployeeId,
                LeaveTypeCode = "OPT",
                PolicyPeriod = "2026-2027",
                TransactionDate = appDate,
                TransactionType = "APPROVED_DEDUCTION",
                Days = -1m,
                ApplicationId = entity.Id,
                Remarks = $"Approved optional holiday {entity.ApplicationNumber ?? entity.Id}",
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync(ct);
        var empCode = entity.EmployeeId != null
            ? await _db.Employees.AsNoTracking().Where(e => e.Id == entity.EmployeeId).Select(e => e.Code).FirstOrDefaultAsync(ct) ?? ""
            : "";
        return MapOptHolidayDto(entity, empCode);
    }

    public async Task<OptionalHolidayApplicationDto> RejectOptionalHolidayAsync(string userId, string id, LeaveDecisionRequestDto request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Remarks))
            throw new AppException(StatusCodes.Status400BadRequest, "REMARKS_REQUIRED", "Remarks are mandatory when rejecting an optional holiday application.");

        var entity = await _db.OptionalHolidayApplications.FirstOrDefaultAsync(o => o.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "OPTIONAL_HOLIDAY_NOT_FOUND", $"Application '{id}' not found.");

        if (entity.Status != "Pending Approval")
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATUS", $"Cannot reject application in status '{entity.Status}'.");

        var appDate = DateOnly.TryParseExact(request.ApprovedDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ad)
            ? ad
            : DateOnly.FromDateTime(DateTime.UtcNow);

        entity.Status = "Rejected";
        entity.ApprovedDate = appDate;
        entity.ApprovedBy = userId;
        entity.ApprovalRemarks = request.Remarks.Trim();

        await _db.SaveChangesAsync(ct);
        var empCode = entity.EmployeeId != null
            ? await _db.Employees.AsNoTracking().Where(e => e.Id == entity.EmployeeId).Select(e => e.Code).FirstOrDefaultAsync(ct) ?? ""
            : "";
        return MapOptHolidayDto(entity, empCode);
    }

    // ---------------- HELPERS ----------------

    private async Task<string> ResolveCompanyIdAsync(string? companyId, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(companyId)) return companyId.Trim();
        return await _db.Companies.AsNoTracking().OrderBy(c => c.CreatedAtUtc).Select(c => c.Id).FirstOrDefaultAsync(ct) ?? "KCPL";
    }

    private static bool IsAllBranches(string? branchId) =>
        string.IsNullOrWhiteSpace(branchId) || string.Equals(branchId.Trim(), "ALL", StringComparison.OrdinalIgnoreCase);

    private static bool ContainsIgnoreCase(string? source, string search) =>
        !string.IsNullOrEmpty(source) && source.Contains(search, StringComparison.OrdinalIgnoreCase);

    private static LeavePolicyDto MapPolicyDto(LeavePolicy p) =>
        new()
        {
            Id = p.Id,
            CompanyId = p.CompanyId,
            LeaveTypeCode = p.LeaveTypeCode,
            LeaveTypeName = p.LeaveTypeName,
            Name = p.Name,
            PolicyPeriod = p.PolicyPeriod,
            AnnualEntitlement = p.AnnualEntitlement,
            AccrualFrequency = p.AccrualFrequency,
            IsPaid = p.IsPaid,
            AllowHalfDay = p.AllowHalfDay,
            Status = p.IsActive ? "Active" : "Inactive",
            IsActive = p.IsActive
        };

    private static LeaveApplicationDto MapLeaveAppDto(LeaveApplication a, string empCode) =>
        new()
        {
            Id = a.Id,
            ApplicationNumber = a.ApplicationNumber ?? a.Id,
            CompanyId = a.CompanyId,
            BranchId = a.BranchId,
            DepartmentId = a.DepartmentId ?? string.Empty,
            DepartmentName = a.DepartmentName ?? string.Empty,
            EmployeeId = a.EmployeeId ?? string.Empty,
            EmployeeCode = empCode,
            EmployeeName = a.EmployeeName,
            LeaveTypeCode = a.LeaveTypeCode ?? a.LeaveType,
            LeaveTypeName = a.LeaveTypeName ?? a.LeaveType,
            ApplicationDate = a.ApplicationDate?.ToString("yyyy-MM-dd") ?? a.FromDate.ToString("yyyy-MM-dd"),
            FromDate = a.FromDate.ToString("yyyy-MM-dd"),
            ToDate = a.ToDate.ToString("yyyy-MM-dd"),
            IsHalfDay = a.IsHalfDay,
            HalfDaySession = a.HalfDaySession ?? string.Empty,
            RequestedDays = a.RequestedDays,
            PaidDays = a.PaidDays,
            LopDays = a.LopDays,
            Reason = a.Reason ?? string.Empty,
            AddressDuringLeave = a.AddressDuringLeave ?? string.Empty,
            ContactPhone = a.ContactPhone ?? string.Empty,
            Status = a.Status,
            ApprovedDate = a.ApprovedDate?.ToString("yyyy-MM-dd") ?? string.Empty,
            ApprovedBy = a.ApprovedBy ?? string.Empty,
            ApprovalRemarks = a.ApprovalRemarks ?? string.Empty
        };

    private static HolidayCalendarDto MapHolidayDto(HolidayCalendarItem h) =>
        new()
        {
            Id = h.Id,
            CompanyId = h.CompanyId,
            Name = h.Name,
            Date = h.Date.ToString("yyyy-MM-dd"),
            HolidayType = h.HolidayType,
            ApplicableBranches = h.ApplicableBranches,
            IsOptionalQuota = h.IsOptionalQuota,
            Status = h.IsActive ? "Active" : "Inactive",
            IsActive = h.IsActive
        };

    private static OptionalHolidayApplicationDto MapOptHolidayDto(OptionalHolidayApplication o, string empCode) =>
        new()
        {
            Id = o.Id,
            ApplicationNumber = o.ApplicationNumber ?? o.Id,
            CompanyId = o.CompanyId,
            BranchId = o.BranchId,
            DepartmentId = o.DepartmentId ?? string.Empty,
            DepartmentName = o.DepartmentName ?? string.Empty,
            EmployeeId = o.EmployeeId ?? string.Empty,
            EmployeeCode = empCode,
            EmployeeName = o.EmployeeName,
            HolidayId = o.HolidayId ?? string.Empty,
            HolidayName = o.HolidayName,
            HolidayDate = o.HolidayDate.ToString("yyyy-MM-dd"),
            ApplicationDate = o.ApplicationDate?.ToString("yyyy-MM-dd") ?? o.HolidayDate.ToString("yyyy-MM-dd"),
            Remarks = o.Remarks ?? string.Empty,
            Status = o.Status,
            ApprovedDate = o.ApprovedDate?.ToString("yyyy-MM-dd") ?? string.Empty,
            ApprovedBy = o.ApprovedBy ?? string.Empty,
            ApprovalRemarks = o.ApprovalRemarks ?? string.Empty
        };
}
