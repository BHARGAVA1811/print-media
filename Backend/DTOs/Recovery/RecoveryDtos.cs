using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Recovery;

// --- Shared Query DTOs ---

public sealed class RecoveryDashboardQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? AsOnDate { get; set; }
}

public sealed class MonthlyCollectionsQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? AsOnDate { get; set; }
    public int Months { get; set; } = 6;
}

public sealed class OutstandingStatementQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? AsOnDate { get; set; }
    public string? ReportMode { get; set; } = "client";
    public string? ClientId { get; set; }
    public string? StateId { get; set; }
    public string? CityId { get; set; }
    public string? MediaType { get; set; } = "All";
    public string? InvoiceDateFrom { get; set; }
    public string? InvoiceDateTo { get; set; }
    public string? DueDateFrom { get; set; }
    public string? DueDateTo { get; set; }
    public decimal? MinOutstanding { get; set; }
    public decimal? MaxOutstanding { get; set; }
    public string? AgeingRange { get; set; } = "all";
    public string? PaymentStatus { get; set; } = "all";
    public string? ClientCategory { get; set; } = "all";
    public bool IncludeSettled { get; set; }
}

public sealed class ClientOutstandingListQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? AsOnDate { get; set; }
    public string? StateId { get; set; }
    public decimal? MinOutstanding { get; set; }
    public string? AgeingRange { get; set; } = "all";
    public string? PaymentStatus { get; set; } = "all";
    public string? Search { get; set; }
    public bool IncludeZeroBalance { get; set; }
}

public sealed class ClientOutstandingDetailsQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? AsOnDate { get; set; }
}

public sealed class AgeingReportQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? AsOnDate { get; set; }
    public string? AgeingBasis { get; set; } = "Due Date"; // Due Date | Invoice Date
    public string? ClientId { get; set; }
    public string? MediaType { get; set; } = "All";
    public string? StateId { get; set; }
    public string? AgeingRange { get; set; } = "all";
    public decimal? MinOutstanding { get; set; }
    public int? D1End { get; set; }
    public int? D2End { get; set; }
    public int? D3End { get; set; }
}

public sealed class FollowUpListQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? ClientId { get; set; }
    public string? AssignedUserId { get; set; }
    public string? Status { get; set; } = "all";
    public string? Priority { get; set; } = "all";
    public string? DateFrom { get; set; }
    public string? DateTo { get; set; }
    public string? Search { get; set; }
    public string? ReferenceDate { get; set; }
}

public sealed class CollectionHistoryQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? ClientId { get; set; }
    public string? DateFrom { get; set; }
    public string? DateTo { get; set; }
    public string? ReceiptNumber { get; set; }
    public string? InvoiceNumber { get; set; }
    public string? PaymentMethod { get; set; } = "all";
    public string? Status { get; set; } = "all";
}

// --- Core Calculation & Response DTOs ---

public sealed class AgeingBucketItemDto
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string ShortLabel { get; set; } = string.Empty;
    public string Color { get; set; } = string.Empty;
    public string Tone { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public int InvoiceCount { get; set; }
    public decimal Percentage { get; set; }
}

public sealed class AgeingDistributionDto
{
    public decimal TotalOutstanding { get; set; }
    public List<AgeingBucketItemDto> Buckets { get; set; } = new();
    public string? AsOnDate { get; set; }
}

