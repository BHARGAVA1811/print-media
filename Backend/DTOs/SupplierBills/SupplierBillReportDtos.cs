namespace Printmedia.DTOs.SupplierBills;

public sealed class PublisherBillsPendingQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string? SupplierId { get; set; }
    public string? ClientId { get; set; }
    public string? PublicationId { get; set; }
    public string? EditionId { get; set; }
    public string? RoNumber { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class PublisherBillPendingRowDto
{
    public string Id { get; set; } = string.Empty;
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string RoId { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string SupplierId { get; set; } = string.Empty;
    public string SupplierName { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string? PublicationId { get; set; }
    public string PublicationName { get; set; } = string.Empty;
    public string? EditionId { get; set; }
    public string EditionName { get; set; } = string.Empty;
    public string PublishDate { get; set; } = string.Empty;
    public string AdvertisementSize { get; set; } = string.Empty;
    public decimal ExpectedSupplierCost { get; set; }
    public string ExecutionStatus { get; set; } = "Published";
    public string PublisherBillingStatus { get; set; } = "Not Billed";
}

public sealed class PublisherBillsPendingSummaryDto
{
    public int PendingEntries { get; set; }
    public int SuppliersPending { get; set; }
    public decimal EstimatedUnrecordedCost { get; set; }
}

public sealed class PublisherBillsPendingResponseDto
{
    public List<PublisherBillPendingRowDto> Rows { get; set; } = [];
    public PublisherBillsPendingSummaryDto Summary { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class ChannelBillsPendingQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? SupplierId { get; set; }
    public string? AsOnDate { get; set; }
    public string? ChannelId { get; set; }
    public string? ClientId { get; set; }
    public string? ProgrammeId { get; set; }
    public string? RoNumber { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class ChannelBillPendingRowDto
{
    public string Id { get; set; } = string.Empty;
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string RoId { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string SupplierId { get; set; } = string.Empty;
    public string SupplierName { get; set; } = string.Empty;
    public string? ChannelId { get; set; }
    public string ChannelName { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string ProgrammeName { get; set; } = string.Empty;
    public string TelecastDate { get; set; } = string.Empty;
    public string SpotName { get; set; } = string.Empty;
    public decimal DurationSeconds { get; set; }
    public decimal ExpectedSupplierCost { get; set; }
    public string PublisherBillingStatus { get; set; } = "Not Billed";
}

public sealed class ChannelBillsPendingSummaryDto
{
    public int PendingEntries { get; set; }
    public int SuppliersPending { get; set; }
    public decimal EstimatedUnrecordedCost { get; set; }
    public string SnapshotNote { get; set; } = string.Empty;
}

public sealed class ChannelBillsPendingResponseDto
{
    public List<ChannelBillPendingRowDto> Rows { get; set; } = [];
    public ChannelBillsPendingSummaryDto Summary { get; set; } = new();
    public string AsOnDate { get; set; } = string.Empty;
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class SupplierBillRegisterQuery
{
    public string? CompanyId { get; set; }
    public string? State { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string? SupplierId { get; set; }
    public string? ChannelId { get; set; }
    public string? ClientId { get; set; }
    public string? SupplierBillNumber { get; set; }
    public string? InternalReferenceNumber { get; set; }
    public string? LifecycleStatus { get; set; } = "Recorded";
    public string PaymentStatus { get; set; } = "all";
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class SupplierBillRegisterSummaryDto
{
    public int Count { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal TotalDiscounts { get; set; }
    public decimal TotalTax { get; set; }
    public decimal NetPayable { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal OutstandingPayable { get; set; }
}

public sealed class SupplierBillRegisterResponseDto
{
    public List<SupplierBillDetailDto> Rows { get; set; } = [];
    public SupplierBillRegisterSummaryDto Summary { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}
