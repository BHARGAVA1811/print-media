using System.ComponentModel.DataAnnotations;
using Printmedia.DTOs.Orders;

namespace Printmedia.DTOs.ReleaseOrders;

public sealed class ElectronicRoFilterQuery
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    public string? Search { get; init; }
    public string? OrderNumber { get; init; }
    public string? ClientId { get; init; }
    public string? SupplierAccountId { get; init; }
    public string? ChannelId { get; init; }
    public string? ExecutiveId { get; init; }
    public string? LifecycleStatus { get; init; }
    public string? ExecutionStatus { get; init; }
    public string? RoStartDate { get; init; }
    public string? RoEndDate { get; init; }
    public string? TelecastStartDate { get; init; }
    public string? TelecastEndDate { get; init; }
    public string? SortBy { get; init; } = "roDate";
    public string? SortDir { get; init; } = "desc";
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class ElectronicRoListItemDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string RoDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Electronic";
    public string SourceType { get; init; } = "DIRECT";
    public string? SourceOrderId { get; init; }
    public string? SourceOrderNumber { get; init; }
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string? SupplierAccountId { get; init; }
    public string SupplierName { get; init; } = string.Empty;
    public string? PublicationId { get; init; }
    public string PublicationName { get; init; } = string.Empty;
    public string? ProgrammeId { get; init; }
    public string ProgrammeName { get; init; } = "—";
    public string? ExecutiveId { get; init; }
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Caption { get; init; }
    public string DateRangeLabel { get; init; } = "—";
    public int EntryCount { get; init; }
    public decimal TotalClientValue { get; init; }
    public decimal TotalSupplierValue { get; init; }
    public decimal EstimatedMargin { get; init; }
    public string LifecycleStatus { get; init; } = "Issued";
    public string Status { get; init; } = "Pending";
    public string BillingStatus { get; init; } = "Not Billed";
    public bool HasExecutedOrBilledEntries { get; init; }
    public string RowVersion { get; init; } = string.Empty;
}

public sealed class ElectronicRoListResponseDto
{
    public PrintRoSummaryDto Summary { get; init; } = new();
    public IReadOnlyList<ElectronicRoListItemDto> Items { get; init; } = [];
    public int TotalCount { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class ElectronicRoEntryDto
{
    public string Id { get; init; } = string.Empty;
    public string? SourceOrderEntryId { get; init; }
    public string TelecastDate { get; init; } = string.Empty;
    public string TelecastTimeFrom { get; init; } = "19:00";
    public string TelecastTimeTo { get; init; } = "20:00";
    public bool IsNextDay { get; init; }
    public string? ChannelId { get; init; }
    public string ChannelName { get; init; } = "—";
    public string? SpotId { get; init; }
    public string SpotName { get; init; } = "—";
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
    public decimal OriginalClientValue { get; init; }
    public decimal OriginalMediaCompanyValue { get; init; }
    public string ExecutionStatus { get; init; } = "Pending";
    public string BillingStatus { get; init; } = "Not Billed";
    public string? ClientBillId { get; init; }
    public string? PublisherBillId { get; init; }
    public string PublisherBillingStatus { get; init; } = "Unbilled";
}

public sealed class ElectronicRoDetailDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string RoDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Electronic";
    public string SourceType { get; init; } = "DIRECT";
    public string? SourceOrderId { get; init; }
    public string? SourceOrderNumber { get; init; }
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string? SupplierAccountId { get; init; }
    public string SupplierName { get; init; } = string.Empty;
    public string? PublicationId { get; init; }
    public string PublicationName { get; init; } = string.Empty;
    public string? ProgrammeId { get; init; }
    public string ProgrammeName { get; init; } = "—";
    public string? ExecutiveId { get; init; }
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Product { get; init; }
    public string? Caption { get; init; }
    public string? KeyNumber { get; init; }
    public string? SpecialInstructions { get; init; }
    public string RoDoneBy { get; init; } = "admin";
    public string DateRangeLabel { get; init; } = "—";
    public int EntryCount { get; init; }
    public decimal TotalClientValue { get; init; }
    public decimal TotalSupplierValue { get; init; }
    public decimal EstimatedMargin { get; init; }
    public string LifecycleStatus { get; init; } = "Draft";
    public string Status { get; init; } = "Pending";
    public string BillingStatus { get; init; } = "Not Billed";
    public string PublisherBillingStatus { get; init; } = "Not Billed";
    public bool BilledToClient { get; init; }
    public bool PublisherBillLogged { get; init; }
    public bool HasExecutedOrBilledEntries { get; init; }
    public string? CreatedAt { get; init; }
    public string? IssuedAt { get; init; }
    public string? UpdatedAt { get; init; }
    public string? CancelledAt { get; init; }
    public string? CancellationReason { get; init; }
    public string? EditReason { get; init; }
    public string RowVersion { get; init; } = string.Empty;
    public IReadOnlyList<ElectronicRoEntryDto> Entries { get; init; } = [];
    public IReadOnlyList<LinkedBillRefDto> LinkedClientBills { get; init; } = [];
    public IReadOnlyList<LinkedBillRefDto> LinkedSupplierBills { get; init; } = [];
}

public sealed class SaveElectronicRoEntryRequestDto
{
    public string? Id { get; init; }
    public string? SourceOrderEntryId { get; init; }
    public string? TelecastDate { get; init; }
    [MaxLength(16)]
    public string? TelecastTimeFrom { get; init; }
    [MaxLength(16)]
    public string? TelecastTimeTo { get; init; }
    public bool IsNextDay { get; init; }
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
    public decimal OriginalClientValue { get; init; }
    public decimal OriginalMediaCompanyValue { get; init; }
    public string? ExecutionStatus { get; init; }
    public string? BillingStatus { get; init; }
}

public sealed class SaveElectronicRoRequestDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    [MaxLength(64)]
    public string? RoNumber { get; init; }
    public string? RoDate { get; init; }
    public string? SourceType { get; init; } // ORDER_FORM | DIRECT
    public string? SourceOrderId { get; init; }
    public string? ClientId { get; init; }
    public string? SupplierAccountId { get; init; }
    public string? PublicationId { get; init; }
    public string? ProgrammeId { get; init; }
    public string? ExecutiveId { get; init; }
    [MaxLength(150)]
    public string? Product { get; init; }
    [MaxLength(300)]
    public string? Caption { get; init; }
    [MaxLength(100)]
    public string? KeyNumber { get; init; }
    [MaxLength(1000)]
    public string? SpecialInstructions { get; init; }
    [MaxLength(100)]
    public string? RoDoneBy { get; init; }
    public string? LifecycleStatus { get; init; } // Draft | Issued
    [MaxLength(500)]
    public string? EditReason { get; init; }
    public string? RowVersion { get; init; }
    public IReadOnlyList<SaveElectronicRoEntryRequestDto> Entries { get; init; } = [];
}

public sealed class EligibleElectronicOrderDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string OrderNumber { get; init; } = string.Empty;
    public string OrderDate { get; init; } = string.Empty;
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
    public string? KeyNumber { get; init; }
    public string Status { get; init; } = "Confirmed";
    public int TotalEntries { get; init; }
    public int ReleasedCount { get; init; }
    public int AvailableCount { get; init; }
    public IReadOnlyList<string> ReleasedEntryIds { get; init; } = [];
    public IReadOnlyList<ElectronicOrderEntryDto> Entries { get; init; } = [];
}
