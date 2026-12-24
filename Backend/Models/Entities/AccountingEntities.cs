namespace Printmedia.Models.Entities;

public sealed class AccountGroup
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ParentGroupId { get; set; }
    public string Nature { get; set; } = "Asset"; // Asset | Liability | Income | Expense
    public int AccountOrder { get; set; }
    public bool IsSystem { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class AccountMaster
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string AccountGroupId { get; set; } = string.Empty;
    public string AccountCategory { get; set; } = "Other"; // Client | Publisher | Media Company | Bank | Cash | Income | Expense | Tax | Other
    public string? MediaType { get; set; }
    public string TaxType { get; set; } = "Exempt";
    public string PermissionMode { get; set; } = "All";
    public string? Gstin { get; set; }
    public string? Pan { get; set; }
    public string? HsnSac { get; set; }
    public string? MaskedAccountRef { get; set; }
    public string? CityName { get; set; }
    public string? StateName { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class AccountOpeningBalance
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string AccountId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public decimal OpeningBalance { get; set; }
    public string DrCr { get; set; } = "Dr"; // Dr | Cr
    public DateOnly EffectiveDate { get; set; }
}

public sealed class AccountingMapping
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string? DefaultCashAccountId { get; set; }
    public string? DefaultBankAccountId { get; set; }
    public string? AdvertisingRevenueAccountId { get; set; }
    public string? ElectronicRevenueAccountId { get; set; }
    public string? PublisherExpenseAccountId { get; set; }
    public string? ChannelExpenseAccountId { get; set; }
    public string? AdminExpenseAccountId { get; set; }
    public string? OutputGstAccountId { get; set; }
    public string? InputGstAccountId { get; set; }
    public string? CapitalAccountId { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class AccountingVoucher
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string VoucherNumber { get; set; } = string.Empty;
    public string VoucherType { get; set; } = "Cash Receipt"; // Cash Receipt | Bank Deposit | Cash Payment | Bank Payment
    public DateOnly TransactionDate { get; set; }

    public string PrimaryAccountId { get; set; } = string.Empty;
    public string PrimaryAccountName { get; set; } = string.Empty;
    public string PaymentMode { get; set; } = "Cash";
    public string? DepositType { get; set; }
    public string? ReferenceNumber { get; set; }
    public DateOnly? ChequeDate { get; set; }
    public string? BankName { get; set; }

    public string? ExecutiveId { get; set; }
    public string? ExecutiveName { get; set; }
    public string? PartyName { get; set; }
    public decimal GrandTotal { get; set; }
    public string? Narration { get; set; }
    public string Status { get; set; } = "Draft"; // Draft | Posted | Reversed

    public DateTime? PostedAtUtc { get; set; }
    public string? PostedBy { get; set; }
    public DateTime? ReversedAtUtc { get; set; }
    public string? ReversedBy { get; set; }
    public string? ReversalReason { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? CreatedBy { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public string? UpdatedBy { get; set; }
    public string RowVersion { get; set; } = Guid.NewGuid().ToString("N");

    public ICollection<AccountingVoucherRow> Rows { get; set; } = new List<AccountingVoucherRow>();
}

public sealed class AccountingVoucherRow
{
    public string Id { get; set; } = string.Empty;
    public string VoucherId { get; set; } = string.Empty;
    public AccountingVoucher Voucher { get; set; } = null!;

    public int LineNo { get; set; }
    public string AccountId { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public string AccountCategory { get; set; } = string.Empty;
    public string? Particulars { get; set; }
    public decimal Amount { get; set; }
    public string? LinkedDocId { get; set; }
    public string? LinkedDocNumber { get; set; }
}

public sealed class JournalEntryLine
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string? VoucherId { get; set; }
    public string SourceDocumentType { get; set; } = "Voucher"; // Voucher | ClientBill | SupplierBill
    public string SourceDocumentId { get; set; } = string.Empty;
    public string SourceDocumentNumber { get; set; } = string.Empty;
    public DateOnly TransactionDate { get; set; }

    public string AccountId { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public string AccountCategory { get; set; } = string.Empty;
    public string DrCr { get; set; } = "DR"; // DR | CR
    public decimal Amount { get; set; }
    public string? Narration { get; set; }
    public string PostingStatus { get; set; } = "Posted"; // Posted | Reversed
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? CreatedBy { get; set; }
}

public sealed class GstinUpdateHistory
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string AccountId { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string BranchId { get; set; } = "ALL";
    public string PreviousGstin { get; set; } = "—";
    public string UpdatedGstin { get; set; } = string.Empty;
    public string? HsnSac { get; set; }
    public DateOnly EffectiveDate { get; set; }
    public string? Remarks { get; set; }
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
