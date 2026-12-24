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

    public PayrollController(IPayrollService payrollService)
    {
        _payrollService = payrollService;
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
