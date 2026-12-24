using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.Common;
using Printmedia.DTOs.Payroll;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/payroll")]
[Produces("application/json")]
public sealed class PayrollController : ControllerBase
{
    private readonly IPayrollLeaveService _payrollService;

    public PayrollController(IPayrollLeaveService payrollService)
    {
        _payrollService = payrollService;
    }

    // ---------------- DEPARTMENTS & EMPLOYEES ----------------

    [HttpGet("departments")]
    [ProducesResponseType(typeof(IReadOnlyList<DepartmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<DepartmentDto>>> GetDepartments(
        [FromQuery] string? companyId = null,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetDepartmentsAsync(ResolveHeader(companyId, "X-Company-Id"), ct));

    [HttpGet("employees")]
    [HttpGet("reports/employee-register")]
    [ProducesResponseType(typeof(IReadOnlyList<EmployeeProfileDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EmployeeProfileDto>>> GetEmployees(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        [FromQuery] string? departmentId = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetEmployeesAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "ALL"),
            departmentId,
            status,
            ct));

    // ---------------- LEAVE & HOLIDAY HUB ----------------

    [HttpGet("leave/hub")]
    [ProducesResponseType(typeof(LeaveHubSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveHubSummaryDto>> GetLeaveHub(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetLeaveHubAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "ALL"),
            ct));

    // ---------------- LEAVE POLICIES ----------------

    [HttpGet("leave/policies")]
    [ProducesResponseType(typeof(IReadOnlyList<LeavePolicyDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeavePolicyDto>>> GetLeavePolicies(
        [FromQuery] string? companyId = null,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetLeavePoliciesAsync(ResolveHeader(companyId, "X-Company-Id"), includeInactive, ct));

    [HttpPost("leave/policies")]
    [ProducesResponseType(typeof(LeavePolicyDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<LeavePolicyDto>> CreateLeavePolicy(
        [FromBody] UpsertLeavePolicyRequestDto request,
        CancellationToken ct = default)
    {
        request.CompanyId ??= Request.Headers["X-Company-Id"].FirstOrDefault();
        var created = await _payrollService.CreateLeavePolicyAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("leave/policies/{id}")]
    [ProducesResponseType(typeof(LeavePolicyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeavePolicyDto>> UpdateLeavePolicy(
        string id,
        [FromBody] UpsertLeavePolicyRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.UpdateLeavePolicyAsync(id, request, ct));

    [HttpPatch("leave/policies/{id}/status")]
    [ProducesResponseType(typeof(LeavePolicyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeavePolicyDto>> UpdateLeavePolicyStatus(
        string id,
        [FromBody] StatusToggleRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.UpdateLeavePolicyStatusAsync(id, request.Status, ct));

    // ---------------- LEAVE BALANCES & LEDGER ----------------

    [HttpGet("leave/balances")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveBalanceRowDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveBalanceRowDto>>> GetLeaveBalances(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        [FromQuery] string? departmentId = null,
        [FromQuery] string? employeeId = null,
        [FromQuery] string? leaveTypeCode = null,
        [FromQuery] string? asOnDate = null,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetLeaveBalancesAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "ALL"),
            departmentId, employeeId, leaveTypeCode, asOnDate, ct));

    [HttpGet("leave/ledger")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveLedgerEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveLedgerEntryDto>>> GetLeaveLedger(
        [FromQuery] string? companyId = null,
        [FromQuery] string? employeeId = null,
        [FromQuery] string? leaveTypeCode = null,
        [FromQuery] string? policyPeriod = null,
        [FromQuery] string? asOnDate = null,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetLeaveLedgerAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            employeeId, leaveTypeCode, policyPeriod, asOnDate, ct));

    // ---------------- LEAVE APPLICATIONS & APPROVALS ----------------

    [HttpPost("leave/calculate-days")]
    [ProducesResponseType(typeof(CalculateLeaveDaysResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CalculateLeaveDaysResponseDto>> CalculateLeaveDays(
        [FromBody] CalculateLeaveDaysRequestDto request,
        CancellationToken ct = default)
    {
        request.CompanyId ??= Request.Headers["X-Company-Id"].FirstOrDefault();
        request.BranchId ??= Request.Headers["X-Branch-Id"].FirstOrDefault();
        return Ok(await _payrollService.CalculateLeaveDaysAsync(request, ct));
    }

    [HttpGet("leave/applications")]
    [HttpGet("leave/approvals")]
    [HttpGet("reports/leave-register")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveApplicationDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveApplicationDto>>> GetLeaveApplications(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        [FromQuery] string? departmentId = null,
        [FromQuery] string? employeeId = null,
        [FromQuery] string? leaveTypeCode = null,
        [FromQuery] string? status = "all",
        [FromQuery] string? fromDate = null,
        [FromQuery] string? toDate = null,
        [FromQuery] string? search = null,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetLeaveApplicationsAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "ALL"),
            departmentId, employeeId, leaveTypeCode, status, fromDate, toDate, search, ct));

    [HttpGet("leave/applications/{id}")]
    [ProducesResponseType(typeof(LeaveApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveApplicationDto>> GetLeaveApplicationById(string id, CancellationToken ct = default) =>
        Ok(await _payrollService.GetLeaveApplicationByIdAsync(id, ct));

    [HttpPost("leave/applications")]
    [ProducesResponseType(typeof(LeaveApplicationDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<LeaveApplicationDto>> CreateLeaveApplication(
        [FromBody] UpsertLeaveApplicationRequestDto request,
        CancellationToken ct = default)
    {
        request.CompanyId ??= Request.Headers["X-Company-Id"].FirstOrDefault();
        request.BranchId ??= Request.Headers["X-Branch-Id"].FirstOrDefault();
        var created = await _payrollService.CreateLeaveApplicationAsync(request, ct);
        return CreatedAtAction(nameof(GetLeaveApplicationById), new { id = created.Id }, created);
    }

    [HttpPut("leave/applications/{id}")]
    [ProducesResponseType(typeof(LeaveApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveApplicationDto>> UpdateLeaveApplication(
        string id,
        [FromBody] UpsertLeaveApplicationRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.UpdateLeaveApplicationAsync(id, request, ct));

    [HttpPost("leave/applications/{id}/withdraw")]
    [ProducesResponseType(typeof(LeaveApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveApplicationDto>> WithdrawLeaveApplication(string id, CancellationToken ct = default) =>
        Ok(await _payrollService.WithdrawLeaveApplicationAsync(id, ct));

    [HttpPost("leave/applications/{id}/approve")]
    [ProducesResponseType(typeof(LeaveApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveApplicationDto>> ApproveLeaveApplication(
        string id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        LeaveDecisionRequestDto? request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.ApproveLeaveApplicationAsync(RequireCurrentUserId(), id, request ?? new LeaveDecisionRequestDto(), ct));

    [HttpPost("leave/applications/{id}/reject")]
    [ProducesResponseType(typeof(LeaveApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveApplicationDto>> RejectLeaveApplication(
        string id,
        [FromBody] LeaveDecisionRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.RejectLeaveApplicationAsync(RequireCurrentUserId(), id, request, ct));

    [HttpPost("leave/approvals/bulk")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveApplicationDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveApplicationDto>>> BulkLeaveDecision(
        [FromBody] BulkLeaveDecisionRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.BulkDecisionAsync(RequireCurrentUserId(), request, ct));

    // ---------------- HOLIDAY CALENDAR ----------------

    [HttpGet("holidays")]
    [ProducesResponseType(typeof(IReadOnlyList<HolidayCalendarDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<HolidayCalendarDto>>> GetHolidayCalendar(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        [FromQuery] string? year = null,
        [FromQuery] string? holidayType = "all",
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetHolidayCalendarAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "ALL"),
            year, holidayType, includeInactive, ct));

    [HttpPost("holidays")]
    [ProducesResponseType(typeof(HolidayCalendarDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<HolidayCalendarDto>> CreateHoliday(
        [FromBody] UpsertHolidayRequestDto request,
        CancellationToken ct = default)
    {
        request.CompanyId ??= Request.Headers["X-Company-Id"].FirstOrDefault();
        var created = await _payrollService.CreateHolidayAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("holidays/{id}")]
    [ProducesResponseType(typeof(HolidayCalendarDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<HolidayCalendarDto>> UpdateHoliday(
        string id,
        [FromBody] UpsertHolidayRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.UpdateHolidayAsync(id, request, ct));

    [HttpPatch("holidays/{id}/status")]
    [ProducesResponseType(typeof(HolidayCalendarDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<HolidayCalendarDto>> UpdateHolidayStatus(
        string id,
        [FromBody] StatusToggleRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.UpdateHolidayStatusAsync(id, request.Status, ct));

    // ---------------- OPTIONAL HOLIDAYS ----------------

    [HttpGet("optional-holidays/balance")]
    [ProducesResponseType(typeof(OptionalHolidayBalanceDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OptionalHolidayBalanceDto>> GetOptionalHolidayBalance(
        [FromQuery] string employeeId,
        [FromQuery] string? companyId = null,
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetOptionalHolidayBalanceAsync(ResolveHeader(companyId, "X-Company-Id"), employeeId, ct));

    [HttpGet("optional-holidays")]
    [ProducesResponseType(typeof(IReadOnlyList<OptionalHolidayApplicationDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<OptionalHolidayApplicationDto>>> GetOptionalHolidayApplications(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        [FromQuery] string? departmentId = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _payrollService.GetOptionalHolidayApplicationsAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "ALL"),
            departmentId, status, ct));

    [HttpPost("optional-holidays")]
    [ProducesResponseType(typeof(OptionalHolidayApplicationDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<OptionalHolidayApplicationDto>> CreateOptionalHolidayApplication(
        [FromBody] CreateOptionalHolidayRequestDto request,
        CancellationToken ct = default)
    {
        request.CompanyId ??= Request.Headers["X-Company-Id"].FirstOrDefault();
        request.BranchId ??= Request.Headers["X-Branch-Id"].FirstOrDefault();
        var created = await _payrollService.CreateOptionalHolidayApplicationAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPost("optional-holidays/{id}/approve")]
    [ProducesResponseType(typeof(OptionalHolidayApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OptionalHolidayApplicationDto>> ApproveOptionalHoliday(
        string id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        LeaveDecisionRequestDto? request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.ApproveOptionalHolidayAsync(RequireCurrentUserId(), id, request ?? new LeaveDecisionRequestDto(), ct));

    [HttpPost("optional-holidays/{id}/reject")]
    [ProducesResponseType(typeof(OptionalHolidayApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OptionalHolidayApplicationDto>> RejectOptionalHoliday(
        string id,
        [FromBody] LeaveDecisionRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _payrollService.RejectOptionalHolidayAsync(RequireCurrentUserId(), id, request, ct));

    private string ResolveHeader(string? explicitValue, string headerName, string fallback = "") =>
        !string.IsNullOrWhiteSpace(explicitValue)
            ? explicitValue.Trim()
            : Request.Headers[headerName].FirstOrDefault() ?? fallback;

    private string RequireCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED", "User identity claim is missing.");
        }
        return userId;
    }
}
