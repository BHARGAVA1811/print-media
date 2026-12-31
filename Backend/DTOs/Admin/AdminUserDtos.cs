using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Admin;

public sealed class AdminUserQueryDto
{
    public string? Role { get; init; }
    public bool? IsActive { get; init; }
    public string? Search { get; init; }
}

public sealed class AdminRoleDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public bool IsSystemRole { get; init; }
    public int PermissionCount { get; init; }
    public IReadOnlyList<string> Permissions { get; init; } = [];
}

public sealed class AdminUserDto
{
    public string Id { get; init; } = string.Empty;
    public string Username { get; init; } = string.Empty;
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public string Department { get; init; } = string.Empty;
    public string AvatarInitials { get; init; } = string.Empty;
    public string DefaultBranch { get; init; } = string.Empty;
    public IReadOnlyList<string> AllowedBranches { get; init; } = [];
    public IReadOnlyList<string> AllowedCompanyIds { get; init; } = [];
    public bool IsActive { get; init; }
    public bool IsLockedOut { get; init; }
    public DateTimeOffset? LockoutEndUtc { get; init; }
    public int FailedLoginAttempts { get; init; }
    public DateTimeOffset? PasswordChangedAtUtc { get; init; }
    public DateTimeOffset? LastLoginUtc { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; init; }
    public IReadOnlyList<string> Permissions { get; init; } = [];
}

public sealed class CreateAdminUserRequestDto
{
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Username must be between 2 and 100 characters.")]
    public string Username { get; init; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(128, MinimumLength = 8, ErrorMessage = "Password must be at least 8 characters long.")]
    public string Password { get; init; } = string.Empty;

    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "Full name must be between 2 and 150 characters.")]
    public string FullName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    [StringLength(200)]
    public string Email { get; init; } = string.Empty;

    [StringLength(100)]
    public string Role { get; init; } = "Billing Administrator";

    [StringLength(150)]
    public string? Department { get; init; } = "Administration";

    [StringLength(100)]
    public string? DefaultBranch { get; init; } = "BHIMAVARAM";

    public IReadOnlyList<string>? AllowedBranches { get; init; }
    public IReadOnlyList<string>? AllowedCompanyIds { get; init; }
    public bool IsActive { get; init; } = true;
}

public sealed class UpdateAdminUserRequestDto
{
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Username must be between 2 and 100 characters.")]
    public string Username { get; init; } = string.Empty;

    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "Full name must be between 2 and 150 characters.")]
    public string FullName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    [StringLength(200)]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Role is required.")]
    [StringLength(100)]
    public string Role { get; init; } = "Billing Administrator";

    [StringLength(150)]
    public string? Department { get; init; }

    [StringLength(100)]
    public string? DefaultBranch { get; init; }

    public IReadOnlyList<string>? AllowedBranches { get; init; }
    public IReadOnlyList<string>? AllowedCompanyIds { get; init; }
}

public sealed class AdminResetPasswordRequestDto
{
    [Required(ErrorMessage = "New password is required.")]
    [StringLength(128, MinimumLength = 8, ErrorMessage = "New password must be at least 8 characters long.")]
    public string NewPassword { get; init; } = string.Empty;
}

public sealed class UpdateAdminUserStatusRequestDto
{
    [Required]
    public bool IsActive { get; init; }
}
