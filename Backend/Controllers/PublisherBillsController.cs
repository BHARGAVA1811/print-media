using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.SupplierBills;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/publisher-bills")]
[Produces("application/json")]
public sealed class PublisherBillsController : ControllerBase
{
    private readonly ISupplierBillService _billService;

    public PublisherBillsController(ISupplierBillService billService)
    {
        _billService = billService;
    }

    /// <summary>Lists Supplier Bills (Print Publisher / Electronic Channel) with filters, sorting, pagination, and 4 KPI cards.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(SupplierBillListResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SupplierBillListResponseDto>> List(
        [FromQuery] SupplierBillFilterQuery query,
        CancellationToken ct)
    {
        ApplyListDefaults(query);
        var result = await _billService.GetBillsAsync(query, ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Supplier Bills as a UTF-8 CSV file.</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportCsv(
        [FromQuery] SupplierBillFilterQuery query,
        CancellationToken ct)
    {
        ApplyListDefaults(query);
        var bytes = await _billService.ExportCsvAsync(query, ct);
        var fileName = string.Equals(query.MediaType, "Electronic", StringComparison.OrdinalIgnoreCase)
            ? "channel-bills.csv"
            : "publisher-bills.csv";
        return File(bytes, "text/csv; charset=utf-8", fileName);
    }

    /// <summary>Previews the next internal reference number (PB- / CHB- / DRAFT-) without reserving it.</summary>
    [HttpGet("next-ref")]
    [ProducesResponseType(typeof(NextSupplierRefResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextSupplierRefResponseDto>> GetNextRef(
        [FromQuery] string? companyId,
        [FromQuery] string? financialYearId,
        [FromQuery] string mediaType = "Print",
        [FromQuery] bool isDraft = false,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault() ?? string.Empty;
        var effectiveFyId = !string.IsNullOrWhiteSpace(financialYearId) ? financialYearId : Request.Headers["X-Financial-Year-Id"].FirstOrDefault() ?? string.Empty;

        var result = await _billService.PreviewNextInternalRefAsync(effectiveCompanyId, effectiveFyId, mediaType, isDraft, ct);
        return Ok(result);
    }

    /// <summary>Returns supplier billing snapshot details (name, address, state, GSTIN, place of supply).</summary>
    [HttpGet("supplier-profile/{supplierId}")]
    [ProducesResponseType(typeof(SupplierProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupplierProfileDto>> GetSupplierProfile(
        string supplierId,
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _billService.GetSupplierProfileAsync(supplierId, effectiveCompanyId, ct);
        return result is null ? NotFound() : Ok(result);
    }

    /// <summary>Returns executed (Published / Telecast) and unbilled RO entries eligible for supplier billing.</summary>
    [HttpGet("eligible-ro-entries")]
    [ProducesResponseType(typeof(IReadOnlyList<EligibleSupplierRoEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EligibleSupplierRoEntryDto>>> GetEligibleRoEntries(
        [FromQuery] EligibleSupplierRoEntryFilterQuery query,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(query.CompanyId))
            query.CompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(query.BranchId))
        {
            var headerBranch = Request.Headers["X-Branch-Id"].FirstOrDefault();
            if (!string.Equals(headerBranch, "ALL", StringComparison.OrdinalIgnoreCase))
                query.BranchId = headerBranch;
        }
        if (string.IsNullOrWhiteSpace(query.FinancialYearId))
            query.FinancialYearId = Request.Headers["X-Financial-Year-Id"].FirstOrDefault();

        var result = await _billService.GetEligibleRoEntriesAsync(query, ct);
        return Ok(result);
    }

    /// <summary>Returns full Supplier Bill details including line items, discounts, tax breakdown, and reconciliation.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(SupplierBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupplierBillDetailDto>> GetById(
        string id,
        [FromQuery] string? companyId,
        [FromQuery] string? mediaType,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _billService.GetByIdAsync(id, effectiveCompanyId, mediaType, ct);
        return Ok(result);
    }

    /// <summary>Creates a new Supplier Bill (Draft or Recorded) with server-side discounts, GST, and reconciliation checks.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(SupplierBillDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SupplierBillDetailDto>> Create(
        [FromBody] SaveSupplierBillRequestDto request,
        CancellationToken ct)
    {
        ApplySaveDefaults(request);
        var created = await _billService.CreateBillAsync(request, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Updates a Draft Supplier Bill (Recorded and Cancelled bills are locked).</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(SupplierBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SupplierBillDetailDto>> Update(
        string id,
        [FromBody] SaveSupplierBillRequestDto request,
        CancellationToken ct)
    {
        ApplySaveDefaults(request);
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _billService.UpdateBillAsync(id, request, ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Validates and records a Draft Supplier Bill, linking RO entries and reserving a permanent internal reference.</summary>
    [HttpPut("{id}/record")]
    [ProducesResponseType(typeof(SupplierBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SupplierBillDetailDto>> Record(
        string id,
        [FromBody] SaveSupplierBillRequestDto request,
        CancellationToken ct)
    {
        ApplySaveDefaults(request);
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var recorded = await _billService.RecordBillAsync(id, request, ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{recorded.RowVersion}\"";
        return Ok(recorded);
    }

    /// <summary>Cancels a Recorded Supplier Bill (blocked if payment allocations exist) and unlinks RO entries.</summary>
    [HttpPost("{id}/cancel")]
    [ProducesResponseType(typeof(SupplierBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SupplierBillDetailDto>> Cancel(
        string id,
        [FromBody] CancelSupplierBillRequestDto request,
        CancellationToken ct)
    {
        var result = await _billService.CancelBillAsync(id, request, ct);
        return Ok(result);
    }

    /// <summary>Permanently deletes a Draft Supplier Bill.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteDraft(string id, CancellationToken ct)
    {
        await _billService.DeleteDraftAsync(id, ct);
        return NoContent();
    }

    private void ApplyListDefaults(SupplierBillFilterQuery query)
    {
        if (string.IsNullOrWhiteSpace(query.CompanyId))
            query.CompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(query.BranchId))
        {
            var headerBranch = Request.Headers["X-Branch-Id"].FirstOrDefault();
            if (!string.Equals(headerBranch, "ALL", StringComparison.OrdinalIgnoreCase))
                query.BranchId = headerBranch;
        }
        if (string.IsNullOrWhiteSpace(query.FinancialYearId))
            query.FinancialYearId = Request.Headers["X-Financial-Year-Id"].FirstOrDefault();
    }

    private void ApplySaveDefaults(SaveSupplierBillRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            request.CompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(request.BranchId))
            request.BranchId = Request.Headers["X-Branch-Id"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(request.FinancialYearId))
            request.FinancialYearId = Request.Headers["X-Financial-Year-Id"].FirstOrDefault();
    }

    private string GetCurrentUsername() =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("unique_name")
        ?? User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "admin";
}
