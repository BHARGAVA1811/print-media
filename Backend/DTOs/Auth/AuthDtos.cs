using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Auth;

public sealed class LoginRequestDto
{
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Username must be between 2 and 100 characters.")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(200, ErrorMessage = "Password is too long.")]
    public string Password { get; set; } = string.Empty;
}

public sealed class RefreshRequestDto
{
    /// <summary>Optional fallback for non-cookie clients (e.g., Swagger/mobile). Browser clients use the HttpOnly cookie.</summary>
    public string? RefreshToken { get; set; }
}

public sealed class ChangePasswordRequestDto
{
    [Required(ErrorMessage = "Current password is required.")]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "New password is required.")]
    [StringLength(128, MinimumLength = 8, ErrorMessage = "New password must be at least 8 characters long.")]
    public string NewPassword { get; set; } = string.Empty;
}

public sealed class ForgotPasswordRequestDto
{
    [Required(ErrorMessage = "Username or email is required.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "Username or email must be between 2 and 150 characters.")]
    public string UsernameOrEmail { get; set; } = string.Empty;
}

public sealed class ResetPasswordRequestDto
{
    [Required(ErrorMessage = "Username or email is required.")]
    public string UsernameOrEmail { get; set; } = string.Empty;

    [Required(ErrorMessage = "Reset token is required.")]
    public string Token { get; set; } = string.Empty;

    [Required(ErrorMessage = "New password is required.")]
    [StringLength(128, MinimumLength = 8, ErrorMessage = "New password must be at least 8 characters long.")]
    public string NewPassword { get; set; } = string.Empty;
}

public sealed class UserProfileDto
{
    public string Id { get; init; } = string.Empty;
    public string Username { get; init; } = string.Empty;
    public string FullName { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Department { get; init; } = string.Empty;
    public string AvatarInitials { get; init; } = string.Empty;
    public string DefaultBranch { get; init; } = string.Empty;
    public IReadOnlyList<string> AllowedBranches { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> AllowedCompanyIds { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> Permissions { get; init; } = Array.Empty<string>();
    public DateTimeOffset? LastLogin { get; init; }
}

public sealed class LoginResponseDto
{
    public string AccessToken { get; init; } = string.Empty;
    public string TokenType { get; init; } = "Bearer";
    public DateTimeOffset ExpiresAt { get; init; }
    public int ExpiresInSeconds { get; init; }
    public UserProfileDto User { get; init; } = null!;
}

public sealed class ValidateSessionResponseDto
{
    public bool Valid { get; init; }
    public string UserId { get; init; } = string.Empty;
    public string Username { get; init; } = string.Empty;
    public DateTimeOffset? ExpiresAt { get; init; }
}

public sealed class PermissionsResponseDto
{
    public string Role { get; init; } = string.Empty;
    public bool View { get; init; }
    public bool Create { get; init; }
    public bool Edit { get; init; }
    public bool Delete { get; init; }
    public bool Cancel { get; init; }
    public bool Approve { get; init; }
    public bool Finalize { get; init; }
    public bool Post { get; init; }
    public bool Reverse { get; init; }
    public bool Print { get; init; }
    public bool Download { get; init; }
    public bool Export { get; init; }
    public bool ManageSettings { get; init; }
    public bool ManageCompanies { get; init; }
    public bool ManageBranches { get; init; }
    public bool ViewInternalCommercials { get; init; }
    public bool ViewPayroll { get; init; }
    public bool ManageBranding { get; init; }
    public bool ManageSignatures { get; init; }
    public IReadOnlyList<string> Permissions { get; init; } = Array.Empty<string>();
}
