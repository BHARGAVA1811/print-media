using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.Common;
using Printmedia.DTOs.Admin;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize(Roles = AdminUserService.AdminRoleName)]
[Route("api/v1/admin")]
[Produces("application/json")]
public sealed class AdminUsersController : ControllerBase
{
    private readonly IAdminUserService _adminUserService;

    public AdminUsersController(IAdminUserService adminUserService)
    {
        _adminUserService = adminUserService;
    }

    /// <summary>Lists all system roles and their assigned permissions.</summary>
    [HttpGet("roles")]
    [ProducesResponseType(typeof(IReadOnlyList<AdminRoleDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<AdminRoleDto>>> GetRoles(CancellationToken ct = default)
    {
        return Ok(await _adminUserService.GetRolesAsync(ct));
    }

    /// <summary>Lists all user/admin accounts (filterable by role, isActive, and search text).</summary>
    [HttpGet("users")]
    [ProducesResponseType(typeof(IReadOnlyList<AdminUserDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<AdminUserDto>>> GetUsers(
        [FromQuery] AdminUserQueryDto query,
        CancellationToken ct = default)
    {
        return Ok(await _adminUserService.GetUsersAsync(query, ct));
    }

    /// <summary>Returns a single user/admin account by ID.</summary>
    [HttpGet("users/{id}")]
    [ProducesResponseType(typeof(AdminUserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AdminUserDto>> GetUserById(string id, CancellationToken ct = default)
    {
        return Ok(await _adminUserService.GetUserByIdAsync(id, ct));
    }

    /// <summary>Creates a new user or Billing Administrator account with a securely hashed password.</summary>
    [HttpPost("users")]
    [ProducesResponseType(typeof(AdminUserDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AdminUserDto>> CreateUser(
        [FromBody] CreateAdminUserRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _adminUserService.CreateUserAsync(request, BuildRequestContext(), ct);
        return CreatedAtAction(nameof(GetUserById), new { id = created.Id }, created);
    }

    /// <summary>Updates a user/admin profile, username, email, branch/company access, or role.</summary>
    [HttpPut("users/{id}")]
    [ProducesResponseType(typeof(AdminUserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AdminUserDto>> UpdateUser(
        string id,
        [FromBody] UpdateAdminUserRequestDto request,
        CancellationToken ct = default)
    {
        var updated = await _adminUserService.UpdateUserAsync(id, request, RequireCurrentUserId(), BuildRequestContext(), ct);
        return Ok(updated);
    }

    /// <summary>Resets or changes a user/admin password, clears lockouts, and revokes existing refresh tokens.</summary>
    [HttpPost("users/{id}/reset-password")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<object>>> ResetPassword(
        string id,
        [FromBody] AdminResetPasswordRequestDto request,
        CancellationToken ct = default)
    {
        await _adminUserService.ResetUserPasswordAsync(id, request, RequireCurrentUserId(), BuildRequestContext(), ct);
        return Ok(ApiResponse<object>.Ok(
            new { userId = id, status = "password_updated" },
            "Password updated successfully. Existing sessions have been revoked."));
    }

    /// <summary>Activates or deactivates a user/admin account (prevents self-deactivation and protects the last active admin).</summary>
    [HttpPatch("users/{id}/status")]
    [ProducesResponseType(typeof(AdminUserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AdminUserDto>> UpdateStatus(
        string id,
        [FromBody] UpdateAdminUserStatusRequestDto request,
        CancellationToken ct = default)
    {
        var updated = await _adminUserService.UpdateUserStatusAsync(id, request, RequireCurrentUserId(), BuildRequestContext(), ct);
        return Ok(updated);
    }

    /// <summary>Clears failed login attempts and unlocks a temporarily locked account.</summary>
    [HttpPost("users/{id}/unlock")]
    [ProducesResponseType(typeof(AdminUserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AdminUserDto>> UnlockUser(string id, CancellationToken ct = default)
    {
        var updated = await _adminUserService.UnlockUserAsync(id, RequireCurrentUserId(), BuildRequestContext(), ct);
        return Ok(updated);
    }

    private RequestContextMetadata BuildRequestContext() =>
        new(
            IpAddress: HttpContext.Connection.RemoteIpAddress?.ToString(),
            UserAgent: Request.Headers.UserAgent.ToString(),
            CorrelationId: HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? HttpContext.TraceIdentifier
        );

    private string RequireCurrentUserId() =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub)
        ?? throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED", "User identity claim is missing.");
}
