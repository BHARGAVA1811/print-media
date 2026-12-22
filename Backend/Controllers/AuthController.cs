using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Printmedia.Common;
using Printmedia.Configuration;
using Printmedia.DTOs.Auth;
using Printmedia.DTOs.Companies;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Route("api/v1/auth")]
[Produces("application/json")]
public sealed class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ICompanyService _companyService;
    private readonly AuthCookieOptions _cookieOptions;
    private readonly IHostEnvironment _environment;

    public AuthController(
        IAuthService authService,
        ICompanyService companyService,
        IOptions<AuthCookieOptions> cookieOptions,
        IHostEnvironment environment)
    {
        _authService = authService;
        _companyService = companyService;
        _cookieOptions = cookieOptions.Value;
        _environment = environment;
    }

    /// <summary>Authenticates a user with username and password, returning a JWT access token and setting an HttpOnly refresh token cookie.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status423Locked)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<LoginResponseDto>> Login(
        [FromBody] LoginRequestDto request,
        CancellationToken ct)
    {
        var result = await _authService.LoginAsync(request, BuildRequestContext(), ct);
        SetRefreshTokenCookie(result.RefreshToken, result.RefreshTokenExpiresAtUtc);
        return Ok(result.Response);
    }

    /// <summary>Rotates the refresh token (from HttpOnly cookie or request body) and issues a new JWT access token.</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<LoginResponseDto>> Refresh(
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        RefreshRequestDto? request,
        CancellationToken ct)
    {
        var rawToken = Request.Cookies[_cookieOptions.RefreshTokenCookieName];
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            rawToken = request?.RefreshToken;
        }

        if (string.IsNullOrWhiteSpace(rawToken))
        {
            ClearRefreshTokenCookie();
            throw new AppException(StatusCodes.Status401Unauthorized, "MISSING_REFRESH_TOKEN",
                "Refresh token cookie or body value is required.");
        }

        try
        {
            var result = await _authService.RefreshAsync(rawToken, BuildRequestContext(), ct);
            SetRefreshTokenCookie(result.RefreshToken, result.RefreshTokenExpiresAtUtc);
            return Ok(result.Response);
        }
        catch (AppException ex) when (ex.StatusCode == StatusCodes.Status401Unauthorized)
        {
            ClearRefreshTokenCookie();
            throw;
        }
    }

    /// <summary>Revokes the active refresh token and clears the HttpOnly refresh cookie.</summary>
    [HttpPost("logout")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> Logout(
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        RefreshRequestDto? request,
        CancellationToken ct)
    {
        var rawToken = Request.Cookies[_cookieOptions.RefreshTokenCookieName] ?? request?.RefreshToken;
        var userId = GetCurrentUserId();

        await _authService.LogoutAsync(rawToken, userId, BuildRequestContext(), ct);
        ClearRefreshTokenCookie();

        return Ok(ApiResponse<object>.Ok(new { status = "logged_out" }, "Signed out successfully."));
    }

    /// <summary>Returns the currently authenticated user's profile and permissions.</summary>
    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType(typeof(UserProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserProfileDto>> Me(CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var profile = await _authService.GetCurrentUserAsync(userId, ct);
        return Ok(profile);
    }

    /// <summary>Validates the caller's active JWT session against the database.</summary>
    [HttpGet("validate")]
    [Authorize]
    [ProducesResponseType(typeof(ValidateSessionResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<ValidateSessionResponseDto>> Validate(CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var expiresAt = GetTokenExpiry();
        var result = await _authService.ValidateSessionAsync(userId, expiresAt, ct);
        return Ok(result);
    }

    /// <summary>Returns the resolved permission matrix for the currently authenticated user.</summary>
    [HttpGet("permissions")]
    [Authorize]
    [ProducesResponseType(typeof(PermissionsResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PermissionsResponseDto>> Permissions(CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var matrix = await _authService.GetPermissionsAsync(userId, ct);
        return Ok(matrix);
    }

    /// <summary>Validates and initializes the active Company, Financial Year, and default Branch workspace context.</summary>
    [HttpPost("select-company")]
    [Authorize]
    [ProducesResponseType(typeof(SelectContextResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SelectContextResponseDto>> SelectCompany(
        [FromBody] SelectContextRequestDto request,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        var result = await _companyService.SelectContextAsync(userId, request, ct);
        return Ok(result);
    }

    /// <summary>Changes the authenticated user's password and revokes all existing refresh tokens.</summary>
    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ApiResponse<object>>> ChangePassword(
        [FromBody] ChangePasswordRequestDto request,
        CancellationToken ct)
    {
        var userId = RequireCurrentUserId();
        await _authService.ChangePasswordAsync(userId, request, BuildRequestContext(), ct);
        ClearRefreshTokenCookie();

        return Ok(ApiResponse<object>.Ok(
            new { status = "password_changed" },
            "Password changed successfully. Please sign in again."));
    }

    /// <summary>Initiates a password reset request without disclosing whether the account exists.</summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<ApiResponse<object>>> ForgotPassword(
        [FromBody] ForgotPasswordRequestDto request,
        CancellationToken ct)
    {
        var includeDevToken = _environment.IsDevelopment();
        var result = await _authService.ForgotPasswordAsync(request, includeDevToken, BuildRequestContext(), ct);

        object payload = result.DevResetToken is not null
            ? new { status = "reset_requested", devResetToken = result.DevResetToken }
            : new { status = "reset_requested" };

        return Ok(ApiResponse<object>.Ok(payload, result.Message));
    }

    /// <summary>Completes a password reset using the issued one-time token.</summary>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<ApiResponse<object>>> ResetPassword(
        [FromBody] ResetPasswordRequestDto request,
        CancellationToken ct)
    {
        await _authService.ResetPasswordAsync(request, BuildRequestContext(), ct);
        ClearRefreshTokenCookie();

        return Ok(ApiResponse<object>.Ok(
            new { status = "password_reset" },
            "Password has been reset successfully. You can now sign in with your new password."));
    }

    private void SetRefreshTokenCookie(string token, DateTime expiresAtUtc)
    {
        Response.Cookies.Append(_cookieOptions.RefreshTokenCookieName, token, BuildCookieOptions(expiresAtUtc));
    }

    private void ClearRefreshTokenCookie()
    {
        Response.Cookies.Delete(_cookieOptions.RefreshTokenCookieName, BuildCookieOptions(DateTime.UtcNow.AddDays(-1)));
    }

    private CookieOptions BuildCookieOptions(DateTime expiresAtUtc)
    {
        var sameSite = Enum.TryParse<SameSiteMode>(_cookieOptions.SameSite, ignoreCase: true, out var parsed)
            ? parsed
            : SameSiteMode.Lax;

        return new CookieOptions
        {
            HttpOnly = true,
            Secure = _cookieOptions.RequireSecure,
            SameSite = sameSite,
            Path = string.IsNullOrWhiteSpace(_cookieOptions.Path) ? "/api/v1/auth" : _cookieOptions.Path,
            Expires = new DateTimeOffset(DateTime.SpecifyKind(expiresAtUtc, DateTimeKind.Utc)),
            IsEssential = true
        };
    }

    private RequestContextMetadata BuildRequestContext() =>
        new(
            IpAddress: HttpContext.Connection.RemoteIpAddress?.ToString(),
            UserAgent: Request.Headers.UserAgent.ToString(),
            CorrelationId: HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? HttpContext.TraceIdentifier
        );

    private string? GetCurrentUserId() =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

    private string RequireCurrentUserId()
    {
        var userId = GetCurrentUserId();
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED",
                "User identity claim is missing.");
        }
        return userId;
    }

    private DateTimeOffset? GetTokenExpiry()
    {
        var expClaim = User.FindFirstValue(JwtRegisteredClaimNames.Exp);
        if (long.TryParse(expClaim, out var unixSeconds))
        {
            return DateTimeOffset.FromUnixTimeSeconds(unixSeconds);
        }
        return null;
    }
}
