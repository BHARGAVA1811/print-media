using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Places;

public sealed class CountryDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public int StateCount { get; init; }
    public string CreatedAt { get; init; } = string.Empty;
}

public sealed class StateDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string CountryId { get; init; } = string.Empty;
    public string CountryName { get; init; } = string.Empty;
    public string GstStateCode { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public string CreatedAt { get; init; } = string.Empty;
}

public sealed class DistrictDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string CountryId { get; init; } = string.Empty;
    public string CountryName { get; init; } = string.Empty;
    public string StateId { get; init; } = string.Empty;
    public string StateName { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public string CreatedAt { get; init; } = string.Empty;
}

public sealed class CityDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string CountryId { get; init; } = string.Empty;
    public string CountryName { get; init; } = string.Empty;
    public string StateId { get; init; } = string.Empty;
    public string StateName { get; init; } = string.Empty;
    public string DistrictId { get; init; } = string.Empty;
    public string DistrictName { get; init; } = string.Empty;
    public string PinCode { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public string CreatedAt { get; init; } = string.Empty;
}

public sealed class AreaDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string CountryId { get; init; } = string.Empty;
    public string CountryName { get; init; } = string.Empty;
    public string StateId { get; init; } = string.Empty;
    public string StateName { get; init; } = string.Empty;
    public string DistrictId { get; init; } = string.Empty;
    public string DistrictName { get; init; } = string.Empty;
    public string CityId { get; init; } = string.Empty;
    public string CityName { get; init; } = string.Empty;
    public string PinCode { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
    public string CreatedAt { get; init; } = string.Empty;
}

public sealed class UpsertCountryRequestDto
{
    [StringLength(16)]
    public string? Code { get; set; }

    [Required(ErrorMessage = "Country name is required.")]
    [StringLength(120)]
    public string Name { get; set; } = string.Empty;

    [StringLength(16)]
    public string? Status { get; set; }
}

public sealed class UpsertStateRequestDto
{
    [StringLength(16)]
    public string? Code { get; set; }

    [Required(ErrorMessage = "State name is required.")]
    [StringLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Country is required.")]
    [StringLength(32)]
    public string CountryId { get; set; } = string.Empty;

    [StringLength(8)]
    public string? GstStateCode { get; set; }

    [StringLength(16)]
    public string? Status { get; set; }
}

public sealed class UpsertDistrictRequestDto
{
    [StringLength(16)]
    public string? Code { get; set; }

    [Required(ErrorMessage = "District name is required.")]
    [StringLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Country is required.")]
    [StringLength(32)]
    public string CountryId { get; set; } = string.Empty;

    [Required(ErrorMessage = "State is required.")]
    [StringLength(32)]
    public string StateId { get; set; } = string.Empty;

    [StringLength(16)]
    public string? Status { get; set; }
}

public sealed class UpsertCityRequestDto
{
    [StringLength(16)]
    public string? Code { get; set; }

    [Required(ErrorMessage = "City name is required.")]
    [StringLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Country is required.")]
    [StringLength(32)]
    public string CountryId { get; set; } = string.Empty;

    [Required(ErrorMessage = "State is required.")]
    [StringLength(32)]
    public string StateId { get; set; } = string.Empty;

    [Required(ErrorMessage = "District is required.")]
    [StringLength(32)]
    public string DistrictId { get; set; } = string.Empty;

    [StringLength(16)]
    public string? PinCode { get; set; }

    [StringLength(16)]
    public string? Status { get; set; }
}

public sealed class UpsertAreaRequestDto
{
    [StringLength(24)]
    public string? Code { get; set; }

    [Required(ErrorMessage = "Area name is required.")]
    [StringLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Country is required.")]
    [StringLength(32)]
    public string CountryId { get; set; } = string.Empty;

    [Required(ErrorMessage = "State is required.")]
    [StringLength(32)]
    public string StateId { get; set; } = string.Empty;

    [Required(ErrorMessage = "District is required.")]
    [StringLength(32)]
    public string DistrictId { get; set; } = string.Empty;

    [Required(ErrorMessage = "City is required.")]
    [StringLength(32)]
    public string CityId { get; set; } = string.Empty;

    [StringLength(16)]
    public string? PinCode { get; set; }

    [StringLength(300)]
    public string? Description { get; set; }

    [StringLength(16)]
    public string? Status { get; set; }
}
