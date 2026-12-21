namespace Printmedia.DTOs.Dashboard;

public sealed class DashboardFilterQuery
{
    public string? CompanyId { get; init; }
    public string? BranchId { get; init; }
    public string? FinancialYearId { get; init; }
    public string? DatePreset { get; init; } = "this_fy";
    public string? CustomStart { get; init; }
    public string? CustomEnd { get; init; }
}

public sealed class DashboardRangeDto
{
    public string Preset { get; init; } = "this_fy";
    public string StartDate { get; init; } = string.Empty;
    public string EndDate { get; init; } = string.Empty;
    public string PrevStartDate { get; init; } = string.Empty;
    public string PrevEndDate { get; init; } = string.Empty;
    public string CutoffDate { get; init; } = string.Empty;
    public int SpanDays { get; init; }
}

public sealed class DashboardKpiDto
{
    public string Id { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public decimal Value { get; init; }
    public bool IsCurrency { get; init; }
    public decimal? ChangePct { get; init; }
    public string Description { get; init; } = string.Empty;
    public string StatusTone { get; init; } = "info";
    public string Icon { get; init; } = "Receipt";
    public string To { get; init; } = "/dashboard";
}

public sealed class BillingCollectionPointDto
{
    public string Period { get; init; } = string.Empty;
    public decimal Billing { get; init; }
    public decimal Collections { get; init; }
}

public sealed class BillingVsCollectionsResponseDto
{
    public DashboardRangeDto Range { get; init; } = new();
    public decimal TotalBilling { get; init; }
    public decimal TotalCollections { get; init; }
    public IReadOnlyList<BillingCollectionPointDto> Series { get; init; } = [];
}

public sealed class MediaDistributionItemDto
{
    public string Name { get; init; } = string.Empty;
    public decimal Value { get; init; }
    public decimal Percentage { get; init; }
    public string Color { get; init; } = "#7C3AED";
}

public sealed class MediaDistributionDto
{
    public decimal Total { get; init; }
    public IReadOnlyList<MediaDistributionItemDto> Items { get; init; } = [];
}

public sealed class AgingBucketDto
{
    public string Key { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public string Tone { get; init; } = "info";
    public decimal Amount { get; init; }
    public decimal Percentage { get; init; }
    public int InvoiceCount { get; init; }
}

public sealed class OutstandingAgingDto
{
    public decimal TotalOutstanding { get; init; }
    public string CutoffDate { get; init; } = string.Empty;
    public IReadOnlyList<AgingBucketDto> Buckets { get; init; } = [];
}

public sealed class PublisherExpensePointDto
{
    public string Period { get; init; } = string.Empty;
    public decimal PrintExpense { get; init; }
    public decimal ElectronicExpense { get; init; }
}

public sealed class PublisherExpensesDto
{
    public decimal PrintTotal { get; init; }
    public decimal ElectronicTotal { get; init; }
    public decimal CombinedTotal { get; init; }
    public IReadOnlyList<PublisherExpensePointDto> Series { get; init; } = [];
}

public sealed class RecentReleaseOrderDto
{
    public string Id { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string TransactionDate { get; init; } = string.Empty;
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
    public string PublicationOrChannel { get; init; } = string.Empty;
    public string EditionOrProgramme { get; init; } = string.Empty;
    public string ScheduleDate { get; init; } = string.Empty;
    public string? TelecastTime { get; init; }
    public decimal Amount { get; init; }
    public string Status { get; init; } = string.Empty;
    public bool BilledToClient { get; init; }
    public bool PublisherBillLogged { get; init; }
}

public sealed class RecentClientBillDto
{
    public string Id { get; init; } = string.Empty;
    public string BillNumber { get; init; } = string.Empty;
    public string ClientId { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string TransactionDate { get; init; } = string.Empty;
    public string DueDate { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
    public decimal TotalAmount { get; init; }
    public decimal ReceivedAmount { get; init; }
    public decimal OutstandingAmount { get; init; }
    public string PaymentStatus { get; init; } = "Unpaid";
}

public sealed class UpcomingScheduleItemDto
{
    public string Id { get; init; } = string.Empty;
    public string RoNumber { get; init; } = string.Empty;
    public string ClientName { get; init; } = string.Empty;
    public string MediaType { get; init; } = "Print";
    public string PublicationOrChannel { get; init; } = string.Empty;
    public string EditionOrProgramme { get; init; } = string.Empty;
    public string ScheduleDate { get; init; } = string.Empty;
    public string? TelecastTime { get; init; }
    public string Status { get; init; } = string.Empty;
}

public sealed class PendingTaskDto
{
    public string Id { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public int Count { get; init; }
    public string Tone { get; init; } = "success";
    public string To { get; init; } = string.Empty;
    public string Rule { get; init; } = string.Empty;
}

public sealed class DashboardOverviewResponseDto
{
    public DashboardRangeDto Range { get; init; } = new();
    public string LastUpdated { get; init; } = string.Empty;
    public IReadOnlyList<DashboardKpiDto> Kpis { get; init; } = [];
    public IReadOnlyList<BillingCollectionPointDto> BillingVsCollections { get; init; } = [];
    public MediaDistributionDto MediaDistribution { get; init; } = new();
    public OutstandingAgingDto OutstandingAging { get; init; } = new();
    public PublisherExpensesDto PublisherExpenses { get; init; } = new();
    public IReadOnlyList<RecentReleaseOrderDto> RecentReleaseOrders { get; init; } = [];
    public IReadOnlyList<RecentClientBillDto> RecentClientBills { get; init; } = [];
    public IReadOnlyList<UpcomingScheduleItemDto> UpcomingSchedule { get; init; } = [];
    public IReadOnlyList<PendingTaskDto> PendingTasks { get; init; } = [];
}

public sealed class DashboardCompanyOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string ShortName { get; init; } = string.Empty;
    public string Initials { get; init; } = string.Empty;
    public string? DefaultFinancialYearId { get; init; }
    public string? DefaultBranch { get; init; }
}

public sealed class DashboardBranchOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
}

public sealed class DashboardFinancialYearOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string YearRange { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public string ShortLabel { get; init; } = string.Empty;
    public string StartDate { get; init; } = string.Empty;
    public string EndDate { get; init; } = string.Empty;
}

public sealed class DateRangePresetOptionDto
{
    public string Value { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
}

public sealed class DashboardFiltersResponseDto
{
    public IReadOnlyList<DashboardCompanyOptionDto> Companies { get; init; } = [];
    public IReadOnlyList<DashboardBranchOptionDto> Branches { get; init; } = [];
    public IReadOnlyList<DashboardFinancialYearOptionDto> FinancialYears { get; init; } = [];
    public IReadOnlyList<DateRangePresetOptionDto> DateRangePresets { get; init; } = [];
}