public sealed class RecoveryAllocationRowDto
{
    public string Id { get; set; } = string.Empty;
    public string ReceiptId { get; set; } = string.Empty;
    public string ClientBillId { get; set; } = string.Empty;
    public string? AllocationDate { get; set; }
    public string? EffectiveDate { get; set; }
    public decimal Amount { get; set; }
    public string VoucherNo { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = "Cash / Bank";
    public string ReceiptStatus { get; set; } = "Posted";
    public bool IsReversed { get; set; }
    public string? BillNumber { get; set; }
    public string? BillDate { get; set; }
    public decimal? BillTotal { get; set; }
}

public sealed class RecoveryInvoiceRowDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string ClientCode { get; set; } = string.Empty;
    public string ClientCategory { get; set; } = "Client";
    public string StateId { get; set; } = string.Empty;
    public string StateName { get; set; } = string.Empty;
    public string CityId { get; set; } = string.Empty;
    public string CityName { get; set; } = string.Empty;
    public string BillNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print";
    public string BillDate { get; set; } = string.Empty;
    public string TransactionDate { get; set; } = string.Empty;
    public string? DueDate { get; set; }
    public decimal GrandTotal { get; set; }
    public decimal TotalAmount { get; set; }
    public bool IsActiveReceivable { get; set; }
    public string LifecycleStatus { get; set; } = "Issued";
    public decimal InvoiceAmount { get; set; }
    public decimal ReceivedAmount { get; set; }
    public decimal CreditAdjustments { get; set; }
    public decimal RawBalance { get; set; }
    public decimal OutstandingAmount { get; set; }
    public decimal OverpaymentCredit { get; set; }
    public string PaymentStatus { get; set; } = "Unpaid";
    public bool IsOverdue { get; set; }
    public int OverdueDays { get; set; }
    public int DueDateOverdueDays { get; set; }
    public bool HasDueDate { get; set; }
    public string AgeingBucket { get; set; } = "not_due";
    public string? LastReceiptDate { get; set; }
    public bool IsPriorFY { get; set; }
    public List<RecoveryAllocationRowDto> Allocations { get; set; } = new();
}

public sealed class RecoveryClientSummaryDto
{
    public string ClientId { get; set; } = string.Empty;
    public string ClientCode { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string ContactPerson { get; set; } = "—";
    public string MobileNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Gstin { get; set; } = string.Empty;
    public string StateId { get; set; } = string.Empty;
    public string StateName { get; set; } = string.Empty;
    public string CityId { get; set; } = string.Empty;
    public string CityName { get; set; } = string.Empty;
    public string ClientCategory { get; set; } = "Client";
    public string BranchId { get; set; } = string.Empty;
    public List<string> Branches { get; set; } = new();
    public int TotalInvoices { get; set; }
    public int OutstandingInvoiceCount { get; set; }
    public decimal TotalBilled { get; set; }
    public decimal TotalReceived { get; set; }
    public decimal TotalCreditAdjustments { get; set; }
    public decimal OutstandingAmount { get; set; }
    public decimal OverdueAmount { get; set; }
    public decimal OverpaymentCredit { get; set; }
    public decimal UnappliedAdvance { get; set; }
    public RecoveryInvoiceRowDto? OldestUnpaidInvoice { get; set; }
    public string? LastPaymentDate { get; set; }
    public string? NextFollowUpDate { get; set; }
    public string? NextFollowUpId { get; set; }
    public Dictionary<string, decimal> Buckets { get; set; } = new();
    public List<RecoveryInvoiceRowDto> Invoices { get; set; } = new();
}

public sealed class MonthlyCollectionItemDto
{
    public string MonthKey { get; set; } = string.Empty;
    public string Period { get; set; } = string.Empty;
    public decimal CollectedAmount { get; set; }
    public int ReceiptCount { get; set; }
}

public sealed class BranchOutstandingItemDto
{
    public string BranchId { get; set; } = string.Empty;
    public decimal OutstandingAmount { get; set; }
    public decimal OverdueAmount { get; set; }
    public decimal NotDueAmount { get; set; }
    public int InvoiceCount { get; set; }
    public int? ClientCount { get; set; }
}

public sealed class RecoveryDashboardKpisDto
{
    public decimal TotalOutstanding { get; set; }
    public decimal TotalOverdue { get; set; }
    public decimal CollectedThisMonth { get; set; }
    public int ReceiptsThisMonthCount { get; set; }
    public int ClientsWithOutstanding { get; set; }
    public int OutstandingInvoices { get; set; }
    public int FollowUpsDueToday { get; set; }
    public int FollowUpsOverdue { get; set; }
}

public sealed class FollowUpSummaryTileDto
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public int Count { get; set; }
    public string Color { get; set; } = string.Empty;
}

