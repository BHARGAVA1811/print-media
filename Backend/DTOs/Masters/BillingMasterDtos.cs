using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Masters;

public sealed class BillingMasterOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string? BranchId { get; init; }
    public string? SupplierId { get; init; }
    public string? SupplierName { get; init; }
    public string? PublicationId { get; init; }
    public string? PublicationName { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string? MediaType { get; init; }
    public string? AccountCategory { get; init; }
    public string? Description { get; init; }
    public string PermissionMode { get; init; } = "All";
    public IReadOnlyList<string> AllowedBranches { get; init; } = [];
    public string Status { get; init; } = "Active";
    public string? CreatedAt { get; init; }
    public string? UpdatedAt { get; init; }
}

public sealed class BranchMasterDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public bool IsActive { get; init; }
    public string Status { get; init; } = "Active";
}

public sealed class NextMasterCodeResponseDto
{
    public string Code { get; init; } = string.Empty;
}

public sealed class ToggleMasterStatusRequestDto
{
    public string? Status { get; init; } // Optional explicit Active | Inactive; omit to toggle
}

public sealed class SavePublicationRequestDto
{
    public string? CompanyId { get; set; }
    public string? Code { get; set; }
    [Required]
    public string Name { get; set; } = string.Empty;
    [Required]
    public string SupplierId { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media"; // Print Media | Electronic Media
    public string? Description { get; set; }
    public string? Status { get; set; } = "Active";
}

public sealed class SavePositionRequestDto
{
    public string? CompanyId { get; set; }
    public string? Code { get; set; }
    [Required]
    public string Name { get; set; } = string.Empty;
    public string? SupplierId { get; set; }
    [Required]
    public string PublicationId { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media"; // Print Media | Electronic Media
    public string? Description { get; set; }
    public string? Status { get; set; } = "Active";
}

public sealed class SaveEditionRequestDto
{
    public string? CompanyId { get; set; }
    public string? Code { get; set; }
    [Required]
    public string Name { get; set; } = string.Empty;
    public string? SupplierId { get; set; }
    [Required]
    public string PublicationId { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media"; // Print Media | Electronic Media
    public string? Description { get; set; }
    public string? Status { get; set; } = "Active";
}

public sealed class SaveLanguageRequestDto
{
    public string? Code { get; set; }
    [Required]
    public string Name { get; set; } = string.Empty;
    public string? Status { get; set; } = "Active";
}

public sealed class MasterDeleteResponseDto
{
    public bool Deleted { get; init; } = true;
}
