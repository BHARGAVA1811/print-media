using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.ClientBills;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/client-bills/reports")]
[Produces("application/json")]
public sealed class ClientBillReportsController : ControllerBase
{
    private readonly IClientBillReportService _reportService;

    public ClientBillReportsController(IClientBillReportService reportService)
    {
        _reportService = reportService;
    }

    /// <summary>Print Bills For Client — returns matching Print &amp; Electronic Client Bills (full invoice details for batch print/PDF).</summary>
    [HttpGet("bills-for-client")]
    [ProducesResponseType(typeof(BillsForClientReportResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillsForClientReportResponseDto>> GetBillsForClient(
        [FromQuery] BillsForClientReportQuery query,
        CancellationToken ct)
    {
        ApplyScopeDefaults(query);
        var result = await _reportService.GetBillsForClientReportAsync(query, ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Print Bills For Client report as a UTF-8 CSV file.</summary>
    [HttpGet("bills-for-client/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportBillsForClientCsv(
        [FromQuery] BillsForClientReportQuery query,
        CancellationToken ct)
    {
        ApplyScopeDefaults(query);
        var bytes = await _reportService.ExportBillsForClientCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", "print-bills-for-client.csv");
    }

    /// <summary>Print Client Bill Register (Pending Billing) — returns unbilled Published Print RO entries awaiting invoicing.</summary>
    [HttpGet("pending-print")]
    [ProducesResponseType(typeof(PendingPrintBillsReportResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PendingPrintBillsReportResponseDto>> GetPendingPrintBills(
        [FromQuery] PendingPrintBillsReportQuery query,
        CancellationToken ct)
    {
        ApplyPendingScopeDefaults(query);
        var result = await _reportService.GetPendingPrintBillsReportAsync(query, ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Print Client Bills Pending register as a UTF-8 CSV file.</summary>
    [HttpGet("pending-print/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPendingPrintBillsCsv(
        [FromQuery] PendingPrintBillsReportQuery query,
        CancellationToken ct)
    {
        ApplyPendingScopeDefaults(query);
        var bytes = await _reportService.ExportPendingPrintBillsCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", "print-client-bills-pending.csv");
    }

    /// <summary>Electronic — Client Bills Pending (As On Date snapshot) — returns unbilled Telecast RO entries up to As On Date.</summary>
    [HttpGet("pending-electronic")]
    [ProducesResponseType(typeof(PendingElectronicBillsReportResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PendingElectronicBillsReportResponseDto>> GetPendingElectronicBills(
        [FromQuery] PendingElectronicBillsReportQuery query,
        CancellationToken ct)
    {
        ApplyElectronicPendingScopeDefaults(query);
        var result = await _reportService.GetPendingElectronicBillsReportAsync(query, ct);
        return Ok(result);
    }

    /// <summary>Exports filtered Electronic Client Bills Pending snapshot as a UTF-8 CSV file.</summary>
    [HttpGet("pending-electronic/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPendingElectronicBillsCsv(
        [FromQuery] PendingElectronicBillsReportQuery query,
        CancellationToken ct)
    {
        ApplyElectronicPendingScopeDefaults(query);
        var bytes = await _reportService.ExportPendingElectronicBillsCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", "electronic-client-bills-pending.csv");
    }

    private void ApplyScopeDefaults(BillsForClientReportQuery query)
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

    private void ApplyPendingScopeDefaults(PendingPrintBillsReportQuery query)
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

    private void ApplyElectronicPendingScopeDefaults(PendingElectronicBillsReportQuery query)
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
}
