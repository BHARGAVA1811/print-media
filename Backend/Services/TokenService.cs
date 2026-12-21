using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Printmedia.Configuration;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public sealed record AccessTokenResult(string Token, DateTimeOffset ExpiresAt, int ExpiresInSeconds);
public sealed record RefreshTokenResult(string RawToken, string TokenHash, DateTime ExpiresAtUtc);

public interface ITokenService
{
    AccessTokenResult CreateAccessToken(AppUser user, string roleName, IReadOnlyList<string> permissions);
    RefreshTokenResult CreateRefreshToken();
    string HashToken(string rawToken);
    (string RawToken, string TokenHash, DateTime ExpiresAtUtc) CreatePasswordResetToken(int expiryMinutes = 15);
}

public sealed class TokenService : ITokenService
{
    private readonly JwtOptions _jwtOptions;
    private readonly SymmetricSecurityKey _signingKey;

    public TokenService(IOptions<JwtOptions> jwtOptions)
    {
        _jwtOptions = jwtOptions.Value;
        _signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtOptions.SigningKey));
    }

    public AccessTokenResult CreateAccessToken(AppUser user, string roleName, IReadOnlyList<string> permissions)
    {
        var now = DateTimeOffset.UtcNow;
        var expiresAt = now.AddMinutes(_jwtOptions.AccessTokenMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
            new(JwtRegisteredClaimNames.Iat, now.ToUnixTimeSeconds().ToString(), ClaimValueTypes.Integer64),
            new(JwtRegisteredClaimNames.UniqueName, user.Username),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.GivenName, user.FullName),
            new(ClaimTypes.Role, roleName),
            new("default_branch", user.DefaultBranch ?? string.Empty),
            new("stamp", user.ConcurrencyStamp)
        };

        foreach (var permission in permissions.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            claims.Add(new Claim("perm", permission));
        }

        var credentials = new SigningCredentials(_signingKey, SecurityAlgorithms.HmacSha256);

        var descriptor = new JwtSecurityToken(
            issuer: _jwtOptions.Issuer,
            audience: _jwtOptions.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expiresAt.UtcDateTime,
            signingCredentials: credentials);

        var token = new JwtSecurityTokenHandler().WriteToken(descriptor);
        return new AccessTokenResult(
            Token: token,
            ExpiresAt: expiresAt,
            ExpiresInSeconds: (int)TimeSpan.FromMinutes(_jwtOptions.AccessTokenMinutes).TotalSeconds);
    }

    public RefreshTokenResult CreateRefreshToken()
    {
        var rawBytes = RandomNumberGenerator.GetBytes(64);
        var rawToken = Base64UrlEncode(rawBytes);
        var hash = HashToken(rawToken);
        var expiresAtUtc = DateTime.UtcNow.AddDays(_jwtOptions.RefreshTokenDays);

        return new RefreshTokenResult(rawToken, hash, expiresAtUtc);
    }

    public (string RawToken, string TokenHash, DateTime ExpiresAtUtc) CreatePasswordResetToken(int expiryMinutes = 15)
    {
        var rawBytes = RandomNumberGenerator.GetBytes(32);
        var rawToken = Base64UrlEncode(rawBytes);
        var hash = HashToken(rawToken);
        var expiresAtUtc = DateTime.UtcNow.AddMinutes(expiryMinutes);

        return (rawToken, hash, expiresAtUtc);
    }

    public string HashToken(string rawToken)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private static string Base64UrlEncode(byte[] bytes) =>
        Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
}
