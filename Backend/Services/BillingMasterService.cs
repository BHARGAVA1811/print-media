using Microsoft.EntityFrameworkCore;
using Printmedia.Data;
using Printmedia.DTOs.Masters;

namespace Printmedia.Services;

public interface IBillingMasterService
{
    Task<IReadOnlyList<BranchMasterDto>> GetBranchesAsync(string companyId, bool includeInactive = false, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetClientsAsync(string? companyId, string? branchId, string? status, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetPublishersAsync(string? companyId, string? mediaType, bool includeInactive = true, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetPublicationsAsync(string? companyId, string? supplierId, string? mediaType, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetEditionsAsync(string? companyId, string? publicationId, string? mediaType, string? status, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetPositionsAsync(string? companyId, string? publicationId, string? mediaType, string? status, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetLanguagesAsync(string? status, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetExecutivesAsync(string? companyId, string? branchId, bool includeInactive = true, CancellationToken ct = default);
}

public sealed class BillingMasterService : IBillingMasterService
{
    private readonly AppDbContext _db;

    public BillingMasterService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<BranchMasterDto>> GetBranchesAsync(
        string companyId,
        bool includeInactive = false,
        CancellationToken ct = default)
    {
        var query = _db.Branches.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(b => b.CompanyId == companyId);
        }

        if (!includeInactive)
        {
            query = query.Where(b => b.IsActive);
        }

        return await query
            .OrderBy(b => b.Name)
            .Select(b => new BranchMasterDto
            {
                Id = b.Id,
                CompanyId = b.CompanyId,
                Code = b.Code,
                Name = b.Name,
                IsActive = b.IsActive,
                Status = b.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetClientsAsync(
        string? companyId,
        string? branchId,
        string? status,
        CancellationToken ct = default)
    {
        var query = _db.Clients.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(c => c.CompanyId == companyId);
        }

        if (!string.IsNullOrWhiteSpace(branchId) && !string.Equals(branchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var resolvedBranch = await ResolveBranchKeyAsync(companyId, branchId, ct);
            query = query.Where(c => c.BranchId == branchId || c.BranchId == resolvedBranch);
        }

        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(c => c.IsActive);
        }
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(c => !c.IsActive);
        }

        return await query
            .OrderBy(c => c.Name)
            .Select(c => new BillingMasterOptionDto
            {
                Id = c.Id,
                CompanyId = c.CompanyId,
                BranchId = c.BranchId,
                Code = c.Id,
                Name = c.Name,
                Status = c.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetPublishersAsync(
        string? companyId,
        string? mediaType,
        bool includeInactive = true,
        CancellationToken ct = default)
    {
        var query = _db.Publishers.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(p => p.CompanyId == companyId);
        }

        if (!string.IsNullOrWhiteSpace(mediaType))
        {
            query = query.Where(p => p.MediaType == mediaType);
        }

        if (!includeInactive)
        {
            query = query.Where(p => p.IsActive);
        }

        return await query
            .OrderBy(p => p.Name)
            .Select(p => new BillingMasterOptionDto
            {
                Id = p.Id,
                CompanyId = p.CompanyId,
                Code = p.Code,
                Name = p.Name,
                MediaType = p.MediaType,
                Status = p.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetPublicationsAsync(
        string? companyId,
        string? supplierId,
        string? mediaType,
        CancellationToken ct = default)
    {
        var query = _db.Publications.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(p => p.CompanyId == companyId);
        }

        if (!string.IsNullOrWhiteSpace(supplierId))
        {
            query = query.Where(p => p.SupplierId == supplierId);
        }

        if (!string.IsNullOrWhiteSpace(mediaType))
        {
            query = query.Where(p => p.MediaType == mediaType);
        }

        return await query
            .OrderBy(p => p.Name)
            .Select(p => new BillingMasterOptionDto
            {
                Id = p.Id,
                CompanyId = p.CompanyId,
                SupplierId = p.SupplierId,
                Code = p.Code,
                Name = p.Name,
                MediaType = p.MediaType,
                Status = p.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetEditionsAsync(
        string? companyId,
        string? publicationId,
        string? mediaType,
        string? status,
        CancellationToken ct = default)
    {
        var query = _db.Editions.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
            query = query.Where(e => e.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(publicationId))
            query = query.Where(e => e.PublicationId == publicationId);
        if (!string.IsNullOrWhiteSpace(mediaType))
            query = query.Where(e => e.MediaType == mediaType);
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase))
            query = query.Where(e => e.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase))
            query = query.Where(e => !e.IsActive);

        var items = await query.OrderBy(e => e.Name).ToListAsync(ct);
        var pubIds = items.Select(e => e.PublicationId).Distinct().ToList();
        var pubMap = pubIds.Count == 0
            ? new Dictionary<string, (string SupplierId, string Name)>(StringComparer.Ordinal)
            : await _db.Publications.AsNoTracking()
                .Where(p => pubIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, p => (p.SupplierId, p.Name), ct);

        return items.Select(e =>
        {
            pubMap.TryGetValue(e.PublicationId, out var pub);
            return new BillingMasterOptionDto
            {
                Id = e.Id,
                CompanyId = e.CompanyId,
                SupplierId = pub.SupplierId,
                PublicationId = e.PublicationId,
                PublicationName = pub.Name,
                Code = e.Code,
                Name = e.Name,
                MediaType = e.MediaType,
                Status = e.IsActive ? "Active" : "Inactive"
            };
        }).ToList();
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetPositionsAsync(
        string? companyId,
        string? publicationId,
        string? mediaType,
        string? status,
        CancellationToken ct = default)
    {
        var query = _db.Positions.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
            query = query.Where(p => p.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(publicationId))
            query = query.Where(p => p.PublicationId == publicationId);
        if (!string.IsNullOrWhiteSpace(mediaType))
            query = query.Where(p => p.MediaType == mediaType);
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => p.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => !p.IsActive);

        var items = await query.OrderBy(p => p.Name).ToListAsync(ct);
        var pubIds = items.Select(p => p.PublicationId).Distinct().ToList();
        var pubMap = pubIds.Count == 0
            ? new Dictionary<string, (string SupplierId, string Name)>(StringComparer.Ordinal)
            : await _db.Publications.AsNoTracking()
                .Where(p => pubIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, p => (p.SupplierId, p.Name), ct);

        return items.Select(p =>
        {
            pubMap.TryGetValue(p.PublicationId, out var pub);
            return new BillingMasterOptionDto
            {
                Id = p.Id,
                CompanyId = p.CompanyId,
                SupplierId = pub.SupplierId,
                PublicationId = p.PublicationId,
                PublicationName = pub.Name,
                Code = p.Code,
                Name = p.Name,
                MediaType = p.MediaType,
                Status = p.IsActive ? "Active" : "Inactive"
            };
        }).ToList();
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetLanguagesAsync(
        string? status,
        CancellationToken ct = default)
    {
        var query = _db.Languages.AsNoTracking().AsQueryable();

        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase))
            query = query.Where(l => l.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase))
            query = query.Where(l => !l.IsActive);

        return await query
            .OrderBy(l => l.Name)
            .Select(l => new BillingMasterOptionDto
            {
                Id = l.Id,
                Code = l.Code,
                Name = l.Name,
                Status = l.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetExecutivesAsync(
        string? companyId,
        string? branchId,
        bool includeInactive = true,
        CancellationToken ct = default)
    {
        var query = _db.Executives.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(e => e.CompanyId == companyId);
        }

        if (!includeInactive)
        {
            query = query.Where(e => e.IsActive);
        }

        var list = await query.ToListAsync(ct);
        var preferredBranch = string.IsNullOrWhiteSpace(branchId) || string.Equals(branchId, "ALL", StringComparison.OrdinalIgnoreCase)
            ? null
            : await ResolveBranchKeyAsync(companyId, branchId, ct);

        return list
            .OrderBy(e => preferredBranch != null && (e.BranchId == branchId || e.BranchId == preferredBranch) ? 0 : 1)
            .ThenBy(e => e.Name)
            .Select(e => new BillingMasterOptionDto
            {
                Id = e.Id,
                CompanyId = e.CompanyId,
                BranchId = e.BranchId,
                Code = e.Code,
                Name = e.Name,
                Status = e.IsActive ? "Active" : "Inactive"
            })
            .ToList();
    }

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        return branch?.Name ?? branchId;
    }
}
