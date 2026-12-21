using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Printmedia.Configuration;
using Printmedia.Models.Entities;
using Printmedia.Services;

namespace Printmedia.Data;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        AppDbContext db,
        IPasswordHasher<AppUser> passwordHasher,
        IOptions<SeedAdminOptions> seedOptions,
        ILogger logger,
        CancellationToken ct = default)
    {
        // 1. Seed Permissions
        var existingPermissions = await db.Permissions.ToDictionaryAsync(p => p.Key, StringComparer.OrdinalIgnoreCase, ct);
        foreach (var (key, desc) in PermissionKeys.All)
        {
            if (!existingPermissions.ContainsKey(key))
            {
                var perm = new AppPermission { Key = key, Description = desc };
                db.Permissions.Add(perm);
                existingPermissions[key] = perm;
            }
        }
        await db.SaveChangesAsync(ct);

        // 2. Seed Roles matching frontend permissionService.js tiers
        var roleDefinitions = new Dictionary<string, (string Description, string[] Permissions)>(StringComparer.OrdinalIgnoreCase)
        {
            ["Billing Administrator"] = (
                "Full system access across companies, branches, billing, accounts, payroll, and settings.",
                PermissionKeys.All.Select(x => x.Key).ToArray()
            ),
            ["Manager"] = (
                "Operational manager with full approval, billing, and accounting permissions.",
                PermissionKeys.All.Select(x => x.Key).ToArray()
            ),
            ["Billing"] = (
                "Media orders, release orders, client/supplier billing, and printing operations.",
                [
                    PermissionKeys.View, PermissionKeys.Create, PermissionKeys.Edit,
                    PermissionKeys.Cancel, PermissionKeys.Finalize, PermissionKeys.Post,
                    PermissionKeys.Reverse, PermissionKeys.Print, PermissionKeys.Download,
                    PermissionKeys.Export, PermissionKeys.ViewInternalCommercials
                ]
            ),
            ["Accounts"] = (
                "Vouchers, ledgers, receipts, GST registers, and financial reconciliation.",
                [
                    PermissionKeys.View, PermissionKeys.Create, PermissionKeys.Edit,
                    PermissionKeys.Cancel, PermissionKeys.Finalize, PermissionKeys.Post,
                    PermissionKeys.Reverse, PermissionKeys.Print, PermissionKeys.Download,
                    PermissionKeys.Export, PermissionKeys.ViewInternalCommercials
                ]
            ),
            ["Viewer"] = (
                "Read-only access to dashboards and permitted reports.",
                [PermissionKeys.View]
            )
        };

        var existingRoles = await db.Roles
            .Include(r => r.RolePermissions)
            .ToDictionaryAsync(r => r.NormalizedName, StringComparer.OrdinalIgnoreCase, ct);

        foreach (var (roleName, (desc, permKeys)) in roleDefinitions)
        {
            var normalized = roleName.ToUpperInvariant();
            if (!existingRoles.TryGetValue(normalized, out var role))
            {
                role = new AppRole
                {
                    Name = roleName,
                    NormalizedName = normalized,
                    Description = desc,
                    IsSystemRole = true
                };
                db.Roles.Add(role);
                await db.SaveChangesAsync(ct);
                existingRoles[normalized] = role;
            }

            var assignedIds = role.RolePermissions.Select(rp => rp.PermissionId).ToHashSet();
            foreach (var key in permKeys)
            {
                var perm = existingPermissions[key];
                if (!assignedIds.Contains(perm.Id))
                {
                    db.RolePermissions.Add(new RolePermission { RoleId = role.Id, PermissionId = perm.Id });
                }
            }
        }
        await db.SaveChangesAsync(ct);

        // 3. Seed default Admin user (only if SeedAdmin is enabled and username does not exist yet)
        var opts = seedOptions.Value;
        if (!opts.Enabled) return;

        var normalizedUser = opts.Username.Trim().ToUpperInvariant();
        var adminExists = await db.Users.AnyAsync(u => u.NormalizedUsername == normalizedUser, ct);
        if (adminExists) return;

        if (string.IsNullOrWhiteSpace(opts.Password))
        {
            logger.LogWarning(
                "SeedAdmin:Password is not configured. Skipping default admin user seeding. " +
                "Configure it via user-secrets or environment variables (SeedAdmin__Password).");
            return;
        }

        var adminUser = new AppUser
        {
            Id = "USR-001",
            Username = opts.Username.Trim(),
            NormalizedUsername = normalizedUser,
            FullName = opts.FullName.Trim(),
            Email = opts.Email.Trim(),
            NormalizedEmail = opts.Email.Trim().ToUpperInvariant(),
            Department = opts.Department.Trim(),
            AvatarInitials = BuildInitials(opts.FullName),
            DefaultBranch = opts.DefaultBranch.Trim(),
            IsActive = true,
            PasswordChangedAtUtc = DateTime.UtcNow
        };
        adminUser.PasswordHash = passwordHasher.HashPassword(adminUser, opts.Password);

        var adminRole = existingRoles["BILLING ADMINISTRATOR"];
        adminUser.UserRoles.Add(new UserRole { UserId = adminUser.Id, RoleId = adminRole.Id });

        db.Users.Add(adminUser);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Seeded initial administrator user '{Username}' with role '{Role}'.",
            adminUser.Username, adminRole.Name);
    }

    private static string BuildInitials(string name)
    {
        var parts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0) return "U";
        if (parts.Length == 1) return parts[0][..Math.Min(2, parts[0].Length)].ToUpperInvariant();
        return $"{char.ToUpperInvariant(parts[0][0])}{char.ToUpperInvariant(parts[^1][0])}";
    }
}
