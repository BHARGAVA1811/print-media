using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Orders;

public sealed class PrintOrderFilterQuery
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    public string? Search { get; init; }
    public string? ClientId { get; init; }
    public string? SupplierAccountId { get; init; }
    public string? PublicationId { get; init; }
    public string? ExecutiveId { get; init; }
    public string? Status { get; init; }
    public string? StartDate { get; init; }
    public string? EndDate { get; init; }
    public string? SortBy { get; init; } = "orderDate";
    public string? SortDir { get; init; } = "desc";
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class PrintOrderSummaryDto
{
    public int Total { get; init; }
    public int Drafts { get; init; }
    public int Confirmed { get; init; }
    public decimal TotalBookingValue { get; init; }
}

public sealed class PrintOrderListItemDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string OrderNumber { get; init; } = string.Empty;
    public string OrderDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string SupplierAccountId { get; init; } = string.Empty;
    public string SupplierName { get; init; } = string.Empty;
    public string PublicationId { get; init; } = string.Empty;
    public string PublicationName { get; init; } = string.Empty;
    public string ExecutiveId { get; init; } = string.Empty;
    public string ExecutiveName { get; init; } = string.Empty;
    public string? Caption { get; init; }
    public int EntryCount { get; init; }
    public decimal TotalClientValue { get; init; }
    public decimal TotalSupplierValue { get; init; }
    public decimal EstimatedMargin { get; init; }
    public string Status { get; init; } = "Draft";
    public bool HasReleaseOrders { get; init; }
    public string RowVersion { get; init; } = string.Empty;
}

public sealed class PrintOrderListResponseDto
{
    public PrintOrderSummaryDto Summary { get; init; } = new();
    public IReadOnlyList<PrintOrderListItemDto> Items { get; init; } = [];
    public int TotalCount { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed class PrintOrderEntryDto
{
    public string Id { get; init; } = string.Empty;
    public string OrderId { get; init; } = string.Empty;
    public string PublishDate { get; init; } = string.Empty;
    public string PublicationId { get; init; } = string.Empty;
    public string PublicationName { get; init; } = string.Empty;
    public string? EditionId { get; init; }
    public string? EditionName { get; init; }
    public string? PositionId { get; init; }
    public string? PositionName { get; init; }
    public string? LanguageId { get; init; }
    public string? LanguageName { get; init; }
    public string? Material { get; init; }
    public decimal Width { get; init; }
    public decimal Height { get; init; }
    public decimal ClientRate { get; init; }
    public decimal ExtraPercentage { get; init; }
    public decimal DesignCharges { get; init; }
    public decimal ClientValue { get; init; }
    public decimal PublisherColumnCm { get; init; }
    public decimal PublisherRate { get; init; }
    public decimal SupplierValue { get; init; }
}

public sealed class PrintOrderDetailDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string OrderNumber { get; init; } = string.Empty;
    public string OrderDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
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
    public IReadOnlyList<string> AttachmentIds { get; init; } = [];
    public IReadOnlyList<PrintOrderEntryDto> Entries { get; init; } = [];
    public IReadOnlyList<LinkedReleaseOrderSummaryDto> LinkedReleaseOrders { get; init; } = [];
}

public sealed class OrderAttachmentDto
{
    public string Id { get; init; } = string.Empty;
    public string? CompanyId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    public string MimeType { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
    public string Extension { get; init; } = string.Empty;
    public long Size { get; init; }
    public long SizeBytes { get; init; }
    public string StorageMode { get; init; } = "server";
    public string UploadedBy { get; init; } = string.Empty;
    public string CreatedAt { get; init; } = string.Empty;
    public string DownloadUrl { get; init; } = string.Empty;
}

public sealed class LinkedReleaseOrderSummaryDto
{
    public string Id { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string LifecycleStatus { get; init; } = string.Empty;
    public string Status { get; init; } = string.Empty;
    public string ScheduleDate { get; init; } = string.Empty;
    public decimal Amount { get; init; }
}

public sealed class ReleaseDependenciesResponseDto
{
    public bool HasDependencies { get; init; }
    public IReadOnlyList<LinkedReleaseOrderSummaryDto> ReleaseOrders { get; init; } = [];
    public IReadOnlyList<string> LinkedEntryIds { get; init; } = [];
}

public sealed class DuplicatePrintOrderRequestDto
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
}

public sealed class CancelPrintOrderRequestDto
{
    [MaxLength(500)]
    public string? Reason { get; init; }
}

public sealed class NextOrderNumberResponseDto
{
    public string OrderNumber { get; init; } = string.Empty;
    public string Prefix { get; init; } = string.Empty;
    public int NextSequence { get; init; }
}

public sealed class SavePrintOrderEntryRequestDto
{
    public string? Id { get; init; }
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
    public decimal PublisherColumnCM { get; init; }
    public decimal PublisherRate { get; init; }
}

public sealed class SavePrintOrderRequestDto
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
    public string? ExecutiveId { get; init; }
    [MaxLength(300)]
    public string? Caption { get; init; }
    [MaxLength(150)]
    public string? Scheme { get; init; }
    [MaxLength(200)]
    public string? Request { get; init; }
    [MaxLength(150)]
    public string? Product { get; init; }
    [MaxLength(100)]
    public string? KeyNumber { get; init; }
    public string? Status { get; init; } // Draft | Confirmed
    public string? RowVersion { get; init; }
    public IReadOnlyList<string>? AttachmentIds { get; init; }
    public IReadOnlyList<SavePrintOrderEntryRequestDto> Entries { get; init; } = [];
}
