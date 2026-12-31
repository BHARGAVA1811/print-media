using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Auth;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public sealed record AuthIssueResult(LoginResponseDto Response, string RefreshToken, DateTime RefreshTokenExpiresAtUtc);
public sealed record ForgotPasswordResult(string Message, string? DevResetToken);
public sealed record RequestContextMetadata(string? IpAddress, string? UserAgent, string? CorrelationId);

public interface IAuthService
{
    Task<AuthIssueResult> LoginAsync(LoginRequestDto request, RequestContextMetadata ctx, CancellationToken ct = default);
    Task<AuthIssueResult> RefreshAsync(string rawRefreshToken, RequestContextMetadata ctx, CancellationToken ct = default);
    Task LogoutAsync(string? rawRefreshToken, string? userId, RequestContextMetadata ctx, CancellationToken ct = default);
    Task<UserProfileDto> GetCurrentUserAsync(string userId, CancellationToken ct = default);
    Task<PermissionsResponseDto> GetPermissionsAsync(string userId, CancellationToken ct = default);
    Task<ValidateSessionResponseDto> ValidateSessionAsync(string userId, DateTimeOffset? tokenExpiresAt, CancellationToken ct = default);
    Task ChangePasswordAsync(string userId, ChangePasswordRequestDto request, RequestContextMetadata ctx, CancellationToken ct = default);
    Task<ForgotPasswordResult> ForgotPasswordAsync(ForgotPasswordRequestDto request, bool includeDevToken, RequestContextMetadata ctx, CancellationToken ct = default);
    Task ResetPasswordAsync(ResetPasswordRequestDto request, RequestContextMetadata ctx, CancellationToken ct = default);
}

