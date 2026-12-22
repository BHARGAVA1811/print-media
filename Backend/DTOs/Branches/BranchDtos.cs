using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Branches;

public sealed class BranchQueryDto
{
    public bool ActiveOnly { get; set; }
    public string? Search { get; set; }
    public string? State { get; set; }
    public string? City { get; set; }
    public string? BranchType { get; set; }
    public string? Status { get; set; }
}

public sealed class BranchDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string ShortName { get; init; } = string.Empty;
    public string BranchType { get; init; } = "Branch Office";
    public bool IsHeadOffice { get; init; }
    public bool IsDefault { get; init; }
    public string ManagerName { get; init; } = string.Empty;
    public string ContactPerson { get; init; } = string.Empty;
    public string Mobile { get; init; } = string.Empty;
    public string AlternateMobile { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Landline { get; init; } = string.Empty;
    public string AddressLine1 { get; init; } = string.Empty;
    public string AddressLine2 { get; init; } = string.Empty;
    public string CountryId { get; init; } = string.Empty;
    public string Country { get; init; } = string.Empty;
    public string StateId { get; init; } = string.Empty;
    public string State { get; init; } = string.Empty;
    public string StateCode { get; init; } = string.Empty;
    public string DistrictId { get; init; } = string.Empty;
    public string District { get; init; } = string.Empty;
    public string CityId { get; init; } = string.Empty;
    public string City { get; init; } = string.Empty;
    public string PinCode { get; init; } = string.Empty;
    public string Location { get; init; } = string.Empty;
    public string GstRegistrationStatus { get; init; } = "Unregistered";
    public string Gstin { get; init; } = string.Empty;
    public string Pan { get; init; } = string.Empty;
    public string OpeningDate { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public string Remarks { get; init; } = string.Empty;
    public string LegacyBranchKey { get; init; } = string.Empty;
    public string CreatedAt { get; init; } = string.Empty;
    public string UpdatedAt { get; init; } = string.Empty;
    public string CreatedBy { get; init; } = string.Empty;
    public string UpdatedBy { get; init; } = string.Empty;
    public string RowVersion { get; init; } = string.Empty;
}

public class UpsertBranchRequestDto
{
    public string? CompanyId { get; set; }

    [StringLength(32)]
    public string? BranchCode { get; set; }

    [StringLength(32)]
    public string? Code { get; set; }

    [StringLength(120)]
    public string? BranchName { get; set; }

    [StringLength(120)]
    public string? Name { get; set; }

    [StringLength(80)]
    public string? ShortName { get; set; }

    [StringLength(32)]
    public string? BranchType { get; set; }

    public bool? IsHeadOffice { get; set; }
    public bool? IsDefault { get; set; }
    public bool ReplaceHeadOffice { get; set; }

    [StringLength(150)]
    public string? ManagerName { get; set; }

    [StringLength(150)]
    public string? ContactPerson { get; set; }

    [StringLength(32)]
    public string? Mobile { get; set; }

    [StringLength(32)]
    public string? AlternateMobile { get; set; }

    [StringLength(200)]
    public string? Email { get; set; }

    [StringLength(32)]
    public string? Landline { get; set; }

    [StringLength(250)]
    public string? AddressLine1 { get; set; }

    [StringLength(250)]
    public string? AddressLine2 { get; set; }

    [StringLength(64)]
    public string? CountryId { get; set; }

    [StringLength(120)]
    public string? Country { get; set; }

    [StringLength(64)]
    public string? StateId { get; set; }

    [StringLength(120)]
    public string? State { get; set; }

    [StringLength(8)]
    public string? StateCode { get; set; }

    [StringLength(64)]
    public string? DistrictId { get; set; }

    [StringLength(120)]
    public string? District { get; set; }

    [StringLength(64)]
    public string? CityId { get; set; }

    [StringLength(120)]
    public string? City { get; set; }

    [StringLength(16)]
    public string? PinCode { get; set; }

    [StringLength(200)]
    public string? Location { get; set; }

    [StringLength(32)]
    public string? GstRegistrationStatus { get; set; }

    [StringLength(20)]
    public string? Gstin { get; set; }

    [StringLength(16)]
    public string? Pan { get; set; }

    public string? OpeningDate { get; set; }

    [StringLength(16)]
    public string? Status { get; set; }

    public bool? IsActive { get; set; }

    [StringLength(500)]
    public string? Remarks { get; set; }
}

public sealed class CreateBranchRequestDto : UpsertBranchRequestDto
{
}

public sealed class UpdateBranchRequestDto : UpsertBranchRequestDto
{
    public string? BranchId { get; set; }
    public string? RowVersion { get; set; }
    public bool? SetDefault { get; set; }
}

public sealed class UpdateBranchStatusRequestDto
{
    [StringLength(16)]
    public string? Status { get; set; }

    public bool? IsActive { get; set; }

    public string? ReplacementBranchId { get; set; }
    public bool ConfirmReassignDefault { get; set; }
}
