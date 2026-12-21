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

    /// <summary>Returns branches belonging to the specified company.</summary>
    [HttpGet("companies/{companyId}/branches")]
    [ProducesResponseType(typeof(IReadOnlyList<BranchMasterDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BranchMasterDto>>> GetBranches(
        string companyId,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var result = await _masterService.GetBranchesAsync(companyId, includeInactive, ct);
        return Ok(result);
    }

    /// <summary>Returns client accounts for filter dropdowns and billing forms.</summary>
    [HttpGet("masters/clients")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetClients(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = ResolveCompanyId(companyId);
        var result = await _masterService.GetClientsAsync(effectiveCompanyId, branchId, status, ct);
        return Ok(result);
    }

    /// <summary>Returns publisher accounts (defaults to Print Media when mediaType is specified).</summary>
    [HttpGet("masters/publishers")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetPublishers(
        [FromQuery] string? companyId,
        [FromQuery] string? mediaType,
        [FromQuery] bool includeInactive = true,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = ResolveCompanyId(companyId);
        var result = await _masterService.GetPublishersAsync(effectiveCompanyId, mediaType, includeInactive, ct);
        return Ok(result);
    }

    /// <summary>Returns publications or channels, optionally filtered by supplierId and mediaType.</summary>
    [HttpGet("masters/publications")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetPublications(
        [FromQuery] string? companyId,
        [FromQuery] string? supplierId,
        [FromQuery] string? mediaType,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = ResolveCompanyId(companyId);
        var result = await _masterService.GetPublicationsAsync(effectiveCompanyId, supplierId, mediaType, ct);
        return Ok(result);
    }

    /// <summary>Returns Electronic Media channels (alias of publications scoped to Electronic Media).</summary>
    [HttpGet("masters/channels")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetChannels(
        [FromQuery] string? companyId,
        [FromQuery] string? supplierId,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = ResolveCompanyId(companyId);
        var result = await _masterService.GetPublicationsAsync(effectiveCompanyId, supplierId, "Electronic Media", ct);
        return Ok(result);
    }

    /// <summary>Returns editions for a publication (Print Media Order Form dropdown).</summary>
    [HttpGet("masters/editions")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetEditions(
        [FromQuery] string? companyId,
        [FromQuery] string? publicationId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var result = await _masterService.GetEditionsAsync(ResolveCompanyId(companyId), publicationId, mediaType, status, ct);
        return Ok(result);
    }

    /// <summary>Returns ad positions for a publication (Print Media Order Form dropdown).</summary>
    [HttpGet("masters/positions")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetPositions(
        [FromQuery] string? companyId,
        [FromQuery] string? publicationId,
        [FromQuery] string? mediaType,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var result = await _masterService.GetPositionsAsync(ResolveCompanyId(companyId), publicationId, mediaType, status, ct);
        return Ok(result);
    }

    /// <summary>Returns publication languages.</summary>
    [HttpGet("masters/languages")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetLanguages(
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var result = await _masterService.GetLanguagesAsync(status, ct);
        return Ok(result);
    }

    /// <summary>Returns marketing/billing executives scoped by company (with active branch prioritized first).</summary>
    [HttpGet("masters/executives")]
    [ProducesResponseType(typeof(IReadOnlyList<BillingMasterOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BillingMasterOptionDto>>> GetExecutives(
        [FromQuery] string? companyId,
        [FromQuery] string? branchId,
        [FromQuery] bool includeInactive = true,
        CancellationToken ct = default)
    {
        var effectiveCompanyId = ResolveCompanyId(companyId);
        var effectiveBranchId = !string.IsNullOrWhiteSpace(branchId)
            ? branchId
            : Request.Headers["X-Branch-Id"].FirstOrDefault();
        var result = await _masterService.GetExecutivesAsync(effectiveCompanyId, effectiveBranchId, includeInactive, ct);
        return Ok(result);
    }

    private string? ResolveCompanyId(string? companyId) =>
        !string.IsNullOrWhiteSpace(companyId)
            ? companyId
            : Request.Headers["X-Company-Id"].FirstOrDefault();
}