public sealed class AuthService : IAuthService
{
    private const int MaxFailedLoginAttempts = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    private readonly AppDbContext _db;
    private readonly IPasswordHasher<AppUser> _passwordHasher;
    private readonly ITokenService _tokenService;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        AppDbContext db,
        IPasswordHasher<AppUser> passwordHasher,
        ITokenService tokenService,
        ILogger<AuthService> logger)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _tokenService = tokenService;
        _logger = logger;
    }

    public async Task<AuthIssueResult> LoginAsync(
        LoginRequestDto request,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var username = request.Username.Trim();
        var normalized = username.ToUpperInvariant();
        var now = DateTime.UtcNow;

        var user = await LoadUserWithRolesAsync(
            u => u.NormalizedUsername == normalized || u.NormalizedEmail == normalized,
            asNoTracking: false,
            ct);

        if (user is null)
        {
            await WriteAuditAsync(null, username, "LOGIN", false, "USER_NOT_FOUND", ctx, ct);
            throw new AppException(StatusCodes.Status401Unauthorized, "INVALID_CREDENTIALS",
                "Invalid username or password.");
        }

        if (!user.IsActive)
        {
            await WriteAuditAsync(user.Id, username, "LOGIN", false, "ACCOUNT_INACTIVE", ctx, ct);
            throw new AppException(StatusCodes.Status403Forbidden, "ACCOUNT_INACTIVE",
                "Your account is inactive. Please contact your system administrator.");
        }

        if (user.LockoutEndUtc.HasValue && user.LockoutEndUtc.Value > now)
        {
            var remainingMinutes = Math.Max(1, (int)Math.Ceiling((user.LockoutEndUtc.Value - now).TotalMinutes));
            await WriteAuditAsync(user.Id, username, "LOGIN", false, "ACCOUNT_LOCKED", ctx, ct);
            throw new AppException(StatusCodes.Status423Locked, "ACCOUNT_LOCKED",
                $"Account is temporarily locked due to repeated failed sign-in attempts. Try again in {remainingMinutes} minute(s).");
        }

        var verifyResult = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (verifyResult == PasswordVerificationResult.Failed)
        {
            user.FailedLoginAttempts += 1;
            user.UpdatedAtUtc = now;

            string reason = "INVALID_PASSWORD";
            if (user.FailedLoginAttempts >= MaxFailedLoginAttempts)
            {
                user.LockoutEndUtc = now.Add(LockoutDuration);
                user.FailedLoginAttempts = 0;
                reason = "LOCKOUT_TRIGGERED";
            }

            await _db.SaveChangesAsync(ct);
            await WriteAuditAsync(user.Id, username, "LOGIN", false, reason, ctx, ct);

            if (reason == "LOCKOUT_TRIGGERED")
            {
                throw new AppException(StatusCodes.Status423Locked, "ACCOUNT_LOCKED",
                    $"Too many failed sign-in attempts. Account locked for {(int)LockoutDuration.TotalMinutes} minutes.");
            }

            throw new AppException(StatusCodes.Status401Unauthorized, "INVALID_CREDENTIALS",
                "Invalid username or password.");
        }

        // Transparently rehash password if Identity upgrades its hash format/work factor
        if (verifyResult == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
        }

        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        user.LastLoginUtc = now;
        user.UpdatedAtUtc = now;

        var (roleName, permissions) = ResolveRoleAndPermissions(user);
        var accessToken = _tokenService.CreateAccessToken(user, roleName, permissions);
        var refresh = _tokenService.CreateRefreshToken();
        var familyId = Guid.NewGuid().ToString("N");

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refresh.TokenHash,
            FamilyId = familyId,
            ExpiresAtUtc = refresh.ExpiresAtUtc,
            CreatedAtUtc = now,
            CreatedByIp = Truncate(ctx.IpAddress, 64),
            UserAgent = Truncate(ctx.UserAgent, 512)
        });

        await _db.SaveChangesAsync(ct);
        await WriteAuditAsync(user.Id, username, "LOGIN", true, null, ctx, ct);

        return new AuthIssueResult(
            Response: new LoginResponseDto
            {
                AccessToken = accessToken.Token,
                TokenType = "Bearer",
                ExpiresAt = accessToken.ExpiresAt,
                ExpiresInSeconds = accessToken.ExpiresInSeconds,
                User = MapUserProfile(user, roleName, permissions)
            },
            RefreshToken: refresh.RawToken,
            RefreshTokenExpiresAtUtc: refresh.ExpiresAtUtc);
    }

    public async Task<AuthIssueResult> RefreshAsync(
        string rawRefreshToken,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken))
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "MISSING_REFRESH_TOKEN",
                "Refresh token is required.");
        }

        var now = DateTime.UtcNow;
        var tokenHash = _tokenService.HashToken(rawRefreshToken.Trim());

        var stored = await _db.RefreshTokens
            .Include(rt => rt.User)
                .ThenInclude(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                        .ThenInclude(r => r.RolePermissions)
                            .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, ct);

        if (stored is null)
        {
            await WriteAuditAsync(null, "unknown", "REFRESH", false, "TOKEN_NOT_FOUND", ctx, ct);
            throw new AppException(StatusCodes.Status401Unauthorized, "INVALID_REFRESH_TOKEN",
                "Your session has expired. Please sign in again.");
        }

        // Reuse detection: if an already-revoked token is replayed, revoke the entire token family.
        if (stored.RevokedAtUtc.HasValue)
        {
            _logger.LogWarning("Refresh token reuse detected for user {UserId}, family {FamilyId}. Revoking family.",
                stored.UserId, stored.FamilyId);

            await RevokeTokenFamilyAsync(stored.UserId, stored.FamilyId, "REUSE_DETECTED", ctx.IpAddress, now, ct);
            await WriteAuditAsync(stored.UserId, stored.User.Username, "REFRESH", false, "REUSE_DETECTED", ctx, ct);

            throw new AppException(StatusCodes.Status401Unauthorized, "SESSION_REVOKED",
                "Your session is no longer valid. Please sign in again.");
        }

        if (stored.ExpiresAtUtc <= now)
        {
            stored.RevokedAtUtc = now;
            stored.RevokedByIp = Truncate(ctx.IpAddress, 64);
            stored.RevocationReason = "EXPIRED";
            await _db.SaveChangesAsync(ct);

            await WriteAuditAsync(stored.UserId, stored.User.Username, "REFRESH", false, "EXPIRED", ctx, ct);
            throw new AppException(StatusCodes.Status401Unauthorized, "REFRESH_TOKEN_EXPIRED",
                "Your session has expired. Please sign in again.");
        }

        var user = stored.User;
        if (!user.IsActive)
        {
            await RevokeTokenFamilyAsync(user.Id, stored.FamilyId, "ACCOUNT_INACTIVE", ctx.IpAddress, now, ct);
            await WriteAuditAsync(user.Id, user.Username, "REFRESH", false, "ACCOUNT_INACTIVE", ctx, ct);
            throw new AppException(StatusCodes.Status403Forbidden, "ACCOUNT_INACTIVE",
                "Your account is inactive.");
        }

        var newRefresh = _tokenService.CreateRefreshToken();
        stored.RevokedAtUtc = now;
        stored.RevokedByIp = Truncate(ctx.IpAddress, 64);
        stored.ReplacedByTokenHash = newRefresh.TokenHash;
        stored.RevocationReason = "ROTATED";

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = newRefresh.TokenHash,
            FamilyId = stored.FamilyId,
            ExpiresAtUtc = newRefresh.ExpiresAtUtc,
            CreatedAtUtc = now,
            CreatedByIp = Truncate(ctx.IpAddress, 64),
            UserAgent = Truncate(ctx.UserAgent, 512)
        });

        var (roleName, permissions) = ResolveRoleAndPermissions(user);
        var accessToken = _tokenService.CreateAccessToken(user, roleName, permissions);

        await _db.SaveChangesAsync(ct);
        await WriteAuditAsync(user.Id, user.Username, "REFRESH", true, null, ctx, ct);

        return new AuthIssueResult(
            Response: new LoginResponseDto
            {
                AccessToken = accessToken.Token,
                TokenType = "Bearer",
                ExpiresAt = accessToken.ExpiresAt,
                ExpiresInSeconds = accessToken.ExpiresInSeconds,
                User = MapUserProfile(user, roleName, permissions)
            },
            RefreshToken: newRefresh.RawToken,
            RefreshTokenExpiresAtUtc: newRefresh.ExpiresAtUtc);
    }

    public async Task LogoutAsync(
        string? rawRefreshToken,
        string? userId,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        string? resolvedUserId = userId;
        string usernameAttempted = "anonymous";

        if (!string.IsNullOrWhiteSpace(rawRefreshToken))
        {
            var tokenHash = _tokenService.HashToken(rawRefreshToken.Trim());
            var stored = await _db.RefreshTokens
                .Include(rt => rt.User)
                .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, ct);

            if (stored is not null)
            {
                resolvedUserId ??= stored.UserId;
                usernameAttempted = stored.User.Username;

                if (!stored.RevokedAtUtc.HasValue)
                {
                    stored.RevokedAtUtc = now;
                    stored.RevokedByIp = Truncate(ctx.IpAddress, 64);
                    stored.RevocationReason = "LOGOUT";
                    await _db.SaveChangesAsync(ct);
                }
            }
        }
        else if (!string.IsNullOrWhiteSpace(userId))
        {
            var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
            if (user is not null) usernameAttempted = user.Username;
        }

        await WriteAuditAsync(resolvedUserId, usernameAttempted, "LOGOUT", true, null, ctx, ct);
    }

    public async Task<UserProfileDto> GetCurrentUserAsync(string userId, CancellationToken ct = default)
    {
        var user = await LoadUserWithRolesAsync(u => u.Id == userId, asNoTracking: true, ct);
        if (user is null || !user.IsActive)
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED",
                "Authenticated user account was not found or is inactive.");
        }

        var (roleName, permissions) = ResolveRoleAndPermissions(user);
        return MapUserProfile(user, roleName, permissions);
    }

    public async Task<PermissionsResponseDto> GetPermissionsAsync(string userId, CancellationToken ct = default)
    {
        var user = await LoadUserWithRolesAsync(u => u.Id == userId, asNoTracking: true, ct);
        if (user is null || !user.IsActive)
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED",
                "Authenticated user account was not found or is inactive.");
        }

        var (roleName, permissions) = ResolveRoleAndPermissions(user);
        return PermissionMatrixMapper.ToResponse(roleName, permissions);
    }

    public async Task<ValidateSessionResponseDto> ValidateSessionAsync(
        string userId,
        DateTimeOffset? tokenExpiresAt,
        CancellationToken ct = default)
    {
        var user = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId && u.IsActive)
            .Select(u => new { u.Id, u.Username })
            .FirstOrDefaultAsync(ct);

        if (user is null)
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED",
                "Session is no longer valid.");
        }

        return new ValidateSessionResponseDto
        {
            Valid = true,
            UserId = user.Id,
            Username = user.Username,
            ExpiresAt = tokenExpiresAt
        };
    }

    public async Task ChangePasswordAsync(
        string userId,
        ChangePasswordRequestDto request,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null || !user.IsActive)
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED",
                "User account was not found or is inactive.");
        }

        var currentCheck = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword);
        if (currentCheck == PasswordVerificationResult.Failed)
        {
            await WriteAuditAsync(user.Id, user.Username, "CHANGE_PASSWORD", false, "INVALID_CURRENT_PASSWORD", ctx, ct);
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CURRENT_PASSWORD",
                "Current password is incorrect.",
                new Dictionary<string, string[]> { ["currentPassword"] = ["Current password is incorrect."] });
        }

        if (request.CurrentPassword == request.NewPassword)
        {
            throw new AppException(StatusCodes.Status422UnprocessableEntity, "PASSWORD_REUSE",
                "New password must be different from your current password.",
                new Dictionary<string, string[]> { ["newPassword"] = ["New password must be different from your current password."] });
        }

        user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword);
        user.PasswordChangedAtUtc = now;
        user.UpdatedAtUtc = now;
        user.ConcurrencyStamp = Guid.NewGuid().ToString("N");

        await RevokeAllUserRefreshTokensAsync(user.Id, "PASSWORD_CHANGED", ctx.IpAddress, now, ct);
        await _db.SaveChangesAsync(ct);

        await WriteAuditAsync(user.Id, user.Username, "CHANGE_PASSWORD", true, null, ctx, ct);
    }

    public async Task<ForgotPasswordResult> ForgotPasswordAsync(
        ForgotPasswordRequestDto request,
        bool includeDevToken,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        const string genericMessage =
            "If an active account matches the provided username or email, password reset instructions have been issued.";

        var input = request.UsernameOrEmail.Trim();
        var normalized = input.ToUpperInvariant();
        var now = DateTime.UtcNow;

        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.NormalizedUsername == normalized || u.NormalizedEmail == normalized, ct);

        if (user is null || !user.IsActive)
        {
            await WriteAuditAsync(user?.Id, input, "FORGOT_PASSWORD", false, "USER_NOT_FOUND_OR_INACTIVE", ctx, ct);
            return new ForgotPasswordResult(genericMessage, null);
        }

        // Invalidate previous unused reset tokens for this user.
        var existingTokens = await _db.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAtUtc == null && t.ExpiresAtUtc > now)
            .ToListAsync(ct);
        foreach (var existing in existingTokens)
        {
            existing.UsedAtUtc = now;
        }

        var (rawToken, tokenHash, expiresAtUtc) = _tokenService.CreatePasswordResetToken(expiryMinutes: 15);
        _db.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = tokenHash,
            ExpiresAtUtc = expiresAtUtc,
            CreatedAtUtc = now,
            RequestedByIp = Truncate(ctx.IpAddress, 64)
        });

        await _db.SaveChangesAsync(ct);
        await WriteAuditAsync(user.Id, input, "FORGOT_PASSWORD", true, null, ctx, ct);

        // Email dispatch is not configured yet; only expose the raw token in Development for testing.
        return new ForgotPasswordResult(genericMessage, includeDevToken ? rawToken : null);
    }

    public async Task ResetPasswordAsync(
        ResetPasswordRequestDto request,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var input = request.UsernameOrEmail.Trim();
        var normalized = input.ToUpperInvariant();
        var now = DateTime.UtcNow;

        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.NormalizedUsername == normalized || u.NormalizedEmail == normalized, ct);

        if (user is null || !user.IsActive)
        {
            await WriteAuditAsync(user?.Id, input, "RESET_PASSWORD", false, "USER_NOT_FOUND_OR_INACTIVE", ctx, ct);
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_RESET_TOKEN",
                "The password reset token is invalid or has expired.");
        }

        var tokenHash = _tokenService.HashToken(request.Token.Trim());
        var resetRecord = await _db.PasswordResetTokens
            .FirstOrDefaultAsync(t => t.UserId == user.Id && t.TokenHash == tokenHash, ct);

        if (resetRecord is null || !resetRecord.IsUsable)
        {
            await WriteAuditAsync(user.Id, input, "RESET_PASSWORD", false, "INVALID_OR_EXPIRED_TOKEN", ctx, ct);
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_RESET_TOKEN",
                "The password reset token is invalid or has expired.");
        }

        resetRecord.UsedAtUtc = now;
        user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword);
        user.PasswordChangedAtUtc = now;
        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        user.UpdatedAtUtc = now;
        user.ConcurrencyStamp = Guid.NewGuid().ToString("N");

        await RevokeAllUserRefreshTokensAsync(user.Id, "PASSWORD_RESET", ctx.IpAddress, now, ct);
        await _db.SaveChangesAsync(ct);

        await WriteAuditAsync(user.Id, user.Username, "RESET_PASSWORD", true, null, ctx, ct);
    }

    private async Task<AppUser?> LoadUserWithRolesAsync(
        System.Linq.Expressions.Expression<Func<AppUser, bool>> predicate,
        bool asNoTracking,
        CancellationToken ct)
    {
        IQueryable<AppUser> query = _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission);

        if (asNoTracking)
        {
            query = query.AsNoTracking();
        }

        return await query.FirstOrDefaultAsync(predicate, ct);
    }

    private static (string RoleName, IReadOnlyList<string> Permissions) ResolveRoleAndPermissions(AppUser user)
    {
        var primaryRole = user.UserRoles
            .Select(ur => ur.Role)
            .OrderBy(r => r.Id)
            .FirstOrDefault();

        var roleName = primaryRole?.Name ?? "Viewer";
        var permissions = user.UserRoles
            .SelectMany(ur => ur.Role.RolePermissions)
            .Select(rp => rp.Permission.Key)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(k => k, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        return (roleName, permissions);
    }

    private static UserProfileDto MapUserProfile(AppUser user, string roleName, IReadOnlyList<string> permissions) =>
        new()
        {
            Id = user.Id,
            Username = user.Username,
            FullName = user.FullName,
            Role = roleName,
            Email = user.Email,
            Department = user.Department,
            AvatarInitials = user.AvatarInitials,
            DefaultBranch = user.DefaultBranch,
            AllowedBranches = ParseJsonStringList(user.AllowedBranchesJson),
            AllowedCompanyIds = ParseJsonStringList(user.AllowedCompanyIdsJson),
            Permissions = permissions,
            LastLogin = user.LastLoginUtc.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(user.LastLoginUtc.Value, DateTimeKind.Utc))
                : null
        };

    private static IReadOnlyList<string> ParseJsonStringList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return Array.Empty<string>();
        try
        {
            return JsonSerializer.Deserialize<string[]>(json) ?? Array.Empty<string>();
        }
        catch
        {
            return Array.Empty<string>();
        }
    }

    private async Task RevokeTokenFamilyAsync(
        string userId,
        string familyId,
        string reason,
        string? ipAddress,
        DateTime now,
        CancellationToken ct)
    {
        var tokens = await _db.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.FamilyId == familyId && rt.RevokedAtUtc == null)
            .ToListAsync(ct);

        foreach (var token in tokens)
        {
            token.RevokedAtUtc = now;
            token.RevokedByIp = Truncate(ipAddress, 64);
            token.RevocationReason = reason;
        }

        await _db.SaveChangesAsync(ct);
    }

    private async Task RevokeAllUserRefreshTokensAsync(
        string userId,
        string reason,
        string? ipAddress,
        DateTime now,
        CancellationToken ct)
    {
        var activeTokens = await _db.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAtUtc == null)
            .ToListAsync(ct);

        foreach (var token in activeTokens)
        {
            token.RevokedAtUtc = now;
            token.RevokedByIp = Truncate(ipAddress, 64);
            token.RevocationReason = reason;
        }
    }

    private async Task WriteAuditAsync(
        string? userId,
        string usernameAttempted,
        string eventType,
        bool succeeded,
        string? failureReason,
        RequestContextMetadata ctx,
        CancellationToken ct)
    {
        try
        {
            _db.LoginAuditLogs.Add(new LoginAuditLog
            {
                UserId = userId,
                UsernameAttempted = Truncate(usernameAttempted, 150) ?? "unknown",
                EventType = eventType,
                Succeeded = succeeded,
                FailureReason = Truncate(failureReason, 250),
                IpAddress = Truncate(ctx.IpAddress, 64),
                UserAgent = Truncate(ctx.UserAgent, 512),
                CorrelationId = Truncate(ctx.CorrelationId, 100),
                CreatedAtUtc = DateTime.UtcNow
            });
            await _db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to persist login audit log entry for event {EventType}.", eventType);
        }
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrEmpty(value)) return value;
        return value.Length <= maxLength ? value : value[..maxLength];
    }
}
