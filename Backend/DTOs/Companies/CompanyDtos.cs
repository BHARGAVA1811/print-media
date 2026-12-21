using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Companies;

public sealed class CompanyQueryDto
{
    /// <summary>Optional search term matching company name, short name, code, location, city, state, or GSTIN.</summary>
    public string? Search { get; set; }

    /// <summary>Optional status filter: all | active | inactive.</summary>
    public string? Status { get; set; }
}

public sealed class CompanyDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string ShortName { get; init; } = string.Empty;
    public string Initials { get; init; } = string.Empty;
    public string CompanyType { get; init; } = "Private Limited";
    public string LogoDataUrl { get; init; } = string.Empty;
    public string Location { get; init; } = string.Empty;
    public string ContactPerson { get; init; } = string.Empty;
    public string Mobile { get; init; } = string.Empty;
    public string AlternateMobile { get; init; } = string.Empty;
    public string Phone { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Website { get; init; } = string.Empty;
    public string AddressLine1 { get; init; } = string.Empty;
    public string AddressLine2 { get; init; } = string.Empty;
    public string Address { get; init; } = string.Empty;
    public string CountryId { get; init; } = string.Empty;
    public string CountryName { get; init; } = string.Empty;
    public string StateId { get; init; } = string.Empty;
    public string StateName { get; init; } = string.Empty;
    public string DistrictId { get; init; } = string.Empty;
    public string DistrictName { get; init; } = string.Empty;
    public string CityId { get; init; } = string.Empty;
    public string CityName { get; init; } = string.Empty;
    public string PinCode { get; init; } = string.Empty;
    public string GstRegistrationStatus { get; init; } = "Registered";
    public bool IsGstRegistered { get; init; } = true;
    public string Gstin { get; init; } = string.Empty;
    public string Pan { get; init; } = string.Empty;
    public string Cin { get; init; } = string.Empty;
    public string StateCode { get; init; } = string.Empty;
    public string DefaultFinancialYearId { get; init; } = "2026-2027";
    public string DefaultBranch { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public string Remarks { get; init; } = string.Empty;
    public string CreatedAt { get; init; } = string.Empty;
    public string CreatedBy { get; init; } = string.Empty;
    public string UpdatedAt { get; init; } = string.Empty;
    public string UpdatedBy { get; init; } = string.Empty;
    public string RowVersion { get; init; } = string.Empty;
}

public class UpsertCompanyRequestDto
{
    [StringLength(32)]
    public string? CompanyCode { get; set; }

    [StringLength(32)]
    public string? Code { get; set; }

    [StringLength(200)]
    public string? CompanyName { get; set; }

    [StringLength(200)]
    public string? Name { get; set; }

    [StringLength(120)]
    public string? ShortName { get; set; }

    [StringLength(8)]
    public string? Initials { get; set; }

    [StringLength(64)]
    public string? CompanyType { get; set; }

    public string? LogoDataUrl { get; set; }

    [StringLength(150)]
    public string? ContactPerson { get; set; }

    [StringLength(32)]
    public string? Mobile { get; set; }

    [StringLength(32)]
    public string? AlternateMobile { get; set; }

    [StringLength(200)]
    public string? Email { get; set; }

    [StringLength(250)]
    public string? Website { get; set; }

    [StringLength(250)]
    public string? AddressLine1 { get; set; }

    [StringLength(250)]
    public string? AddressLine2 { get; set; }

    [StringLength(64)]
    public string? CountryId { get; set; }

    [StringLength(120)]
    public string? CountryName { get; set; }

    [StringLength(64)]
    public string? StateId { get; set; }

    [StringLength(120)]
    public string? StateName { get; set; }

    [StringLength(64)]
    public string? DistrictId { get; set; }

    [StringLength(120)]
    public string? DistrictName { get; set; }

    [StringLength(64)]
    public string? CityId { get; set; }

    [StringLength(120)]
    public string? CityName { get; set; }

    [StringLength(16)]
    public string? PinCode { get; set; }

    [StringLength(200)]
    public string? Location { get; set; }

    [StringLength(32)]
    public string? GstRegistrationStatus { get; set; }

    public bool? IsGstRegistered { get; set; }

    [StringLength(20)]
    public string? Gstin { get; set; }

    [StringLength(16)]
    public string? Pan { get; set; }

    [StringLength(32)]
    public string? Cin { get; set; }

    [StringLength(8)]
    public string? StateCode { get; set; }

    [StringLength(32)]
    public string? DefaultFinancialYearId { get; set; }

    [StringLength(100)]
    public string? DefaultBranch { get; set; }

    [StringLength(16)]
    public string? Status { get; set; }

    public bool? IsActive { get; set; }

    [StringLength(500)]
    public string? Remarks { get; set; }
}

public sealed class InitialHeadOfficeRequestDto
{
    [StringLength(120)]
    public string? Name { get; set; }

    [StringLength(32)]
    public string? Code { get; set; }

    [StringLength(80)]
    public string? ShortName { get; set; }

    [StringLength(32)]
    public string? BranchType { get; set; }

    public bool IsHeadOffice { get; set; } = true;
    public bool IsDefault { get; set; } = true;

    [StringLength(16)]
    public string? Status { get; set; }
}

public sealed class CreateCompanyRequestDto : UpsertCompanyRequestDto
{
    public bool? CreateInitialHeadOffice { get; set; }
    public InitialHeadOfficeRequestDto? InitialHeadOffice { get; set; }
}

public sealed class UpdateCompanyRequestDto : UpsertCompanyRequestDto
{
    public string? CompanyId { get; set; }
    public string? RowVersion { get; set; }
}

public sealed class UpdateCompanyStatusRequestDto
{
    [StringLength(16)]
    public string? Status { get; set; }

    public bool? IsActive { get; set; }

    public bool ConfirmLeaveActiveWorkspace { get; set; }
}

public sealed class CompanyDependencyItemDto
{
    public string Key { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public int Count { get; init; }
    public string Category { get; init; } = "Business Data";
}

public sealed class CompanyDependenciesResponseDto
{
    public string CompanyId { get; init; } = string.Empty;
    public bool CanDelete { get; init; }
    public bool IsCurrentlySelected { get; init; }
    public bool HasAmbiguousOwnership { get; init; }
    public IReadOnlyList<object> AmbiguousCollections { get; init; } = [];
    public int TotalBlockingRecords { get; init; }
    public IReadOnlyList<CompanyDependencyItemDto> Dependencies { get; init; } = [];
    public IReadOnlyList<string> AutoCleanupItems { get; init; } = [];
    public string RecommendedAction { get; init; } = "delete";
    public string Reason { get; init; } = string.Empty;
}

public sealed class DeleteCompanyResponseDto
{
    public bool Deleted { get; init; } = true;
    public CompanyDto Company { get; init; } = null!;
}

public sealed class FinancialYearDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string YearRange { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public string ShortLabel { get; init; } = string.Empty;
    public string StartDate { get; init; } = string.Empty;
    public string EndDate { get; init; } = string.Empty;
    public bool IsActive { get; init; } = true;
    public bool IsClosed { get; init; }
    public bool IsDefault { get; init; }
}

public sealed class BranchSummaryDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string ShortName { get; init; } = string.Empty;
    public string BranchType { get; init; } = "Branch Office";
    public bool IsHeadOffice { get; init; }
    public bool IsDefault { get; init; }
    public string Gstin { get; init; } = string.Empty;
    public string Pan { get; init; } = string.Empty;
    public string StateCode { get; init; } = string.Empty;
    public string City { get; init; } = string.Empty;
    public string State { get; init; } = string.Empty;
    public string PinCode { get; init; } = string.Empty;
    public bool IsActive { get; init; } = true;
    public string Status { get; init; } = "Active";
}

public sealed class SelectContextRequestDto
{
    [Required(ErrorMessage = "Company is required.")]
    public string CompanyId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Financial year is required.")]
    public string FyId { get; set; } = string.Empty;

    public string? BranchId { get; set; }
}

public sealed class SelectContextResponseDto
{
    public CompanyDto Company { get; init; } = null!;
    public FinancialYearDto Fy { get; init; } = null!;
    public string BranchKey { get; init; } = string.Empty;
    public IReadOnlyList<BranchSummaryDto> Branches { get; init; } = [];
}
