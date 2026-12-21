namespace Printmedia.DTOs.Masters;

public sealed class BillingMasterOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string? BranchId { get; init; }
    public string? SupplierId { get; init; }
    public string? PublicationId { get; init; }
    public string? PublicationName { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string? MediaType { get; init; }
    public string PermissionMode { get; init; } = "All";
    public IReadOnlyList<string> AllowedBranches { get; init; } = [];
    public string Status { get; init; } = "Active";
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
