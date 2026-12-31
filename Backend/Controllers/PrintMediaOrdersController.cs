using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.Orders;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/orders/print-media")]
[Produces("application/json")]
public sealed class PrintMediaOrdersController : ControllerBase
{
    private readonly IPrintMediaOrderService _orderService;
    private readonly IPrintReleaseOrderService _roService;

    public PrintMediaOrdersController(
        IPrintMediaOrderService orderService,
        IPrintReleaseOrderService roService)
    {
        _orderService = orderService;
        _roService = roService;
    }

    /// <summary>Returns Confirmed / Partially Released Print Media orders that still have entries eligible for Release Order creation.</summary>
    [HttpGet("eligible-for-release")]
    [ProducesResponseType(typeof(IReadOnlyList<Printmedia.DTOs.ReleaseOrders.EligiblePrintOrderDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<Printmedia.DTOs.ReleaseOrders.EligiblePrintOrderDto>>> GetEligibleForRelease(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? financialYearId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault();
        var effectiveBranchId = !string.IsNullOrWhiteSpace(branchId)
            ? branchId
            : Request.Headers["X-Branch-Id"].FirstOrDefault();
        var effectiveFyId = !string.IsNullOrWhiteSpace(financialYearId)
            ? financialYearId
            : Request.Headers["X-Financial-Year-Id"].FirstOrDefault();

        var result = await _roService.GetEligiblePrintOrdersAsync(effectiveCompanyId, effectiveBranchId, effectiveFyId, ct);
        return Ok(result);
    }

    /// <summary>Lists Print Media Order Forms with filtering, sorting, pagination, and KPI summary totals.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PrintOrderListResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintOrderListResponseDto>> List(
        [FromQuery] PrintOrderFilterQuery query,
        CancellationToken ct)
    {
        var result = await _orderService.GetOrdersAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Returns KPI summary card counts and booking value for the filtered Print Media orders.</summary>
    [HttpGet("summary")]
    [ProducesResponseType(typeof(PrintOrderSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintOrderSummaryDto>> GetSummary(
        [FromQuery] PrintOrderFilterQuery query,
        CancellationToken ct)
    {
        var result = await _orderService.GetSummaryAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports the filtered Print Media Order Forms list as a UTF-8 CSV file.</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportCsv(
        [FromQuery] PrintOrderFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _orderService.ExportCsvAsync(ApplyHeaderDefaults(query), ct);
        return File(bytes, "text/csv; charset=utf-8", "print-media-orders.csv");
    }

    /// <summary>Previews the next monotonic sequential Print Media order number without reserving it.</summary>
    [HttpGet("next-number")]
    [ProducesResponseType(typeof(NextOrderNumberResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<NextOrderNumberResponseDto>> GetNextNumber(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? financialYearId,
        CancellationToken ct)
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

        var result = await _orderService.PreviewNextOrderNumberAsync(effectiveCompanyId, effectiveBranchId, effectiveFyId, ct);
        return Ok(result);
    }

    /// <summary>Creates a new Print Media Order Form (Draft or Confirmed) with server-side financial calculations.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(PrintOrderDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintOrderDetailDto>> Create(
        [FromBody] SavePrintOrderRequestDto request,
        CancellationToken ct)
    {
        var effectiveRequest = ApplySaveHeaderDefaults(request);
        var created = await _orderService.CreateOrderAsync(effectiveRequest, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Updates an existing Print Media Order Form (Draft or Confirmed). Supports optimistic concurrency via If-Match or rowVersion.</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(PrintOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintOrderDetailDto>> Update(
        string id,
        [FromBody] SavePrintOrderRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _orderService.UpdateOrderAsync(id, ApplySaveHeaderDefaults(request), ifMatch, ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Validates and confirms an existing Print Media Order Form (preserves Partially Released / Released status if already released).</summary>
    [HttpPut("{id}/confirm")]
    [ProducesResponseType(typeof(PrintOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintOrderDetailDto>> Confirm(
        string id,
        [FromBody] SavePrintOrderRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _orderService.ConfirmOrderAsync(id, ApplySaveHeaderDefaults(request), ifMatch, ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Returns full details and advertisement entries for a single Print Media Order Form.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(PrintOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintOrderDetailDto>> GetById(
        string id,
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _orderService.GetOrderByIdAsync(id, effectiveCompanyId, ct);
        return Ok(result);
    }

    /// <summary>Checks whether active Release Orders depend on the specified Print Media Order Form.</summary>
    [HttpGet("{id}/release-dependencies")]
    [ProducesResponseType(typeof(ReleaseDependenciesResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<ReleaseDependenciesResponseDto>> GetReleaseDependencies(
        string id,
        CancellationToken ct)
    {
        var result = await _orderService.GetReleaseDependenciesAsync(id, ct);
        return Ok(result);
    }

    /// <summary>Duplicates an existing Print Media Order Form as a new Draft with a freshly reserved order number.</summary>
    [HttpPost("{id}/duplicate")]
    [ProducesResponseType(typeof(PrintOrderDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintOrderDetailDto>> Duplicate(
        string id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        DuplicatePrintOrderRequestDto? request,
        CancellationToken ct)
    {
        var effectiveRequest = new DuplicatePrintOrderRequestDto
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

        var created = await _orderService.DuplicateOrderAsync(id, effectiveRequest, GetCurrentUsername(), ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Cancels a Print Media Order Form (requires a reason for non-Draft orders; blocks if active Release Orders exist).</summary>
    [HttpPost("{id}/cancel")]
    [ProducesResponseType(typeof(PrintOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PrintOrderDetailDto>> Cancel(
        string id,
        [FromBody] CancelPrintOrderRequestDto request,
        CancellationToken ct)
    {
        var result = await _orderService.CancelOrderAsync(id, request, ct);
        return Ok(result);
    }

    /// <summary>Permanently deletes an unreferenced Draft Print Media Order Form.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteDraft(string id, CancellationToken ct)
    {
        await _orderService.DeleteDraftAsync(id, ct);
        return NoContent();
    }

    private string GetCurrentUsername() =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("unique_name")
        ?? User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "admin";

    private SavePrintOrderRequestDto ApplySaveHeaderDefaults(SavePrintOrderRequestDto request) =>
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
            OrderNumber = request.OrderNumber,
            OrderDate = request.OrderDate,
            ClientId = request.ClientId,
            SupplierAccountId = request.SupplierAccountId,
            PublicationId = request.PublicationId,
            ExecutiveId = request.ExecutiveId,
            Caption = request.Caption,
            Scheme = request.Scheme,
            Request = request.Request,
            Product = request.Product,
            KeyNumber = request.KeyNumber,
            Status = request.Status,
            RowVersion = request.RowVersion,
            AttachmentIds = request.AttachmentIds,
            Entries = request.Entries
        };

    private PrintOrderFilterQuery ApplyHeaderDefaults(PrintOrderFilterQuery query) =>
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
            ClientId = query.ClientId,
            SupplierAccountId = query.SupplierAccountId,
            PublicationId = query.PublicationId,
            ExecutiveId = query.ExecutiveId,
            Status = query.Status,
            StartDate = query.StartDate,
            EndDate = query.EndDate,
            SortBy = query.SortBy,
            SortDir = query.SortDir,
            Page = query.Page,
            PageSize = query.PageSize
        };
}
