namespace Printmedia.DTOs.ReleaseOrders;

public sealed class PrintDiaryReportFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; }
    public string ExecutionStatus { get; set; } = "All"; // All | Pending | Published | Cancelled
    public string? DatePreset { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
}

public sealed class PrintDiaryReportSummaryDto
{
    public int TotalEntries { get; set; }
    public int PendingCount { get; set; }
    public int PublishedCount { get; set; }
    public int CancelledCount { get; set; }
    public decimal TotalClientValue { get; set; }
    public decimal TotalPublisherValue { get; set; }
}

public sealed class DiaryReportDateGroupDto
{
    public string Date { get; set; } = string.Empty;
    public List<DiaryEntryItemDto> Items { get; set; } = [];
}

public sealed class PrintDiaryReportResponseDto
{
    public string GeneratedAt { get; set; } = string.Empty;
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
    public List<DiaryReportDateGroupDto> GroupedByDate { get; set; } = [];
    public PrintDiaryReportSummaryDto Summary { get; set; } = new();
}

public sealed class ElectronicDiaryReportFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; } // ChannelId alias
    public string? ProgrammeId { get; set; }
    public string ExecutionStatus { get; set; } = "All"; // All | Pending | Telecast | Not Telecast | Cancelled
    public string? DatePreset { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
}

public sealed class ElectronicDiaryReportSummaryDto
{
    public int TotalEntries { get; set; }
    public int PendingCount { get; set; }
    public int TelecastCount { get; set; }
    public int NotTelecastCount { get; set; }
    public int CancelledCount { get; set; }
    public decimal TotalClientValue { get; set; }
    public decimal TotalMediaCompanyValue { get; set; }
}

public sealed class ElectronicDiaryReportResponseDto
{
    public string GeneratedAt { get; set; } = string.Empty;
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
    public List<DiaryReportDateGroupDto> GroupedByDate { get; set; } = [];
    public ElectronicDiaryReportSummaryDto Summary { get; set; } = new();
}

public sealed class ElectronicRoRegisterFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? DatePreset { get; set; }
    public string? RoStartDate { get; set; }
    public string? RoEndDate { get; set; }
    public string? ClientId { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; } // ChannelId
    public string? ExecutiveId { get; set; }
    public string LifecycleStatus { get; set; } = "all"; // all | Draft | Issued | Cancelled
    public string? RoNumberSearch { get; set; }
}

public sealed class ElectronicRoRegisterSummaryDto
{
    public int TotalROs { get; set; }
    public int IssuedROs { get; set; }
    public int DraftROs { get; set; }
    public int CancelledROs { get; set; }
    public int TotalEntries { get; set; }
    public decimal TotalClientValue { get; set; }
    public decimal TotalMediaCompanyValue { get; set; }
    public decimal TotalEstimatedMargin { get; set; }
}

public sealed class ElectronicRoRegisterRowDto
{
    public string Id { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string? SourceOrderId { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string BranchId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string? PublicationId { get; set; }
    public string? PublicationName { get; set; }
    public string? ProgrammeId { get; set; }
    public string ProgrammeName { get; set; } = "—";
    public string? ExecutiveId { get; set; }
    public string? ExecutiveName { get; set; }
    public int EntryCount { get; set; }
    public decimal TotalClientValue { get; set; }
    public decimal TotalSupplierValue { get; set; }
    public decimal EstimatedMargin { get; set; }
    public string LifecycleStatus { get; set; } = "Issued";
    public string Status { get; set; } = "Pending";
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
}

public sealed class ElectronicRoRegisterResponseDto
{
    public string GeneratedAt { get; set; } = string.Empty;
    public List<ElectronicRoRegisterRowDto> Rows { get; set; } = [];
    public ElectronicRoRegisterSummaryDto Summary { get; set; } = new();
}
