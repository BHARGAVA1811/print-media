using System.ComponentModel.DataAnnotations;

namespace Printmedia.Configuration;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    [Required]
    public string Issuer { get; set; } = "PrintMediaErp.Api";

    [Required]
    public string Audience { get; set; } = "PrintMediaErp.Client";

    [Required]
    [MinLength(32, ErrorMessage = "Jwt:SigningKey must be at least 32 characters long.")]
    public string SigningKey { get; set; } = string.Empty;

    [Range(5, 1440)]
    public int AccessTokenMinutes { get; set; } = 30;

    [Range(1, 90)]
    public int RefreshTokenDays { get; set; } = 7;
}

public sealed class AuthCookieOptions
{
    public const string SectionName = "AuthCookie";

    public string RefreshTokenCookieName { get; set; } = "pm_refresh_token";
    public string Path { get; set; } = "/api/v1/auth";
    public bool RequireSecure { get; set; } = false;
    public string SameSite { get; set; } = "Lax";
}

public sealed class SeedAdminOptions
{
    public const string SectionName = "SeedAdmin";

    public bool Enabled { get; set; } = true;
    public string Username { get; set; } = "admin";
    public string Password { get; set; } = string.Empty;
    public string FullName { get; set; } = "Swetha Kamatham";
    public string Email { get; set; } = "admin@kalyaniads.demo";
    public string Department { get; set; } = "Media Billing & Accounts";
    public string DefaultBranch { get; set; } = "BHIMAVARAM";
}
