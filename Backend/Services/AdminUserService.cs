using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Admin;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IAdminUserService
{
    Task<IReadOnlyList<AdminRoleDto>> GetRolesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<AdminUserDto>> GetUsersAsync(AdminUserQueryDto query, CancellationToken ct = default);
    Task<AdminUserDto> GetUserByIdAsync(string id, CancellationToken ct = default);
    Task<AdminUserDto> CreateUserAsync(CreateAdminUserRequestDto request, RequestContextMetadata ctx, CancellationToken ct = default);
    Task<AdminUserDto> UpdateUserAsync(string id, UpdateAdminUserRequestDto request, string actorUserId, RequestContextMetadata ctx, CancellationToken ct = default);
    Task ResetUserPasswordAsync(string id, AdminResetPasswordRequestDto request, string actorUserId, RequestContextMetadata ctx, CancellationToken ct = default);
    Task<AdminUserDto> UpdateUserStatusAsync(string id, UpdateAdminUserStatusRequestDto request, string actorUserId, RequestContextMetadata ctx, CancellationToken ct = default);
    Task<AdminUserDto> UnlockUserAsync(string id, string actorUserId, RequestContextMetadata ctx, CancellationToken ct = default);
}

public sealed class AdminUserService : IAdminUserService
{
    public const string AdminRoleName = "Billing Administrator";
    private const string NormalizedAdminRole = "BILLING ADMINISTRATOR";

    private readonly AppDbContext _db;
    private readonly IPasswordHasher<AppUser> _passwordHasher;
    private readonly ILogger<AdminUserService> _logger;

