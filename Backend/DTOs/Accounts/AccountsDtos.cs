using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.Accounts;

public sealed class AccountsScopeQueryDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? FromDate { get; set; }
    public string? ToDate { get; set; }
}

public sealed class VoucherQueryDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? VoucherType { get; set; }
    public string? Status { get; set; }
    public string? PaymentMode { get; set; }
    public string? FromDate { get; set; }
    public string? ToDate { get; set; }
    public decimal? MinAmount { get; set; }
    public decimal? MaxAmount { get; set; }
    public string? Search { get; set; }
}

public sealed class AccountsDashboardKpisDto
{
    public decimal TotalCashBalance { get; init; }
    public decimal TotalBankBalance { get; init; }
    public decimal ClientReceivables { get; init; }
    public decimal PublisherPayables { get; init; }
    public decimal TotalReceipts { get; init; }
    public decimal TotalPayments { get; init; }
    public int DraftVouchersCount { get; init; }
    public int PostedVouchersCount { get; init; }
}

public sealed class MonthlyCashFlowPointDto
{
    public string Month { get; init; } = string.Empty;
    public decimal Receipts { get; init; }
    public decimal Payments { get; init; }
    public decimal NetCashFlow { get; init; }
}

public sealed class NameAmountDto
{
    public string Name { get; init; } = string.Empty;
    public decimal Amount { get; init; }
}

public sealed class NameValueDto
{
    public string Name { get; init; } = string.Empty;
    public decimal Value { get; init; }
}

public sealed class BranchFinancialSummaryDto
{
    public string Branch { get; init; } = string.Empty;
    public decimal Receipts { get; init; }
    public decimal Payments { get; init; }
    public decimal Deposits { get; init; }
}

public sealed class OutstandingDocumentSummaryDto
{
    public string Id { get; init; } = string.Empty;
    public string DocumentNumber { get; init; } = string.Empty;
    public string PartyId { get; init; } = string.Empty;
    public string PartyName { get; init; } = string.Empty;
    public string TransactionDate { get; init; } = string.Empty;
    public string DueDate { get; init; } = string.Empty;
    public decimal TotalAmount { get; init; }
    public decimal PaidAmount { get; init; }
    public decimal OutstandingAmount { get; init; }
    public string MediaType { get; init; } = string.Empty;
}

public sealed class AccountsDashboardResponseDto
{
    public AccountsDashboardKpisDto Kpis { get; init; } = new();
    public IReadOnlyList<MonthlyCashFlowPointDto> MonthlySeries { get; init; } = [];
    public IReadOnlyList<NameAmountDto> ReceivablesVsPayables { get; init; } = [];
    public IReadOnlyList<BranchFinancialSummaryDto> BranchSummary { get; init; } = [];
    public IReadOnlyList<NameValueDto> ExpenseDistribution { get; init; } = [];
    public IReadOnlyList<VoucherDto> RecentVouchers { get; init; } = [];
    public IReadOnlyList<VoucherDto> PendingDraftVouchers { get; init; } = [];
    public IReadOnlyList<VoucherDto> RecentBankTransactions { get; init; } = [];
    public IReadOnlyList<OutstandingDocumentSummaryDto> OutstandingClientInvoices { get; init; } = [];
    public IReadOnlyList<OutstandingDocumentSummaryDto> OutstandingSupplierBills { get; init; } = [];
    public IReadOnlyList<string> Warnings { get; init; } = [];
}

public sealed class AccountGroupDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string ParentGroupId { get; init; } = string.Empty;
    public string Nature { get; init; } = string.Empty;
    public bool IsSystem { get; init; }
    public string Status { get; init; } = "Active";
}

public sealed class AccountMasterDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string AccountGroupId { get; init; } = string.Empty;
    public string AccountGroupName { get; init; } = string.Empty;
    public string AccountCategory { get; init; } = string.Empty;
    public string MediaType { get; init; } = string.Empty;
    public string TaxType { get; init; } = string.Empty;
    public string PermissionMode { get; init; } = "All";
    public string Gstin { get; init; } = string.Empty;
    public string Pan { get; init; } = string.Empty;
    public string HsnSac { get; init; } = string.Empty;
    public string MaskedAccountRef { get; init; } = string.Empty;
    public string City { get; init; } = string.Empty;
    public string State { get; init; } = string.Empty;
    public string Status { get; init; } = "Active";
    public bool IsActive { get; init; } = true;
}

public sealed class AccountBalanceRowDto
{
    public string AccountId { get; init; } = string.Empty;
    public string AccountCode { get; init; } = string.Empty;
    public string AccountName { get; init; } = string.Empty;
    public string AccountCategory { get; init; } = string.Empty;
    public string GroupName { get; init; } = string.Empty;
    public string Nature { get; init; } = string.Empty;
    public decimal OpeningSigned { get; init; }
    public decimal PeriodDebit { get; init; }
    public decimal PeriodCredit { get; init; }
    public decimal ClosingSigned { get; init; }
    public string ClosingDrCr { get; init; } = "Dr";
}

public sealed class AccountBalancesResponseDto
{
    public IReadOnlyList<AccountBalanceRowDto> Rows { get; init; } = [];
    public decimal TotalCashBalance { get; init; }
    public decimal TotalBankBalance { get; init; }
}

public sealed class AccountingMappingDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string DefaultCashAccountId { get; init; } = string.Empty;
    public string DefaultBankAccountId { get; init; } = string.Empty;
    public string AdvertisingRevenueAccountId { get; init; } = string.Empty;
    public string ElectronicRevenueAccountId { get; init; } = string.Empty;
    public string PublisherExpenseAccountId { get; init; } = string.Empty;
    public string ChannelExpenseAccountId { get; init; } = string.Empty;
    public string AdminExpenseAccountId { get; init; } = string.Empty;
    public string OutputGstAccountId { get; init; } = string.Empty;
    public string InputGstAccountId { get; init; } = string.Empty;
    public string CapitalAccountId { get; init; } = string.Empty;
    public string UpdatedAt { get; init; } = string.Empty;
}

