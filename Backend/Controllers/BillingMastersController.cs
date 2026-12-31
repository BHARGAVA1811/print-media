using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.Masters;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
[Produces("application/json")]
public sealed class BillingMastersController : ControllerBase
{
    private readonly IBillingMasterService _masterService;

    public BillingMastersController(IBillingMasterService masterService)
    {
        _masterService = masterService;
    }

    // --- Shared Reference Lookups ---

    [HttpGet("masters/clients")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetClients(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? status,
        CancellationToken ct = default)
        => Ok(await _masterService.GetClientsAsync(ResolveCompanyId(companyId), branchId, status, ct));

    [HttpGet("masters/publishers")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetPublishers(
        [FromQuery] string? companyId,
        [FromQuery] string? mediaType,
        [FromQuery] bool includeInactive = true,
        CancellationToken ct = default)
        => Ok(await _masterService.GetPublishersAsync(ResolveCompanyId(companyId), mediaType, includeInactive, ct));

    [HttpGet("masters/suppliers")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetSuppliers(
        [FromQuery] string? companyId,
        [FromQuery] bool includeInactive = true,
        CancellationToken ct = default)
        => Ok(await _masterService.GetSupplierAccountsAsync(ResolveCompanyId(companyId), includeInactive, ct));

    [HttpGet("masters/executives")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetExecutives(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] bool includeInactive = true,
        CancellationToken ct = default)
    {
        var effectiveBranchId = !string.IsNullOrWhiteSpace(branchId) ? branchId : Request.Headers["X-Branch-Id"].FirstOrDefault();
        return Ok(await _masterService.GetExecutivesAsync(ResolveCompanyId(companyId), effectiveBranchId, includeInactive, ct));
    }

    // --- Publication / Channel Master ---

    [HttpGet("masters/publications")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetPublications(
        [FromQuery] string? companyId,
        [FromQuery] string? supplierId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken ct = default)
        => Ok(await _masterService.GetPublicationsAsync(ResolveCompanyId(companyId), supplierId, mediaType, status, search, ct));

    [HttpGet("masters/channels")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetChannels(
        [FromQuery] string? companyId,
        [FromQuery] string? supplierId,
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken ct = default)
        => Ok(await _masterService.GetPublicationsAsync(ResolveCompanyId(companyId), supplierId, "Electronic Media", status, search, ct));

    [HttpGet("masters/publications/next-code")]
    [ProducesResponseType(typeof(NextMasterCodeResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextMasterCodeResponseDto>> GetNextPublicationCode(
        [FromQuery] string? companyId,
        [FromQuery] string? mediaType = "Print Media",
        CancellationToken ct = default)
        => Ok(new NextMasterCodeResponseDto { Code = await _masterService.GetNextPublicationCodeAsync(ResolveCompanyId(companyId), mediaType, ct) });

    [HttpGet("masters/publications/export")]
    [Produces("text/csv")]
    public async Task<IActionResult> ExportPublicationsCsv(
        [FromQuery] string? companyId,
        [FromQuery] string? supplierId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken ct = default)
    {
        var bytes = await _masterService.ExportPublicationsCsvAsync(ResolveCompanyId(companyId), supplierId, mediaType, status, search, ct);
        return File(bytes, "text/csv; charset=utf-8", "publications-channels.csv");
    }

    [HttpGet("masters/publications/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> GetPublicationById(
        string id, [FromQuery] string? companyId, CancellationToken ct = default)
        => Ok(await _masterService.GetPublicationByIdAsync(id, ResolveCompanyId(companyId), ct));

    [HttpPost("masters/publications")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<BillingMasterOptionDto>> CreatePublication(
        [FromBody] SavePublicationRequestDto request, CancellationToken ct = default)
    {
        request.CompanyId = ResolveCompanyId(request.CompanyId);
        var created = await _masterService.CreatePublicationAsync(request, ct);
        return CreatedAtAction(nameof(GetPublicationById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    [HttpPut("masters/publications/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> UpdatePublication(
        string id, [FromBody] SavePublicationRequestDto request, CancellationToken ct = default)
        => Ok(await _masterService.UpdatePublicationAsync(id, request, ct));

    [HttpPatch("masters/publications/{id}/status")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> TogglePublicationStatus(
        string id, [FromBody] ToggleMasterStatusRequestDto? request = null, CancellationToken ct = default)
        => Ok(await _masterService.TogglePublicationStatusAsync(id, request?.Status, ct));

    [HttpDelete("masters/publications/{id}")]
    [ProducesResponseType(typeof(MasterDeleteResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MasterDeleteResponseDto>> DeletePublication(string id, CancellationToken ct = default)
    {
        await _masterService.DeletePublicationAsync(id, ct);
        return Ok(new MasterDeleteResponseDto());
    }

    // --- Positions / Spots Master ---

    [HttpGet("masters/positions")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetPositions(
        [FromQuery] string? companyId,
        [FromQuery] string? publicationId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        [FromQuery] string? supplierId,
        [FromQuery] string? search,
        CancellationToken ct = default)
        => Ok(await _masterService.GetPositionsAsync(ResolveCompanyId(companyId), publicationId, mediaType, status, supplierId, search, ct));

    [HttpGet("masters/positions/next-code")]
    [ProducesResponseType(typeof(NextMasterCodeResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextMasterCodeResponseDto>> GetNextPositionCode(
        [FromQuery] string? companyId,
        [FromQuery] string? mediaType = "Print Media",
        CancellationToken ct = default)
        => Ok(new NextMasterCodeResponseDto { Code = await _masterService.GetNextPositionCodeAsync(ResolveCompanyId(companyId), mediaType, ct) });

    [HttpGet("masters/positions/export")]
    [Produces("text/csv")]
    public async Task<IActionResult> ExportPositionsCsv(
        [FromQuery] string? companyId,
        [FromQuery] string? publicationId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        [FromQuery] string? supplierId,
        [FromQuery] string? search,
        CancellationToken ct = default)
    {
        var bytes = await _masterService.ExportPositionsCsvAsync(ResolveCompanyId(companyId), publicationId, mediaType, status, supplierId, search, ct);
        return File(bytes, "text/csv; charset=utf-8", "positions-spots.csv");
    }

    [HttpGet("masters/positions/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> GetPositionById(
        string id, [FromQuery] string? companyId, CancellationToken ct = default)
        => Ok(await _masterService.GetPositionByIdAsync(id, ResolveCompanyId(companyId), ct));

    [HttpPost("masters/positions")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<BillingMasterOptionDto>> CreatePosition(
        [FromBody] SavePositionRequestDto request, CancellationToken ct = default)
    {
        request.CompanyId = ResolveCompanyId(request.CompanyId);
        var created = await _masterService.CreatePositionAsync(request, ct);
        return CreatedAtAction(nameof(GetPositionById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    [HttpPut("masters/positions/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> UpdatePosition(
        string id, [FromBody] SavePositionRequestDto request, CancellationToken ct = default)
        => Ok(await _masterService.UpdatePositionAsync(id, request, ct));

    [HttpPatch("masters/positions/{id}/status")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> TogglePositionStatus(
        string id, [FromBody] ToggleMasterStatusRequestDto? request = null, CancellationToken ct = default)
        => Ok(await _masterService.TogglePositionStatusAsync(id, request?.Status, ct));

    [HttpDelete("masters/positions/{id}")]
    [ProducesResponseType(typeof(MasterDeleteResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MasterDeleteResponseDto>> DeletePosition(string id, CancellationToken ct = default)
    {
        await _masterService.DeletePositionAsync(id, ct);
        return Ok(new MasterDeleteResponseDto());
    }

    // --- Editions / Programmes Master ---

    [HttpGet("masters/editions")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetEditions(
        [FromQuery] string? companyId,
        [FromQuery] string? publicationId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        [FromQuery] string? supplierId,
        [FromQuery] string? search,
        CancellationToken ct = default)
        => Ok(await _masterService.GetEditionsAsync(ResolveCompanyId(companyId), publicationId, mediaType, status, supplierId, search, ct));

    [HttpGet("masters/editions/next-code")]
    [ProducesResponseType(typeof(NextMasterCodeResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextMasterCodeResponseDto>> GetNextEditionCode(
        [FromQuery] string? companyId,
        [FromQuery] string? mediaType = "Print Media",
        CancellationToken ct = default)
        => Ok(new NextMasterCodeResponseDto { Code = await _masterService.GetNextEditionCodeAsync(ResolveCompanyId(companyId), mediaType, ct) });

    [HttpGet("masters/editions/export")]
    [Produces("text/csv")]
    public async Task<IActionResult> ExportEditionsCsv(
        [FromQuery] string? companyId,
        [FromQuery] string? publicationId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        [FromQuery] string? supplierId,
        [FromQuery] string? search,
        CancellationToken ct = default)
    {
        var bytes = await _masterService.ExportEditionsCsvAsync(ResolveCompanyId(companyId), publicationId, mediaType, status, supplierId, search, ct);
        return File(bytes, "text/csv; charset=utf-8", "editions-programmes.csv");
    }

    [HttpGet("masters/editions/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> GetEditionById(
        string id, [FromQuery] string? companyId, CancellationToken ct = default)
        => Ok(await _masterService.GetEditionByIdAsync(id, ResolveCompanyId(companyId), ct));

    [HttpPost("masters/editions")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<BillingMasterOptionDto>> CreateEdition(
        [FromBody] SaveEditionRequestDto request, CancellationToken ct = default)
    {
        request.CompanyId = ResolveCompanyId(request.CompanyId);
        var created = await _masterService.CreateEditionAsync(request, ct);
        return CreatedAtAction(nameof(GetEditionById), new { id = created.Id, companyId = created.CompanyId }, created);
    }

    [HttpPut("masters/editions/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> UpdateEdition(
        string id, [FromBody] SaveEditionRequestDto request, CancellationToken ct = default)
        => Ok(await _masterService.UpdateEditionAsync(id, request, ct));

    [HttpPatch("masters/editions/{id}/status")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> ToggleEditionStatus(
        string id, [FromBody] ToggleMasterStatusRequestDto? request = null, CancellationToken ct = default)
        => Ok(await _masterService.ToggleEditionStatusAsync(id, request?.Status, ct));

    [HttpDelete("masters/editions/{id}")]
    [ProducesResponseType(typeof(MasterDeleteResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MasterDeleteResponseDto>> DeleteEdition(string id, CancellationToken ct = default)
    {
        await _masterService.DeleteEditionAsync(id, ct);
        return Ok(new MasterDeleteResponseDto());
    }

    // --- Languages Master ---

    [HttpGet("masters/languages")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetLanguages(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken ct = default)
        => Ok(await _masterService.GetLanguagesAsync(status, search, ct));

    [HttpGet("masters/languages/next-code")]
    [ProducesResponseType(typeof(NextMasterCodeResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextMasterCodeResponseDto>> GetNextLanguageCode(CancellationToken ct = default)
        => Ok(new NextMasterCodeResponseDto { Code = await _masterService.GetNextLanguageCodeAsync(ct) });

    [HttpGet("masters/languages/export")]
    [Produces("text/csv")]
    public async Task<IActionResult> ExportLanguagesCsv(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken ct = default)
    {
        var bytes = await _masterService.ExportLanguagesCsvAsync(status, search, ct);
        return File(bytes, "text/csv; charset=utf-8", "languages.csv");
    }

    [HttpGet("masters/languages/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> GetLanguageById(string id, CancellationToken ct = default)
        => Ok(await _masterService.GetLanguageByIdAsync(id, ct));

    [HttpPost("masters/languages")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<BillingMasterOptionDto>> CreateLanguage(
        [FromBody] SaveLanguageRequestDto request, CancellationToken ct = default)
    {
        var created = await _masterService.CreateLanguageAsync(request, ct);
        return CreatedAtAction(nameof(GetLanguageById), new { id = created.Id }, created);
    }

    [HttpPut("masters/languages/{id}")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> UpdateLanguage(
        string id, [FromBody] SaveLanguageRequestDto request, CancellationToken ct = default)
        => Ok(await _masterService.UpdateLanguageAsync(id, request, ct));

    [HttpPatch("masters/languages/{id}/status")]
    [ProducesResponseType(typeof(BillingMasterOptionDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BillingMasterOptionDto>> ToggleLanguageStatus(
        string id, [FromBody] ToggleMasterStatusRequestDto? request = null, CancellationToken ct = default)
        => Ok(await _masterService.ToggleLanguageStatusAsync(id, request?.Status, ct));

    [HttpDelete("masters/languages/{id}")]
    [ProducesResponseType(typeof(MasterDeleteResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MasterDeleteResponseDto>> DeleteLanguage(string id, CancellationToken ct = default)
    {
        await _masterService.DeleteLanguageAsync(id, ct);
        return Ok(new MasterDeleteResponseDto());
    }

    private string? ResolveCompanyId(string? companyId) =>
        !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault();
}
