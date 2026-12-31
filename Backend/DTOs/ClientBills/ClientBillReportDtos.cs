namespace Printmedia.DTOs.ClientBills;

public sealed class BillsForClientReportQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string? ClientId { get; set; }
    public string MediaType { get; set; } = "All"; // All | Print | Electronic
    public string? BillNumber { get; set; }
    public string LifecycleStatus { get; set; } = "Issued"; // Issued | Draft | Cancelled | all
    public string PaymentStatus { get; set; } = "all"; // all | Unpaid | Partially Paid | Paid | Overdue
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class BillsForClientSummaryDto
{
    public int Count { get; set; }
    public decimal TotalBilled { get; set; }
    public decimal TotalOutstanding { get; set; }
}

public sealed class BillsForClientReportResponseDto
{
    public List<ClientBillDetailDto> Rows { get; set; } = [];
    public BillsForClientSummaryDto Summary { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class PendingPrintBillsReportQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string? ClientId { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; }
    public string? EditionId { get; set; }
    public string? RoNumber { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class PendingPrintBillRowDto
{
    public string Id { get; set; } = string.Empty;
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string RoId { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string? PublicationId { get; set; }
    public string PublicationName { get; set; } = string.Empty;
    public string? EditionId { get; set; }
    public string EditionName { get; set; } = string.Empty;
    public string PositionName { get; set; } = string.Empty;
    public string PublishDate { get; set; } = string.Empty;
    public string AdvertisementSize { get; set; } = string.Empty;
    public decimal ClientValue { get; set; }
    public string ExecutionStatus { get; set; } = "Published";
    public string BillingStatus { get; set; } = "Not Billed";
}

public sealed class PendingPrintBillsSummaryDto
{
    public int UnbilledEntries { get; set; }
    public int ClientsPending { get; set; }
    public decimal EstimatedUnbilledValue { get; set; }
}

public sealed class PendingPrintBillsReportResponseDto
{
    public List<PendingPrintBillRowDto> Rows { get; set; } = [];
    public PendingPrintBillsSummaryDto Summary { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class PendingElectronicBillsReportQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? ClientId { get; set; }
    public string? AsOnDate { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; }
    public string? ProgrammeId { get; set; }
    public string? RoNumber { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class PendingElectronicBillRowDto
{
    public string Id { get; set; } = string.Empty;
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string RoId { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string? ChannelId { get; set; }
    public string ChannelName { get; set; } = string.Empty;
    public string ProgrammeName { get; set; } = string.Empty;
    public string SpotName { get; set; } = string.Empty;
    public string TelecastDate { get; set; } = string.Empty;
    public decimal DurationSeconds { get; set; }
    public decimal ClientValue { get; set; }
    public string ExecutionStatus { get; set; } = "Telecast";
    public string BillingStatus { get; set; } = "Not Billed";
}

public sealed class PendingElectronicBillsSummaryDto
{
    public int UnbilledEntries { get; set; }
    public int ClientsPending { get; set; }
    public decimal EstimatedUnbilledValue { get; set; }
    public bool IsHistoricalSnapshotLimited { get; set; } = true;
    public string SnapshotNote { get; set; } = string.Empty;
}

public sealed class PendingElectronicBillsReportResponseDto
{
    public List<PendingElectronicBillRowDto> Rows { get; set; } = [];
    public PendingElectronicBillsSummaryDto Summary { get; set; } = new();
    public string AsOnDate { get; set; } = string.Empty;
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}
