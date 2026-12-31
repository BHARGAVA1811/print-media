using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.ClientBills;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/client-bills")]
[Produces("application/json")]
public sealed class ClientBillsController : ControllerBase
{
    private readonly IClientBillService _billService;

    public ClientBillsController(IClientBillService billService)
    {
        _billService = billService;
    }

    /// <summary>Lists Client Bills with filtering, sorting, pagination, and 4 KPI summary cards (active Issued scope).</summary>
    [HttpGet]
    [ProducesResponseType(typeof(ClientBillListResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClientBillListResponseDto>> List(
        [FromQuery] ClientBillFilterQuery query,
        CancellationToken ct)
    {
        var result = await _billService.GetBillsAsync(ApplyListDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Client Bills as a UTF-8 CSV file.</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportCsv(
        [FromQuery] ClientBillFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _billService.ExportCsvAsync(ApplyListDefaults(query), ct);
        var fileName = string.Equals(query.MediaType, "Electronic", StringComparison.OrdinalIgnoreCase)
            ? "electronic-client-bills.csv"
            : "print-client-bills.csv";
        return File(bytes, "text/csv; charset=utf-8", fileName);
    }

    /// <summary>Previews the next monotonic sequential Client Bill number (or Draft reference) without reserving it.</summary>
    [HttpGet("next-number")]
    [ProducesResponseType(typeof(NextBillNumberResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextBillNumberResponseDto>> GetNextNumber(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? financialYearId,
        [FromQuery] string mediaType = "Print",
        [FromQuery] bool isDraft = false,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault() ?? string.Empty;
        var effectiveBranchId = !string.IsNullOrWhiteSpace(branchId) ? branchId : Request.Headers["X-Branch-Id"].FirstOrDefault() ?? string.Empty;
        var effectiveFyId = !string.IsNullOrWhiteSpace(financialYearId) ? financialYearId : Request.Headers["X-Financial-Year-Id"].FirstOrDefault() ?? string.Empty;

        var result = await _billService.PreviewNextBillNumberAsync(effectiveCompanyId, effectiveBranchId, effectiveFyId, mediaType, isDraft, ct);
        return Ok(result);
    }

    /// <summary>Returns billing snapshot details (name, city, state, GSTIN, place of supply) for a client.</summary>
    [HttpGet("client-profile/{clientId}")]
    [ProducesResponseType(typeof(ClientBillProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClientBillProfileDto>> GetClientProfile(
        string clientId,
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _billService.GetClientProfileAsync(clientId, effectiveCompanyId, ct);
        return result is null ? NotFound() : Ok(result);
    }

    /// <summary>Computes previous unpaid balance across active Issued invoices for a client.</summary>
    [HttpGet("previous-due")]
    [ProducesResponseType(typeof(ClientPreviousDueDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClientPreviousDueDto>> GetPreviousDue(
        [FromQuery] string clientId,
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? excludeBillId,
        [FromQuery] string? asOnDate,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault() ?? string.Empty;
        var effectiveBranchId = !string.IsNullOrWhiteSpace(branchId) ? branchId : Request.Headers["X-Branch-Id"].FirstOrDefault();
        var result = await _billService.GetClientPreviousDueAsync(clientId, effectiveCompanyId, effectiveBranchId, excludeBillId, asOnDate, ct);
        return Ok(result);
    }

    /// <summary>Returns executed (Published / Telecast) and unbilled RO entries eligible for Client Bill creation.</summary>
    [HttpGet("eligible-ro-entries")]
    [ProducesResponseType(typeof(IReadOnlyList<EligibleRoEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EligibleRoEntryDto>>> GetEligibleRoEntries(
        [FromQuery] EligibleRoEntryFilterQuery query,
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

    /// <summary>Returns full Client Bill details including entries, tax breakdown, and payment summary.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ClientBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClientBillDetailDto>> GetById(
        string id,
        [FromQuery] string? companyId,
        CancellationToken ct)
    {
        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId) ? companyId : Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _billService.GetByIdAsync(id, effectiveCompanyId, ct);
        return Ok(result);
    }

    /// <summary>Creates a new Client Bill (Draft or Issued) with server-side GST/discount calculations.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(ClientBillDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientBillDetailDto>> Create(
        [FromBody] SaveClientBillRequestDto request,
        CancellationToken ct)
    {
        var created = await _billService.CreateBillAsync(ApplySaveDefaults(request), GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    /// <summary>Updates a Draft Client Bill (Issued and Cancelled bills are locked).</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(ClientBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientBillDetailDto>> Update(
        string id,
        [FromBody] SaveClientBillRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _billService.UpdateBillAsync(id, ApplySaveDefaults(request), ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Validates and issues an existing Draft Client Bill, linking RO entries and assigning a permanent invoice number.</summary>
    [HttpPut("{id}/issue")]
    [ProducesResponseType(typeof(ClientBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientBillDetailDto>> Issue(
        string id,
        [FromBody] SaveClientBillRequestDto request,
        CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var issued = await _billService.IssueBillAsync(id, ApplySaveDefaults(request), ifMatch, GetCurrentUsername(), ct);
        Response.Headers.ETag = $"\"{issued.RowVersion}\"";
        return Ok(issued);
    }

    /// <summary>Cancels an Issued Client Bill (blocked if receipt allocations exist) and unlinks RO entries for rebilling.</summary>
    [HttpPost("{id}/cancel")]
    [ProducesResponseType(typeof(ClientBillDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientBillDetailDto>> Cancel(
        string id,
        [FromBody] CancelClientBillRequestDto request,
        CancellationToken ct)
    {
        var result = await _billService.CancelBillAsync(id, request, ct);
        return Ok(result);
    }

    /// <summary>Permanently deletes a Draft Client Bill.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteDraft(string id, CancellationToken ct)
    {
        await _billService.DeleteDraftAsync(id, ct);
        return NoContent();
    }

    private ClientBillFilterQuery ApplyListDefaults(ClientBillFilterQuery query)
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
        return query;
    }

    private SaveClientBillRequestDto ApplySaveDefaults(SaveClientBillRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            request.CompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(request.BranchId))
            request.BranchId = Request.Headers["X-Branch-Id"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(request.FinancialYearId))
            request.FinancialYearId = Request.Headers["X-Financial-Year-Id"].FirstOrDefault();
        return request;
    }

    private string GetCurrentUsername() =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("unique_name")
        ?? User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "admin";
}
