using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Masters;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IBillingMasterService
{
    Task<IReadOnlyList<BranchMasterDto>> GetBranchesAsync(string companyId, bool includeInactive = false, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetClientsAsync(string? companyId, string? branchId, string? status, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetPublishersAsync(string? companyId, string? mediaType, bool includeInactive = true, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetSupplierAccountsAsync(string? companyId, bool includeInactive = true, CancellationToken ct = default);
    Task<IReadOnlyList<BillingMasterOptionDto>> GetExecutivesAsync(string? companyId, string? branchId, bool includeInactive = true, CancellationToken ct = default);

    // Publications / Channels
    Task<IReadOnlyList<BillingMasterOptionDto>> GetPublicationsAsync(string? companyId, string? supplierId, string? mediaType, string? status = null, string? search = null, CancellationToken ct = default);
    Task<BillingMasterOptionDto> GetPublicationByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<string> GetNextPublicationCodeAsync(string? companyId, string? mediaType, CancellationToken ct = default);
    Task<BillingMasterOptionDto> CreatePublicationAsync(SavePublicationRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> UpdatePublicationAsync(string id, SavePublicationRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> TogglePublicationStatusAsync(string id, string? explicitStatus, CancellationToken ct = default);
    Task DeletePublicationAsync(string id, CancellationToken ct = default);
    Task<byte[]> ExportPublicationsCsvAsync(string? companyId, string? supplierId, string? mediaType, string? status, string? search, CancellationToken ct = default);

    // Positions / Spots
    Task<IReadOnlyList<BillingMasterOptionDto>> GetPositionsAsync(string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId = null, string? search = null, CancellationToken ct = default);
    Task<BillingMasterOptionDto> GetPositionByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<string> GetNextPositionCodeAsync(string? companyId, string? mediaType, CancellationToken ct = default);
    Task<BillingMasterOptionDto> CreatePositionAsync(SavePositionRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> UpdatePositionAsync(string id, SavePositionRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> TogglePositionStatusAsync(string id, string? explicitStatus, CancellationToken ct = default);
    Task DeletePositionAsync(string id, CancellationToken ct = default);
    Task<byte[]> ExportPositionsCsvAsync(string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId, string? search, CancellationToken ct = default);

    // Editions / Programmes
    Task<IReadOnlyList<BillingMasterOptionDto>> GetEditionsAsync(string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId = null, string? search = null, CancellationToken ct = default);
    Task<BillingMasterOptionDto> GetEditionByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<string> GetNextEditionCodeAsync(string? companyId, string? mediaType, CancellationToken ct = default);
    Task<BillingMasterOptionDto> CreateEditionAsync(SaveEditionRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> UpdateEditionAsync(string id, SaveEditionRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> ToggleEditionStatusAsync(string id, string? explicitStatus, CancellationToken ct = default);
    Task DeleteEditionAsync(string id, CancellationToken ct = default);
    Task<byte[]> ExportEditionsCsvAsync(string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId, string? search, CancellationToken ct = default);

    // Languages
    Task<IReadOnlyList<BillingMasterOptionDto>> GetLanguagesAsync(string? status, string? search = null, CancellationToken ct = default);
    Task<BillingMasterOptionDto> GetLanguageByIdAsync(string id, CancellationToken ct = default);
    Task<string> GetNextLanguageCodeAsync(CancellationToken ct = default);
    Task<BillingMasterOptionDto> CreateLanguageAsync(SaveLanguageRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> UpdateLanguageAsync(string id, SaveLanguageRequestDto request, CancellationToken ct = default);
    Task<BillingMasterOptionDto> ToggleLanguageStatusAsync(string id, string? explicitStatus, CancellationToken ct = default);
    Task DeleteLanguageAsync(string id, CancellationToken ct = default);
    Task<byte[]> ExportLanguagesCsvAsync(string? status, string? search, CancellationToken ct = default);
}

public sealed partial class BillingMasterService : IBillingMasterService
{
    private readonly AppDbContext _db;

    public BillingMasterService(AppDbContext db)
    {
        _db = db;
    }

    // --- Branches / Clients / Publishers / Suppliers / Executives ---

    public async Task<IReadOnlyList<BranchMasterDto>> GetBranchesAsync(
        string companyId, bool includeInactive = false, CancellationToken ct = default)
    {
        var query = _db.Branches.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(b => b.CompanyId == companyId);
        if (!includeInactive) query = query.Where(b => b.IsActive);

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
        string? companyId, string? branchId, string? status, CancellationToken ct = default)
    {
        var query = _db.Clients.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(c => c.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(branchId) && !string.Equals(branchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var resolvedBranch = await ResolveBranchKeyAsync(companyId, branchId, ct);
            query = query.Where(c => c.BranchId == branchId || c.BranchId == resolvedBranch);
        }
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase)) query = query.Where(c => c.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase)) query = query.Where(c => !c.IsActive);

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
        string? companyId, string? mediaType, bool includeInactive = true, CancellationToken ct = default)
    {
        var query = _db.Publishers.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(p => p.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(mediaType)) query = query.Where(p => p.MediaType == mediaType);
        if (!includeInactive) query = query.Where(p => p.IsActive);

        return await query
            .OrderBy(p => p.Name)
            .Select(p => new BillingMasterOptionDto
            {
                Id = p.Id,
                CompanyId = p.CompanyId,
                Code = p.Code,
                Name = p.Name,
                MediaType = p.MediaType,
                AccountCategory = p.MediaType == "Electronic Media" ? "Media Company" : "Publisher",
                Status = p.IsActive ? "Active" : "Inactive"
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetSupplierAccountsAsync(
        string? companyId, bool includeInactive = true, CancellationToken ct = default)
    {
        var map = new Dictionary<string, BillingMasterOptionDto>(StringComparer.OrdinalIgnoreCase);

        var pubQuery = _db.Publishers.AsNoTracking().AsQueryable();
        var accQuery = _db.AccountMasters.AsNoTracking()
            .Where(a => a.AccountCategory == "Publisher" || a.AccountCategory == "Media Company");

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            pubQuery = pubQuery.Where(p => p.CompanyId == companyId);
            accQuery = accQuery.Where(a => a.CompanyId == companyId);
        }
        if (!includeInactive)
        {
            pubQuery = pubQuery.Where(p => p.IsActive);
            accQuery = accQuery.Where(a => a.IsActive);
        }

        foreach (var p in await pubQuery.ToListAsync(ct))
        {
            map[p.Id] = new BillingMasterOptionDto
            {
                Id = p.Id,
                CompanyId = p.CompanyId,
                Code = p.Code,
                Name = p.Name,
                MediaType = p.MediaType,
                AccountCategory = string.Equals(p.MediaType, "Electronic Media", StringComparison.OrdinalIgnoreCase)
                    ? "Media Company" : "Publisher",
                Status = p.IsActive ? "Active" : "Inactive"
            };
        }

        foreach (var a in await accQuery.ToListAsync(ct))
        {
            map[a.Id] = new BillingMasterOptionDto
            {
                Id = a.Id,
                CompanyId = a.CompanyId,
                Code = a.Code,
                Name = a.Name,
                MediaType = a.MediaType ?? (a.AccountCategory == "Media Company" ? "Electronic Media" : "Print Media"),
                AccountCategory = a.AccountCategory,
                Status = a.IsActive ? "Active" : "Inactive"
            };
        }

        return map.Values.OrderBy(s => s.Name, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetExecutivesAsync(
        string? companyId, string? branchId, bool includeInactive = true, CancellationToken ct = default)
    {
        var query = _db.Executives.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(e => e.CompanyId == companyId);
        if (!includeInactive) query = query.Where(e => e.IsActive);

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

    // --- Publications / Channels CRUD ---

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetPublicationsAsync(
        string? companyId, string? supplierId, string? mediaType, string? status = null, string? search = null, CancellationToken ct = default)
    {
        var query = _db.Publications.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(p => p.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(supplierId)) query = query.Where(p => p.SupplierId == supplierId);
        if (!string.IsNullOrWhiteSpace(mediaType) && !string.Equals(mediaType, "all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => p.MediaType == mediaType);
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase)) query = query.Where(p => p.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase)) query = query.Where(p => !p.IsActive);

        var items = await query.OrderBy(p => p.Code).ThenBy(p => p.Name).ToListAsync(ct);
        var supplierMap = await LoadSupplierNameMapAsync(companyId, ct);
        var q = search?.Trim().ToLowerInvariant() ?? string.Empty;

        return items
            .Select(p => MapPublication(p, supplierMap))
            .Where(dto => string.IsNullOrEmpty(q)
                || dto.Code.ToLowerInvariant().Contains(q)
                || dto.Name.ToLowerInvariant().Contains(q)
                || (dto.SupplierName?.ToLowerInvariant().Contains(q) ?? false))
            .ToList();
    }

    public async Task<BillingMasterOptionDto> GetPublicationByIdAsync(string id, string? companyId, CancellationToken ct = default)
    {
        var entity = await _db.Publications.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id && (string.IsNullOrWhiteSpace(companyId) || p.CompanyId == companyId), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "PUBLICATION_NOT_FOUND", "Publication / Channel record not found.");

        var supplierMap = await LoadSupplierNameMapAsync(entity.CompanyId, ct);
        return MapPublication(entity, supplierMap);
    }

    public async Task<string> GetNextPublicationCodeAsync(string? companyId, string? mediaType, CancellationToken ct = default)
    {
        var prefix = NormalizeMediaType(mediaType) == "Electronic Media" ? "CHN" : "PUB";
        var query = _db.Publications.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(p => p.CompanyId == companyId);
        var codes = await query.Select(p => p.Code).ToListAsync(ct);
        return GenerateNextCode(prefix, codes);
    }

    public async Task<BillingMasterOptionDto> CreatePublicationAsync(SavePublicationRequestDto request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            throw new AppException(StatusCodes.Status400BadRequest, "COMPANY_REQUIRED", "Company ID is required.");
        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Publication / Channel Name is required.");
        var supplierId = request.SupplierId?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(supplierId))
            throw new AppException(StatusCodes.Status400BadRequest, "SUPPLIER_REQUIRED", "Publisher / Media Company is required.");

        var mediaType = NormalizeMediaType(request.MediaType);
        var existing = await _db.Publications.AsNoTracking().Where(p => p.CompanyId == request.CompanyId).ToListAsync(ct);

        if (existing.Any(p => p.SupplierId == supplierId && string.Equals(p.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", "A Publication / Channel with this name already exists under the selected Publisher / Media Company.");

        var code = !string.IsNullOrWhiteSpace(request.Code)
            ? request.Code.Trim().ToUpperInvariant()
            : GenerateNextCode(mediaType == "Electronic Media" ? "CHN" : "PUB", existing.Select(p => p.Code));

        if (existing.Any(p => string.Equals(p.Code.Trim(), code, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Record code \"{code}\" already exists in this company.");

        var now = DateTime.UtcNow;
        var entity = new PublicationMaster
        {
            Id = GenerateId(mediaType == "Electronic Media" ? "CHN" : "PUB"),
            CompanyId = request.CompanyId,
            SupplierId = supplierId,
            Code = code,
            Name = name,
            MediaType = mediaType,
            Description = NullIfEmpty(request.Description),
            IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _db.Publications.Add(entity);
        await _db.SaveChangesAsync(ct);

        var supplierMap = await LoadSupplierNameMapAsync(entity.CompanyId, ct);
        return MapPublication(entity, supplierMap);
    }

    public async Task<BillingMasterOptionDto> UpdatePublicationAsync(string id, SavePublicationRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Publications.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "PUBLICATION_NOT_FOUND", "Publication / Channel record not found.");

        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Publication / Channel Name is required.");
        var supplierId = string.IsNullOrWhiteSpace(request.SupplierId) ? entity.SupplierId : request.SupplierId.Trim();
        var mediaType = NormalizeMediaType(string.IsNullOrWhiteSpace(request.MediaType) ? entity.MediaType : request.MediaType);

        var siblings = await _db.Publications.AsNoTracking()
            .Where(p => p.CompanyId == entity.CompanyId && p.Id != id)
            .ToListAsync(ct);

        if (siblings.Any(p => p.SupplierId == supplierId && string.Equals(p.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", "A Publication / Channel with this name already exists under the selected Publisher / Media Company.");

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var nextCode = request.Code.Trim().ToUpperInvariant();
            if (siblings.Any(p => string.Equals(p.Code.Trim(), nextCode, StringComparison.OrdinalIgnoreCase)))
                throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Record code \"{nextCode}\" already exists in this company.");
            entity.Code = nextCode;
        }

        entity.Name = name;
        entity.SupplierId = supplierId;
        entity.MediaType = mediaType;
        entity.Description = NullIfEmpty(request.Description);
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        var supplierMap = await LoadSupplierNameMapAsync(entity.CompanyId, ct);
        return MapPublication(entity, supplierMap);
    }

    public async Task<BillingMasterOptionDto> TogglePublicationStatusAsync(string id, string? explicitStatus, CancellationToken ct = default)
    {
        var entity = await _db.Publications.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "PUBLICATION_NOT_FOUND", "Publication / Channel record not found.");

        entity.IsActive = string.IsNullOrWhiteSpace(explicitStatus)
            ? !entity.IsActive
            : !string.Equals(explicitStatus, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        var supplierMap = await LoadSupplierNameMapAsync(entity.CompanyId, ct);
        return MapPublication(entity, supplierMap);
    }

    public async Task DeletePublicationAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Publications.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "PUBLICATION_NOT_FOUND", "Publication / Channel record not found.");

        var reasons = new List<string>();
        var posCount = await _db.Positions.CountAsync(p => p.PublicationId == id, ct);
        if (posCount > 0) reasons.Add($"{posCount} Position/Spot record(s)");
        var edCount = await _db.Editions.CountAsync(e => e.PublicationId == id, ct);
        if (edCount > 0) reasons.Add($"{edCount} Edition/Programme record(s)");
        var roCount = await _db.ReleaseOrders.CountAsync(r => r.PublicationId == id || r.PublicationOrChannel == entity.Name, ct);
        if (roCount > 0) reasons.Add($"{roCount} Release Order(s)");

        if (reasons.Count > 0)
            throw new AppException(StatusCodes.Status409Conflict, "MASTER_IN_USE", $"Cannot delete: referenced by {string.Join(", ", reasons)}. Deactivate instead.");

        _db.Publications.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<byte[]> ExportPublicationsCsvAsync(
        string? companyId, string? supplierId, string? mediaType, string? status, string? search, CancellationToken ct = default)
    {
        var rows = await GetPublicationsAsync(companyId, supplierId, mediaType, status, search, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Code,Publication / Channel Name,Publisher / Media Company,Media Type,Status");
        foreach (var r in rows)
        {
            sb.Append(Esc(r.Code)).Append(',')
              .Append(Esc(r.Name)).Append(',')
              .Append(Esc(r.SupplierName)).Append(',')
              .Append(Esc(r.MediaType)).Append(',')
              .Append(Esc(r.Status))
              .AppendLine();
        }
        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    // --- Positions / Spots CRUD ---

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetPositionsAsync(
        string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId = null, string? search = null, CancellationToken ct = default)
    {
        var query = _db.Positions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(p => p.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(publicationId)) query = query.Where(p => p.PublicationId == publicationId);
        if (!string.IsNullOrWhiteSpace(mediaType) && !string.Equals(mediaType, "all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => p.MediaType == mediaType);
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase)) query = query.Where(p => p.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase)) query = query.Where(p => !p.IsActive);

        var items = await query.OrderBy(p => p.Code).ThenBy(p => p.Name).ToListAsync(ct);
        var pubMap = await LoadPublicationLookupAsync(items.Select(p => p.PublicationId), ct);
        var supplierMap = await LoadSupplierNameMapAsync(companyId, ct);
        var q = search?.Trim().ToLowerInvariant() ?? string.Empty;

        return items
            .Select(p => MapPosition(p, pubMap, supplierMap))
            .Where(dto => string.IsNullOrWhiteSpace(supplierId) || string.Equals(dto.SupplierId, supplierId, StringComparison.OrdinalIgnoreCase))
            .Where(dto => string.IsNullOrEmpty(q)
                || dto.Code.ToLowerInvariant().Contains(q)
                || dto.Name.ToLowerInvariant().Contains(q)
                || (dto.PublicationName?.ToLowerInvariant().Contains(q) ?? false)
                || (dto.SupplierName?.ToLowerInvariant().Contains(q) ?? false))
            .ToList();
    }

    public async Task<BillingMasterOptionDto> GetPositionByIdAsync(string id, string? companyId, CancellationToken ct = default)
    {
        var entity = await _db.Positions.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id && (string.IsNullOrWhiteSpace(companyId) || p.CompanyId == companyId), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "POSITION_NOT_FOUND", "Position / Spot record not found.");

        var pubMap = await LoadPublicationLookupAsync([entity.PublicationId], ct);
        var supplierMap = await LoadSupplierNameMapAsync(entity.CompanyId, ct);
        return MapPosition(entity, pubMap, supplierMap);
    }

    public async Task<string> GetNextPositionCodeAsync(string? companyId, string? mediaType, CancellationToken ct = default)
    {
        var prefix = NormalizeMediaType(mediaType) == "Electronic Media" ? "SPT" : "POS";
        var query = _db.Positions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(p => p.CompanyId == companyId);
        var codes = await query.Select(p => p.Code).ToListAsync(ct);
        return GenerateNextCode(prefix, codes);
    }

    public async Task<BillingMasterOptionDto> CreatePositionAsync(SavePositionRequestDto request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            throw new AppException(StatusCodes.Status400BadRequest, "COMPANY_REQUIRED", "Company ID is required.");
        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Position / Spot name is required.");
        var pub = await _db.Publications.AsNoTracking().FirstOrDefaultAsync(p => p.Id == request.PublicationId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "PUBLICATION_NOT_FOUND", "Selected Publication / Channel does not exist.");

        var mediaType = NormalizeMediaType(request.MediaType);
        var existing = await _db.Positions.AsNoTracking().Where(p => p.CompanyId == request.CompanyId).ToListAsync(ct);

        if (existing.Any(p => p.PublicationId == pub.Id && string.Equals(p.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", "This Position / Spot already exists under the selected Publication / Channel.");

        var code = !string.IsNullOrWhiteSpace(request.Code)
            ? request.Code.Trim().ToUpperInvariant()
            : GenerateNextCode(mediaType == "Electronic Media" ? "SPT" : "POS", existing.Select(p => p.Code));

        if (existing.Any(p => string.Equals(p.Code.Trim(), code, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Code \"{code}\" already exists in this company.");

        var now = DateTime.UtcNow;
        var entity = new PositionMaster
        {
            Id = GenerateId("POS"),
            CompanyId = request.CompanyId,
            SupplierId = string.IsNullOrWhiteSpace(request.SupplierId) ? pub.SupplierId : request.SupplierId.Trim(),
            PublicationId = pub.Id,
            Code = code,
            Name = name,
            MediaType = mediaType,
            Description = NullIfEmpty(request.Description),
            IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _db.Positions.Add(entity);
        await _db.SaveChangesAsync(ct);
        return await GetPositionByIdAsync(entity.Id, entity.CompanyId, ct);
    }

    public async Task<BillingMasterOptionDto> UpdatePositionAsync(string id, SavePositionRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Positions.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "POSITION_NOT_FOUND", "Position / Spot record not found.");

        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Position / Spot name is required.");
        var pubId = string.IsNullOrWhiteSpace(request.PublicationId) ? entity.PublicationId : request.PublicationId.Trim();
        var pub = await _db.Publications.AsNoTracking().FirstOrDefaultAsync(p => p.Id == pubId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "PUBLICATION_NOT_FOUND", "Selected Publication / Channel does not exist.");

        var siblings = await _db.Positions.AsNoTracking()
            .Where(p => p.CompanyId == entity.CompanyId && p.Id != id)
            .ToListAsync(ct);

        if (siblings.Any(p => p.PublicationId == pub.Id && string.Equals(p.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", "This Position / Spot already exists under the selected Publication / Channel.");

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var nextCode = request.Code.Trim().ToUpperInvariant();
            if (siblings.Any(p => string.Equals(p.Code.Trim(), nextCode, StringComparison.OrdinalIgnoreCase)))
                throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Code \"{nextCode}\" already exists in this company.");
            entity.Code = nextCode;
        }

        entity.Name = name;
        entity.SupplierId = string.IsNullOrWhiteSpace(request.SupplierId) ? pub.SupplierId : request.SupplierId.Trim();
        entity.PublicationId = pub.Id;
        entity.MediaType = NormalizeMediaType(string.IsNullOrWhiteSpace(request.MediaType) ? entity.MediaType : request.MediaType);
        entity.Description = NullIfEmpty(request.Description);
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return await GetPositionByIdAsync(entity.Id, entity.CompanyId, ct);
    }

    public async Task<BillingMasterOptionDto> TogglePositionStatusAsync(string id, string? explicitStatus, CancellationToken ct = default)
    {
        var entity = await _db.Positions.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "POSITION_NOT_FOUND", "Position / Spot record not found.");

        entity.IsActive = string.IsNullOrWhiteSpace(explicitStatus)
            ? !entity.IsActive
            : !string.Equals(explicitStatus, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return await GetPositionByIdAsync(entity.Id, entity.CompanyId, ct);
    }

    public async Task DeletePositionAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Positions.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "POSITION_NOT_FOUND", "Position / Spot record not found.");

        _db.Positions.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<byte[]> ExportPositionsCsvAsync(
        string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId, string? search, CancellationToken ct = default)
    {
        var rows = await GetPositionsAsync(companyId, publicationId, mediaType, status, supplierId, search, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Code,Position / Spot Name,Publisher / Media Company,Publication / Channel,Media Type,Status");
        foreach (var r in rows)
        {
            sb.Append(Esc(r.Code)).Append(',')
              .Append(Esc(r.Name)).Append(',')
              .Append(Esc(r.SupplierName)).Append(',')
              .Append(Esc(r.PublicationName)).Append(',')
              .Append(Esc(r.MediaType)).Append(',')
              .Append(Esc(r.Status))
              .AppendLine();
        }
        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    // --- Editions / Programmes CRUD ---

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetEditionsAsync(
        string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId = null, string? search = null, CancellationToken ct = default)
    {
        var query = _db.Editions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(e => e.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(publicationId)) query = query.Where(e => e.PublicationId == publicationId);
        if (!string.IsNullOrWhiteSpace(mediaType) && !string.Equals(mediaType, "all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(e => e.MediaType == mediaType);
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase)) query = query.Where(e => e.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase)) query = query.Where(e => !e.IsActive);

        var items = await query.OrderBy(e => e.Code).ThenBy(e => e.Name).ToListAsync(ct);
        var pubMap = await LoadPublicationLookupAsync(items.Select(e => e.PublicationId), ct);
        var supplierMap = await LoadSupplierNameMapAsync(companyId, ct);
        var q = search?.Trim().ToLowerInvariant() ?? string.Empty;

        return items
            .Select(e => MapEdition(e, pubMap, supplierMap))
            .Where(dto => string.IsNullOrWhiteSpace(supplierId) || string.Equals(dto.SupplierId, supplierId, StringComparison.OrdinalIgnoreCase))
            .Where(dto => string.IsNullOrEmpty(q)
                || dto.Code.ToLowerInvariant().Contains(q)
                || dto.Name.ToLowerInvariant().Contains(q)
                || (dto.PublicationName?.ToLowerInvariant().Contains(q) ?? false)
                || (dto.SupplierName?.ToLowerInvariant().Contains(q) ?? false))
            .ToList();
    }

    public async Task<BillingMasterOptionDto> GetEditionByIdAsync(string id, string? companyId, CancellationToken ct = default)
    {
        var entity = await _db.Editions.AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == id && (string.IsNullOrWhiteSpace(companyId) || e.CompanyId == companyId), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EDITION_NOT_FOUND", "Edition / Programme record not found.");

        var pubMap = await LoadPublicationLookupAsync([entity.PublicationId], ct);
        var supplierMap = await LoadSupplierNameMapAsync(entity.CompanyId, ct);
        return MapEdition(entity, pubMap, supplierMap);
    }

    public async Task<string> GetNextEditionCodeAsync(string? companyId, string? mediaType, CancellationToken ct = default)
    {
        var prefix = NormalizeMediaType(mediaType) == "Electronic Media" ? "PRG" : "EDT";
        var query = _db.Editions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(companyId)) query = query.Where(e => e.CompanyId == companyId);
        var codes = await query.Select(e => e.Code).ToListAsync(ct);
        return GenerateNextCode(prefix, codes);
    }

    public async Task<BillingMasterOptionDto> CreateEditionAsync(SaveEditionRequestDto request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            throw new AppException(StatusCodes.Status400BadRequest, "COMPANY_REQUIRED", "Company ID is required.");
        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Edition / Programme name is required.");
        var pub = await _db.Publications.AsNoTracking().FirstOrDefaultAsync(p => p.Id == request.PublicationId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "PUBLICATION_NOT_FOUND", "Selected Publication / Channel does not exist.");

        var mediaType = NormalizeMediaType(request.MediaType);
        var existing = await _db.Editions.AsNoTracking().Where(e => e.CompanyId == request.CompanyId).ToListAsync(ct);

        if (existing.Any(e => e.PublicationId == pub.Id && string.Equals(e.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", "This Edition / Programme already exists under the selected Publication / Channel.");

        var code = !string.IsNullOrWhiteSpace(request.Code)
            ? request.Code.Trim().ToUpperInvariant()
            : GenerateNextCode(mediaType == "Electronic Media" ? "PRG" : "EDT", existing.Select(e => e.Code));

        if (existing.Any(e => string.Equals(e.Code.Trim(), code, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Code \"{code}\" already exists in this company.");

        var now = DateTime.UtcNow;
        var entity = new EditionMaster
        {
            Id = GenerateId("ED"),
            CompanyId = request.CompanyId,
            SupplierId = string.IsNullOrWhiteSpace(request.SupplierId) ? pub.SupplierId : request.SupplierId.Trim(),
            PublicationId = pub.Id,
            Code = code,
            Name = name,
            MediaType = mediaType,
            Description = NullIfEmpty(request.Description),
            IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _db.Editions.Add(entity);
        await _db.SaveChangesAsync(ct);
        return await GetEditionByIdAsync(entity.Id, entity.CompanyId, ct);
    }

    public async Task<BillingMasterOptionDto> UpdateEditionAsync(string id, SaveEditionRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Editions.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EDITION_NOT_FOUND", "Edition / Programme record not found.");

        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Edition / Programme name is required.");
        var pubId = string.IsNullOrWhiteSpace(request.PublicationId) ? entity.PublicationId : request.PublicationId.Trim();
        var pub = await _db.Publications.AsNoTracking().FirstOrDefaultAsync(p => p.Id == pubId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "PUBLICATION_NOT_FOUND", "Selected Publication / Channel does not exist.");

        var siblings = await _db.Editions.AsNoTracking()
            .Where(e => e.CompanyId == entity.CompanyId && e.Id != id)
            .ToListAsync(ct);

        if (siblings.Any(e => e.PublicationId == pub.Id && string.Equals(e.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", "This Edition / Programme already exists under the selected Publication / Channel.");

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var nextCode = request.Code.Trim().ToUpperInvariant();
            if (siblings.Any(e => string.Equals(e.Code.Trim(), nextCode, StringComparison.OrdinalIgnoreCase)))
                throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Code \"{nextCode}\" already exists in this company.");
            entity.Code = nextCode;
        }

        entity.Name = name;
        entity.SupplierId = string.IsNullOrWhiteSpace(request.SupplierId) ? pub.SupplierId : request.SupplierId.Trim();
        entity.PublicationId = pub.Id;
        entity.MediaType = NormalizeMediaType(string.IsNullOrWhiteSpace(request.MediaType) ? entity.MediaType : request.MediaType);
        entity.Description = NullIfEmpty(request.Description);
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return await GetEditionByIdAsync(entity.Id, entity.CompanyId, ct);
    }

    public async Task<BillingMasterOptionDto> ToggleEditionStatusAsync(string id, string? explicitStatus, CancellationToken ct = default)
    {
        var entity = await _db.Editions.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EDITION_NOT_FOUND", "Edition / Programme record not found.");

        entity.IsActive = string.IsNullOrWhiteSpace(explicitStatus)
            ? !entity.IsActive
            : !string.Equals(explicitStatus, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return await GetEditionByIdAsync(entity.Id, entity.CompanyId, ct);
    }

    public async Task DeleteEditionAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Editions.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "EDITION_NOT_FOUND", "Edition / Programme record not found.");

        var roCount = await _db.ReleaseOrders.CountAsync(r => r.ProgrammeId == id || r.EditionOrProgramme == entity.Name, ct);
        if (roCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "MASTER_IN_USE", $"Cannot delete: referenced by {roCount} Release Order(s). Deactivate instead.");

        _db.Editions.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<byte[]> ExportEditionsCsvAsync(
        string? companyId, string? publicationId, string? mediaType, string? status, string? supplierId, string? search, CancellationToken ct = default)
    {
        var rows = await GetEditionsAsync(companyId, publicationId, mediaType, status, supplierId, search, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Code,Edition / Programme Name,Publisher / Media Company,Publication / Channel,Media Type,Status");
        foreach (var r in rows)
        {
            sb.Append(Esc(r.Code)).Append(',')
              .Append(Esc(r.Name)).Append(',')
              .Append(Esc(r.SupplierName)).Append(',')
              .Append(Esc(r.PublicationName)).Append(',')
              .Append(Esc(r.MediaType)).Append(',')
              .Append(Esc(r.Status))
              .AppendLine();
        }
        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    // --- Languages CRUD ---

    public async Task<IReadOnlyList<BillingMasterOptionDto>> GetLanguagesAsync(
        string? status, string? search = null, CancellationToken ct = default)
    {
        var query = _db.Languages.AsNoTracking().AsQueryable();
        if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase)) query = query.Where(l => l.IsActive);
        else if (string.Equals(status, "Inactive", StringComparison.OrdinalIgnoreCase)) query = query.Where(l => !l.IsActive);

        var items = await query.OrderBy(l => l.Code).ThenBy(l => l.Name).ToListAsync(ct);
        var q = search?.Trim().ToLowerInvariant() ?? string.Empty;

        return items
            .Select(MapLanguage)
            .Where(dto => string.IsNullOrEmpty(q)
                || dto.Code.ToLowerInvariant().Contains(q)
                || dto.Name.ToLowerInvariant().Contains(q))
            .ToList();
    }

    public async Task<BillingMasterOptionDto> GetLanguageByIdAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Languages.AsNoTracking().FirstOrDefaultAsync(l => l.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LANGUAGE_NOT_FOUND", "Language record not found.");
        return MapLanguage(entity);
    }

    public async Task<string> GetNextLanguageCodeAsync(CancellationToken ct = default)
    {
        var codes = await _db.Languages.AsNoTracking().Select(l => l.Code).ToListAsync(ct);
        return GenerateNextCode("LNG", codes);
    }

    public async Task<BillingMasterOptionDto> CreateLanguageAsync(SaveLanguageRequestDto request, CancellationToken ct = default)
    {
        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Language Name is required.");

        var existing = await _db.Languages.AsNoTracking().ToListAsync(ct);
        if (existing.Any(l => string.Equals(l.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", $"Language \"{name}\" already exists (case-insensitive check).");

        var code = !string.IsNullOrWhiteSpace(request.Code)
            ? request.Code.Trim().ToUpperInvariant()
            : GenerateNextCode("LNG", existing.Select(l => l.Code));

        if (existing.Any(l => string.Equals(l.Code.Trim(), code, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Language code \"{code}\" already exists.");

        var now = DateTime.UtcNow;
        var entity = new LanguageMaster
        {
            Id = GenerateId("LNG"),
            Code = code,
            Name = name,
            IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _db.Languages.Add(entity);
        await _db.SaveChangesAsync(ct);
        return MapLanguage(entity);
    }

    public async Task<BillingMasterOptionDto> UpdateLanguageAsync(string id, SaveLanguageRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Languages.FirstOrDefaultAsync(l => l.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LANGUAGE_NOT_FOUND", "Language record not found.");

        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(name))
            throw new AppException(StatusCodes.Status400BadRequest, "NAME_REQUIRED", "Language Name is required.");

        var siblings = await _db.Languages.AsNoTracking().Where(l => l.Id != id).ToListAsync(ct);
        if (siblings.Any(l => string.Equals(l.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_NAME", $"Language \"{name}\" already exists.");

        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();
        if (siblings.Any(l => string.Equals(l.Code.Trim(), code, StringComparison.OrdinalIgnoreCase)))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CODE", $"Language code \"{code}\" already exists.");

        entity.Code = code;
        entity.Name = name;
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return MapLanguage(entity);
    }

    public async Task<BillingMasterOptionDto> ToggleLanguageStatusAsync(string id, string? explicitStatus, CancellationToken ct = default)
    {
        var entity = await _db.Languages.FirstOrDefaultAsync(l => l.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LANGUAGE_NOT_FOUND", "Language record not found.");

        entity.IsActive = string.IsNullOrWhiteSpace(explicitStatus)
            ? !entity.IsActive
            : !string.Equals(explicitStatus, "Inactive", StringComparison.OrdinalIgnoreCase);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return MapLanguage(entity);
    }

    public async Task DeleteLanguageAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Languages.FirstOrDefaultAsync(l => l.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "LANGUAGE_NOT_FOUND", "Language record not found.");

        _db.Languages.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<byte[]> ExportLanguagesCsvAsync(string? status, string? search, CancellationToken ct = default)
    {
        var rows = await GetLanguagesAsync(status, search, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Code,Language Name,Status");
        foreach (var r in rows)
        {
            sb.Append(Esc(r.Code)).Append(',')
              .Append(Esc(r.Name)).Append(',')
              .Append(Esc(r.Status))
              .AppendLine();
        }
        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    // --- Helpers ---

    private async Task<Dictionary<string, string>> LoadSupplierNameMapAsync(string? companyId, CancellationToken ct)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var pubs = await _db.Publishers.AsNoTracking()
            .Where(p => string.IsNullOrWhiteSpace(companyId) || p.CompanyId == companyId)
            .Select(p => new { p.Id, p.Name })
            .ToListAsync(ct);
        foreach (var p in pubs) map[p.Id] = p.Name;

        var accs = await _db.AccountMasters.AsNoTracking()
            .Where(a => (a.AccountCategory == "Publisher" || a.AccountCategory == "Media Company")
                     && (string.IsNullOrWhiteSpace(companyId) || a.CompanyId == companyId))
            .Select(a => new { a.Id, a.Name })
            .ToListAsync(ct);
        foreach (var a in accs) map[a.Id] = a.Name;
        return map;
    }

    private async Task<Dictionary<string, (string SupplierId, string Name)>> LoadPublicationLookupAsync(IEnumerable<string> pubIds, CancellationToken ct)
    {
        var ids = pubIds.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        if (ids.Count == 0) return new Dictionary<string, (string, string)>(StringComparer.OrdinalIgnoreCase);

        var pubs = await _db.Publications.AsNoTracking()
            .Where(p => ids.Contains(p.Id))
            .Select(p => new { p.Id, p.SupplierId, p.Name })
            .ToListAsync(ct);

        return pubs.ToDictionary(p => p.Id, p => (p.SupplierId, p.Name), StringComparer.OrdinalIgnoreCase);
    }

    private static BillingMasterOptionDto MapPublication(PublicationMaster p, Dictionary<string, string> supplierMap) => new()
    {
        Id = p.Id,
        CompanyId = p.CompanyId,
        SupplierId = p.SupplierId,
        SupplierName = supplierMap.GetValueOrDefault(p.SupplierId, p.SupplierId),
        Code = p.Code,
        Name = p.Name,
        MediaType = p.MediaType,
        Description = p.Description ?? string.Empty,
        Status = p.IsActive ? "Active" : "Inactive",
        CreatedAt = p.CreatedAtUtc?.ToString("O"),
        UpdatedAt = p.UpdatedAtUtc?.ToString("O")
    };

    private static BillingMasterOptionDto MapPosition(
        PositionMaster p,
        Dictionary<string, (string SupplierId, string Name)> pubMap,
        Dictionary<string, string> supplierMap)
    {
        pubMap.TryGetValue(p.PublicationId, out var pub);
        var supId = !string.IsNullOrWhiteSpace(p.SupplierId) ? p.SupplierId! : pub.SupplierId ?? string.Empty;
        return new BillingMasterOptionDto
        {
            Id = p.Id,
            CompanyId = p.CompanyId,
            SupplierId = supId,
            SupplierName = supplierMap.GetValueOrDefault(supId, supId),
            PublicationId = p.PublicationId,
            PublicationName = !string.IsNullOrWhiteSpace(pub.Name) ? pub.Name : p.PublicationId,
            Code = p.Code,
            Name = p.Name,
            MediaType = p.MediaType,
            Description = p.Description ?? string.Empty,
            Status = p.IsActive ? "Active" : "Inactive",
            CreatedAt = p.CreatedAtUtc?.ToString("O"),
            UpdatedAt = p.UpdatedAtUtc?.ToString("O")
        };
    }

    private static BillingMasterOptionDto MapEdition(
        EditionMaster e,
        Dictionary<string, (string SupplierId, string Name)> pubMap,
        Dictionary<string, string> supplierMap)
    {
        pubMap.TryGetValue(e.PublicationId, out var pub);
        var supId = !string.IsNullOrWhiteSpace(e.SupplierId) ? e.SupplierId! : pub.SupplierId ?? string.Empty;
        return new BillingMasterOptionDto
        {
            Id = e.Id,
            CompanyId = e.CompanyId,
            SupplierId = supId,
            SupplierName = supplierMap.GetValueOrDefault(supId, supId),
            PublicationId = e.PublicationId,
            PublicationName = !string.IsNullOrWhiteSpace(pub.Name) ? pub.Name : e.PublicationId,
            Code = e.Code,
            Name = e.Name,
            MediaType = e.MediaType,
            Description = e.Description ?? string.Empty,
            Status = e.IsActive ? "Active" : "Inactive",
            CreatedAt = e.CreatedAtUtc?.ToString("O"),
            UpdatedAt = e.UpdatedAtUtc?.ToString("O")
        };
    }

    private static BillingMasterOptionDto MapLanguage(LanguageMaster l) => new()
    {
        Id = l.Id,
        Code = l.Code,
        Name = l.Name,
        Status = l.IsActive ? "Active" : "Inactive",
        CreatedAt = l.CreatedAtUtc?.ToString("O"),
        UpdatedAt = l.UpdatedAtUtc?.ToString("O")
    };

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);
        return branch?.Name ?? branchId;
    }

    private static string NormalizeMediaType(string? mediaType)
        => string.Equals(mediaType?.Trim(), "Electronic Media", StringComparison.OrdinalIgnoreCase)
            || string.Equals(mediaType?.Trim(), "Electronic", StringComparison.OrdinalIgnoreCase)
            ? "Electronic Media"
            : "Print Media";

    private static string GenerateNextCode(string prefix, IEnumerable<string> existingCodes)
    {
        int max = 0;
        foreach (var code in existingCodes)
        {
            if (string.IsNullOrWhiteSpace(code)) continue;
            if (!code.StartsWith($"{prefix}-", StringComparison.OrdinalIgnoreCase)) continue;
            var match = CodeDigitsRegex().Match(code);
            if (match.Success && int.TryParse(match.Groups[1].Value, out var num) && num > max)
                max = num;
        }
        return $"{prefix}-{(max + 1):D3}";
    }

    private static string GenerateId(string prefix)
        => $"{prefix}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}-{Guid.NewGuid().ToString("N")[..4].ToUpperInvariant()}";

    private static string? NullIfEmpty(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string Esc(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r'))
            return $"\"{s.Replace("\"", "\"\"")}\"";
        return s;
    }

    [GeneratedRegex(@"(\d+)$")]
    private static partial Regex CodeDigitsRegex();
}
