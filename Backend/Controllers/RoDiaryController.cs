using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.ReleaseOrders;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/release-orders/diary")]
[Produces("application/json")]
public sealed class RoDiaryController : ControllerBase
{
    private readonly IRoDiaryService _diaryService;

    public RoDiaryController(IRoDiaryService diaryService)
    {
        _diaryService = diaryService;
    }

    /// <summary>Lists Print Media Diary execution entries with filters, 5 KPI summary counts, and pagination.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(DiaryListResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<DiaryListResponseDto>> ListEntries(
        [FromQuery] DiaryFilterQuery query,
        CancellationToken ct)
    {
        var result = await _diaryService.GetDiaryEntriesAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Updates execution status (Published, Cancelled, or RemarksOnly) for one or more entries on a Release Order.</summary>
    [HttpPost("execution")]
    [ProducesResponseType(typeof(UpdateDiaryExecutionResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UpdateDiaryExecutionResponseDto>> UpdateExecution(
        [FromBody] UpdateDiaryExecutionRequestDto request,
        CancellationToken ct)
    {
        var result = await _diaryService.UpdateEntryExecutionAsync(request, ct);
        return Ok(result);
    }

    /// <summary>Bulk marks selected Pending diary entries across one or more Release Orders as Published.</summary>
    [HttpPost("bulk-publish")]
    [ProducesResponseType(typeof(BulkMarkPublishedResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<BulkMarkPublishedResponseDto>> BulkMarkPublished(
        [FromBody] BulkMarkPublishedRequestDto request,
        CancellationToken ct)
    {
        var result = await _diaryService.BulkMarkPublishedAsync(request, ct);
        return Ok(result);
    }

    /// <summary>Prepares read-only Client Bill handoff batches grouped by Client and Branch.</summary>
    [HttpPost("handoff/client-bill")]
    [ProducesResponseType(typeof(ClientBillHandoffResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClientBillHandoffResponseDto>> PrepareClientBillHandoff(
        [FromBody] DiaryHandoffRequestDto request,
        CancellationToken ct)
    {
        var result = await _diaryService.PrepareBillToClientHandoffAsync(ApplyHandoffHeaderDefaults(request), ct);
        return Ok(result);
    }

    /// <summary>Prepares read-only Publisher Bill handoff batches grouped by Supplier/Publisher and Branch.</summary>
    [HttpPost("handoff/publisher-bill")]
    [ProducesResponseType(typeof(SupplierBillHandoffResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SupplierBillHandoffResponseDto>> PreparePublisherBillHandoff(
        [FromBody] DiaryHandoffRequestDto request,
        CancellationToken ct)
    {
        var result = await _diaryService.PrepareSupplierBillHandoffAsync(ApplyHandoffHeaderDefaults(request), ct);
        return Ok(result);
    }

    private DiaryFilterQuery ApplyHeaderDefaults(DiaryFilterQuery query)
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

    private DiaryHandoffRequestDto ApplyHandoffHeaderDefaults(DiaryHandoffRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            request.CompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();

        if (string.IsNullOrWhiteSpace(request.BranchId))
        {
            var headerBranch = Request.Headers["X-Branch-Id"].FirstOrDefault();
            if (!string.Equals(headerBranch, "ALL", StringComparison.OrdinalIgnoreCase))
                request.BranchId = headerBranch;
        }

        if (string.IsNullOrWhiteSpace(request.FinancialYearId))
            request.FinancialYearId = Request.Headers["X-Financial-Year-Id"].FirstOrDefault();

        return request;
    }
}
