using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Companies;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface ICompanyService
{
    Task<IReadOnlyList<CompanyDto>> GetCompaniesAsync(string userId, CompanyQueryDto query, CancellationToken ct = default);
    Task<CompanyDto> GetCompanyByIdAsync(string userId, string companyId, CancellationToken ct = default);
    Task<CompanyDto> CreateCompanyAsync(string userId, CreateCompanyRequestDto request, CancellationToken ct = default);
    Task<CompanyDto> UpdateCompanyAsync(string userId, string companyId, UpdateCompanyRequestDto request, string? ifMatch, CancellationToken ct = default);
    Task<CompanyDto> UpdateCompanyStatusAsync(string userId, string companyId, UpdateCompanyStatusRequestDto request, string? currentCompanyId, CancellationToken ct = default);
    Task<CompanyDependenciesResponseDto> GetCompanyDependenciesAsync(string userId, string companyId, string? currentCompanyId, CancellationToken ct = default);
    Task<DeleteCompanyResponseDto> DeleteCompanyAsync(string userId, string companyId, string? confirmationCode, string? currentCompanyId, CancellationToken ct = default);
    Task<IReadOnlyList<BranchSummaryDto>> GetCompanyBranchesAsync(string userId, string companyId, bool activeOnly, CancellationToken ct = default);
    Task<IReadOnlyList<FinancialYearDto>> GetFinancialYearsAsync(CancellationToken ct = default);
    Task<SelectContextResponseDto> SelectContextAsync(string userId, SelectContextRequestDto request, CancellationToken ct = default);
}