    public AdminUserService(
        AppDbContext db,
        IPasswordHasher<AppUser> passwordHasher,
        ILogger<AdminUserService> logger)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _logger = logger;
    }

    public async Task<IReadOnlyList<AdminRoleDto>> GetRolesAsync(CancellationToken ct = default)
    {
        var roles = await _db.Roles
            .AsNoTracking()
            .Include(r => r.RolePermissions)
                .ThenInclude(rp => rp.Permission)
            .OrderBy(r => r.Id)
            .ToListAsync(ct);

        return roles.Select(r =>
        {
            var perms = r.RolePermissions
                .Select(rp => rp.Permission.Key)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(k => k)
                .ToList();

            return new AdminRoleDto
            {
                Id = r.Id,
                Name = r.Name,
                Description = r.Description,
                IsSystemRole = r.IsSystemRole,
                PermissionCount = perms.Count,
                Permissions = perms
            };
        }).ToList();
    }

    public async Task<IReadOnlyList<AdminUserDto>> GetUsersAsync(
        AdminUserQueryDto query,
        CancellationToken ct = default)
    {
        var users = await _db.Users
            .AsNoTracking()
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .OrderBy(u => u.Id)
            .ToListAsync(ct);

        var roleFilter = TrimOrNull(query.Role);
        var search = TrimOrNull(query.Search);

        IEnumerable<AppUser> filtered = users;

        if (query.IsActive.HasValue)
        {
            filtered = filtered.Where(u => u.IsActive == query.IsActive.Value);
        }
        if (roleFilter is not null)
        {
            filtered = filtered.Where(u =>
                u.UserRoles.Any(ur => string.Equals(ur.Role.Name, roleFilter, StringComparison.OrdinalIgnoreCase)));
        }
        if (search is not null)
        {
            filtered = filtered.Where(u =>
                u.Username.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.FullName.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.Email.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.Id.Contains(search, StringComparison.OrdinalIgnoreCase));
        }

        return filtered.Select(MapUserDto).ToList();
    }

    public async Task<AdminUserDto> GetUserByIdAsync(string id, CancellationToken ct = default)
    {
        var user = await LoadUserAsync(id, asNoTracking: true, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "USER_NOT_FOUND",
                $"User '{id}' was not found.");

        return MapUserDto(user);
    }

    public async Task<AdminUserDto> CreateUserAsync(
        CreateAdminUserRequestDto request,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var username = request.Username.Trim();
        var normalizedUsername = username.ToUpperInvariant();
        var email = request.Email.Trim();
        var normalizedEmail = email.ToUpperInvariant();
        var roleName = string.IsNullOrWhiteSpace(request.Role) ? AdminRoleName : request.Role.Trim();

        ValidatePasswordStrength(request.Password);

        var role = await _db.Roles
            .FirstOrDefaultAsync(r => r.NormalizedName == roleName.ToUpperInvariant(), ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_ROLE",
                $"Role '{roleName}' does not exist.");

        var usernameExists = await _db.Users.AsNoTracking()
            .AnyAsync(u => u.NormalizedUsername == normalizedUsername, ct);
        if (usernameExists)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_USERNAME",
                $"Username '{username}' is already in use.",
                new Dictionary<string, string[]> { ["username"] = [$"Username '{username}' already exists."] });
        }

        var emailExists = await _db.Users.AsNoTracking()
            .AnyAsync(u => u.NormalizedEmail == normalizedEmail, ct);
        if (emailExists)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_EMAIL",
                $"Email '{email}' is already registered.",
                new Dictionary<string, string[]> { ["email"] = [$"Email '{email}' already exists."] });
        }

        var nextId = await GenerateNextUserIdAsync(ct);
        var now = DateTime.UtcNow;

        var user = new AppUser
        {
            Id = nextId,
            Username = username,
            NormalizedUsername = normalizedUsername,
            FullName = request.FullName.Trim(),
            Email = email,
            NormalizedEmail = normalizedEmail,
            Department = string.IsNullOrWhiteSpace(request.Department) ? "Administration" : request.Department.Trim(),
            AvatarInitials = BuildInitials(request.FullName),
            DefaultBranch = string.IsNullOrWhiteSpace(request.DefaultBranch) ? "BHIMAVARAM" : request.DefaultBranch.Trim().ToUpperInvariant(),
            AllowedBranchesJson = SerializeOptionalList(request.AllowedBranches),
            AllowedCompanyIdsJson = SerializeOptionalList(request.AllowedCompanyIds),
            IsActive = request.IsActive,
            PasswordChangedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            ConcurrencyStamp = Guid.NewGuid().ToString("N")
        };

        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
        user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });

        _db.Users.Add(user);
        _db.LoginAuditLogs.Add(new LoginAuditLog
        {
            UserId = user.Id,
            UsernameAttempted = user.Username,
            EventType = "ADMIN_CREATE_USER",
            Succeeded = true,
            IpAddress = ctx.IpAddress,
            UserAgent = TrimMax(ctx.UserAgent, 512),
            CorrelationId = TrimMax(ctx.CorrelationId, 100),
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
        _logger.LogInformation("Created user '{UserId}' ({Username}) with role '{Role}'.", user.Id, user.Username, role.Name);

        return await GetUserByIdAsync(user.Id, ct);
    }

    public async Task<AdminUserDto> UpdateUserAsync(
        string id,
        UpdateAdminUserRequestDto request,
        string actorUserId,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var user = await LoadUserAsync(id, asNoTracking: false, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "USER_NOT_FOUND",
                $"User '{id}' was not found.");

        var username = request.Username.Trim();
        var normalizedUsername = username.ToUpperInvariant();
        var email = request.Email.Trim();
        var normalizedEmail = email.ToUpperInvariant();
        var roleName = request.Role.Trim();

        var newRole = await _db.Roles
            .FirstOrDefaultAsync(r => r.NormalizedName == roleName.ToUpperInvariant(), ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_ROLE",
                $"Role '{roleName}' does not exist.");

        var dupUsername = await _db.Users.AsNoTracking()
            .AnyAsync(u => u.NormalizedUsername == normalizedUsername && u.Id != user.Id, ct);
        if (dupUsername)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_USERNAME",
                $"Username '{username}' is already in use.",
                new Dictionary<string, string[]> { ["username"] = [$"Username '{username}' already exists."] });
        }

        var dupEmail = await _db.Users.AsNoTracking()
            .AnyAsync(u => u.NormalizedEmail == normalizedEmail && u.Id != user.Id, ct);
        if (dupEmail)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_EMAIL",
                $"Email '{email}' is already registered.",
                new Dictionary<string, string[]> { ["email"] = [$"Email '{email}' already exists."] });
        }

        var wasAdmin = user.UserRoles.Any(ur => ur.Role.NormalizedName == NormalizedAdminRole);
        var willBeAdmin = string.Equals(newRole.NormalizedName, NormalizedAdminRole, StringComparison.OrdinalIgnoreCase);

        if (wasAdmin && !willBeAdmin && user.IsActive)
        {
            await EnsureNotLastActiveAdminAsync(user.Id, "Cannot downgrade the last active Billing Administrator.", ct);
        }

        var now = DateTime.UtcNow;
        user.Username = username;
        user.NormalizedUsername = normalizedUsername;
        user.FullName = request.FullName.Trim();
        user.Email = email;
        user.NormalizedEmail = normalizedEmail;
        user.AvatarInitials = BuildInitials(request.FullName);

        if (request.Department is not null)
        {
            user.Department = request.Department.Trim();
        }
        if (request.DefaultBranch is not null)
        {
            user.DefaultBranch = request.DefaultBranch.Trim().ToUpperInvariant();
        }
        if (request.AllowedBranches is not null)
        {
            user.AllowedBranchesJson = SerializeOptionalList(request.AllowedBranches);
        }
        if (request.AllowedCompanyIds is not null)
        {
            user.AllowedCompanyIdsJson = SerializeOptionalList(request.AllowedCompanyIds);
        }

        // Replace role assignment cleanly if changed
        var currentRoleIds = user.UserRoles.Select(ur => ur.RoleId).ToHashSet();
        if (!currentRoleIds.Contains(newRole.Id) || currentRoleIds.Count != 1)
        {
            user.UserRoles.Clear();
            user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = newRole.Id });
            user.ConcurrencyStamp = Guid.NewGuid().ToString("N");
        }

        user.UpdatedAtUtc = now;
        _db.LoginAuditLogs.Add(new LoginAuditLog
        {
            UserId = user.Id,
            UsernameAttempted = user.Username,
            EventType = "ADMIN_UPDATE_USER",
            Succeeded = true,
            FailureReason = $"By:{actorUserId}",
            IpAddress = ctx.IpAddress,
            UserAgent = TrimMax(ctx.UserAgent, 512),
            CorrelationId = TrimMax(ctx.CorrelationId, 100),
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
        return await GetUserByIdAsync(user.Id, ct);
    }

    public async Task ResetUserPasswordAsync(
        string id,
        AdminResetPasswordRequestDto request,
        string actorUserId,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var user = await LoadUserAsync(id, asNoTracking: false, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "USER_NOT_FOUND",
                $"User '{id}' was not found.");

        ValidatePasswordStrength(request.NewPassword);

        var now = DateTime.UtcNow;
        user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword);
        user.PasswordChangedAtUtc = now;
        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        user.UpdatedAtUtc = now;
        user.ConcurrencyStamp = Guid.NewGuid().ToString("N");

        await RevokeAllRefreshTokensAsync(user.Id, "ADMIN_PASSWORD_RESET", ctx.IpAddress, now, ct);

        _db.LoginAuditLogs.Add(new LoginAuditLog
        {
            UserId = user.Id,
            UsernameAttempted = user.Username,
            EventType = "ADMIN_RESET_PASSWORD",
            Succeeded = true,
            FailureReason = $"By:{actorUserId}",
            IpAddress = ctx.IpAddress,
            UserAgent = TrimMax(ctx.UserAgent, 512),
            CorrelationId = TrimMax(ctx.CorrelationId, 100),
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
    }

    public async Task<AdminUserDto> UpdateUserStatusAsync(
        string id,
        UpdateAdminUserStatusRequestDto request,
        string actorUserId,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var user = await LoadUserAsync(id, asNoTracking: false, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "USER_NOT_FOUND",
                $"User '{id}' was not found.");

        if (!request.IsActive)
        {
            if (string.Equals(user.Id, actorUserId, StringComparison.OrdinalIgnoreCase))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "SELF_DEACTIVATION_BLOCKED",
                    "You cannot deactivate your own currently signed-in account.");
            }

            var isAdmin = user.UserRoles.Any(ur => ur.Role.NormalizedName == NormalizedAdminRole);
            if (isAdmin && user.IsActive)
            {
                await EnsureNotLastActiveAdminAsync(user.Id, "Cannot deactivate the last active Billing Administrator.", ct);
            }
        }

        var now = DateTime.UtcNow;
        user.IsActive = request.IsActive;
        user.UpdatedAtUtc = now;
        user.ConcurrencyStamp = Guid.NewGuid().ToString("N");

        if (!request.IsActive)
        {
            await RevokeAllRefreshTokensAsync(user.Id, "ACCOUNT_DEACTIVATED", ctx.IpAddress, now, ct);
        }

        _db.LoginAuditLogs.Add(new LoginAuditLog
        {
            UserId = user.Id,
            UsernameAttempted = user.Username,
            EventType = request.IsActive ? "ADMIN_ACTIVATE_USER" : "ADMIN_DEACTIVATE_USER",
            Succeeded = true,
            FailureReason = $"By:{actorUserId}",
            IpAddress = ctx.IpAddress,
            UserAgent = TrimMax(ctx.UserAgent, 512),
            CorrelationId = TrimMax(ctx.CorrelationId, 100),
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
        return await GetUserByIdAsync(user.Id, ct);
    }

    public async Task<AdminUserDto> UnlockUserAsync(
        string id,
        string actorUserId,
        RequestContextMetadata ctx,
        CancellationToken ct = default)
    {
        var user = await LoadUserAsync(id, asNoTracking: false, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "USER_NOT_FOUND",
                $"User '{id}' was not found.");

        var now = DateTime.UtcNow;
        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        user.UpdatedAtUtc = now;

        _db.LoginAuditLogs.Add(new LoginAuditLog
        {
            UserId = user.Id,
            UsernameAttempted = user.Username,
            EventType = "ADMIN_UNLOCK_USER",
            Succeeded = true,
            FailureReason = $"By:{actorUserId}",
            IpAddress = ctx.IpAddress,
            UserAgent = TrimMax(ctx.UserAgent, 512),
            CorrelationId = TrimMax(ctx.CorrelationId, 100),
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
        return await GetUserByIdAsync(user.Id, ct);
    }

    private async Task<AppUser?> LoadUserAsync(string id, bool asNoTracking, CancellationToken ct)
    {
        var userId = id?.Trim() ?? string.Empty;
        var query = _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .AsQueryable();

        if (asNoTracking) query = query.AsNoTracking();
        return await query.FirstOrDefaultAsync(u => u.Id == userId, ct);
    }

    private async Task EnsureNotLastActiveAdminAsync(string userId, string message, CancellationToken ct)
    {
        var otherActiveAdminExists = await _db.Users
            .AsNoTracking()
            .AnyAsync(u =>
                u.IsActive &&
                u.Id != userId &&
                u.UserRoles.Any(ur => ur.Role.NormalizedName == NormalizedAdminRole), ct);

        if (!otherActiveAdminExists)
        {
            throw new AppException(StatusCodes.Status409Conflict, "LAST_ADMIN_PROTECTED", message);
        }
    }

    private async Task RevokeAllRefreshTokensAsync(string userId, string reason, string? ip, DateTime now, CancellationToken ct)
    {
        var activeTokens = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAtUtc == null)
            .ToListAsync(ct);

        foreach (var token in activeTokens)
        {
            token.RevokedAtUtc = now;
            token.RevokedByIp = ip;
            token.RevocationReason = reason;
        }
    }

    private async Task<string> GenerateNextUserIdAsync(CancellationToken ct)
    {
        var ids = await _db.Users.AsNoTracking().Select(u => u.Id).ToListAsync(ct);
        var max = 0;
        foreach (var id in ids)
        {
            if (id.StartsWith("USR-", StringComparison.OrdinalIgnoreCase) &&
                int.TryParse(id[4..], out var num) &&
                num > max)
            {
                max = num;
            }
        }
        return $"USR-{(max + 1):D3}";
    }

    private static void ValidatePasswordStrength(string password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "WEAK_PASSWORD",
                "Password must be at least 8 characters long.");
        }
    }

    private static AdminUserDto MapUserDto(AppUser u)
    {
        var primaryRole = u.UserRoles.Select(ur => ur.Role).OrderBy(r => r.Id).FirstOrDefault();
        var permissions = u.UserRoles
            .SelectMany(ur => ur.Role.RolePermissions)
            .Select(rp => rp.Permission.Key)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(k => k)
            .ToList();

        return new AdminUserDto
        {
            Id = u.Id,
            Username = u.Username,
            FullName = u.FullName,
            Email = u.Email,
            Role = primaryRole?.Name ?? "Viewer",
            Department = u.Department,
            AvatarInitials = u.AvatarInitials,
            DefaultBranch = u.DefaultBranch,
            AllowedBranches = ParseJsonList(u.AllowedBranchesJson),
            AllowedCompanyIds = ParseJsonList(u.AllowedCompanyIdsJson),
            IsActive = u.IsActive,
            IsLockedOut = u.LockoutEndUtc.HasValue && u.LockoutEndUtc.Value > DateTime.UtcNow,
            LockoutEndUtc = u.LockoutEndUtc.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(u.LockoutEndUtc.Value, DateTimeKind.Utc))
                : null,
            FailedLoginAttempts = u.FailedLoginAttempts,
            PasswordChangedAtUtc = u.PasswordChangedAtUtc.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(u.PasswordChangedAtUtc.Value, DateTimeKind.Utc))
                : null,
            LastLoginUtc = u.LastLoginUtc.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(u.LastLoginUtc.Value, DateTimeKind.Utc))
                : null,
            CreatedAtUtc = new DateTimeOffset(DateTime.SpecifyKind(u.CreatedAtUtc, DateTimeKind.Utc)),
            UpdatedAtUtc = new DateTimeOffset(DateTime.SpecifyKind(u.UpdatedAtUtc, DateTimeKind.Utc)),
            Permissions = permissions
        };
    }

    private static string BuildInitials(string name)
    {
        var parts = (name ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0) return "U";
        if (parts.Length == 1) return parts[0][..Math.Min(2, parts[0].Length)].ToUpperInvariant();
        return $"{char.ToUpperInvariant(parts[0][0])}{char.ToUpperInvariant(parts[^1][0])}";
    }

    private static string? SerializeOptionalList(IReadOnlyList<string>? items)
    {
        if (items is null || items.Count == 0) return null;
        var clean = items.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        return clean.Length == 0 ? null : JsonSerializer.Serialize(clean);
    }

    private static IReadOnlyList<string> ParseJsonList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            return JsonSerializer.Deserialize<string[]>(json) ?? [];
        }
        catch
        {
            return [];
        }
    }

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? TrimMax(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var t = value.Trim();
        return t.Length <= maxLength ? t : t[..maxLength];
    }
}
