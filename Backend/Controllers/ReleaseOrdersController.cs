using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.ReleaseOrders;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/release-orders")]
[Produces("application/json")]
public sealed class ReleaseOrdersController : ControllerBase
{
    private readonly IPrintReleaseOrderService _roService;
    private readonly IElectronicReleaseOrderService _elecRoService;

    public ReleaseOrdersController(
        IPrintReleaseOrderService roService,
        IElectronicReleaseOrderService elecRoService)
    {
        _roService = roService;
        _elecRoService = elecRoService;
    }

    /// <summary>Lists Print Media Release Orders with all 13 filters, sorting, pagination, and 6 KPI summary counts.</summary>
    [HttpGet("print-media")]
    [ProducesResponseType(typeof(PrintRoListResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintRoListResponseDto>> ListPrint(
        [FromQuery] PrintRoFilterQuery query,
        CancellationToken ct)
    {
        var result = await _roService.GetPrintRosAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns the 6 KPI summary counts for filtered Print Media Release Orders.</summary>
    [HttpGet("print-media/summary")]
    [ProducesResponseType(typeof(PrintRoSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PrintRoSummaryDto>> GetPrintSummary(
        [FromQuery] PrintRoFilterQuery query,
        CancellationToken ct)
    {
        var result = await _roService.GetSummaryAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Print Media Release Orders as a UTF-8 CSV file.</summary>
    [HttpGet("print-media/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPrintCsv(
        [FromQuery] PrintRoFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _roService.ExportCsvAsync(ApplyHeaderDefaults(query), ct);
        return File(bytes, "text/csv; charset=utf-8", "print-release-orders.csv");
    }

    /// <summary>Previews the next monotonic sequential RO number without reserving it.</summary>
    [HttpGet("next-number")]
    [ProducesResponseType(typeof(NextRoNumberResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<NextRoNumberResponseDto>> GetNextNumber(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? financialYearId,
        [FromQuery] string mediaType = "Print",
        CancellationToken ct = default)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault() ?? string.Empty;
        var effectiveBranchId = !string.IsNullOrWhiteSpace(branchId)
            ? branchId
            : Request.Headers["X-Branch-Id"].FirstOrDefault() ?? string.Empty;
        var effectiveFyId = !string.IsNullOrWhiteSpace(financialYearId)
            ? financialYearId
            : Request.Headers["X-Financial-Year-Id"].FirstOrDefault() ?? string.Empty;

        var result = await _roService.PreviewNextRoNumberAsync(effectiveCompanyId, effectiveBranchId, effectiveFyId, mediaType, ct);
        return Ok(result);
    }

    /// <summary>Creates a new Print Media Release Order (Draft or Issued).</summary>
    [HttpPost("print-media")]
    [ProducesResponseType(typeof(PrintRoDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintRoDetailDto>> CreatePrint(
        [FromBody] SavePrintRoRequestDto request,
        CancellationToken ct)
    {
        var created = await _roService.CreatePrintRoAsync(ApplySaveHeaderDefaults(request), GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Lists Electronic Media Release Orders with all 13 filters, sorting, pagination, and 6 KPI summary counts.</summary>
    [HttpGet("electronic-media")]
    [ProducesResponseType(typeof(ElectronicRoListResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ElectronicRoListResponseDto>> ListElectronic(
        [FromQuery] ElectronicRoFilterQuery query,
        CancellationToken ct)
    {
        var result = await _elecRoService.GetElectronicRosAsync(ApplyElecHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns the 6 KPI summary counts for filtered Electronic Media Release Orders.</summary>
    [HttpGet("electronic-media/summary")]
    [ProducesResponseType(typeof(PrintRoSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PrintRoSummaryDto>> GetElectronicSummary(
        [FromQuery] ElectronicRoFilterQuery query,
        CancellationToken ct)
    {
        var result = await _elecRoService.GetSummaryAsync(ApplyElecHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Electronic Media Release Orders as a UTF-8 CSV file.</summary>
    [HttpGet("electronic-media/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportElectronicCsv(
        [FromQuery] ElectronicRoFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _elecRoService.ExportCsvAsync(ApplyElecHeaderDefaults(query), ct);
        return File(bytes, "text/csv; charset=utf-8", "electronic-release-orders.csv");
    }

    /// <summary>Returns full Electronic Media Release Order details and telecast entries.</summary>
    [HttpGet("electronic-media/{id}")]
    [ProducesResponseType(typeof(ElectronicRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ElectronicRoDetailDto>> GetElectronicById(
        string id,
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _elecRoService.GetByIdAsync(id, effectiveCompanyId, ct);
        return Ok(result);
    }

    /// <summary>Creates a new Electronic Media Release Order (Draft or Issued).</summary>
    [HttpPost("electronic-media")]
    [ProducesResponseType(typeof(ElectronicRoDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ElectronicRoDetailDto>> CreateElectronic(
        [FromBody] SaveElectronicRoRequestDto request,
        CancellationToken ct)
    {
        var created = await _elecRoService.CreateElectronicRoAsync(ApplyElecSaveHeaderDefaults(request), GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetElectronicById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Updates a Draft or Issued Electronic Media Release Order.</summary>
    [HttpPut("electronic-media/{id}")]
    [ProducesResponseType(typeof(ElectronicRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ElectronicRoDetailDto>> UpdateElectronic(
        string id,
        [FromBody] SaveElectronicRoRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _elecRoService.UpdateRoAsync(id, ApplyElecSaveHeaderDefaults(request), ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Validates and issues an Electronic Media Release Order (recalculates source Order Form progress).</summary>
    [HttpPut("electronic-media/{id}/issue")]
    [ProducesResponseType(typeof(ElectronicRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ElectronicRoDetailDto>> IssueElectronic(
        string id,
        [FromBody] SaveElectronicRoRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _elecRoService.IssueRoAsync(id, ApplyElecSaveHeaderDefaults(request), ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Duplicates an Electronic Media Release Order as a new Draft RO with source links cleared.</summary>
    [HttpPost("electronic-media/{id}/duplicate")]
    [ProducesResponseType(typeof(ElectronicRoDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ElectronicRoDetailDto>> DuplicateElectronic(
        string id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        DuplicateRoRequestDto? request,
        CancellationToken ct)
    {
        var effectiveRequest = new DuplicateRoRequestDto
        {
            CompanyId = !string.IsNullOrWhiteSpace(request?.CompanyId) ? request.CompanyId : Request.Headers["X-Company-Id"].FirstOrDefault(),
            BranchId = !string.IsNullOrWhiteSpace(request?.BranchId) ? request.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            FinancialYearId = !string.IsNullOrWhiteSpace(request?.FinancialYearId) ? request.FinancialYearId : Request.Headers["X-Financial-Year-Id"].FirstOrDefault()
        };
        var created = await _elecRoService.DuplicateRoAsync(id, effectiveRequest, GetCurrentUsername(), ct);
        return CreatedAtAction(nameof(GetElectronicById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Returns full Release Order details, entries, and linked client/publisher bills.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(PrintRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PrintRoDetailDto>> GetById(
        string id,
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _roService.GetByIdAsync(id, effectiveCompanyId, ct);
        return Ok(result);
    }

    /// <summary>Updates a Draft or Issued Release Order. Supports optimistic concurrency via If-Match or rowVersion.</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(PrintRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintRoDetailDto>> Update(
        string id,
        [FromBody] SavePrintRoRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _roService.UpdateRoAsync(id, ApplySaveHeaderDefaults(request), ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Validates and issues a Release Order (recalculates source Order Form release progress).</summary>
    [HttpPut("{id}/issue")]
    [ProducesResponseType(typeof(PrintRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintRoDetailDto>> Issue(
        string id,
        [FromBody] SavePrintRoRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _roService.IssueRoAsync(id, ApplySaveHeaderDefaults(request), ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Duplicates a Release Order as a new Draft RO with source Order Form links cleared.</summary>
    [HttpPost("{id}/duplicate")]
    [ProducesResponseType(typeof(PrintRoDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PrintRoDetailDto>> Duplicate(
        string id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        DuplicateRoRequestDto? request,
        CancellationToken ct)
    {
        var effectiveRequest = new DuplicateRoRequestDto
        {
            CompanyId = !string.IsNullOrWhiteSpace(request?.CompanyId)
                ? request.CompanyId
                : Request.Headers["X-Company-Id"].FirstOrDefault(),
            BranchId = !string.IsNullOrWhiteSpace(request?.BranchId)
                ? request.BranchId
                : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            FinancialYearId = !string.IsNullOrWhiteSpace(request?.FinancialYearId)
                ? request.FinancialYearId
                : Request.Headers["X-Financial-Year-Id"].FirstOrDefault()
        };

        var created = await _roService.DuplicateRoAsync(id, effectiveRequest, GetCurrentUsername(), ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Cancels a Release Order (blocked if executed or billed) and recalculates source Order Form progress.</summary>
    [HttpPost("{id}/cancel")]
    [ProducesResponseType(typeof(PrintRoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintRoDetailDto>> Cancel(
        string id,
        [FromBody] CancelRoRequestDto request,
        CancellationToken ct)
    {
        var result = await _roService.CancelRoAsync(id, request, ct);
        return Ok(result);
    }

    /// <summary>Permanently deletes a Draft Release Order.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteDraft(string id, CancellationToken ct)
    {
        await _roService.DeleteDraftAsync(id, ct);
        return NoContent();
    }

    private string GetCurrentUsername() =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("unique_name")
        ?? User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "admin";

    private SavePrintRoRequestDto ApplySaveHeaderDefaults(SavePrintRoRequestDto request) =>
        new()
        {
            CompanyId = !string.IsNullOrWhiteSpace(request.CompanyId)
                ? request.CompanyId
                : Request.Headers["X-Company-Id"].FirstOrDefault(),
            BranchId = !string.IsNullOrWhiteSpace(request.BranchId)
                ? request.BranchId
                : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            FinancialYearId = !string.IsNullOrWhiteSpace(request.FinancialYearId)
                ? request.FinancialYearId
                : Request.Headers["X-Financial-Year-Id"].FirstOrDefault(),
            RoNumber = request.RoNumber,
            RoDate = request.RoDate,
            SourceType = request.SourceType,
            SourceOrderId = request.SourceOrderId,
            ClientId = request.ClientId,
            SupplierAccountId = request.SupplierAccountId,
            PublicationId = request.PublicationId,
            ExecutiveId = request.ExecutiveId,
            Caption = request.Caption,
            Scheme = request.Scheme,
            Request = request.Request,
            SpecialInstructions = request.SpecialInstructions,
            RoDoneBy = request.RoDoneBy,
            LifecycleStatus = request.LifecycleStatus,
            EditReason = request.EditReason,
            RowVersion = request.RowVersion,
            AttachmentIds = request.AttachmentIds,
            Entries = request.Entries
        };

    private ElectronicRoFilterQuery ApplyElecHeaderDefaults(ElectronicRoFilterQuery query) =>
        new()
        {
            CompanyId = !string.IsNullOrWhiteSpace(query.CompanyId) ? query.CompanyId : Request.Headers["X-Company-Id"].FirstOrDefault(),
            BranchId = !string.IsNullOrWhiteSpace(query.BranchId) ? query.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            FinancialYearId = !string.IsNullOrWhiteSpace(query.FinancialYearId) ? query.FinancialYearId : Request.Headers["X-Financial-Year-Id"].FirstOrDefault(),
            Search = query.Search,
            OrderNumber = query.OrderNumber,
            ClientId = query.ClientId,
            SupplierAccountId = query.SupplierAccountId,
            ChannelId = query.ChannelId,
            ExecutiveId = query.ExecutiveId,
            LifecycleStatus = query.LifecycleStatus,
            ExecutionStatus = query.ExecutionStatus,
            RoStartDate = query.RoStartDate,
            RoEndDate = query.RoEndDate,
            TelecastStartDate = query.TelecastStartDate,
            TelecastEndDate = query.TelecastEndDate,
            SortBy = query.SortBy,
            SortDir = query.SortDir,
            Page = query.Page,
            PageSize = query.PageSize
        };

    private SaveElectronicRoRequestDto ApplyElecSaveHeaderDefaults(SaveElectronicRoRequestDto request) =>
        new()
        {
            CompanyId = !string.IsNullOrWhiteSpace(request.CompanyId) ? request.CompanyId : Request.Headers["X-Company-Id"].FirstOrDefault(),
            BranchId = !string.IsNullOrWhiteSpace(request.BranchId) ? request.BranchId : Request.Headers["X-Branch-Id"].FirstOrDefault(),
            FinancialYearId = !string.IsNullOrWhiteSpace(request.FinancialYearId) ? request.FinancialYearId : Request.Headers["X-Financial-Year-Id"].FirstOrDefault(),
            RoNumber = request.RoNumber,
            RoDate = request.RoDate,
            SourceType = request.SourceType,
            SourceOrderId = request.SourceOrderId,
            ClientId = request.ClientId,
            SupplierAccountId = request.SupplierAccountId,
            PublicationId = request.PublicationId,
            ProgrammeId = request.ProgrammeId,
            ExecutiveId = request.ExecutiveId,
            Product = request.Product,
            Caption = request.Caption,
            KeyNumber = request.KeyNumber,
            SpecialInstructions = request.SpecialInstructions,
            RoDoneBy = request.RoDoneBy,
            LifecycleStatus = request.LifecycleStatus,
            EditReason = request.EditReason,
            RowVersion = request.RowVersion,
            Entries = request.Entries
        };

    private PrintRoFilterQuery ApplyHeaderDefaults(PrintRoFilterQuery query) =>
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
            Search = query.Search,
            OrderNumber = query.OrderNumber,
            ClientId = query.ClientId,
            SupplierAccountId = query.SupplierAccountId,
            PublicationId = query.PublicationId,
            ExecutiveId = query.ExecutiveId,
            LifecycleStatus = query.LifecycleStatus,
            ExecutionStatus = query.ExecutionStatus,
            RoStartDate = query.RoStartDate,
            RoEndDate = query.RoEndDate,
            PublishStartDate = query.PublishStartDate,
            PublishEndDate = query.PublishEndDate,
            SortBy = query.SortBy,
            SortDir = query.SortDir,
            Page = query.Page,
            PageSize = query.PageSize
        };
}