public sealed partial class CompanyService : ICompanyService
{
    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "private", "pvt", "limited", "ltd", "llp", "co", "company", "and", "the", "of"
    };

    private static readonly HashSet<string> ValidCompanyTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Private Limited", "Public Limited", "Partnership", "Proprietorship", "LLP", "Other"
    };

    private static readonly HashSet<string> ValidGstStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Registered", "Composition", "Unregistered"
    };

    private readonly AppDbContext _db;

    public CompanyService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<CompanyDto>> GetCompaniesAsync(
        string userId,
        CompanyQueryDto query,
        CancellationToken ct = default)
    {
        var allowedSet = await GetAllowedCompanyIdsAsync(userId, ct);

        var companiesQuery = _db.Companies.AsNoTracking();

        var statusFilter = (query.Status ?? string.Empty).Trim().ToLowerInvariant();
        if (statusFilter is "active")
        {
            companiesQuery = companiesQuery.Where(c => c.IsActive);
        }
        else if (statusFilter is "inactive")
        {
            companiesQuery = companiesQuery.Where(c => !c.IsActive);
        }
        else if (!string.IsNullOrEmpty(statusFilter) && statusFilter != "all")
        {
            throw new AppException(
                StatusCodes.Status400BadRequest,
                "INVALID_STATUS_FILTER",
                "Status filter must be one of: all, active, inactive.");
        }

        var companies = await companiesQuery
            .OrderBy(c => c.CreatedAtUtc)
            .ThenBy(c => c.Code)
            .ToListAsync(ct);

        if (allowedSet is not null)
        {
            companies = companies.Where(c => allowedSet.Contains(c.Id)).ToList();
        }

        var search = (query.Search ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(search))
        {
            companies = companies
                .Where(c =>
                    ContainsIgnoreCase(c.Name, search) ||
                    ContainsIgnoreCase(c.ShortName, search) ||
                    ContainsIgnoreCase(c.Code, search) ||
                    ContainsIgnoreCase(c.Location, search) ||
                    ContainsIgnoreCase(c.CityName, search) ||
                    ContainsIgnoreCase(c.StateName, search) ||
                    ContainsIgnoreCase(c.Gstin, search))
                .ToList();
        }

        return companies.Select(MapCompanyDto).ToList();
    }

    public async Task<CompanyDto> GetCompanyByIdAsync(
        string userId,
        string companyId,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: false, ct);
        return MapCompanyDto(company);
    }

    public async Task<CompanyDto> CreateCompanyAsync(
        string userId,
        CreateCompanyRequestDto request,
        CancellationToken ct = default)
    {
        var normalized = await ValidateAndNormalizeAsync(request, existingCompanyId: null, ct);

        var id = await GenerateUniqueCompanyIdAsync(normalized.Code, ct);
        var now = DateTime.UtcNow;

        var company = new Company
        {
            Id = id,
            Code = normalized.Code,
            Name = normalized.Name,
            ShortName = normalized.ShortName,
            Initials = normalized.Initials,
            CompanyType = normalized.CompanyType,
            LogoDataUrl = normalized.LogoDataUrl,
            Location = normalized.Location,
            ContactPerson = normalized.ContactPerson,
            Mobile = normalized.Mobile,
            AlternateMobile = normalized.AlternateMobile,
            Email = normalized.Email,
            Website = normalized.Website,
            AddressLine1 = normalized.AddressLine1,
            AddressLine2 = normalized.AddressLine2,
            CountryId = normalized.CountryId,
            CountryName = normalized.CountryName,
            StateId = normalized.StateId,
            StateName = normalized.StateName,
            DistrictId = normalized.DistrictId,
            DistrictName = normalized.DistrictName,
            CityId = normalized.CityId,
            CityName = normalized.CityName,
            PinCode = normalized.PinCode,
            GstRegistrationStatus = normalized.GstRegistrationStatus,
            IsGstRegistered = normalized.IsGstRegistered,
            Gstin = normalized.Gstin,
            Pan = normalized.Pan,
            Cin = normalized.Cin,
            StateCode = normalized.StateCode,
            DefaultFinancialYearId = normalized.DefaultFinancialYearId,
            DefaultBranch = normalized.DefaultBranch,
            IsActive = normalized.IsActive,
            Remarks = normalized.Remarks,
            CreatedAtUtc = now,
            CreatedBy = userId,
            RowVersion = Guid.NewGuid().ToString("N")
        };

        _db.Companies.Add(company);

        // If user has an explicit company allow-list, include the newly created company so they can access it
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is not null)
        {
            var allowed = ParseAllowedCompanies(user.AllowedCompanyIdsJson);
            if (allowed is not null && allowed.Add(company.Id))
            {
                user.AllowedCompanyIdsJson = JsonSerializer.Serialize(allowed.OrderBy(x => x).ToList());
                user.UpdatedAtUtc = now;
            }
        }

        // Seed initial Head Office branch or default branch if provided
        var shouldCreateHo = request.CreateInitialHeadOffice ?? true;
        var hoInput = request.InitialHeadOffice;
        if (shouldCreateHo && hoInput is not null && (!string.IsNullOrWhiteSpace(hoInput.Name) || !string.IsNullOrWhiteSpace(hoInput.Code)))
        {
            var hoName = NormalizeWhitespace(hoInput.Name);
            if (string.IsNullOrWhiteSpace(hoName)) hoName = $"{company.ShortName} Head Office";
            var hoCode = NormalizeCompanyCode(hoInput.Code);
            if (string.IsNullOrWhiteSpace(hoCode)) hoCode = "HO";
            var hoSlug = Regex.Replace(hoCode, "[^A-Z0-9]", string.Empty);
            if (hoSlug.Length > 8) hoSlug = hoSlug[..8];
            if (string.IsNullOrWhiteSpace(hoSlug)) hoSlug = "HO";

            var hoBranch = new Branch
            {
                Id = $"BR-{company.Id}-{hoSlug}",
                CompanyId = company.Id,
                Code = hoCode,
                Name = hoName.ToUpperInvariant(),
                ShortName = NullIfEmpty(NormalizeWhitespace(hoInput.ShortName)),
                BranchType = string.IsNullOrWhiteSpace(hoInput.BranchType) ? "Head Office" : hoInput.BranchType.Trim(),
                IsHeadOffice = true,
                IsDefault = true,
                Gstin = company.IsGstRegistered ? company.Gstin : null,
                Pan = company.Pan,
                StateCode = company.StateCode,
                CityName = company.CityName,
                StateName = company.StateName,
                PinCode = company.PinCode,
                Remarks = "Initial Head Office configured during company setup",
                IsActive = !string.Equals((hoInput.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase)
            };
            _db.Branches.Add(hoBranch);
            company.DefaultBranch = hoBranch.Name;
        }
        else if (!string.IsNullOrWhiteSpace(company.DefaultBranch))
        {
            var branchName = company.DefaultBranch.Trim().ToUpperInvariant();
            var branchCode = DeriveBranchCode(branchName);
            _db.Branches.Add(new Branch
            {
                Id = $"BR-{company.Id}-{branchCode}",
                CompanyId = company.Id,
                Code = branchCode,
                Name = branchName,
                BranchType = "Head Office",
                IsHeadOffice = true,
                IsDefault = true,
                Gstin = company.IsGstRegistered ? company.Gstin : null,
                Pan = company.Pan,
                StateCode = company.StateCode,
                CityName = company.CityName,
                StateName = company.StateName,
                PinCode = company.PinCode,
                IsActive = true
            });
        }

        await _db.SaveChangesAsync(ct);
        return MapCompanyDto(company);
    }

    public async Task<CompanyDto> UpdateCompanyAsync(
        string userId,
        string companyId,
        UpdateCompanyRequestDto request,
        string? ifMatch,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: true, ct);

        var expectedVersion = !string.IsNullOrWhiteSpace(ifMatch)
            ? ifMatch.Trim().Trim('"')
            : request.RowVersion?.Trim();

        if (!string.IsNullOrWhiteSpace(expectedVersion) &&
            !string.Equals(company.RowVersion, expectedVersion, StringComparison.Ordinal))
        {
            throw new AppException(
                StatusCodes.Status412PreconditionFailed,
                "CONCURRENCY_CONFLICT",
                "This company record was modified by another request. Please refresh and try again.");
        }

        var normalized = await ValidateAndNormalizeAsync(request, existingCompanyId: company.Id, ct);

        company.Code = normalized.Code;
        company.Name = normalized.Name;
        company.ShortName = normalized.ShortName;
        company.Initials = normalized.Initials;
        company.CompanyType = normalized.CompanyType;
        company.LogoDataUrl = normalized.LogoDataUrl;
        company.Location = normalized.Location;
        company.ContactPerson = normalized.ContactPerson;
        company.Mobile = normalized.Mobile;
        company.AlternateMobile = normalized.AlternateMobile;
        company.Email = normalized.Email;
        company.Website = normalized.Website;
        company.AddressLine1 = normalized.AddressLine1;
        company.AddressLine2 = normalized.AddressLine2;
        company.CountryId = normalized.CountryId;
        company.CountryName = normalized.CountryName;
        company.StateId = normalized.StateId;
        company.StateName = normalized.StateName;
        company.DistrictId = normalized.DistrictId;
        company.DistrictName = normalized.DistrictName;
        company.CityId = normalized.CityId;
        company.CityName = normalized.CityName;
        company.PinCode = normalized.PinCode;
        company.GstRegistrationStatus = normalized.GstRegistrationStatus;
        company.IsGstRegistered = normalized.IsGstRegistered;
        company.Gstin = normalized.Gstin;
        company.Pan = normalized.Pan;
        company.Cin = normalized.Cin;
        company.StateCode = normalized.StateCode;
        company.DefaultFinancialYearId = normalized.DefaultFinancialYearId;
        company.DefaultBranch = normalized.DefaultBranch;
        company.IsActive = normalized.IsActive;
        company.Remarks = normalized.Remarks;
        company.UpdatedAtUtc = DateTime.UtcNow;
        company.UpdatedBy = userId;
        company.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);
        return MapCompanyDto(company);
    }

    public async Task<CompanyDto> UpdateCompanyStatusAsync(
        string userId,
        string companyId,
        UpdateCompanyStatusRequestDto request,
        string? currentCompanyId,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: true, ct);

        bool targetActive;
        if (request.IsActive.HasValue)
        {
            targetActive = request.IsActive.Value;
        }
        else if (!string.IsNullOrWhiteSpace(request.Status))
        {
            if (string.Equals(request.Status.Trim(), "Active", StringComparison.OrdinalIgnoreCase))
            {
                targetActive = true;
            }
            else if (string.Equals(request.Status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase))
            {
                targetActive = false;
            }
            else
            {
                throw new AppException(
                    StatusCodes.Status400BadRequest,
                    "VALIDATION_ERROR",
                    "Status must be either 'Active' or 'Inactive'.",
                    new Dictionary<string, string[]> { ["status"] = ["Status must be either 'Active' or 'Inactive'."] });
            }
        }
        else
        {
            throw new AppException(
                StatusCodes.Status400BadRequest,
                "VALIDATION_ERROR",
                "Either status or isActive is required.",
                new Dictionary<string, string[]> { ["status"] = ["Either status or isActive is required."] });
        }

        var isCurrentlySelected = !string.IsNullOrWhiteSpace(currentCompanyId) &&
            string.Equals(currentCompanyId.Trim(), company.Id, StringComparison.OrdinalIgnoreCase);

        if (!targetActive && isCurrentlySelected && !request.ConfirmLeaveActiveWorkspace)
        {
            throw new AppException(
                StatusCodes.Status409Conflict,
                "ACTIVE_WORKSPACE_COMPANY",
                "Cannot deactivate the currently active workspace company without confirmation.");
        }

        company.IsActive = targetActive;
        company.UpdatedAtUtc = DateTime.UtcNow;
        company.UpdatedBy = userId;
        company.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);
        return MapCompanyDto(company);
    }

    public async Task<CompanyDependenciesResponseDto> GetCompanyDependenciesAsync(
        string userId,
        string companyId,
        string? currentCompanyId,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: false, ct);
        return await EvaluateDependenciesAsync(company.Id, currentCompanyId, ct);
    }

    public async Task<DeleteCompanyResponseDto> DeleteCompanyAsync(
        string userId,
        string companyId,
        string? confirmationCode,
        string? currentCompanyId,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: true, ct);

        if (!string.IsNullOrWhiteSpace(confirmationCode))
        {
            var trimmed = confirmationCode.Trim();
            if (!string.Equals(trimmed, company.Code, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(trimmed, company.Id, StringComparison.OrdinalIgnoreCase))
            {
                throw new AppException(
                    StatusCodes.Status400BadRequest,
                    "INVALID_CONFIRMATION_CODE",
                    "Confirmation code does not match the company code.");
            }
        }

        var report = await EvaluateDependenciesAsync(company.Id, currentCompanyId, ct);

        if (report.IsCurrentlySelected)
        {
            throw new AppException(
                StatusCodes.Status409Conflict,
                "COMPANY_CURRENTLY_SELECTED",
                "Cannot delete the currently selected company. Switch to another company first.");
        }

        if (report.TotalBlockingRecords > 0)
        {
            throw new AppException(
                StatusCodes.Status409Conflict,
                "COMPANY_HAS_DEPENDENCIES",
                report.Reason);
        }

        var dto = MapCompanyDto(company);
        _db.Companies.Remove(company);
        await _db.SaveChangesAsync(ct);

        return new DeleteCompanyResponseDto
        {
            Deleted = true,
            Company = dto
        };
    }

    public async Task<IReadOnlyList<BranchSummaryDto>> GetCompanyBranchesAsync(
        string userId,
        string companyId,
        bool activeOnly,
        CancellationToken ct = default)
    {
        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: false, ct);

        var query = _db.Branches
            .AsNoTracking()
            .Where(b => b.CompanyId == company.Id);

        if (activeOnly)
        {
            query = query.Where(b => b.IsActive);
        }

        var branches = await query.OrderBy(b => b.Name).ToListAsync(ct);
        return branches.Select(MapBranchSummaryDto).ToList();
    }

    public async Task<IReadOnlyList<FinancialYearDto>> GetFinancialYearsAsync(CancellationToken ct = default)
    {
        var years = await _db.FinancialYears
            .AsNoTracking()
            .OrderBy(fy => fy.StartDate)
            .ToListAsync(ct);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var defaultId = years.FirstOrDefault(fy => fy.StartDate <= today && fy.EndDate >= today)?.Id
            ?? years.LastOrDefault(fy => fy.IsActive)?.Id
            ?? string.Empty;

        return years.Select(fy => MapFinancialYearDto(fy, isDefault: string.Equals(fy.Id, defaultId, StringComparison.OrdinalIgnoreCase))).ToList();
    }

    public async Task<SelectContextResponseDto> SelectContextAsync(
        string userId,
        SelectContextRequestDto request,
        CancellationToken ct = default)
    {
        var companyId = (request.CompanyId ?? string.Empty).Trim();
        var fyId = (request.FyId ?? string.Empty).Trim();

        var fieldErrors = new Dictionary<string, string[]>();
        if (string.IsNullOrEmpty(companyId))
            fieldErrors["companyId"] = ["Please select a valid Company."];
        if (string.IsNullOrEmpty(fyId))
            fieldErrors["fyId"] = ["Please select a valid Financial Year."];

        if (fieldErrors.Count > 0)
        {
            throw new AppException(
                StatusCodes.Status400BadRequest,
                "VALIDATION_ERROR",
                "Please select both a valid Company and Financial Year.",
                fieldErrors);
        }

        var company = await FindAuthorizedCompanyAsync(userId, companyId, asTracking: false, ct);
        if (!company.IsActive)
        {
            throw new AppException(
                StatusCodes.Status409Conflict,
                "COMPANY_INACTIVE",
                "Inactive companies cannot be selected for business operations.");
        }

        var fy = await _db.FinancialYears
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == fyId, ct);

        if (fy is null)
        {
            throw new AppException(
                StatusCodes.Status404NotFound,
                "FINANCIAL_YEAR_NOT_FOUND",
                $"Financial year '{fyId}' was not found.");
        }

        if (!fy.IsActive)
        {
            throw new AppException(
                StatusCodes.Status409Conflict,
                "FINANCIAL_YEAR_INACTIVE",
                $"Financial year '{fy.ShortLabel}' is inactive or closed.");
        }

        var activeBranches = await _db.Branches
            .AsNoTracking()
            .Where(b => b.CompanyId == company.Id && b.IsActive)
            .OrderBy(b => b.Name)
            .ToListAsync(ct);

        var branchKey = string.Empty;
        if (!string.IsNullOrWhiteSpace(request.BranchId))
        {
            var requestedBranch = request.BranchId.Trim();
            var matchedBranch = activeBranches.FirstOrDefault(b =>
                string.Equals(b.Id, requestedBranch, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(b.Code, requestedBranch, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(b.Name, requestedBranch, StringComparison.OrdinalIgnoreCase));

            if (matchedBranch is null)
            {
                throw new AppException(
                    StatusCodes.Status400BadRequest,
                    "INVALID_BRANCH",
                    $"Branch '{requestedBranch}' is not an active branch for company '{company.Name}'.",
                    new Dictionary<string, string[]> { ["branchId"] = ["Selected branch is not active for this company."] });
            }

            branchKey = matchedBranch.Name;
        }
        else if (!string.IsNullOrWhiteSpace(company.DefaultBranch) &&
                 activeBranches.Any(b => string.Equals(b.Name, company.DefaultBranch, StringComparison.OrdinalIgnoreCase)))
        {
            branchKey = company.DefaultBranch.Trim();
        }
        else if (activeBranches.Count > 0)
        {
            branchKey = activeBranches[0].Name;
        }

        var allYears = await GetFinancialYearsAsync(ct);
        var fyDto = allYears.First(y => string.Equals(y.Id, fy.Id, StringComparison.OrdinalIgnoreCase));

        return new SelectContextResponseDto
        {
            Company = MapCompanyDto(company),
            Fy = fyDto,
            BranchKey = branchKey,
            Branches = activeBranches.Select(MapBranchSummaryDto).ToList()
        };
    }

    private async Task<CompanyDependenciesResponseDto> EvaluateDependenciesAsync(
        string companyId,
        string? currentCompanyId,
        CancellationToken ct)
    {
        var dependencies = new List<CompanyDependencyItemDto>();

        void AddIfPositive(string key, string label, int count, string category)
        {
            if (count > 0)
            {
                dependencies.Add(new CompanyDependencyItemDto
                {
                    Key = key,
                    Label = label,
                    Count = count,
                    Category = category
                });
            }
        }

        AddIfPositive("branches", "Branches", await _db.Branches.CountAsync(x => x.CompanyId == companyId, ct), "Organization");
        AddIfPositive("clients", "Customer Accounts", await _db.Clients.CountAsync(x => x.CompanyId == companyId, ct), "Accounts Masters");
        AddIfPositive("releaseOrders", "Release Orders & Media Diaries", await _db.ReleaseOrders.CountAsync(x => x.CompanyId == companyId, ct), "Billing");
        AddIfPositive("clientBills", "Client Bills", await _db.ClientBills.CountAsync(x => x.CompanyId == companyId, ct), "Billing");
        AddIfPositive("supplierBills", "Supplier Bills", await _db.SupplierBills.CountAsync(x => x.CompanyId == companyId, ct), "Billing");
        AddIfPositive("cashReceipts", "Recovery / Cash Receipts", await _db.CashReceipts.CountAsync(x => x.CompanyId == companyId, ct), "Recovery");
        AddIfPositive("collectionFollowUps", "Collection Follow-ups", await _db.CollectionFollowUps.CountAsync(x => x.CompanyId == companyId, ct), "Recovery");
        AddIfPositive("leaveApplications", "Leave Applications", await _db.LeaveApplications.CountAsync(x => x.CompanyId == companyId, ct), "Payroll & HR");
        AddIfPositive("optionalHolidayApplications", "Optional Holiday Applications", await _db.OptionalHolidayApplications.CountAsync(x => x.CompanyId == companyId, ct), "Payroll & HR");

        var totalBlocking = dependencies.Sum(d => d.Count);
        var isCurrentlySelected = !string.IsNullOrWhiteSpace(currentCompanyId) &&
            string.Equals(currentCompanyId.Trim(), companyId, StringComparison.OrdinalIgnoreCase);

        var canDelete = totalBlocking == 0 && !isCurrentlySelected;
        var reason = isCurrentlySelected
            ? "This company is currently selected in the active workspace."
            : totalBlocking > 0
                ? $"This company cannot be deleted because it has {totalBlocking} linked record(s). Consider deactivating it instead."
                : "No linked records found. This company can be safely deleted.";

        return new CompanyDependenciesResponseDto
        {
            CompanyId = companyId,
            CanDelete = canDelete,
            IsCurrentlySelected = isCurrentlySelected,
            HasAmbiguousOwnership = false,
            AmbiguousCollections = [],
            TotalBlockingRecords = totalBlocking,
            Dependencies = dependencies,
            AutoCleanupItems = [],
            RecommendedAction = totalBlocking > 0 ? "deactivate" : "delete",
            Reason = reason
        };
    }

    private async Task<NormalizedCompanyInput> ValidateAndNormalizeAsync(
        UpsertCompanyRequestDto request,
        string? existingCompanyId,
        CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();

        var name = NormalizeWhitespace(request.CompanyName ?? request.Name);
        if (string.IsNullOrWhiteSpace(name))
        {
            errors["companyName"] = ["Company name is required."];
        }

        var rawCode = request.CompanyCode ?? request.Code;
        var code = NormalizeCompanyCode(rawCode);
        if (string.IsNullOrWhiteSpace(code))
        {
            errors["companyCode"] = ["Company code is required."];
        }
        else if (!CompanyCodeRegex().IsMatch(code))
        {
            errors["companyCode"] = ["Company code may only contain uppercase letters, numbers, and hyphens (2-32 chars)."];
        }
        else
        {
            var codeExists = await _db.Companies.AnyAsync(
                c => c.Code == code && (existingCompanyId == null || c.Id != existingCompanyId),
                ct);
            if (codeExists)
            {
                throw new AppException(
                    StatusCodes.Status409Conflict,
                    "DUPLICATE_COMPANY_CODE",
                    $"A company with code '{code}' already exists.",
                    new Dictionary<string, string[]> { ["companyCode"] = [$"Company code '{code}' is already in use."] });
            }
        }

        var shortName = NormalizeWhitespace(request.ShortName);
        if (string.IsNullOrWhiteSpace(shortName))
        {
            shortName = name;
        }
        if (shortName.Length > 120) shortName = shortName[..120];

        var initials = NormalizeWhitespace(request.Initials).Replace(" ", string.Empty).ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(initials))
        {
            initials = DeriveCompanyInitials(name, shortName);
        }
        if (initials.Length > 8) initials = initials[..8];

        var companyType = NormalizeWhitespace(request.CompanyType);
        if (string.IsNullOrWhiteSpace(companyType))
        {
            companyType = "Private Limited";
        }
        else if (!ValidCompanyTypes.Contains(companyType))
        {
            errors["companyType"] = ["Invalid company type."];
        }

        var gstStatus = NormalizeWhitespace(request.GstRegistrationStatus);
        if (string.IsNullOrWhiteSpace(gstStatus))
        {
            gstStatus = request.IsGstRegistered == false ? "Unregistered" : "Registered";
        }
        else if (!ValidGstStatuses.Contains(gstStatus))
        {
            errors["gstRegistrationStatus"] = ["GST registration status must be Registered, Composition, or Unregistered."];
        }

        var isGstRegistered = !string.Equals(gstStatus, "Unregistered", StringComparison.OrdinalIgnoreCase);
        var gstin = (request.Gstin ?? string.Empty).Trim().ToUpperInvariant();
        var pan = (request.Pan ?? string.Empty).Trim().ToUpperInvariant();
        var cin = (request.Cin ?? string.Empty).Trim().ToUpperInvariant();
        var stateCode = (request.StateCode ?? string.Empty).Trim();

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
        else if (isGstRegistered && string.Equals(gstStatus, "Registered", StringComparison.OrdinalIgnoreCase))
        {
            // Allow creating without GSTIN only if caller explicitly marks Unregistered; otherwise warn cleanly
        }

        if (!string.IsNullOrEmpty(pan) && !PanRegex().IsMatch(pan))
        {
            errors["pan"] = ["PAN must match format AAAAA9999A."];
        }

        if (!string.IsNullOrEmpty(cin) && !CinRegex().IsMatch(cin))
        {
            errors["cin"] = ["CIN must be a valid 21-character Corporate Identity Number."];
        }

        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(email) && !EmailRegex().IsMatch(email))
        {
            errors["email"] = ["Please enter a valid email address."];
        }

        var pinCode = (request.PinCode ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(pinCode) && !PinCodeRegex().IsMatch(pinCode))
        {
            errors["pinCode"] = ["PIN code must be a valid 6-digit Indian PIN code."];
        }

        var mobile = (request.Mobile ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(mobile) && !MobileRegex().IsMatch(mobile))
        {
            errors["mobile"] = ["Mobile number must be a valid 10-digit Indian mobile number."];
        }

        var defaultFyId = (request.DefaultFinancialYearId ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(defaultFyId))
        {
            var fyExists = await _db.FinancialYears.AnyAsync(f => f.Id == defaultFyId, ct);
            if (!fyExists)
            {
                errors["defaultFinancialYearId"] = [$"Financial year '{defaultFyId}' does not exist."];
            }
        }
        else
        {
            defaultFyId = "2026-2027";
        }

        if (errors.Count > 0)
        {
            throw new AppException(
                StatusCodes.Status400BadRequest,
                "VALIDATION_ERROR",
                "One or more validation errors occurred.",
                errors);
        }

        var cityName = NullIfEmpty(NormalizeWhitespace(request.CityName));
        var stateName = NullIfEmpty(NormalizeWhitespace(request.StateName));
        var countryName = NullIfEmpty(NormalizeWhitespace(request.CountryName));
        var districtName = NullIfEmpty(NormalizeWhitespace(request.DistrictName));

        var countryId = NullIfEmpty(request.CountryId?.Trim());
        if (countryId is not null)
        {
            var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == countryId, ct);
            if (country is not null && countryName is null) countryName = country.Name;
        }

        var stateId = NullIfEmpty(request.StateId?.Trim());
        if (stateId is not null)
        {
            var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == stateId, ct);
            if (state is not null)
            {
                if (stateName is null) stateName = state.Name;
                if (string.IsNullOrEmpty(stateCode) && !string.IsNullOrEmpty(state.GstStateCode))
                {
                    stateCode = state.GstStateCode;
                }
            }
        }

        var districtId = NullIfEmpty(request.DistrictId?.Trim());
        if (districtId is not null && districtName is null)
        {
            var district = await _db.Districts.AsNoTracking().FirstOrDefaultAsync(d => d.Id == districtId, ct);
            if (district is not null) districtName = district.Name;
        }

        var cityId = NullIfEmpty(request.CityId?.Trim());
        if (cityId is not null && cityName is null)
        {
            var city = await _db.Cities.AsNoTracking().FirstOrDefaultAsync(c => c.Id == cityId, ct);
            if (city is not null) cityName = city.Name;
        }

        var location = NullIfEmpty(NormalizeWhitespace(request.Location))
            ?? NullIfEmpty(string.Join(", ", new[] { cityName, stateName }.Where(x => !string.IsNullOrWhiteSpace(x))))
            ?? countryName;

        var isActive = request.IsActive ?? !string.Equals((request.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);

        return new NormalizedCompanyInput(
            Code: code,
            Name: name,
            ShortName: shortName,
            Initials: initials,
            CompanyType: companyType,
            LogoDataUrl: NullIfEmpty(request.LogoDataUrl?.Trim()),
            Location: location,
            ContactPerson: NullIfEmpty(NormalizeWhitespace(request.ContactPerson)),
            Mobile: NullIfEmpty(mobile),
            AlternateMobile: NullIfEmpty(request.AlternateMobile?.Trim()),
            Email: NullIfEmpty(email),
            Website: NullIfEmpty(request.Website?.Trim()),
            AddressLine1: NullIfEmpty(NormalizeWhitespace(request.AddressLine1)),
            AddressLine2: NullIfEmpty(NormalizeWhitespace(request.AddressLine2)),
            CountryId: countryId,
            CountryName: countryName,
            StateId: stateId,
            StateName: stateName,
            DistrictId: districtId,
            DistrictName: districtName,
            CityId: cityId,
            CityName: cityName,
            PinCode: NullIfEmpty(pinCode),
            GstRegistrationStatus: gstStatus,
            IsGstRegistered: isGstRegistered,
            Gstin: NullIfEmpty(gstin),
            Pan: NullIfEmpty(pan),
            Cin: NullIfEmpty(cin),
            StateCode: NullIfEmpty(stateCode),
            DefaultFinancialYearId: defaultFyId,
            DefaultBranch: NullIfEmpty(NormalizeWhitespace(request.DefaultBranch)?.ToUpperInvariant()),
            IsActive: isActive,
            Remarks: NullIfEmpty(NormalizeWhitespace(request.Remarks)));
    }

    private async Task<Company> FindAuthorizedCompanyAsync(
        string userId,
        string companyId,
        bool asTracking,
        CancellationToken ct)
    {
        var id = (companyId ?? string.Empty).Trim();
        var query = asTracking ? _db.Companies : _db.Companies.AsNoTracking();
        var company = await query.FirstOrDefaultAsync(c => c.Id == id, ct);

        if (company is null)
        {
            throw new AppException(
                StatusCodes.Status404NotFound,
                "COMPANY_NOT_FOUND",
                $"Company '{id}' was not found.");
        }

        var allowedSet = await GetAllowedCompanyIdsAsync(userId, ct);
        if (allowedSet is not null && !allowedSet.Contains(company.Id))
        {
            throw new AppException(
                StatusCodes.Status403Forbidden,
                "FORBIDDEN",
                "You do not have access to this company.");
        }

        return company;
    }

    private async Task<HashSet<string>?> GetAllowedCompanyIdsAsync(string userId, CancellationToken ct)
    {
        var json = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.AllowedCompanyIdsJson)
            .FirstOrDefaultAsync(ct);

        return ParseAllowedCompanies(json);
    }

    private static HashSet<string>? ParseAllowedCompanies(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            var list = JsonSerializer.Deserialize<List<string>>(json);
            if (list is null || list.Count == 0) return null;
            return new HashSet<string>(list.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()), StringComparer.OrdinalIgnoreCase);
        }
        catch
        {
            return null;
        }
    }

    private async Task<string> GenerateUniqueCompanyIdAsync(string code, CancellationToken ct)
    {
        var baseId = Regex.Replace(code.ToUpperInvariant(), "[^A-Z0-9]", string.Empty);
        if (baseId.Length > 12) baseId = baseId[..12];
        if (string.IsNullOrWhiteSpace(baseId)) baseId = "COMP";

        var candidate = baseId;
        var suffix = 1;
        while (await _db.Companies.AnyAsync(c => c.Id == candidate, ct))
        {
            suffix++;
            candidate = $"{baseId}{suffix}";
            if (candidate.Length > 32)
            {
                candidate = $"{baseId[..(32 - suffix.ToString().Length)]}{suffix}";
            }
        }
        return candidate;
    }

    private static CompanyDto MapCompanyDto(Company c)
    {
        var addressParts = new[]
        {
            c.AddressLine1,
            c.AddressLine2,
            c.CityName,
            c.StateName,
            string.IsNullOrWhiteSpace(c.PinCode) ? null : $"PIN {c.PinCode}"
        }.Where(x => !string.IsNullOrWhiteSpace(x));

        return new CompanyDto
        {
            Id = c.Id,
            Code = c.Code,
            Name = c.Name,
            ShortName = c.ShortName,
            Initials = c.Initials,
            CompanyType = c.CompanyType,
            LogoDataUrl = c.LogoDataUrl ?? string.Empty,
            Location = c.Location ?? string.Empty,
            ContactPerson = c.ContactPerson ?? string.Empty,
            Mobile = c.Mobile ?? string.Empty,
            AlternateMobile = c.AlternateMobile ?? string.Empty,
            Phone = c.Mobile ?? string.Empty,
            Email = c.Email ?? string.Empty,
            Website = c.Website ?? string.Empty,
            AddressLine1 = c.AddressLine1 ?? string.Empty,
            AddressLine2 = c.AddressLine2 ?? string.Empty,
            Address = string.Join(", ", addressParts),
            CountryId = c.CountryId ?? string.Empty,
            CountryName = c.CountryName ?? string.Empty,
            StateId = c.StateId ?? string.Empty,
            StateName = c.StateName ?? string.Empty,
            DistrictId = c.DistrictId ?? string.Empty,
            DistrictName = c.DistrictName ?? string.Empty,
            CityId = c.CityId ?? string.Empty,
            CityName = c.CityName ?? string.Empty,
            PinCode = c.PinCode ?? string.Empty,
            GstRegistrationStatus = c.GstRegistrationStatus,
            IsGstRegistered = c.IsGstRegistered,
            Gstin = c.Gstin ?? string.Empty,
            Pan = c.Pan ?? string.Empty,
            Cin = c.Cin ?? string.Empty,
            StateCode = c.StateCode ?? string.Empty,
            DefaultFinancialYearId = c.DefaultFinancialYearId ?? "2026-2027",
            DefaultBranch = c.DefaultBranch ?? string.Empty,
            Status = c.IsActive ? "Active" : "Inactive",
            IsActive = c.IsActive,
            Remarks = c.Remarks ?? string.Empty,
            CreatedAt = c.CreatedAtUtc.ToString("O"),
            CreatedBy = c.CreatedBy ?? string.Empty,
            UpdatedAt = c.UpdatedAtUtc?.ToString("O") ?? string.Empty,
            UpdatedBy = c.UpdatedBy ?? string.Empty,
            RowVersion = c.RowVersion
        };
    }

    private static FinancialYearDto MapFinancialYearDto(FinancialYear fy, bool isDefault) =>
        new()
        {
            Id = fy.Id,
            Code = fy.Code,
            YearRange = fy.YearRange,
            Label = fy.Label,
            ShortLabel = fy.ShortLabel,
            StartDate = fy.StartDate.ToString("yyyy-MM-dd"),
            EndDate = fy.EndDate.ToString("yyyy-MM-dd"),
            IsActive = fy.IsActive,
            IsClosed = !fy.IsActive,
            IsDefault = isDefault
        };

    private static BranchSummaryDto MapBranchSummaryDto(Branch b) =>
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
            Gstin = b.Gstin ?? string.Empty,
            Pan = b.Pan ?? string.Empty,
            StateCode = b.StateCode ?? string.Empty,
            City = b.CityName ?? string.Empty,
            State = b.StateName ?? string.Empty,
            PinCode = b.PinCode ?? string.Empty,
            IsActive = b.IsActive,
            Status = b.IsActive ? "Active" : "Inactive"
        };

    private static string NormalizeWhitespace(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        return MultiSpaceRegex().Replace(value.Trim(), " ");
    }

    private static string NormalizeCompanyCode(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        return MultiSpaceRegex().Replace(value.Trim().ToUpperInvariant(), "-");
    }

    private static string DeriveCompanyInitials(string name, string shortName)
    {
        var source = !string.IsNullOrWhiteSpace(shortName) ? shortName : name;
        if (string.IsNullOrWhiteSpace(source)) return "CO";
        var words = NonAlphaNumRegex().Replace(source, " ")
            .Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var meaningful = words.Where(w => !StopWords.Contains(w)).ToArray();
        var pool = meaningful.Length >= 2 ? meaningful : words;
        if (pool.Length >= 2)
        {
            return $"{char.ToUpperInvariant(pool[0][0])}{char.ToUpperInvariant(pool[1][0])}";
        }
        return pool[0][..Math.Min(2, pool[0].Length)].ToUpperInvariant();
    }

    private static string DeriveBranchCode(string branchName)
    {
        var letters = Regex.Replace(branchName.ToUpperInvariant(), "[^A-Z0-9]", string.Empty);
        if (letters.Length >= 3) return letters[..3];
        return string.IsNullOrEmpty(letters) ? "HO" : letters;
    }

    private static bool ContainsIgnoreCase(string? source, string search) =>
        !string.IsNullOrEmpty(source) && source.Contains(search, StringComparison.OrdinalIgnoreCase);

    private static string? NullIfEmpty(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value;

    private sealed record NormalizedCompanyInput(
        string Code,
        string Name,
        string ShortName,
        string Initials,
        string CompanyType,
        string? LogoDataUrl,
        string? Location,
        string? ContactPerson,
        string? Mobile,
        string? AlternateMobile,
        string? Email,
        string? Website,
        string? AddressLine1,
        string? AddressLine2,
        string? CountryId,
        string? CountryName,
        string? StateId,
        string? StateName,
        string? DistrictId,
        string? DistrictName,
        string? CityId,
        string? CityName,
        string? PinCode,
        string GstRegistrationStatus,
        bool IsGstRegistered,
        string? Gstin,
        string? Pan,
        string? Cin,
        string? StateCode,
        string DefaultFinancialYearId,
        string? DefaultBranch,
        bool IsActive,
        string? Remarks);

    [GeneratedRegex(@"\s+", RegexOptions.None, 200)]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"[^a-zA-Z0-9\s]", RegexOptions.None, 200)]
    private static partial Regex NonAlphaNumRegex();

    [GeneratedRegex(@"^[A-Z0-9][A-Z0-9\-]{1,31}$", RegexOptions.None, 200)]
    private static partial Regex CompanyCodeRegex();

    [GeneratedRegex(@"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$", RegexOptions.None, 200)]
    private static partial Regex GstinRegex();

    [GeneratedRegex(@"^[A-Z]{5}[0-9]{4}[A-Z]{1}$", RegexOptions.None, 200)]
    private static partial Regex PanRegex();

    [GeneratedRegex(@"^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$", RegexOptions.None, 200)]
    private static partial Regex CinRegex();

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.None, 200)]
    private static partial Regex EmailRegex();

    [GeneratedRegex(@"^[1-9][0-9]{5}$", RegexOptions.None, 200)]
    private static partial Regex PinCodeRegex();

    [GeneratedRegex(@"^[6-9][0-9]{9}$", RegexOptions.None, 200)]
    private static partial Regex MobileRegex();
}
