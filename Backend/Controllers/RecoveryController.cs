using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.Recovery;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/recovery")]
[Produces("application/json")]
public sealed class RecoveryController : ControllerBase
{
    private readonly IRecoveryService _recoveryService;

    public RecoveryController(IRecoveryService recoveryService)
    {
        _recoveryService = recoveryService;
    }

    /// <summary>Recovery Dashboard KPIs, ageing distribution, 6-month collection trend, branch-wise outstanding, top clients, and follow-up summary.</summary>
    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(RecoveryDashboardResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RecoveryDashboardResponseDto>> GetDashboard(
        [FromQuery] RecoveryDashboardQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        return Ok(await _recoveryService.GetDashboardAsync(query, ct));
    }

    /// <summary>Monthly actual cash collections trend ending on AsOnDate.</summary>
    [HttpGet("monthly-collections")]
    [ProducesResponseType(typeof(List<MonthlyCollectionItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<MonthlyCollectionItemDto>>> GetMonthlyCollections(
        [FromQuery] MonthlyCollectionsQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        return Ok(await _recoveryService.GetMonthlyCollectionsAsync(query, ct));
    }

    /// <summary>Bills Outstanding Statement (Ranges) — client-wise summary and invoice-wise detailed statement.</summary>
    [HttpGet("outstanding-statement")]
    [ProducesResponseType(typeof(OutstandingStatementResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OutstandingStatementResponseDto>> GetOutstandingStatement(
        [FromQuery] OutstandingStatementQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        return Ok(await _recoveryService.GetOutstandingStatementAsync(query, ct));
    }

    /// <summary>Exports the Bills Outstanding Statement as a UTF-8 CSV file.</summary>
    [HttpGet("outstanding-statement/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportOutstandingStatement(
        [FromQuery] OutstandingStatementQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        var bytes = await _recoveryService.ExportOutstandingStatementCsvAsync(query, ct);
        var mode = string.Equals(query.ReportMode, "invoice", StringComparison.OrdinalIgnoreCase) ? "invoices" : "clients";
        return File(bytes, "text/csv; charset=utf-8", $"outstanding-statement-{mode}.csv");
    }

    /// <summary>Client Outstanding List — aggregated client balances with ageing buckets and search filters.</summary>
    [HttpGet("clients")]
    [ProducesResponseType(typeof(List<RecoveryClientSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<RecoveryClientSummaryDto>>> GetClients(
        [FromQuery] ClientOutstandingListQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        return Ok(await _recoveryService.GetClientOutstandingListAsync(query, ct));
    }

    /// <summary>Client Outstanding Details — profile, summary, open/all invoices, payment receipts, follow-ups, ageing, and ledger opening balances.</summary>
    [HttpGet("clients/{clientId}")]
    [ProducesResponseType(typeof(ClientOutstandingDetailsResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClientOutstandingDetailsResponseDto>> GetClientDetails(
        string clientId,
        [FromQuery] ClientOutstandingDetailsQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        return Ok(await _recoveryService.GetClientOutstandingDetailsAsync(clientId, query, ct));
    }

    /// <summary>Returns open (or all active) invoices for a single client — used by the Collection Follow-up form.</summary>
    [HttpGet("clients/{clientId}/invoices")]
    [ProducesResponseType(typeof(List<RecoveryInvoiceRowDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<RecoveryInvoiceRowDto>>> GetClientInvoices(
        string clientId,
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? asOnDate,
        [FromQuery] bool includeSettled = false,
        CancellationToken ct = default)
    {
        return Ok(await _recoveryService.GetClientInvoicesAsync(
            clientId, ResolveCompanyId(companyId), ResolveBranchId(branchId), asOnDate, includeSettled, ct));
    }

    /// <summary>Invoice Ageing Report — client-wise matrix and invoice-wise detailed ageing buckets.</summary>
    [HttpGet("ageing-report")]
    [ProducesResponseType(typeof(AgeingReportResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AgeingReportResponseDto>> GetAgeingReport(
        [FromQuery] AgeingReportQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        return Ok(await _recoveryService.GetAgeingReportAsync(query, ct));
    }

    /// <summary>Exports the Invoice Ageing Report as a UTF-8 CSV file.</summary>
    [HttpGet("ageing-report/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportAgeingReport(
        [FromQuery] AgeingReportQuery query,
        [FromQuery] string mode = "client",
        CancellationToken ct = default)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        var bytes = await _recoveryService.ExportAgeingReportCsvAsync(query, mode, ct);
        var suffix = string.Equals(mode, "invoice", StringComparison.OrdinalIgnoreCase) ? "detailed" : "clients";
        return File(bytes, "text/csv; charset=utf-8", $"invoice-ageing-{suffix}.csv");
    }

    /// <summary>Collection Follow-ups list and KPI summary (Due Today, Overdue, Upcoming, Completed, Promised).</summary>
    [HttpGet("follow-ups")]
    [ProducesResponseType(typeof(FollowUpListResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<FollowUpListResponseDto>> GetFollowUps(
        [FromQuery] FollowUpListQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFinancialYearId(query.FinancialYearId);
        return Ok(await _recoveryService.GetFollowUpsAsync(query, ct));
    }

    /// <summary>Returns a single Collection Follow-up with linked invoices, client profile, and activity timeline.</summary>
    [HttpGet("follow-ups/{id}")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionFollowUpDto>> GetFollowUpById(
        string id,
        [FromQuery] string? companyId,
        [FromQuery] string? referenceDate,
        CancellationToken ct)
    {
        return Ok(await _recoveryService.GetFollowUpByIdAsync(id, ResolveCompanyId(companyId), referenceDate, ct));
    }

    /// <summary>Creates a new Collection Follow-up (never alters receivables or cash receipts).</summary>
    [HttpPost("follow-ups")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<CollectionFollowUpDto>> CreateFollowUp(
        [FromBody] SaveCollectionFollowUpRequestDto request,
        CancellationToken ct)
    {
        request.CompanyId = ResolveCompanyId(request.CompanyId);
        request.BranchId ??= ResolveBranchId(request.BranchId);
        request.FinancialYearId = ResolveFinancialYearId(request.FinancialYearId);
        var (actor, actorId, fullName) = GetCurrentActor();
        var created = await _recoveryService.CreateFollowUpAsync(request, actor, actorId, fullName, ct);
        return CreatedAtAction(nameof(GetFollowUpById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Updates an existing Collection Follow-up and appends an activity log entry.</summary>
    [HttpPut("follow-ups/{id}")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionFollowUpDto>> UpdateFollowUp(
        string id,
        [FromBody] SaveCollectionFollowUpRequestDto request,
        CancellationToken ct)
    {
        var (actor, _, _) = GetCurrentActor();
        return Ok(await _recoveryService.UpdateFollowUpAsync(id, request, actor, ct));
    }

    /// <summary>Reschedules an active Collection Follow-up to a new date/time.</summary>
    [HttpPost("follow-ups/{id}/reschedule")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionFollowUpDto>> RescheduleFollowUp(
        string id,
        [FromBody] RescheduleFollowUpRequestDto request,
        CancellationToken ct)
    {
        var (actor, _, _) = GetCurrentActor();
        return Ok(await _recoveryService.RescheduleFollowUpAsync(id, request, actor, ct));
    }

    /// <summary>Marks an active Collection Follow-up as Completed.</summary>
    [HttpPost("follow-ups/{id}/complete")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionFollowUpDto>> CompleteFollowUp(
        string id,
        [FromBody] CompleteFollowUpRequestDto? request,
        CancellationToken ct)
    {
        var (actor, _, _) = GetCurrentActor();
        return Ok(await _recoveryService.CompleteFollowUpAsync(id, request ?? new CompleteFollowUpRequestDto(), actor, ct));
    }

    /// <summary>Cancels an open Collection Follow-up with a recorded reason.</summary>
    [HttpPost("follow-ups/{id}/cancel")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionFollowUpDto>> CancelFollowUp(
        string id,
        [FromBody] CancelFollowUpRequestDto? request,
        CancellationToken ct)
    {
        var (actor, _, _) = GetCurrentActor();
        return Ok(await _recoveryService.CancelFollowUpAsync(id, request ?? new CancelFollowUpRequestDto(), actor, ct));
    }

    /// <summary>Appends a note or status activity entry to a Collection Follow-up timeline.</summary>
    [HttpPost("follow-ups/{id}/activities")]
    [ProducesResponseType(typeof(CollectionFollowUpDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionFollowUpDto>> AddActivity(
        string id,
        [FromBody] AddFollowUpActivityRequestDto request,
        CancellationToken ct)
    {
        var (actor, _, _) = GetCurrentActor();
        return Ok(await _recoveryService.AddFollowUpActivityAsync(id, request, actor, ct));
    }

    /// <summary>Collection History — actual client cash receipts and bill allocations.</summary>
    [HttpGet("collection-history")]
    [ProducesResponseType(typeof(CollectionHistoryResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CollectionHistoryResponseDto>> GetCollectionHistory(
        [FromQuery] CollectionHistoryQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        return Ok(await _recoveryService.GetCollectionHistoryAsync(query, ct));
    }

    /// <summary>Exports filtered Collection History as a UTF-8 CSV file.</summary>
    [HttpGet("collection-history/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportCollectionHistory(
        [FromQuery] CollectionHistoryQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        var bytes = await _recoveryService.ExportCollectionHistoryCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", "collection-history.csv");
    }

    /// <summary>Returns active executives and the signed-in user for Follow-up assignment.</summary>
    [HttpGet("executors")]
    [ProducesResponseType(typeof(List<RecoveryExecutorDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<RecoveryExecutorDto>>> GetExecutors(
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var (_, actorId, fullName) = GetCurrentActor();
        return Ok(await _recoveryService.GetAuthorizedExecutorsAsync(ResolveCompanyId(companyId), actorId, fullName, ct));
    }

    /// <summary>Returns clients, states, cities, and branches for Recovery filter dropdowns.</summary>
    [HttpGet("lookups")]
    [ProducesResponseType(typeof(RecoveryLookupsResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RecoveryLookupsResponseDto>> GetLookups(
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        return Ok(await _recoveryService.GetReferenceLookupsAsync(ResolveCompanyId(companyId), ct));
    }

    private string? ResolveCompanyId(string? value)
        => string.IsNullOrWhiteSpace(value) ? Request.Headers["X-Company-Id"].FirstOrDefault() : value;

    private string? ResolveBranchId(string? value)
        => string.IsNullOrWhiteSpace(value) ? Request.Headers["X-Branch-Id"].FirstOrDefault() : value;

    private string? ResolveFinancialYearId(string? value)
        => string.IsNullOrWhiteSpace(value) ? Request.Headers["X-Financial-Year-Id"].FirstOrDefault() : value;

    private (string Actor, string? ActorId, string? FullName) GetCurrentActor()
    {
        var actorId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var username = User.Identity?.Name ?? User.FindFirstValue("unique_name") ?? User.FindFirstValue(ClaimTypes.Name) ?? "admin";
        var fullName = User.FindFirstValue("fullName") ?? username;
        return (username, actorId, fullName);
    }
}
