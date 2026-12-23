using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.Common;
using Printmedia.DTOs.Branches;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/companies/{companyId}/branches")]
[Produces("application/json")]
public sealed class BranchesController : ControllerBase
{
    private readonly IBranchService _branchService;

    public BranchesController(IBranchService branchService)
    {
        _branchService = branchService;
    }

    /// <summary>Returns branches belonging to the specified company with optional search and master filters.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<BranchDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<BranchDto>>> GetBranches(
        string companyId,
        [FromQuery] BranchQueryDto query,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var branches = await _branchService.GetBranchesAsync(userId, companyId, query, ct);
        return Ok(branches);
    }

    /// <summary>Returns a single branch by ID within the specified company.</summary>
    [HttpGet("{branchId}")]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BranchDto>> GetBranchById(
        string companyId,
        string branchId,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var branch = await _branchService.GetBranchByIdAsync(userId, companyId, branchId, ct);
        return Ok(branch);
    }

    /// <summary>Creates a new branch under the specified company.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<BranchDto>> CreateBranch(
        string companyId,
        [FromBody] CreateBranchRequestDto request,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var created = await _branchService.CreateBranchAsync(userId, companyId, request, ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetBranchById), new { companyId = created.CompanyId, branchId = created.Id }, created);
    }

    /// <summary>Updates a branch or sets it as the default active branch for the company.</summary>
    [HttpPut("{branchId}")]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status412PreconditionFailed)]
    public async Task<ActionResult<BranchDto>> UpdateBranch(
        string companyId,
        string branchId,
        [FromBody] UpdateBranchRequestDto request,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _branchService.UpdateBranchAsync(userId, companyId, branchId, request, ifMatch, ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    /// <summary>Activates or deactivates a branch (with optional default-branch reassignment).</summary>
    [HttpPatch("{branchId}/status")]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<BranchDto>> UpdateBranchStatus(
        string companyId,
        string branchId,
        [FromBody] UpdateBranchStatusRequestDto request,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var updated = await _branchService.UpdateBranchStatusAsync(userId, companyId, branchId, request, ct);
        return Ok(updated);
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