public sealed class RecoveryDashboardResponseDto
{
    public string AsOnDate { get; set; } = string.Empty;
    public bool IsHistoricalDate { get; set; }
    public RecoveryDashboardKpisDto Kpis { get; set; } = new();
    public AgeingDistributionDto AgeingDistribution { get; set; } = new();
    public List<MonthlyCollectionItemDto> MonthlyCollections { get; set; } = new();
    public List<BranchOutstandingItemDto> BranchWiseOutstanding { get; set; } = new();
    public List<RecoveryClientSummaryDto> TopClients { get; set; } = new();
    public List<FollowUpSummaryTileDto> FollowUpSummary { get; set; } = new();
    public List<RecoveryClientSummaryDto> OutstandingClients { get; set; } = new();
    public string LastUpdated { get; set; } = string.Empty;
}

public sealed class UnappliedAdvanceClientDto
{
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public decimal UnappliedAdvance { get; set; }
}

public sealed class OutstandingStatementSummaryDto
{
    public decimal TotalBilled { get; set; }
    public decimal TotalReceived { get; set; }
    public decimal TotalCreditAdjustments { get; set; }
    public decimal TotalOutstanding { get; set; }
    public decimal TotalOverdue { get; set; }
    public decimal TotalOverpaymentCredit { get; set; }
    public decimal TotalUnappliedAdvance { get; set; }
    public int OutstandingClientsCount { get; set; }
    public int InvoiceCount { get; set; }
}

public sealed class OutstandingStatementResponseDto
{
    public string AsOnDate { get; set; } = string.Empty;
    public bool IsHistoricalDate { get; set; }
    public string PopulationLabel { get; set; } = string.Empty;
    public List<RecoveryClientSummaryDto> ClientRows { get; set; } = new();
    public List<RecoveryInvoiceRowDto> InvoiceRows { get; set; } = new();
    public AgeingDistributionDto AgeingSummary { get; set; } = new();
    public List<UnappliedAdvanceClientDto> UnappliedAdvanceClients { get; set; } = new();
    public OutstandingStatementSummaryDto Summary { get; set; } = new();
}

public sealed class RecoveryClientProfileDto
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? BranchId { get; set; }
    public string? PersonName { get; set; }
    public string? Mobile { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Gstin { get; set; }
    public string? Address { get; set; }
    public string? StateId { get; set; }
    public string? StateName { get; set; }
    public string? CityId { get; set; }
    public string? CityName { get; set; }
    public string? ClientCategory { get; set; }
    public int? CreditDays { get; set; }
    public decimal? CreditLimit { get; set; }
}

