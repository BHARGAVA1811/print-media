using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.Common;
using Printmedia.DTOs.Companies;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/companies")]
[Produces("application/json")]
public sealed class CompaniesController : ControllerBase
{
    private readonly ICompanyService _companyService;

    public CompaniesController(ICompanyService companyService)
    {
        _companyService = companyService;
    }

    /// <summary>Returns all companies visible to the authenticated user, with optional search and status filters.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<CompanyDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<CompanyDto>>> GetCompanies(
        [FromQuery] CompanyQueryDto query,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var result = await _companyService.GetCompaniesAsync(userId, query, ct);
        return Ok(result);
    }

    /// <summary>Returns a single company by ID.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(CompanyDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CompanyDto>> GetCompanyById(
        string id,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var result = await _companyService.GetCompanyByIdAsync(userId, id, ct);
        return Ok(result);
    }

    /// <summary>Creates a new operating company.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(CompanyDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CompanyDto>> CreateCompany(
        [FromBody] CreateCompanyRequestDto request,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var created = await _companyService.CreateCompanyAsync(userId, request, ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetCompanyById), new { id = created.Id }, created);
    }

    /// <summary>Updates an existing company profile.</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(CompanyDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status412PreconditionFailed)]
    public async Task<ActionResult<CompanyDto>> UpdateCompany(
        string id,
        [FromBody] UpdateCompanyRequestDto request,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _companyService.UpdateCompanyAsync(userId, id, request, ifMatch, ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Activates or deactivates a company.</summary>
    [HttpPatch("{id}/status")]
    [ProducesResponseType(typeof(CompanyDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CompanyDto>> UpdateCompanyStatus(
        string id,
        [FromBody] UpdateCompanyStatusRequestDto request,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var currentCompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        var updated = await _companyService.UpdateCompanyStatusAsync(userId, id, request, currentCompanyId, ct);
        return Ok(updated);
    }

    /// <summary>Evaluates whether a company has linked business records before deletion.</summary>
    [HttpGet("{id}/dependencies")]
    [ProducesResponseType(typeof(CompanyDependenciesResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CompanyDependenciesResponseDto>> GetCompanyDependencies(
        string id,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var currentCompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        var report = await _companyService.GetCompanyDependenciesAsync(userId, id, currentCompanyId, ct);
        return Ok(report);
    }

    /// <summary>Deletes a company when it has no linked records and is not currently selected.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(typeof(DeleteCompanyResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<DeleteCompanyResponseDto>> DeleteCompany(
        string id,
        [FromQuery] string? confirmationCode,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var currentCompanyId = Request.Headers["X-Company-Id"].FirstOrDefault();
        var result = await _companyService.DeleteCompanyAsync(userId, id, confirmationCode, currentCompanyId, ct);
        return Ok(result);
    }

    /// <summary>Returns branches belonging to the specified company.</summary>
    [HttpGet("{id}/branches")]
    [ProducesResponseType(typeof(IReadOnlyList<BranchSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<BranchSummaryDto>>> GetCompanyBranches(
        string id,
        [FromQuery] bool activeOnly = false,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var branches = await _companyService.GetCompanyBranchesAsync(userId, id, activeOnly, ct);
        return Ok(branches);
    }

    private string RequireCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED",
                "User identity claim is missing.");
        }
        return userId;
    }
}

[ApiController]
[Authorize]
[Route("api/v1/financial-years")]
[Produces("application/json")]
public sealed class FinancialYearsController : ControllerBase
{
    private readonly ICompanyService _companyService;

    public FinancialYearsController(ICompanyService companyService)
    {
        _companyService = companyService;
    }

    /// <summary>Returns all Indian Financial Years available for workspace selection.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<FinancialYearDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<FinancialYearDto>>> GetFinancialYears(CancellationToken ct)
    {
        var years = await _companyService.GetFinancialYearsAsync(ct);
        return Ok(years);
    }
}
