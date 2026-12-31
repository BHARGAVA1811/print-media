using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.ReleaseOrders;

public sealed class PrintRoFilterQuery
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    public string? Search { get; init; }
    public string? OrderNumber { get; init; }
    public string? ClientId { get; init; }
    public string? SupplierAccountId { get; init; }
    public string? PublicationId { get; init; }
    public string? ExecutiveId { get; init; }
    public string? LifecycleStatus { get; init; }
    public string? ExecutionStatus { get; init; }
    public string? RoStartDate { get; init; }
    public string? RoEndDate { get; init; }
    public string? PublishStartDate { get; init; }
    public string? PublishEndDate { get; init; }
    public string? SortBy { get; init; } = "roDate";
    public string? SortDir { get; init; } = "desc";
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class PrintRoSummaryDto
{
    public int TotalROs { get; init; }
    public int DraftROs { get; init; }
    public int IssuedROs { get; init; }
    public int PendingEntries { get; init; }
    public int CompletedEntries { get; init; }
    public int CancelledROs { get; init; }
}

public sealed class LinkedBillRefDto
{
    public string Id { get; init; } = string.Empty;
    public string BillNumber { get; init; } = string.Empty;
}

public sealed class PrintRoListItemDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string RoDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
    public string SourceType { get; init; } = "DIRECT";
    public string? SourceOrderId { get; init; }
    public string? SourceOrderNumber { get; init; }
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string? SupplierAccountId { get; init; }
    public string SupplierName { get; init; } = string.Empty;
    public string? PublicationId { get; init; }
    public string PublicationName { get; init; } = string.Empty;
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

public sealed class PrintRoListResponseDto
{
    public PrintRoSummaryDto Summary { get; init; } = new();
    public IReadOnlyList<PrintRoListItemDto> Items { get; init; } = [];
    public int TotalCount { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class PrintRoEntryDto
{
    public string Id { get; init; } = string.Empty;
    public string? SourceOrderEntryId { get; init; }
    public string PublishDate { get; init; } = string.Empty;
    public string? PublicationId { get; init; }
    public string PublicationName { get; init; } = "—";
    public string? EditionId { get; init; }
    public string EditionName { get; init; } = "—";
    public string? PositionId { get; init; }
    public string PositionName { get; init; } = "—";
    public string? LanguageId { get; init; }
    public string LanguageName { get; init; } = "—";
    public string? Material { get; init; }
    public decimal Width { get; init; }
    public decimal Height { get; init; }
    public decimal ClientRate { get; init; }
    public decimal ExtraPercentage { get; init; }
    public decimal DesignCharges { get; init; }
    public decimal ClientValue { get; init; }
    public decimal PublisherWidth { get; init; }
    public decimal PublisherHeight { get; init; }
    public decimal PublisherColumnCM { get; init; }
    public decimal PublisherRate { get; init; }
    public decimal PublisherValue { get; init; }
    public decimal SupplierValue { get; init; }
    public decimal OriginalClientValue { get; init; }
    public decimal OriginalPublisherValue { get; init; }
    public string ExecutionStatus { get; init; } = "Pending";
    public string BillingStatus { get; init; } = "Not Billed";
    public string? ClientBillId { get; init; }
    public string? PublisherBillId { get; init; }
    public string PublisherBillingStatus { get; init; } = "Unbilled";
}

public sealed class PrintRoDetailDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string RoDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
    public string SourceType { get; init; } = "DIRECT";
    public string? SourceOrderId { get; init; }
    public string? SourceOrderNumber { get; init; }
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string? SupplierAccountId { get; init; }
    public string SupplierName { get; init; } = string.Empty;
    public string? PublicationId { get; init; }
    public string PublicationName { get; init; } = string.Empty;
    public string? ExecutiveId { get; init; }
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Caption { get; init; }
    public string? Scheme { get; init; }
    public string? Request { get; init; }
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
    public IReadOnlyList<string> AttachmentIds { get; init; } = [];
    public IReadOnlyList<PrintRoEntryDto> Entries { get; init; } = [];
    public IReadOnlyList<LinkedBillRefDto> LinkedClientBills { get; init; } = [];
    public IReadOnlyList<LinkedBillRefDto> LinkedSupplierBills { get; init; } = [];
}

public sealed class SavePrintRoEntryRequestDto
{
    public string? Id { get; init; }
    public string? SourceOrderEntryId { get; init; }
    public string? PublishDate { get; init; }
    public string? PublicationId { get; init; }
    public string? EditionId { get; init; }
    public string? PositionId { get; init; }
    public string? LanguageId { get; init; }
    [MaxLength(200)]
    public string? Material { get; init; }
    public decimal Width { get; init; }
    public decimal Height { get; init; }
    public decimal ClientRate { get; init; }
    public decimal ExtraPercentage { get; init; }
    public decimal DesignCharges { get; init; }
    public decimal PublisherWidth { get; init; }
    public decimal PublisherHeight { get; init; }
    public decimal PublisherColumnCM { get; init; }
    public decimal PublisherRate { get; init; }
    public decimal OriginalClientValue { get; init; }
    public decimal OriginalPublisherValue { get; init; }
    public string? ExecutionStatus { get; init; }
    public string? BillingStatus { get; init; }
}

public sealed class SavePrintRoRequestDto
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
    public string? ExecutiveId { get; init; }
    [MaxLength(300)]
    public string? Caption { get; init; }
    [MaxLength(150)]
    public string? Scheme { get; init; }
    [MaxLength(200)]
    public string? Request { get; init; }
    [MaxLength(1000)]
    public string? SpecialInstructions { get; init; }
    [MaxLength(100)]
    public string? RoDoneBy { get; init; }
    public string? LifecycleStatus { get; init; } // Draft | Issued
    [MaxLength(500)]
    public string? EditReason { get; init; }
    public string? RowVersion { get; init; }
    public IReadOnlyList<string>? AttachmentIds { get; init; }
    public IReadOnlyList<SavePrintRoEntryRequestDto> Entries { get; init; } = [];
}

public sealed class EligiblePrintOrderDto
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
    public string ExecutiveId { get; init; } = string.Empty;
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Caption { get; init; }
    public string? Scheme { get; init; }
    public string? Request { get; init; }
    public string Status { get; init; } = "Confirmed";
    public int TotalEntries { get; init; }
    public int ReleasedCount { get; init; }
    public int AvailableCount { get; init; }
    public IReadOnlyList<string> ReleasedEntryIds { get; init; } = [];
    public IReadOnlyList<string> AttachmentIds { get; init; } = [];
    public IReadOnlyList<Printmedia.DTOs.Orders.PrintOrderEntryDto> Entries { get; init; } = [];
}

public sealed class NextRoNumberResponseDto
{
    public string RoNumber { get; init; } = string.Empty;
    public string Prefix { get; init; } = string.Empty;
    public int NextSequence { get; init; }
}

public sealed class DuplicateRoRequestDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
}

public sealed class CancelRoRequestDto
{
    [MaxLength(500)]
    public string? Reason { get; init; }
}
