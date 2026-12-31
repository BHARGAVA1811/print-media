using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.Payroll;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/payroll")]
[Produces("application/json")]
public sealed class PayrollController : ControllerBase
{
    private readonly IPayrollService _payrollService;
    private readonly IAttendanceService _attendanceService;

    public PayrollController(IPayrollService payrollService, IAttendanceService attendanceService)
    {
        _payrollService = payrollService;
        _attendanceService = attendanceService;
    }

    // ------------------------------------------------------------------
    // Payroll Dashboard & Config
    // ------------------------------------------------------------------

    /// <summary>Returns the complete Payroll, Attendance &amp; Leave Hub dashboard payload.</summary>
    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(PayrollDashboardResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PayrollDashboardResponseDto>> GetDashboard(
        [FromQuery] PayrollDashboardQueryDto query,
        CancellationToken ct = default)
    {
        var effective = new PayrollDashboardQueryDto
        {
            CompanyId = ResolveCompanyId(query.CompanyId),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            DepartmentId = query.DepartmentId,
            Date = query.Date
        };
        var result = await _payrollService.GetDashboardAsync(effective, ct);
        return Ok(result);
    }

    /// <summary>Returns Payroll module configuration (including Optional Salary Processing Demo flag).</summary>
    [HttpGet("config")]
    [ProducesResponseType(typeof(PayrollConfigDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PayrollConfigDto>> GetConfig(
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetConfigAsync(ResolveCompanyId(companyId), ct);
        return Ok(result);
    }

    /// <summary>Updates Payroll configuration (such as toggling the Optional Salary Processing Demo).</summary>
    [HttpPut("config")]
    [ProducesResponseType(typeof(PayrollConfigDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PayrollConfigDto>> UpdateConfig(
        [FromBody] UpdatePayrollConfigRequestDto request,
        CancellationToken ct = default)
    {
        var result = await _payrollService.UpdateConfigAsync(ResolveCompanyId(request.CompanyId), request, GetActor(), ct);
        return Ok(result);
    }

    // ------------------------------------------------------------------
    // Employee Master Directory & Create/Edit Employee Profile
    // ------------------------------------------------------------------

    /// <summary>Returns dropdown masters (branches, departments, designations, shifts, employment types, statuses).</summary>
    [HttpGet("employees/masters")]
    [ProducesResponseType(typeof(EmployeeMastersResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<EmployeeMastersResponseDto>> GetEmployeeMasters(
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetEmployeeMastersAsync(ResolveCompanyId(companyId), ct);
        return Ok(result);
    }

    /// <summary>Returns the next auto-generated employee code (e.g. EX-008) for the Create Employee screen.</summary>
    [HttpGet("employees/next-code")]
    [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<object>> GetNextEmployeeCode(
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var code = await _payrollService.GenerateNextEmployeeCodeAsync(ResolveCompanyId(companyId), ct);
        return Ok(new { code });
    }

    /// <summary>Returns filtered Employee Master Directory KPI summary counts (matching, active/on notice, leave eligible).</summary>
    [HttpGet("employees/summary")]
    [ProducesResponseType(typeof(EmployeeSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<EmployeeSummaryDto>> GetEmployeeSummary(
        [FromQuery] EmployeeQueryDto query,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetEmployeeSummaryAsync(ApplyEmployeeHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports filtered employees as a formula-safe UTF-8 CSV file.</summary>
    [HttpGet("employees/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportEmployeesCsv(
        [FromQuery] EmployeeQueryDto query,
        CancellationToken ct = default)
    {
        var (fileName, content) = await _payrollService.ExportEmployeesCsvAsync(ApplyEmployeeHeaderDefaults(query), ct);
        return File(content, "text/csv; charset=utf-8", fileName);
    }

    /// <summary>Returns the filtered list of employees for the Employee Master Directory.</summary>
    [HttpGet("employees")]
    [ProducesResponseType(typeof(IReadOnlyList<EmployeeDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<EmployeeDto>>> GetEmployees(
        [FromQuery] EmployeeQueryDto query,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetEmployeesAsync(ApplyEmployeeHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns a single employee profile by ID.</summary>
    [HttpGet("employees/{id}")]
    [ProducesResponseType(typeof(EmployeeDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EmployeeDto>> GetEmployeeById(
        string id,
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetEmployeeByIdAsync(id, ResolveOptionalCompanyId(companyId), ct);
        Response.Headers.ETag = $"\"{result.RowVersion}\"";
        return Ok(result);
    }

    /// <summary>Creates a new employee profile in the shared employee master.</summary>
    [HttpPost("employees")]
    [ProducesResponseType(typeof(EmployeeDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<EmployeeDto>> CreateEmployee(
        [FromBody] CreateEmployeeRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _payrollService.CreateEmployeeAsync(request, ResolveCompanyId(request.CompanyId), GetActor(), ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetEmployeeById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Updates an existing employee profile (supports optional If-Match ETag concurrency check).</summary>
    [HttpPut("employees/{id}")]
    [ProducesResponseType(typeof(EmployeeDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status412PreconditionFailed)]
    public async Task<ActionResult<EmployeeDto>> UpdateEmployee(
        string id,
        [FromBody] UpdateEmployeeRequestDto request,
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _payrollService.UpdateEmployeeAsync(id, request, ResolveOptionalCompanyId(companyId), ifMatch, GetActor(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Activates, deactivates, or updates employment status while keeping attendance and leave history intact.</summary>
    [HttpPatch("employees/{id}/status")]
    [ProducesResponseType(typeof(EmployeeDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EmployeeDto>> UpdateEmployeeStatus(
        string id,
        [FromBody] UpdateEmployeeStatusRequestDto? request,
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var updated = await _payrollService.UpdateEmployeeStatusAsync(
            id,
            request ?? new UpdateEmployeeStatusRequestDto(),
            ResolveOptionalCompanyId(companyId),
            GetActor(),
            ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    // ------------------------------------------------------------------
    // Quick Leave Approvals, Attendance Snapshot & Holidays
    // ------------------------------------------------------------------

    /// <summary>Lists leave applications (filterable by branch, department, and status).</summary>
    [HttpGet("leaves")]
    [ProducesResponseType(typeof(IReadOnlyList<PendingLeaveApprovalItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<PendingLeaveApprovalItemDto>>> GetLeaves(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? departmentId,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetLeaveApprovalsAsync(
            ResolveCompanyId(companyId),
            !string.IsNullOrWhiteSpace(branchId) ? branchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            departmentId,
            status,
            ct);
        return Ok(result);
    }

    /// <summary>Quick-approves a pending leave application from the Payroll Dashboard or approval queue.</summary>
    [HttpPost("leaves/{id}/approve")]
    [ProducesResponseType(typeof(PendingLeaveApprovalItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PendingLeaveApprovalItemDto>> ApproveLeave(
        string id,
        [FromBody] LeaveDecisionRequestDto? request,
        CancellationToken ct = default)
    {
        var result = await _payrollService.ApproveLeaveAsync(id, request ?? new LeaveDecisionRequestDto(), GetActor(), ct);
        return Ok(result);
    }

    /// <summary>Rejects a pending leave application with optional remarks.</summary>
    [HttpPost("leaves/{id}/reject")]
    [ProducesResponseType(typeof(PendingLeaveApprovalItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PendingLeaveApprovalItemDto>> RejectLeave(
        string id,
        [FromBody] LeaveDecisionRequestDto? request,
        CancellationToken ct = default)
    {
        var result = await _payrollService.RejectLeaveAsync(id, request ?? new LeaveDecisionRequestDto(), GetActor(), ct);
        return Ok(result);
    }

    /// <summary>Returns Attendance Status Snapshot counts (Present, Approved Leave, Absent, Not Marked) for the given date.</summary>
    [HttpGet("attendance/snapshot")]
    [ProducesResponseType(typeof(AttendanceSnapshotDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AttendanceSnapshotDto>> GetAttendanceSnapshot(
        [FromQuery] PayrollDashboardQueryDto query,
        CancellationToken ct = default)
    {
        var effective = new PayrollDashboardQueryDto
        {
            CompanyId = ResolveCompanyId(query.CompanyId),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            DepartmentId = query.DepartmentId,
            Date = query.Date
        };
        var result = await _payrollService.GetAttendanceSnapshotAsync(effective, ct);
        return Ok(result);
    }

    // ------------------------------------------------------------------
    // Daily Attendance Register & Edit Attendance Modal
    // ------------------------------------------------------------------

    /// <summary>Returns the Daily Attendance Register rows, working hours, punctuality, leave conflicts, and KPI summary.</summary>
    [HttpGet("attendance/daily")]
    [ProducesResponseType(typeof(DailyAttendanceResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<DailyAttendanceResponseDto>> GetDailyAttendance(
        [FromQuery] DailyAttendanceQueryDto query,
        CancellationToken ct = default)
    {
        var effective = new DailyAttendanceQueryDto
        {
            CompanyId = ResolveCompanyId(query.CompanyId),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            DepartmentId = query.DepartmentId,
            ShiftId = query.ShiftId,
            Date = query.Date,
            Search = query.Search
        };
        var result = await _attendanceService.GetDailyAttendanceAsync(effective, ct);
        return Ok(result);
    }

    /// <summary>Saves single or multiple attendance records (backs the Edit Attendance Modal with punch and overnight-shift validation).</summary>
    [HttpPost("attendance/save")]
    [ProducesResponseType(typeof(SaveAttendanceResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SaveAttendanceResponseDto>> SaveAttendance(
        [FromBody] SaveAttendanceRequestDto request,
        CancellationToken ct = default)
    {
        var result = await _attendanceService.SaveAttendanceAsync(request, ResolveCompanyId(request.CompanyId), GetActor(), ct);
        return Ok(result);
    }

    /// <summary>Bulk marks selected Not Marked employees as Present, Absent, or Weekly Off while protecting leaves, holidays, and weekly offs.</summary>
    [HttpPost("attendance/bulk")]
    [ProducesResponseType(typeof(BulkAttendanceResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<BulkAttendanceResponseDto>> SaveBulkAttendance(
        [FromBody] BulkAttendanceRequestDto request,
        CancellationToken ct = default)
    {
        var result = await _attendanceService.SaveBulkAttendanceAsync(request, ResolveCompanyId(request.CompanyId), GetActor(), ct);
        return Ok(result);
    }

    /// <summary>Returns all valid attendance statuses and short codes for the Edit Attendance Modal dropdown.</summary>
    [HttpGet("attendance/statuses")]
    [ProducesResponseType(typeof(IReadOnlyList<AttendanceStatusOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public ActionResult<IReadOnlyList<AttendanceStatusOptionDto>> GetAttendanceStatuses()
    {
        return Ok(_attendanceService.GetStatuses());
    }

    /// <summary>Returns all dropdown options (branches, departments, shifts, statuses, financial years) for the Daily Attendance screen.</summary>
    [HttpGet("attendance/filters")]
    [ProducesResponseType(typeof(DailyAttendanceFiltersResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<DailyAttendanceFiltersResponseDto>> GetDailyAttendanceFilters(
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var result = await _attendanceService.GetDailyFiltersAsync(ResolveCompanyId(companyId), ct);
        return Ok(result);
    }

    // ------------------------------------------------------------------
    // Monthly Attendance Matrix & Attendance Reports
    // ------------------------------------------------------------------

    /// <summary>Returns the Monthly Attendance Matrix (day-by-day grid + per-employee summary) for the selected month and year.</summary>
    [HttpGet("attendance/monthly")]
    [ProducesResponseType(typeof(MonthlyAttendanceResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<MonthlyAttendanceResponseDto>> GetMonthlyAttendance(
        [FromQuery] MonthlyAttendanceQueryDto query,
        CancellationToken ct = default)
    {
        var effective = ApplyMonthlyHeaderDefaults(query);
        var result = await _attendanceService.GetMonthlyAttendanceAsync(effective, ct);
        return Ok(result);
    }

    /// <summary>Exports the Monthly Attendance Matrix summary as a formula-safe UTF-8 CSV file.</summary>
    [HttpGet("attendance/monthly/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportMonthlyAttendanceCsv(
        [FromQuery] MonthlyAttendanceQueryDto query,
        CancellationToken ct = default)
    {
        var (fileName, content) = await _attendanceService.ExportMonthlyAttendanceCsvAsync(ApplyMonthlyHeaderDefaults(query), ct);
        return File(content, "text/csv; charset=utf-8", fileName);
    }

    /// <summary>Returns all dropdown options (months, years, branches, departments, statuses) for the Monthly Attendance Matrix screen.</summary>
    [HttpGet("attendance/monthly/filters")]
    [ProducesResponseType(typeof(MonthlyAttendanceFiltersResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<MonthlyAttendanceFiltersResponseDto>> GetMonthlyAttendanceFilters(
        [FromQuery] string? companyId,
        CancellationToken ct = default)
    {
        var result = await _attendanceService.GetMonthlyFiltersAsync(ResolveCompanyId(companyId), ct);
        return Ok(result);
    }

    /// <summary>Returns all 7 Attendance Report view types for the Report View dropdown.</summary>
    [HttpGet("attendance/reports/types")]
    [ProducesResponseType(typeof(IReadOnlyList<AttendanceReportTypeOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public ActionResult<IReadOnlyList<AttendanceReportTypeOptionDto>> GetAttendanceReportTypes()
    {
        return Ok(_attendanceService.GetReportTypes());
    }

    /// <summary>Exports the selected Attendance Report as a formula-safe UTF-8 CSV file.</summary>
    [HttpGet("attendance/reports/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportAttendanceReportCsv(
        [FromQuery] AttendanceReportQueryDto query,
        CancellationToken ct = default)
    {
        var (fileName, content) = await _attendanceService.ExportAttendanceReportCsvAsync(ApplyReportHeaderDefaults(query), ct);
        return File(content, "text/csv; charset=utf-8", fileName);
    }

    /// <summary>Generates Attendance Reports for all 7 views (daily, monthly, employee, department, late, absent, unmarked).</summary>
    [HttpGet("attendance/reports")]
    [ProducesResponseType(typeof(AttendanceReportResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AttendanceReportResponseDto>> GetAttendanceReport(
        [FromQuery] AttendanceReportQueryDto query,
        CancellationToken ct = default)
    {
        var result = await _attendanceService.GetAttendanceReportAsync(ApplyReportHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns the company and branch holiday calendar (supports year and upcomingFrom filters).</summary>
    [HttpGet("holidays")]
    [ProducesResponseType(typeof(IReadOnlyList<HolidayDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<HolidayDto>>> GetHolidays(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] int? year,
        [FromQuery] string? upcomingFrom,
        CancellationToken ct = default)
    {
        var result = await _payrollService.GetHolidaysAsync(
            ResolveCompanyId(companyId),
            !string.IsNullOrWhiteSpace(branchId) ? branchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            year,
            upcomingFrom,
            ct);
        return Ok(result);
    }

    private EmployeeQueryDto ApplyEmployeeHeaderDefaults(EmployeeQueryDto query) =>
        new()
        {
            CompanyId = ResolveCompanyId(query.CompanyId),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            DepartmentId = query.DepartmentId,
            Designation = query.Designation,
            EmploymentType = query.EmploymentType,
            Status = query.Status,
            Search = query.Search
        };

    private MonthlyAttendanceQueryDto ApplyMonthlyHeaderDefaults(MonthlyAttendanceQueryDto query) =>
        new()
        {
            CompanyId = ResolveCompanyId(query.CompanyId),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            DepartmentId = query.DepartmentId,
            EmployeeId = query.EmployeeId,
            StatusFilter = query.StatusFilter,
            Year = query.Year,
            Month = query.Month
        };

    private AttendanceReportQueryDto ApplyReportHeaderDefaults(AttendanceReportQueryDto query) =>
        new()
        {
            CompanyId = ResolveCompanyId(query.CompanyId),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            DepartmentId = query.DepartmentId,
            EmployeeId = query.EmployeeId,
            FromDate = query.FromDate,
            ToDate = query.ToDate,
            AttendanceStatus = query.AttendanceStatus,
            Status = query.Status,
            ReportType = query.ReportType
        };

    private string ResolveCompanyId(string? queryCompanyId) =>
        !string.IsNullOrWhiteSpace(queryCompanyId)
            ? queryCompanyId.Trim()
            : Request.Headers["X-Company-Id"].FirstOrDefault()?.Trim() is { Length: > 0 } hdr
                ? hdr
                : "KCPL";

    private string? ResolveOptionalCompanyId(string? queryCompanyId) =>
        !string.IsNullOrWhiteSpace(queryCompanyId)
            ? queryCompanyId.Trim()
            : Request.Headers["X-Company-Id"].FirstOrDefault()?.Trim() is { Length: > 0 } hdr
                ? hdr
                : null;

    private string GetActor() =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue(JwtRegisteredClaimNames.UniqueName)
        ?? User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "admin";
}
