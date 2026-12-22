using System.ComponentModel.DataAnnotations;
using Printmedia.DTOs.Orders;

namespace Printmedia.DTOs.Orders;

public sealed class ElectronicOrderFilterQuery
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    public string? Search { get; init; }
    public string? ClientId { get; init; }
    public string? SupplierAccountId { get; init; }
    public string? ChannelId { get; init; }
    public string? ExecutiveId { get; init; }
    public string? Status { get; init; }
    public string? StartDate { get; init; }
    public string? EndDate { get; init; }
    public string? SortBy { get; init; } = "orderDate";
    public string? SortDir { get; init; } = "desc";
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class ElectronicOrderListItemDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string OrderNumber { get; init; } = string.Empty;
    public string OrderDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Electronic";
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string SupplierAccountId { get; init; } = string.Empty;
    public string SupplierName { get; init; } = string.Empty;
    public string PublicationId { get; init; } = string.Empty;
    public string PublicationName { get; init; } = string.Empty;
    public string? ProgrammeId { get; init; }
    public string ProgrammeName { get; init; } = "—";
    public string ExecutiveId { get; init; } = string.Empty;
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Product { get; init; }
    public string? Caption { get; init; }
    public int EntryCount { get; init; }
    public decimal TotalClientValue { get; init; }
    public decimal TotalSupplierValue { get; init; }
    public decimal EstimatedMargin { get; init; }
    public string Status { get; init; } = "Draft";
    public bool HasReleaseOrders { get; init; }
    public string RowVersion { get; init; } = string.Empty;
}

public sealed class ElectronicOrderListResponseDto
{
    public PrintOrderSummaryDto Summary { get; init; } = new();
    public IReadOnlyList<ElectronicOrderListItemDto> Items { get; init; } = [];
    public int TotalCount { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class ElectronicOrderEntryDto
{
    public string Id { get; init; } = string.Empty;
    public string OrderId { get; init; } = string.Empty;
    public string TelecastDate { get; init; } = string.Empty;
    public string TelecastTime { get; init; } = "20:00";
    public string ChannelId { get; init; } = string.Empty;
    public string ChannelName { get; init; } = string.Empty;
    public string? SpotId { get; init; }
    public string? SpotName { get; init; }
    public string? Category { get; init; }
    public decimal DurationSeconds { get; init; }
    public string ClientRateBasis { get; init; } = "Per 10 Seconds";
    public decimal ClientRate { get; init; }
    public decimal DesignCharges { get; init; }
    public decimal ClientValue { get; init; }
    public decimal MediaCompanyDurationSeconds { get; init; }
    public string MediaCompanyRateBasis { get; init; } = "Per 10 Seconds";
    public decimal MediaCompanyRate { get; init; }
    public decimal MediaCompanyValue { get; init; }
    public decimal SupplierValue { get; init; }
}

public sealed class ElectronicOrderDetailDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string OrderNumber { get; init; } = string.Empty;
    public string OrderDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Electronic";
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string SupplierAccountId { get; init; } = string.Empty;
    public string SupplierName { get; init; } = string.Empty;
    public string PublicationId { get; init; } = string.Empty;
    public string PublicationName { get; init; } = string.Empty;
    public string? ProgrammeId { get; init; }
    public string ProgrammeName { get; init; } = "—";
    public string ExecutiveId { get; init; } = string.Empty;
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Caption { get; init; }
    public string? Product { get; init; }
    public string? KeyNumber { get; init; }
    public string Status { get; init; } = "Draft";
    public int EntryCount { get; init; }
    public decimal TotalClientValue { get; init; }
    public decimal TotalSupplierValue { get; init; }
    public decimal EstimatedMargin { get; init; }
    public bool HasReleaseOrders { get; init; }
    public string? CancelledAtUtc { get; init; }
    public string? CancellationReason { get; init; }
    public string CreatedBy { get; init; } = string.Empty;
    public string CreatedAtUtc { get; init; } = string.Empty;
    public string UpdatedAtUtc { get; init; } = string.Empty;
    public string RowVersion { get; init; } = string.Empty;
    public IReadOnlyList<ElectronicOrderEntryDto> Entries { get; init; } = [];
    public IReadOnlyList<LinkedReleaseOrderSummaryDto> LinkedReleaseOrders { get; init; } = [];
}

public sealed class SaveElectronicOrderEntryRequestDto
{
    public string? Id { get; init; }
    public string? TelecastDate { get; init; }
    [MaxLength(16)]
    public string? TelecastTime { get; init; }
    public string? ChannelId { get; init; }
    public string? SpotId { get; init; }
    [MaxLength(120)]
    public string? Category { get; init; }
    public decimal DurationSeconds { get; init; }
    [MaxLength(32)]
    public string? ClientRateBasis { get; init; }
    public decimal ClientRate { get; init; }
    public decimal DesignCharges { get; init; }
    public decimal MediaCompanyDurationSeconds { get; init; }
    [MaxLength(32)]
    public string? MediaCompanyRateBasis { get; init; }
    public decimal MediaCompanyRate { get; init; }
}

public sealed class SaveElectronicOrderRequestDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    [MaxLength(64)]
    public string? OrderNumber { get; init; }
    public string? OrderDate { get; init; }
    public string? ClientId { get; init; }
    public string? SupplierAccountId { get; init; }
    public string? PublicationId { get; init; }
    public string? ProgrammeId { get; init; }
    public string? ExecutiveId { get; init; }
    [MaxLength(300)]
    public string? Caption { get; init; }
    [MaxLength(150)]
    public string? Product { get; init; }
    [MaxLength(100)]
    public string? KeyNumber { get; init; }
    public string? Status { get; init; } // Draft | Confirmed
    public string? RowVersion { get; init; }
    public IReadOnlyList<SaveElectronicOrderEntryRequestDto> Entries { get; init; } = [];
}
