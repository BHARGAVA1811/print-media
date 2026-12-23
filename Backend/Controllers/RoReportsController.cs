using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.ReleaseOrders;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/release-orders/reports")]
[Produces("application/json")]
public sealed class RoReportsController : ControllerBase
{
    private readonly IRoReportService _reportService;

    public RoReportsController(IRoReportService reportService)
    {
        _reportService = reportService;
    }

    /// <summary>Generates the Print Media RO Diary Report grouped chronologically by Publish Date with summary totals.</summary>
    [HttpGet("print-diary")]
    [ProducesResponseType(typeof(PrintDiaryReportResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PrintDiaryReportResponseDto>> GetPrintDiaryReport(
        [FromQuery] PrintDiaryReportFilterQuery query,
        CancellationToken ct)
    {
        var result = await _reportService.GeneratePrintDiaryReportAsync(ApplyHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports the Print Media RO Diary Report as a UTF-8 CSV file.</summary>
    [HttpGet("print-diary/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPrintDiaryCsv(
        [FromQuery] PrintDiaryReportFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _reportService.ExportPrintDiaryReportCsvAsync(ApplyHeaderDefaults(query), ct);
        return File(bytes, "text/csv; charset=utf-8", "print-ro-diary-report.csv");
    }

    /// <summary>Generates the Electronic Media RO Diary Report grouped chronologically by Telecast Date with summary totals.</summary>
    [HttpGet("electronic-diary")]
    [ProducesResponseType(typeof(ElectronicDiaryReportResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<ElectronicDiaryReportResponseDto>> GetElectronicDiaryReport(
        [FromQuery] ElectronicDiaryReportFilterQuery query,
        CancellationToken ct)
    {
        var result = await _reportService.GenerateElectronicDiaryReportAsync(ApplyElectronicHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports the Electronic Media RO Diary Report as a UTF-8 CSV file.</summary>
    [HttpGet("electronic-diary/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportElectronicDiaryCsv(
        [FromQuery] ElectronicDiaryReportFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _reportService.ExportElectronicDiaryReportCsvAsync(ApplyElectronicHeaderDefaults(query), ct);
        return File(bytes, "text/csv; charset=utf-8", "electronic-ro-diary-report.csv");
    }

    /// <summary>Generates the header-level Electronic Media RO Register with expandable spot entries and non-double-counted totals.</summary>
    [HttpGet("electronic-register")]
    [ProducesResponseType(typeof(ElectronicRoRegisterResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<ElectronicRoRegisterResponseDto>> GetElectronicRoRegister(
        [FromQuery] ElectronicRoRegisterFilterQuery query,
        CancellationToken ct)
    {
        var result = await _reportService.GenerateElectronicRoRegisterAsync(ApplyRegisterHeaderDefaults(query), ct);
        return Ok(result);
    }

    /// <summary>Exports the Electronic Media RO Register as a UTF-8 CSV file.</summary>
    [HttpGet("electronic-register/export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportElectronicRoRegisterCsv(
        [FromQuery] ElectronicRoRegisterFilterQuery query,
        CancellationToken ct)
    {
        var bytes = await _reportService.ExportElectronicRoRegisterCsvAsync(ApplyRegisterHeaderDefaults(query), ct);
        return File(bytes, "text/csv; charset=utf-8", "electronic-ro-register.csv");
    }

    private PrintDiaryReportFilterQuery ApplyHeaderDefaults(PrintDiaryReportFilterQuery query)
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

    private ElectronicDiaryReportFilterQuery ApplyElectronicHeaderDefaults(ElectronicDiaryReportFilterQuery query)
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

    private ElectronicRoRegisterFilterQuery ApplyRegisterHeaderDefaults(ElectronicRoRegisterFilterQuery query)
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
}
