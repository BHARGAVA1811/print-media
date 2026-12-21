using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Branches;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IBranchService
{
    Task<IReadOnlyList<BranchDto>> GetBranchesAsync(string userId, string companyId, BranchQueryDto query, CancellationToken ct = default);
    Task<BranchDto> GetBranchByIdAsync(string userId, string companyId, string branchId, CancellationToken ct = default);
    Task<BranchDto> CreateBranchAsync(string userId, string companyId, CreateBranchRequestDto request, CancellationToken ct = default);
    Task<BranchDto> UpdateBranchAsync(string userId, string companyId, string branchId, UpdateBranchRequestDto request, string? ifMatch, CancellationToken ct = default);
    Task<BranchDto> UpdateBranchStatusAsync(string userId, string companyId, string branchId, UpdateBranchStatusRequestDto request, CancellationToken ct = default);
}

public sealed partial class BranchService : IBranchService
{
    private static readonly HashSet<string> ValidBranchTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Head Office", "Regional Office", "Branch Office"
    };

    private static readonly HashSet<string> ValidGstStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Same as Company", "Separate GSTIN", "Unregistered"
    };

    private readonly AppDbContext _db;

    public BranchService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<BranchDto>> GetBranchesAsync(
        string userId,
        string companyId,
        BranchQueryDto query,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: false, ct);

        var branchesQuery = _db.Branches
            .AsNoTracking()
            .Where(b => b.CompanyId == company.Id);

        if (query.ActiveOnly)
        {
            branchesQuery = branchesQuery.Where(b => b.IsActive);
        }

        var statusFilter = (query.Status ?? string.Empty).Trim().ToLowerInvariant();
        if (statusFilter is "active")
        {
            branchesQuery = branchesQuery.Where(b => b.IsActive);
        }
        else if (statusFilter is "inactive")
        {
            branchesQuery = branchesQuery.Where(b => !b.IsActive);
        }
        else if (!string.IsNullOrEmpty(statusFilter) && statusFilter != "all")
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS_FILTER", "Status filter must be one of: all, active, inactive.");
        }

        var branches = await branchesQuery
            .OrderByDescending(b => b.IsHeadOffice)
            .ThenByDescending(b => b.IsDefault)
            .ThenBy(b => b.Name)
            .ToListAsync(ct);

        if (!string.IsNullOrWhiteSpace(query.State))
        {
            var st = query.State.Trim();
            branches = branches.Where(b => string.Equals(b.StateName, st, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.City))
        {
            var ctName = query.City.Trim();
            branches = branches.Where(b => string.Equals(b.CityName, ctName, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.BranchType))
        {
            var bt = query.BranchType.Trim();
            branches = branches.Where(b => string.Equals(b.BranchType, bt, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            branches = branches.Where(b =>
                ContainsIgnoreCase(b.Name, s) ||
                ContainsIgnoreCase(b.Code, s) ||
                ContainsIgnoreCase(b.ShortName, s) ||
                ContainsIgnoreCase(b.CityName, s) ||
                ContainsIgnoreCase(b.StateName, s) ||
                ContainsIgnoreCase(b.ManagerName, s) ||
                ContainsIgnoreCase(b.Gstin, s)).ToList();
        }

        return branches.Select(MapDto).ToList();
    }

    public async Task<BranchDto> GetBranchByIdAsync(
        string userId,
        string companyId,
        string branchId,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: false, ct);
        var branch = await _db.Branches
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.CompanyId == company.Id && b.Id == branchId.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "BRANCH_NOT_FOUND", $"Branch '{branchId}' was not found.");

        return MapDto(branch);
    }

    public async Task<BranchDto> CreateBranchAsync(
        string userId,
        string companyId,
        CreateBranchRequestDto request,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: true, ct);
        var existingBranches = await _db.Branches
            .Where(b => b.CompanyId == company.Id)
            .ToListAsync(ct);

        var normalized = await ValidateAndNormalizeAsync(request, company, existingBranches, excludeBranchId: null, ct);

        if (normalized.IsHeadOffice && normalized.ReplaceHeadOffice)
        {
            foreach (var prevHo in existingBranches.Where(b => b.IsHeadOffice || string.Equals(b.BranchType, "Head Office", StringComparison.OrdinalIgnoreCase)))
            {
                prevHo.IsHeadOffice = false;
                prevHo.BranchType = "Branch Office";
                prevHo.UpdatedAtUtc = DateTime.UtcNow;
                prevHo.UpdatedBy = userId;
            }
        }

        if (normalized.IsDefault)
        {
            foreach (var sibling in existingBranches.Where(b => b.IsDefault))
            {
                sibling.IsDefault = false;
                sibling.UpdatedAtUtc = DateTime.UtcNow;
                sibling.UpdatedBy = userId;
            }
            company.DefaultBranch = normalized.Name;
        }

        var now = DateTime.UtcNow;
        var branchId = GenerateUniqueBranchId(company.Id, normalized.Code, existingBranches);

        var branch = new Branch
        {
            Id = branchId,
            CompanyId = company.Id,
            Code = normalized.Code,
            Name = normalized.Name,
            ShortName = normalized.ShortName,
            BranchType = normalized.BranchType,
            IsHeadOffice = normalized.IsHeadOffice,
            IsDefault = normalized.IsDefault,
            ManagerName = normalized.ManagerName,
            ContactPerson = normalized.ContactPerson,
            Mobile = normalized.Mobile,
            AlternateMobile = normalized.AlternateMobile,
            Email = normalized.Email,
            Landline = normalized.Landline,
            AddressLine1 = normalized.AddressLine1,
            AddressLine2 = normalized.AddressLine2,
            CountryId = normalized.CountryId,
            CountryName = normalized.Country,
            StateId = normalized.StateId,
            StateName = normalized.State,
            StateCode = normalized.StateCode,
            DistrictId = normalized.DistrictId,
            DistrictName = normalized.District,
            CityId = normalized.CityId,
            CityName = normalized.City,
            PinCode = normalized.PinCode,
            Location = normalized.Location,
            GstRegistrationStatus = normalized.GstRegistrationStatus,
            Gstin = normalized.Gstin,
            Pan = normalized.Pan,
            OpeningDate = normalized.OpeningDate,
            Remarks = normalized.Remarks,
            LegacyBranchKey = normalized.Name,
            IsActive = normalized.IsActive,
            CreatedAtUtc = now,
            CreatedBy = userId,
            RowVersion = Guid.NewGuid().ToString("N")
        };

        _db.Branches.Add(branch);
        await _db.SaveChangesAsync(ct);

        return MapDto(branch);
    }

    public async Task<BranchDto> UpdateBranchAsync(
        string userId,
        string companyId,
        string branchId,
        UpdateBranchRequestDto request,
        string? ifMatch,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: true, ct);
        var existingBranches = await _db.Branches
            .Where(b => b.CompanyId == company.Id)
            .ToListAsync(ct);

        var branch = existingBranches.FirstOrDefault(b => b.Id == branchId.Trim())
            ?? throw new AppException(StatusCodes.Status404NotFound, "BRANCH_NOT_FOUND", $"Branch '{branchId}' was not found.");

        // Support lightweight { setDefault: true } shortcut from Branch Management table
        if (request.SetDefault == true &&
            string.IsNullOrWhiteSpace(request.BranchName) &&
            string.IsNullOrWhiteSpace(request.Name))
        {
            if (!branch.IsActive)
            {
                throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "An Inactive branch cannot be set as the Default Branch.");
            }

            foreach (var sibling in existingBranches)
            {
                sibling.IsDefault = sibling.Id == branch.Id;
                sibling.UpdatedAtUtc = DateTime.UtcNow;
                sibling.UpdatedBy = userId;
            }
            branch.RowVersion = Guid.NewGuid().ToString("N");
            company.DefaultBranch = branch.Name;
            await _db.SaveChangesAsync(ct);
            return MapDto(branch);
        }

        var expectedVersion = !string.IsNullOrWhiteSpace(ifMatch)
            ? ifMatch.Trim().Trim('"')
            : request.RowVersion?.Trim();

        if (!string.IsNullOrWhiteSpace(expectedVersion) &&
            !string.Equals(branch.RowVersion, expectedVersion, StringComparison.Ordinal))
        {
            throw new AppException(StatusCodes.Status412PreconditionFailed, "CONCURRENCY_CONFLICT",
                "This branch record was modified by another request. Please refresh and try again.");
        }

        var normalized = await ValidateAndNormalizeAsync(request, company, existingBranches, excludeBranchId: branch.Id, ct);

        if (normalized.IsHeadOffice && normalized.ReplaceHeadOffice)
        {
            foreach (var prevHo in existingBranches.Where(b => b.Id != branch.Id && (b.IsHeadOffice || string.Equals(b.BranchType, "Head Office", StringComparison.OrdinalIgnoreCase))))
            {
                prevHo.IsHeadOffice = false;
                prevHo.BranchType = "Branch Office";
                prevHo.UpdatedAtUtc = DateTime.UtcNow;
                prevHo.UpdatedBy = userId;
            }
        }

        if (normalized.IsDefault)
        {
            foreach (var sibling in existingBranches.Where(b => b.Id != branch.Id && b.IsDefault))
            {
                sibling.IsDefault = false;
                sibling.UpdatedAtUtc = DateTime.UtcNow;
                sibling.UpdatedBy = userId;
            }
            company.DefaultBranch = normalized.Name;
        }
        else if (branch.IsDefault && string.Equals(company.DefaultBranch, branch.Name, StringComparison.OrdinalIgnoreCase))
        {
            var fallback = existingBranches.FirstOrDefault(b => b.Id != branch.Id && b.IsActive);
            if (fallback is not null)
            {
                fallback.IsDefault = true;
                company.DefaultBranch = fallback.Name;
            }
        }

        branch.Code = normalized.Code;
        branch.Name = normalized.Name;
        branch.ShortName = normalized.ShortName;
        branch.BranchType = normalized.BranchType;
        branch.IsHeadOffice = normalized.IsHeadOffice;
        branch.IsDefault = normalized.IsDefault;
        branch.ManagerName = normalized.ManagerName;
        branch.ContactPerson = normalized.ContactPerson;
        branch.Mobile = normalized.Mobile;
        branch.AlternateMobile = normalized.AlternateMobile;
        branch.Email = normalized.Email;
        branch.Landline = normalized.Landline;
        branch.AddressLine1 = normalized.AddressLine1;
        branch.AddressLine2 = normalized.AddressLine2;
        branch.CountryId = normalized.CountryId;
        branch.CountryName = normalized.Country;
        branch.StateId = normalized.StateId;
        branch.StateName = normalized.State;
        branch.StateCode = normalized.StateCode;
        branch.DistrictId = normalized.DistrictId;
        branch.DistrictName = normalized.District;
        branch.CityId = normalized.CityId;
        branch.CityName = normalized.City;
        branch.PinCode = normalized.PinCode;
        branch.Location = normalized.Location;
        branch.GstRegistrationStatus = normalized.GstRegistrationStatus;
        branch.Gstin = normalized.Gstin;
        branch.Pan = normalized.Pan;
        branch.OpeningDate = normalized.OpeningDate;
        branch.Remarks = normalized.Remarks;
        branch.IsActive = normalized.IsActive;
        branch.UpdatedAtUtc = DateTime.UtcNow;
        branch.UpdatedBy = userId;
        branch.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);
        return MapDto(branch);
    }

    public async Task<BranchDto> UpdateBranchStatusAsync(
        string userId,
        string companyId,
        string branchId,
        UpdateBranchStatusRequestDto request,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: true, ct);
        var existingBranches = await _db.Branches
            .Where(b => b.CompanyId == company.Id)
            .ToListAsync(ct);

        var branch = existingBranches.FirstOrDefault(b => b.Id == branchId.Trim())
            ?? throw new AppException(StatusCodes.Status404NotFound, "BRANCH_NOT_FOUND", $"Branch '{branchId}' was not found.");

        bool targetActive;
        if (request.IsActive.HasValue)
        {
            targetActive = request.IsActive.Value;
        }
        else if (!string.IsNullOrWhiteSpace(request.Status))
        {
            if (string.Equals(request.Status.Trim(), "Active", StringComparison.OrdinalIgnoreCase))
                targetActive = true;
            else if (string.Equals(request.Status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase))
                targetActive = false;
            else
                throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "Status must be Active or Inactive.");
        }
        else
        {
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "Either status or isActive is required.");
        }

        if (!targetActive && branch.IsDefault)
        {
            var otherActive = existingBranches.Where(b => b.Id != branch.Id && b.IsActive).ToList();
            if (otherActive.Count == 0)
            {
                throw new AppException(StatusCodes.Status409Conflict, "LAST_ACTIVE_BRANCH",
                    "Cannot deactivate the only active default branch for this company.");
            }

            Branch? replacement = null;
            if (!string.IsNullOrWhiteSpace(request.ReplacementBranchId))
            {
                replacement = otherActive.FirstOrDefault(b => b.Id == request.ReplacementBranchId.Trim());
                if (replacement is null)
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_REPLACEMENT_BRANCH",
                        "Replacement branch must be an active branch of the same company.");
                }
            }
            else if (request.ConfirmReassignDefault)
            {
                replacement = otherActive.FirstOrDefault(b => b.IsHeadOffice) ?? otherActive[0];
            }
            else
            {
                throw new AppException(StatusCodes.Status409Conflict, "DEFAULT_BRANCH_REASSIGN_REQUIRED",
                    "Cannot deactivate the default branch without specifying replacementBranchId or confirmReassignDefault=true.");
            }

            branch.IsDefault = false;
            replacement.IsDefault = true;
            replacement.UpdatedAtUtc = DateTime.UtcNow;
            replacement.UpdatedBy = userId;
            company.DefaultBranch = replacement.Name;
        }

        branch.IsActive = targetActive;
        branch.UpdatedAtUtc = DateTime.UtcNow;
        branch.UpdatedBy = userId;
        branch.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);
        return MapDto(branch);
    }

    private async Task<NormalizedBranchInput> ValidateAndNormalizeAsync(
        UpsertBranchRequestDto request,
        Company company,
        List<Branch> companyBranches,
        string? excludeBranchId,
        CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();

        var name = NormalizeWhitespace(request.BranchName ?? request.Name);
        if (string.IsNullOrWhiteSpace(name))
        {
            errors["branchName"] = ["Branch Name is required."];
        }

        var code = NormalizeCompanyCode(request.BranchCode ?? request.Code);
        if (string.IsNullOrWhiteSpace(code))
        {
            errors["branchCode"] = ["Branch Code is required."];
        }
        else
        {
            var duplicateCode = companyBranches.Any(b =>
                b.Id != excludeBranchId &&
                string.Equals(NormalizeCompanyCode(b.Code), code, StringComparison.OrdinalIgnoreCase));
            if (duplicateCode)
            {
                throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_BRANCH_CODE",
                    $"Branch Code '{code}' already exists under {company.ShortName}.",
                    new Dictionary<string, string[]> { ["branchCode"] = [$"Branch Code '{code}' is already in use."] });
            }
        }

        var branchType = NormalizeWhitespace(request.BranchType);
        if (string.IsNullOrWhiteSpace(branchType))
        {
            branchType = request.IsHeadOffice == true ? "Head Office" : "Branch Office";
        }
        else if (!ValidBranchTypes.Contains(branchType))
        {
            errors["branchType"] = ["Branch Type must be Head Office, Regional Office, or Branch Office."];
        }

        var isHeadOffice = request.IsHeadOffice == true || string.Equals(branchType, "Head Office", StringComparison.OrdinalIgnoreCase);
        if (isHeadOffice)
        {
            var existingHo = companyBranches.FirstOrDefault(b =>
                b.Id != excludeBranchId &&
                (b.IsHeadOffice || string.Equals(b.BranchType, "Head Office", StringComparison.OrdinalIgnoreCase)));
            if (existingHo is not null && !request.ReplaceHeadOffice)
            {
                throw new AppException(StatusCodes.Status409Conflict, "HEAD_OFFICE_ALREADY_EXISTS",
                    $"'{existingHo.Name}' ({existingHo.Code}) is already designated as the Head Office for {company.ShortName}.");
            }
        }

        var isActive = request.IsActive ?? !string.Equals((request.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);
        var isDefault = isActive && request.IsDefault == true;
        if (!isActive && request.IsDefault == true)
        {
            errors["isDefault"] = ["An Inactive branch cannot be set as the Default Branch."];
        }

        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(email) && !EmailRegex().IsMatch(email))
        {
            errors["email"] = ["Please enter a valid email address."];
        }

        var mobile = (request.Mobile ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(mobile) && !MobileRegex().IsMatch(mobile))
        {
            errors["mobile"] = ["Mobile number must be a valid 10-digit Indian mobile number."];
        }

        var pinCode = (request.PinCode ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(pinCode) && !PinCodeRegex().IsMatch(pinCode))
        {
            errors["pinCode"] = ["PIN code must be a valid 6-digit Indian PIN code."];
        }

        var gstStatus = NormalizeWhitespace(request.GstRegistrationStatus);
        if (string.IsNullOrWhiteSpace(gstStatus))
        {
            gstStatus = "Unregistered";
        }
        else if (!ValidGstStatuses.Contains(gstStatus))
        {
            errors["gstRegistrationStatus"] = ["GST registration status must be Same as Company, Separate GSTIN, or Unregistered."];
        }

        var gstin = (request.Gstin ?? string.Empty).Trim().ToUpperInvariant();
        var pan = (request.Pan ?? string.Empty).Trim().ToUpperInvariant();
        var stateCode = (request.StateCode ?? string.Empty).Trim();

        if (string.Equals(gstStatus, "Same as Company", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrEmpty(gstin)) gstin = company.Gstin ?? string.Empty;
            if (string.IsNullOrEmpty(pan)) pan = company.Pan ?? string.Empty;
            if (string.IsNullOrEmpty(stateCode)) stateCode = company.StateCode ?? string.Empty;
        }
        else if (string.Equals(gstStatus, "Unregistered", StringComparison.OrdinalIgnoreCase))
        {
            gstin = string.Empty;
        }

        if (!string.IsNullOrEmpty(gstin))
        {
            if (!GstinRegex().IsMatch(gstin))
            {
                errors["gstin"] = ["GSTIN must be a valid 15-character Indian GST number."];
            }
            else
            {
                if (string.IsNullOrEmpty(stateCode)) stateCode = gstin[..2];
                if (string.IsNullOrEmpty(pan)) pan = gstin.Substring(2, 10);
            }
        }

        if (!string.IsNullOrEmpty(pan) && !PanRegex().IsMatch(pan))
        {
            errors["pan"] = ["PAN must match format AAAAA9999A."];
        }

        DateOnly? openingDate = null;
        if (!string.IsNullOrWhiteSpace(request.OpeningDate))
        {
            if (!DateOnly.TryParseExact(request.OpeningDate.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
            {
                errors["openingDate"] = ["OpeningDate must use YYYY-MM-DD format."];
            }
            else
            {
                openingDate = parsed;
            }
        }

        if (errors.Count > 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR",
                "One or more validation errors occurred.", errors);
        }

        var countryId = NullIfEmpty(request.CountryId?.Trim());
        var country = NullIfEmpty(NormalizeWhitespace(request.Country));
        if (countryId is not null && country is null)
        {
            country = await _db.Countries.AsNoTracking().Where(c => c.Id == countryId).Select(c => c.Name).FirstOrDefaultAsync(ct);
        }

        var stateId = NullIfEmpty(request.StateId?.Trim());
        var state = NullIfEmpty(NormalizeWhitespace(request.State));
        if (stateId is not null)
        {
            var st = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == stateId, ct);
            if (st is not null)
            {
                state ??= st.Name;
                if (string.IsNullOrEmpty(stateCode) && !string.IsNullOrEmpty(st.GstStateCode)) stateCode = st.GstStateCode;
            }
        }

        var districtId = NullIfEmpty(request.DistrictId?.Trim());
        var district = NullIfEmpty(NormalizeWhitespace(request.District));
        if (districtId is not null && district is null)
        {
            district = await _db.Districts.AsNoTracking().Where(d => d.Id == districtId).Select(d => d.Name).FirstOrDefaultAsync(ct);
        }

        var cityId = NullIfEmpty(request.CityId?.Trim());
        var city = NullIfEmpty(NormalizeWhitespace(request.City));
        if (cityId is not null && city is null)
        {
            city = await _db.Cities.AsNoTracking().Where(c => c.Id == cityId).Select(c => c.Name).FirstOrDefaultAsync(ct);
        }

        var location = NullIfEmpty(NormalizeWhitespace(request.Location))
            ?? NullIfEmpty(string.Join(", ", new[] { city, state }.Where(x => !string.IsNullOrWhiteSpace(x))))
            ?? country;

        return new NormalizedBranchInput(
            Code: code,
            Name: name.ToUpperInvariant(),
            ShortName: NullIfEmpty(NormalizeWhitespace(request.ShortName)),
            BranchType: branchType,
            IsHeadOffice: isHeadOffice,
            IsDefault: isDefault,
            ReplaceHeadOffice: request.ReplaceHeadOffice,
            ManagerName: NullIfEmpty(NormalizeWhitespace(request.ManagerName)),
            ContactPerson: NullIfEmpty(NormalizeWhitespace(request.ContactPerson)),
            Mobile: NullIfEmpty(mobile),
            AlternateMobile: NullIfEmpty(request.AlternateMobile?.Trim()),
            Email: NullIfEmpty(email),
            Landline: NullIfEmpty(request.Landline?.Trim()),
            AddressLine1: NullIfEmpty(NormalizeWhitespace(request.AddressLine1)),
            AddressLine2: NullIfEmpty(NormalizeWhitespace(request.AddressLine2)),
            CountryId: countryId,
            Country: country,
            StateId: stateId,
            State: state,
            StateCode: NullIfEmpty(stateCode),
            DistrictId: districtId,
            District: district,
            CityId: cityId,
            City: city,
            PinCode: NullIfEmpty(pinCode),
            Location: location,
            GstRegistrationStatus: gstStatus,
            Gstin: NullIfEmpty(gstin),
            Pan: NullIfEmpty(pan),
            OpeningDate: openingDate,
            Remarks: NullIfEmpty(NormalizeWhitespace(request.Remarks)),
            IsActive: isActive);
    }

    private async Task<Company> FindAuthorizedCompanyAsync(
        string userId,
        string companyId,
        bool asTracking,
        CancellationToken ct)
    {
        var id = (companyId ?? string.Empty).Trim();
        var query = asTracking ? _db.Companies : _db.Companies.AsNoTracking();
        var company = await query.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "COMPANY_NOT_FOUND", $"Company '{id}' was not found.");

        var json = await _db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.AllowedCompanyIdsJson).FirstOrDefaultAsync(ct);
        if (!string.IsNullOrWhiteSpace(json))
        {
            try
            {
                var allowed = JsonSerializer.Deserialize<List<string>>(json);
                if (allowed is { Count: > 0 } && !allowed.Contains(company.Id, StringComparer.OrdinalIgnoreCase))
                {
                    throw new AppException(StatusCodes.Status403Forbidden, "FORBIDDEN", "You do not have access to this company.");
                }
            }
            catch (JsonException)
            {
                // Ignore malformed JSON and allow
            }
        }

        return company;
    }

    private static string GenerateUniqueBranchId(string companyId, string code, List<Branch> existing)
    {
        var used = existing.Select(b => b.Id).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var compSlug = Regex.Replace(companyId.ToUpperInvariant(), "[^A-Z0-9]", string.Empty);
        if (compSlug.Length > 8) compSlug = compSlug[..8];
        var codeSlug = Regex.Replace(code.ToUpperInvariant(), "[^A-Z0-9]", string.Empty);
        if (codeSlug.Length > 8) codeSlug = codeSlug[..8];
        var baseId = $"BR-{compSlug}-{(string.IsNullOrEmpty(codeSlug) ? "01" : codeSlug)}";
        if (!used.Contains(baseId)) return baseId;
        var seq = 2;
        while (used.Contains($"{baseId}-{seq}")) seq++;
        return $"{baseId}-{seq}";
    }

    private static BranchDto MapDto(Branch b) =>
        new()
        {
            Id = b.Id,
            CompanyId = b.CompanyId,
            Code = b.Code,
            Name = b.Name,
            ShortName = b.ShortName ?? string.Empty,
            BranchType = b.BranchType,
            IsHeadOffice = b.IsHeadOffice,
            IsDefault = b.IsDefault,
            ManagerName = b.ManagerName ?? string.Empty,
            ContactPerson = b.ContactPerson ?? string.Empty,
            Mobile = b.Mobile ?? string.Empty,
            AlternateMobile = b.AlternateMobile ?? string.Empty,
            Email = b.Email ?? string.Empty,
            Landline = b.Landline ?? string.Empty,
            AddressLine1 = b.AddressLine1 ?? string.Empty,
            AddressLine2 = b.AddressLine2 ?? string.Empty,
            CountryId = b.CountryId ?? string.Empty,
            Country = b.CountryName ?? string.Empty,
            StateId = b.StateId ?? string.Empty,
            State = b.StateName ?? string.Empty,
            StateCode = b.StateCode ?? string.Empty,
            DistrictId = b.DistrictId ?? string.Empty,
            District = b.DistrictName ?? string.Empty,
            CityId = b.CityId ?? string.Empty,
            City = b.CityName ?? string.Empty,
            PinCode = b.PinCode ?? string.Empty,
            Location = b.Location ?? string.Empty,
            GstRegistrationStatus = b.GstRegistrationStatus,
            Gstin = b.Gstin ?? string.Empty,
            Pan = b.Pan ?? string.Empty,
            OpeningDate = b.OpeningDate?.ToString("yyyy-MM-dd") ?? string.Empty,
            Status = b.IsActive ? "Active" : "Inactive",
            IsActive = b.IsActive,
            Remarks = b.Remarks ?? string.Empty,
            LegacyBranchKey = b.LegacyBranchKey ?? b.Name,
            CreatedAt = b.CreatedAtUtc.ToString("O"),
            UpdatedAt = b.UpdatedAtUtc?.ToString("O") ?? string.Empty,
            CreatedBy = b.CreatedBy ?? string.Empty,
            UpdatedBy = b.UpdatedBy ?? string.Empty,
            RowVersion = b.RowVersion
        };

    private static string NormalizeWhitespace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? string.Empty : MultiSpaceRegex().Replace(value.Trim(), " ");

    private static string NormalizeCompanyCode(string? value) =>
        string.IsNullOrWhiteSpace(value) ? string.Empty : MultiSpaceRegex().Replace(value.Trim().ToUpperInvariant(), "-");

    private static bool ContainsIgnoreCase(string? source, string search) =>
        !string.IsNullOrEmpty(source) && source.Contains(search, StringComparison.OrdinalIgnoreCase);

    private static string? NullIfEmpty(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value;

    private sealed record NormalizedBranchInput(
        string Code,
        string Name,
        string? ShortName,
        string BranchType,
        bool IsHeadOffice,
        bool IsDefault,
        bool ReplaceHeadOffice,
        string? ManagerName,
        string? ContactPerson,
        string? Mobile,
        string? AlternateMobile,
        string? Email,
        string? Landline,
        string? AddressLine1,
        string? AddressLine2,
        string? CountryId,
        string? Country,
        string? StateId,
        string? State,
        string? StateCode,
        string? DistrictId,
        string? District,
        string? CityId,
        string? City,
        string? PinCode,
        string? Location,
        string GstRegistrationStatus,
        string? Gstin,
        string? Pan,
        DateOnly? OpeningDate,
        string? Remarks,
        bool IsActive);

    [GeneratedRegex(@"\s+", RegexOptions.None, 200)]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$", RegexOptions.None, 200)]
    private static partial Regex GstinRegex();

    [GeneratedRegex(@"^[A-Z]{5}[0-9]{4}[A-Z]{1}$", RegexOptions.None, 200)]
    private static partial Regex PanRegex();

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.None, 200)]
    private static partial Regex EmailRegex();

    [GeneratedRegex(@"^[1-9][0-9]{5}$", RegexOptions.None, 200)]
    private static partial Regex PinCodeRegex();

    [GeneratedRegex(@"^[6-9][0-9]{9}$", RegexOptions.None, 200)]
    private static partial Regex MobileRegex();
}
