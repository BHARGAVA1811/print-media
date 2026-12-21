using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.Dashboard;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/dashboard")]
[Produces("application/json")]
public sealed class DashboardController : ControllerBase
{
    private readonly IDashboardService _dashboardService;

    public DashboardController(IDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    /// <summary>Returns the complete Executive Dashboard payload (KPIs, charts, tables, upcoming schedule, and pending tasks).</summary>
    [HttpGet("overview")]
    [ProducesResponseType(typeof(DashboardOverviewResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<DashboardOverviewResponseDto>> GetOverview(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetOverviewAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns the 8 Executive Dashboard KPI cards scoped by company, branch, financial year, and date range.</summary>
    [HttpGet("kpis")]
    [ProducesResponseType(typeof(IReadOnlyList<DashboardKpiDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<DashboardKpiDto>>> GetKpis(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetKpisAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns Billing vs Collections bar chart data and period totals.</summary>
    [HttpGet("billing-vs-collections")]
    [ProducesResponseType(typeof(BillingVsCollectionsResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<BillingVsCollectionsResponseDto>> GetBillingVsCollections(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetBillingVsCollectionsAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns Print vs Electronic Media client billing distribution for the donut chart.</summary>
    [HttpGet("media-distribution")]
    [ProducesResponseType(typeof(MediaDistributionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<MediaDistributionDto>> GetMediaDistribution(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetMediaDistributionAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns Outstanding Receivables Aging buckets as of the resolved cutoff date.</summary>
    [HttpGet("outstanding-aging")]
    [ProducesResponseType(typeof(OutstandingAgingDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<OutstandingAgingDto>> GetOutstandingAging(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetOutstandingAgingAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns Print publisher vs Electronic channel expense chart series and totals.</summary>
    [HttpGet("publisher-expenses")]
    [ProducesResponseType(typeof(PublisherExpensesDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PublisherExpensesDto>> GetPublisherExpenses(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetPublisherExpensesAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns recent issued Release Orders, optionally filtered by mediaType (All, Print, Electronic).</summary>
    [HttpGet("recent-release-orders")]
    [ProducesResponseType(typeof(IReadOnlyList<RecentReleaseOrderDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<RecentReleaseOrderDto>>> GetRecentReleaseOrders(
        [FromQuery] DashboardFilterQuery query,
        [FromQuery] string? mediaType = "All",
        [FromQuery] int limit = 8,
        CancellationToken ct = default)
    {
        var result = await _dashboardService.GetRecentReleaseOrdersAsync(ApplyHeaderDefaults(query), mediaType, limit, ct);
        return Ok(result);
    }

    /// <summary>Returns the latest issued client bills with allocated receipt and outstanding balances.</summary>
    [HttpGet("recent-client-bills")]
    [ProducesResponseType(typeof(IReadOnlyList<RecentClientBillDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<RecentClientBillDto>>> GetRecentClientBills(
        [FromQuery] DashboardFilterQuery query,
        [FromQuery] int limit = 5,
        CancellationToken ct = default)
    {
        var result = await _dashboardService.GetRecentClientBillsAsync(ApplyHeaderDefaults(query), limit, ct);
        return Ok(result);
    }

    /// <summary>Returns upcoming Print and Electronic media placements sorted by schedule date and telecast time.</summary>
    [HttpGet("upcoming-schedule")]
    [ProducesResponseType(typeof(IReadOnlyList<UpcomingScheduleItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<UpcomingScheduleItemDto>>> GetUpcomingSchedule(
        [FromQuery] DashboardFilterQuery query,
        [FromQuery] string? mediaType = "All",
        [FromQuery] int limit = 6,
        CancellationToken ct = default)
    {
        var result = await _dashboardService.GetUpcomingScheduleAsync(ApplyHeaderDefaults(query), mediaType, limit, ct);
        return Ok(result);
    }

    /// <summary>Returns the 8 operational Pending Tasks counts shown on the Executive Dashboard.</summary>
    [HttpGet("pending-tasks")]
    [ProducesResponseType(typeof(IReadOnlyList<PendingTaskDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<PendingTaskDto>>> GetPendingTasks(
        [FromQuery] DashboardFilterQuery query,
        CancellationToken ct)
    {
        var result = await _dashboardService.GetPendingTasksAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns filter dropdown options (companies, branches, financial years, and date range presets) for the dashboard header.</summary>
    [HttpGet("filters")]
    [ProducesResponseType(typeof(DashboardFiltersResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<DashboardFiltersResponseDto>> GetFilters(
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = string.IsNullOrWhiteSpace(companyId)
            ? Request.Headers["X-Company-Id"].FirstOrDefault()
            : companyId;
        var result = await _dashboardService.GetFiltersAsync(effectiveCompanyId, ct);
        return Ok(result);
    }

    private DashboardFilterQuery ApplyHeaderDefaults(DashboardFilterQuery query) =>
        new()
        {
            CompanyId = !string.IsNullOrWhiteSpace(query.CompanyId)
                ? query.CompanyId
                : Request.Headers["X-Company-Id"].FirstOrDefault(),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId)
                ? query.BranchId
                : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            FinancialYearId = !string.IsNullOrWhiteSpace(query.FinancialYearId)
                ? query.FinancialYearId
                : Request.Headers["X-Financial-Year-Id"].FirstOrDefault(),
            DatePreset = query.DatePreset,
            CustomStart = query.CustomStart,
            CustomEnd = query.CustomEnd
        };
}