public sealed class LedgerOpeningBalanceInfoDto
{
    public string Id { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public decimal OpeningBalance { get; set; }
    public string DrCr { get; set; } = "Dr";
    public string EffectiveDate { get; set; } = string.Empty;
}

public sealed class ClientOutstandingDetailsResponseDto
{
    public string AsOnDate { get; set; } = string.Empty;
    public RecoveryClientProfileDto Client { get; set; } = new();
    public RecoveryClientSummaryDto Summary { get; set; } = new();
    public List<RecoveryInvoiceRowDto> OutstandingInvoices { get; set; } = new();
    public List<RecoveryInvoiceRowDto> AllInvoices { get; set; } = new();
    public List<CollectionHistoryRowDto> Receipts { get; set; } = new();
    public List<CollectionFollowUpDto> FollowUps { get; set; } = new();
    public AgeingDistributionDto AgeingDistribution { get; set; } = new();
    public List<LedgerOpeningBalanceInfoDto> LedgerOpeningBalances { get; set; } = new();
}

public sealed class AgeingReportTotalsDto
{
    public decimal TotalOutstanding { get; set; }
    public decimal TotalOverdue { get; set; }
    public int ClientCount { get; set; }
    public int InvoiceCount { get; set; }
    public Dictionary<string, decimal> Buckets { get; set; } = new();
}

public sealed class AgeingReportResponseDto
{
    public string AsOnDate { get; set; } = string.Empty;
    public string AgeingBasis { get; set; } = "Due Date";
    public bool IsHistoricalDate { get; set; }
    public List<RecoveryClientSummaryDto> ClientRows { get; set; } = new();
    public List<RecoveryInvoiceRowDto> InvoiceRows { get; set; } = new();
    public AgeingDistributionDto AgeingSummary { get; set; } = new();
    public AgeingReportTotalsDto Totals { get; set; } = new();
}

// --- Follow-up DTOs ---

public sealed class FollowUpDisplayStateDto
{
    public string Category { get; set; } = "Upcoming"; // Completed | Cancelled | Overdue | Due Today | Upcoming
    public bool IsOverdue { get; set; }
    public bool IsDueToday { get; set; }
    public string BadgeStatus { get; set; } = "Scheduled";
}

public sealed class FollowUpActivityDto
{
    public string Id { get; set; } = string.Empty;
    public string FollowUpId { get; set; } = string.Empty;
    public string ActivityType { get; set; } = string.Empty;
    public string PreviousStatus { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public string PreviousFollowUpDate { get; set; } = string.Empty;
    public string NewFollowUpDate { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public string PerformedBy { get; set; } = string.Empty;
    public string PerformedAt { get; set; } = string.Empty;
}

public sealed class CollectionFollowUpDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string? FinancialYearId { get; set; }
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string ClientCode { get; set; } = string.Empty;
    public List<string> InvoiceIds { get; set; } = new();
    public string AssignedUserId { get; set; } = string.Empty;
    public string AssignedUserName { get; set; } = string.Empty;
    public string FollowUpDate { get; set; } = string.Empty;
    public string FollowUpTime { get; set; } = "11:00";
    public string FollowUpMethod { get; set; } = "Phone Call";
    public string Priority { get; set; } = "Medium";
    public string Status { get; set; } = "Scheduled";
    public string ContactPersonSnapshot { get; set; } = string.Empty;
    public string ContactNumberSnapshot { get; set; } = string.Empty;
    public string DiscussionNotes { get; set; } = string.Empty;
    public decimal PromisedPaymentAmount { get; set; }
    public string PromisedPaymentDate { get; set; } = string.Empty;
    public string NextFollowUpDate { get; set; } = string.Empty;
    public List<string> PreviousScheduledDates { get; set; } = new();
    public string Remarks { get; set; } = string.Empty;
    public string CreatedBy { get; set; } = string.Empty;
    public string? CreatedAt { get; set; }
    public string UpdatedBy { get; set; } = string.Empty;
    public string? UpdatedAt { get; set; }
    public string CompletedBy { get; set; } = string.Empty;
    public string? CompletedAt { get; set; }
    public string? CancelledAt { get; set; }
    public string CancellationReason { get; set; } = string.Empty;
    public List<RecoveryInvoiceRowDto> LinkedInvoices { get; set; } = new();
    public decimal LinkedOutstanding { get; set; }
    public decimal ClientCurrentOutstanding { get; set; }
    public FollowUpDisplayStateDto DisplayState { get; set; } = new();
    public RecoveryClientProfileDto? Client { get; set; }
    public List<FollowUpActivityDto>? Activities { get; set; }
}

public sealed class FollowUpListSummaryDto
{
    public int DueToday { get; set; }
    public int Overdue { get; set; }
    public int Upcoming { get; set; }
    public int Completed { get; set; }
    public decimal PromisedPaymentAmount { get; set; }
    public int Total { get; set; }
}

public sealed class FollowUpListResponseDto
{
    public List<CollectionFollowUpDto> Rows { get; set; } = new();
    public FollowUpListSummaryDto Summary { get; set; } = new();
}

public sealed class SaveCollectionFollowUpRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    [Required]
    public string ClientId { get; set; } = string.Empty;
    public List<string>? InvoiceIds { get; set; }
    [Required]
    public string AssignedUserId { get; set; } = string.Empty;
    public string? AssignedUserName { get; set; }
    [Required]
    public string FollowUpDate { get; set; } = string.Empty;
    public string? FollowUpTime { get; set; }
    public string? FollowUpMethod { get; set; }
    public string? Priority { get; set; }
    public string? Status { get; set; }
    public string? ContactPersonSnapshot { get; set; }
    public string? ContactNumberSnapshot { get; set; }
    public string? DiscussionNotes { get; set; }
    public decimal? PromisedPaymentAmount { get; set; }
    public string? PromisedPaymentDate { get; set; }
    public string? NextFollowUpDate { get; set; }
    public string? Remarks { get; set; }
    public string? ActivityNote { get; set; }
}

public sealed class RescheduleFollowUpRequestDto
{
    [Required]
    public string NextFollowUpDate { get; set; } = string.Empty;
    public string? NextFollowUpTime { get; set; }
    public string? Notes { get; set; }
}

public sealed class CompleteFollowUpRequestDto
{
    public string? Notes { get; set; }
}

public sealed class CancelFollowUpRequestDto
{
    public string? Reason { get; set; }
}

public sealed class AddFollowUpActivityRequestDto
{
    public string? ActivityType { get; set; } = "Note Added";
    public string? Notes { get; set; }
    public string? NewStatus { get; set; }
}

// --- Collection History DTOs ---

public sealed class CollectionHistoryRowDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string ClientCode { get; set; } = string.Empty;
    public string VoucherNo { get; set; } = string.Empty;
    public string ReceiptNumber { get; set; } = string.Empty;
    public string TransactionDate { get; set; } = string.Empty;
    public string ReceiptDate { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = "Cash / Bank";
    public string TransactionReference { get; set; } = "—";
    public decimal Amount { get; set; }
    public decimal ReceiptAmount { get; set; }
    public decimal AllocatedAmount { get; set; }
    public decimal UnallocatedAmount { get; set; }
    public string Status { get; set; } = "Posted";
    public string InvoiceNumbersLabel { get; set; } = "Unallocated";
    public string? ReversedAt { get; set; }
    public List<RecoveryAllocationRowDto> Allocations { get; set; } = new();
}

public sealed class CollectionHistorySummaryDto
{
    public decimal TotalCollections { get; set; }
    public int ReceiptCount { get; set; }
    public decimal AllocatedAmount { get; set; }
    public decimal UnallocatedAmount { get; set; }
    public decimal ReversedAmount { get; set; }
}

public sealed class CollectionHistoryResponseDto
{
    public List<CollectionHistoryRowDto> Rows { get; set; } = new();
    public CollectionHistorySummaryDto Summary { get; set; } = new();
}

// --- Reference Lookup DTOs ---

public sealed class RecoveryExecutorDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Role { get; set; } = "Media Executive";
    public string BranchId { get; set; } = string.Empty;
}

public sealed class RecoveryLookupsResponseDto
{
    public List<RecoveryClientProfileDto> Clients { get; set; } = new();
    public List<RecoveryLookupItemDto> States { get; set; } = new();
    public List<RecoveryLookupItemDto> Cities { get; set; } = new();
    public List<RecoveryBranchLookupDto> Branches { get; set; } = new();
}

public sealed class RecoveryLookupItemDto
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? StateId { get; set; }
}

public sealed class RecoveryBranchLookupDto
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? LegacyBranchKey { get; set; }
}
