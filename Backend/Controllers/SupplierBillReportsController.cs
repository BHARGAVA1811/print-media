using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.SupplierBills;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/publisher-bills/reports")]
[Produces("application/json")]
public sealed class SupplierBillReportsController : ControllerBase
{
    private readonly ISupplierBillReportService _reportService;

    public SupplierBillReportsController(ISupplierBillReportService reportService)
    {
        _reportService = reportService;
    }

    /// <summary>Print — Publisher Bills Pending: Published Print RO entries without a Recorded Publisher Bill.</summary>
    [HttpGet("pending-print")]
    [ProducesResponseType(typeof(PublisherBillsPendingResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PublisherBillsPendingResponseDto>> GetPublisherBillsPending(
        [FromQuery] PublisherBillsPendingQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        return Ok(await _reportService.GetPublisherBillsPendingAsync(query, ct));
    }

    /// <summary>Exports filtered Print Publisher Bills Pending report as UTF-8 CSV.</summary>
    [HttpGet("pending-print/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPublisherBillsPendingCsv(
        [FromQuery] PublisherBillsPendingQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        var bytes = await _reportService.ExportPublisherBillsPendingCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", "publisher-bills-pending.csv");
    }

    /// <summary>Electronic — Channel Bill Pending (As On Date snapshot): Telecast RO entries awaiting Channel Bill recording.</summary>
    [HttpGet("pending-electronic")]
    [ProducesResponseType(typeof(ChannelBillsPendingResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ChannelBillsPendingResponseDto>> GetChannelBillsPending(
        [FromQuery] ChannelBillsPendingQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        return Ok(await _reportService.GetChannelBillsPendingAsync(query, ct));
    }

    /// <summary>Exports filtered Electronic Channel Bills Pending snapshot as UTF-8 CSV.</summary>
    [HttpGet("pending-electronic/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportChannelBillsPendingCsv(
        [FromQuery] ChannelBillsPendingQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        var bytes = await _reportService.ExportChannelBillsPendingCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", "channel-bills-pending.csv");
    }

    /// <summary>Print — Publisher Bills Register filtered by State, Branch, Publisher, Client, and Bill Date.</summary>
    [HttpGet("register-print")]
    [ProducesResponseType(typeof(SupplierBillRegisterResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SupplierBillRegisterResponseDto>> GetPublisherBillsRegister(
        [FromQuery] SupplierBillRegisterQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        return Ok(await _reportService.GetRegisterAsync("Print", query, ct));
    }

    /// <summary>Exports filtered Print Publisher Bills Register as UTF-8 CSV.</summary>
    [HttpGet("register-print/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPublisherBillsRegisterCsv(
        [FromQuery] SupplierBillRegisterQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        var bytes = await _reportService.ExportRegisterCsvAsync("Print", query, ct);
        return File(bytes, "text/csv; charset=utf-8", "publisher-bills-register.csv");
    }

    /// <summary>Electronic — Channel Bill Register filtered by State, Branch, Media Company, Channel, Client, and Bill Date.</summary>
    [HttpGet("register-electronic")]
    [ProducesResponseType(typeof(SupplierBillRegisterResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SupplierBillRegisterResponseDto>> GetChannelBillsRegister(
        [FromQuery] SupplierBillRegisterQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        query.LifecycleStatus = string.IsNullOrWhiteSpace(query.LifecycleStatus) ? "all" : query.LifecycleStatus;
        return Ok(await _reportService.GetRegisterAsync("Electronic", query, ct));
    }

    /// <summary>Exports filtered Electronic Channel Bills Register as UTF-8 CSV.</summary>
    [HttpGet("register-electronic/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportChannelBillsRegisterCsv(
        [FromQuery] SupplierBillRegisterQuery query,
        CancellationToken ct)
    {
        query.CompanyId = ResolveCompanyId(query.CompanyId);
        query.BranchId = ResolveBranchId(query.BranchId);
        query.FinancialYearId = ResolveFyId(query.FinancialYearId);
        query.LifecycleStatus = string.IsNullOrWhiteSpace(query.LifecycleStatus) ? "all" : query.LifecycleStatus;
        var bytes = await _reportService.ExportRegisterCsvAsync("Electronic", query, ct);
        return File(bytes, "text/csv; charset=utf-8", "channel-bills-register.csv");
    }

    private string? ResolveCompanyId(string? value) =>
        !string.IsNullOrWhiteSpace(value) ? value : Request.Headers["X-Company-Id"].FirstOrDefault();

    private string? ResolveBranchId(string? value)
    {
        if (!string.IsNullOrWhiteSpace(value)) return value;
        var headerBranch = Request.Headers["X-Branch-Id"].FirstOrDefault();
        return string.Equals(headerBranch, "ALL", StringComparison.OrdinalIgnoreCase) ? null : headerBranch;
    }

    private string? ResolveFyId(string? value) =>
        !string.IsNullOrWhiteSpace(value) ? value : Request.Headers["X-Financial-Year-Id"].FirstOrDefault();
}