public sealed class VoucherRowDto
{
    public string Id { get; init; } = string.Empty;
    public int LineNo { get; init; }
    public string AccountId { get; init; } = string.Empty;
    public string AccountName { get; init; } = string.Empty;
    public string AccountCategory { get; init; } = string.Empty;
    public string Particulars { get; init; } = string.Empty;
    public decimal Amount { get; init; }
    public string LinkedDocId { get; init; } = string.Empty;
    public string LinkedDocNumber { get; init; } = string.Empty;
}

public sealed class JournalEntryLineDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string VoucherId { get; init; } = string.Empty;
    public string SourceDocumentType { get; init; } = string.Empty;
    public string SourceDocumentId { get; init; } = string.Empty;
    public string SourceDocumentNumber { get; init; } = string.Empty;
    public string TransactionDate { get; init; } = string.Empty;
    public string AccountId { get; init; } = string.Empty;
    public string AccountName { get; init; } = string.Empty;
    public string AccountCategory { get; init; } = string.Empty;
    public string DrCr { get; init; } = "DR";
    public decimal Amount { get; init; }
    public string Narration { get; init; } = string.Empty;
    public string PostingStatus { get; init; } = "Posted";
}

public sealed class VoucherDto
{
    public string Id { get; init; } = string.Empty;
    public string CompanyId { get; init; } = string.Empty;
    public string BranchId { get; init; } = string.Empty;
    public string FinancialYearId { get; init; } = string.Empty;
    public string VoucherNumber { get; init; } = string.Empty;
    public string VoucherType { get; init; } = string.Empty;
    public string TransactionDate { get; init; } = string.Empty;
    public string PrimaryAccountId { get; init; } = string.Empty;
    public string PrimaryAccountName { get; init; } = string.Empty;
    public string PaymentMode { get; init; } = string.Empty;
    public string DepositType { get; init; } = string.Empty;
    public string ReferenceNumber { get; init; } = string.Empty;
    public string ChequeDate { get; init; } = string.Empty;
    public string BankName { get; init; } = string.Empty;
    public string ExecutiveId { get; init; } = string.Empty;
    public string ExecutiveName { get; init; } = string.Empty;
    public string PartyName { get; init; } = string.Empty;
    public decimal GrandTotal { get; init; }
    public string Narration { get; init; } = string.Empty;
    public string ParticularsSummary { get; init; } = string.Empty;
    public string Status { get; init; } = "Draft";
    public string PostedAt { get; init; } = string.Empty;
    public string PostedBy { get; init; } = string.Empty;
    public string ReversedAt { get; init; } = string.Empty;
    public string ReversedBy { get; init; } = string.Empty;
    public string ReversalReason { get; init; } = string.Empty;
    public string CreatedAt { get; init; } = string.Empty;
    public string CreatedBy { get; init; } = string.Empty;
    public string RowVersion { get; init; } = string.Empty;
    public IReadOnlyList<VoucherRowDto> Rows { get; init; } = [];
    public IReadOnlyList<JournalEntryLineDto> JournalEntries { get; init; } = [];
}

public sealed class VoucherRowInputDto
{
    [Required(ErrorMessage = "Row account is required.")]
    public string AccountId { get; set; } = string.Empty;

    [StringLength(300)]
    public string? Particulars { get; set; }

    [Range(0.01, 999999999.99, ErrorMessage = "Row amount must be greater than zero.")]
    public decimal Amount { get; set; }

    public string? LinkedDocId { get; set; }
    public string? LinkedDocNumber { get; set; }
}

public sealed class UpsertVoucherRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }

    [Required(ErrorMessage = "Voucher type is required.")]
    public string VoucherType { get; set; } = "Cash Receipt";

    [Required(ErrorMessage = "Transaction date is required.")]
    public string TransactionDate { get; set; } = string.Empty;

    [Required(ErrorMessage = "Primary Cash/Bank account is required.")]
    public string PrimaryAccountId { get; set; } = string.Empty;

    public string? PaymentMode { get; set; }
    public string? DepositType { get; set; }
    public string? ReferenceNumber { get; set; }
    public string? ChequeDate { get; set; }
    public string? BankName { get; set; }
    public string? ExecutiveId { get; set; }
    public string? ExecutiveName { get; set; }
    public string? Narration { get; set; }
    public bool PostImmediately { get; set; }
    public string? RowVersion { get; set; }

    [MinLength(1, ErrorMessage = "At least one transaction row is required.")]
    public List<VoucherRowInputDto> Rows { get; set; } = [];
}

public sealed class ReverseVoucherRequestDto
{
    [StringLength(300)]
    public string? Reason { get; set; }
}

public sealed class NextVoucherNumberResponseDto
{
    public string VoucherNumber { get; init; } = string.Empty;
    public bool IsDraft { get; init; }
}

public sealed class PostingReviewResponseDto
{
    public int UnpostedClientBillsCount { get; init; }
    public int UnpostedSupplierBillsCount { get; init; }
    public int AlreadyPostedBillingDocsCount { get; init; }
    public IReadOnlyList<OutstandingDocumentSummaryDto> UnpostedClientBills { get; init; } = [];
    public IReadOnlyList<OutstandingDocumentSummaryDto> UnpostedSupplierBills { get; init; } = [];
}

public sealed class PostBillingDocumentsResultDto
{
    public int PostedInvoices { get; init; }
    public int PostedSupplierBills { get; init; }
    public int TotalJournalLinesCreated { get; init; }
}
