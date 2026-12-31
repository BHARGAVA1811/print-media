using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.SupplierBills;

public sealed class SupplierBillFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public string? Search { get; set; }
    public string? SupplierId { get; set; }
    public string? ClientId { get; set; }
    public string? State { get; set; }
    public string? ChannelId { get; set; }
    public string? SupplierBillNumber { get; set; }
    public string? InternalReferenceNumber { get; set; }
    public string? RoNumber { get; set; }
    public string? BillStartDate { get; set; }
    public string? BillEndDate { get; set; }
    public string? DueStartDate { get; set; }
    public string? DueEndDate { get; set; }
    public string? LifecycleStatus { get; set; }
    public string? PaymentStatus { get; set; }
    public string SortBy { get; set; } = "billDate";
    public string SortDir { get; set; } = "desc";
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
}

public sealed class SupplierBillSummaryDto
{
    public decimal TotalBills { get; set; }
    public decimal TotalPaid { get; set; }
    public decimal TotalOutstanding { get; set; }
    public decimal TotalOverdue { get; set; }
    public int RecordedCount { get; set; }
}

public sealed class SupplierBillTaxBreakdownDto
{
    public string TaxType { get; set; } = "GST";
    public decimal TaxPercentage { get; set; }
    public decimal CgstRate { get; set; }
    public decimal SgstRate { get; set; }
    public decimal IgstRate { get; set; }
    public decimal CgstAmount { get; set; }
    public decimal SgstAmount { get; set; }
    public decimal IgstAmount { get; set; }
    public decimal TotalTaxAmount { get; set; }
    public bool IsMixedLineRates { get; set; }
}

public sealed class SupplierBillEntryDto
{
    public string Id { get; set; } = string.Empty;
    public string SupplierBillId { get; set; } = string.Empty;
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public string ReleaseOrderNumber { get; set; } = string.Empty;
    public string? RoDate { get; set; }
    public string? SourceOrderId { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string? ClientId { get; set; }
    public string? ClientName { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? PublisherId { get; set; }
    public string? MediaCompanyId { get; set; }
    public string? PublicationId { get; set; }
    public string? ChannelId { get; set; }
    public string? PublicationSnapshot { get; set; }
    public string? EditionSnapshot { get; set; }
    public string? ChannelSnapshot { get; set; }
    public string? ProgrammeSnapshot { get; set; }
    public string? PositionSnapshot { get; set; }
    public string? ExecutionDate { get; set; }
    public string? TimeFrom { get; set; }
    public string? TimeTo { get; set; }
    public bool IsNextDay { get; set; }
    public string? AdvertisementSize { get; set; }
    public decimal Duration { get; set; }
    public string? RateBasis { get; set; }
    public decimal ExpectedSupplierRate { get; set; }
    public decimal ExpectedSupplierCost { get; set; }
    public decimal ActualSupplierCost { get; set; }
    public decimal CostVariance { get; set; }
    public string? VarianceReason { get; set; }
    public string ExecutionStatus { get; set; } = "Published";
    public decimal? TaxRate { get; set; }
    public string? TaxTreatment { get; set; }
}

public sealed class SupplierBillListItemDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print";
    public string InternalReferenceNumber { get; set; } = string.Empty;
    public string SupplierBillNumber { get; set; } = string.Empty;
    public string BillNumber { get; set; } = string.Empty;
    public string SupplierId { get; set; } = string.Empty;
    public string SupplierName { get; set; } = string.Empty;
    public string? SupplierState { get; set; }
    public string? ClientId { get; set; }
    public string ClientName { get; set; } = "—";
    public string BillDate { get; set; } = string.Empty;
    public string TransactionDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public int EntryCount { get; set; }
    public int RoCount { get; set; }
    public string RoNumbersLabel { get; set; } = "—";
    public decimal ActualGrossAmount { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal NetPayable { get; set; }
    public decimal NetAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal OutstandingPayable { get; set; }
    public string LifecycleStatus { get; set; } = "Recorded";
    public string Status { get; set; } = "Recorded";
    public string PaymentStatus { get; set; } = "Unpaid";
    public bool IsOverdue { get; set; }
    public int OverdueDays { get; set; }
    public string ReconciliationStatus { get; set; } = "NOT_ENTERED";
    public List<string> AttachmentIds { get; set; } = [];
    public string RowVersion { get; set; } = string.Empty;
}

public sealed class SupplierBillListResponseDto
{
    public SupplierBillSummaryDto Summary { get; set; } = new();
    public List<SupplierBillListItemDto> Items { get; set; } = [];
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class SupplierBillDetailDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string? SupplierInvoiceFinancialYear { get; set; }
    public string MediaType { get; set; } = "Print";
    public string SupplierType { get; set; } = "Publisher";
    public string SupplierId { get; set; } = string.Empty;
    public string? PublisherId { get; set; }
    public string? MediaCompanyId { get; set; }
    public string? ClientId { get; set; }
    public string ClientName { get; set; } = "—";
    public string SupplierName { get; set; } = string.Empty;
    public string? SupplierNameSnapshot { get; set; }
    public string? SupplierAddressSnapshot { get; set; }
    public string? SupplierGstinSnapshot { get; set; }
    public string? SupplierState { get; set; }
    public string? StateCode { get; set; }
    public string? PlaceOfSupply { get; set; }
    public string InternalReferenceNumber { get; set; } = string.Empty;
    public string SupplierBillNumber { get; set; } = string.Empty;
    public string BillNumber { get; set; } = string.Empty;
    public string? SupplierReferenceNumber { get; set; }
    public string BillDate { get; set; } = string.Empty;
    public string TransactionDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public string? BillReceivedDate { get; set; }

    public decimal ExpectedCost { get; set; }
    public decimal ActualGrossAmount { get; set; }
    public decimal CostVariance { get; set; }
    public string TradeDiscountType { get; set; } = "NONE";
    public decimal TradeDiscountPercentage { get; set; }
    public decimal TradeDiscountAmount { get; set; }
    public string AdditionalDiscountType { get; set; } = "NONE";
    public decimal AdditionalDiscountPercentage { get; set; }
    public decimal AdditionalDiscountAmount { get; set; }
    public string AddlDiscountBase { get; set; } = "AFTER_TRADE";
    public decimal DiscountAmount { get; set; }
    public decimal BoxAndPostage { get; set; }
    public decimal MiscellaneousCharges { get; set; }
    public decimal OtherCharges { get; set; }
    public string? BoldTickFlag { get; set; }

    public decimal TaxableAmount { get; set; }
    public string TaxType { get; set; } = "GST";
    public decimal TaxPercentage { get; set; }
    public SupplierBillTaxBreakdownDto TaxBreakdown { get; set; } = new();
    public decimal TaxAmount { get; set; }
    public bool LegacyCessEnabled { get; set; }
    public decimal LegacyCessRate { get; set; }
    public decimal LegacyCessAmount { get; set; }
    public bool RoundOffEnabled { get; set; } = true;
    public decimal RoundOff { get; set; }
    public decimal NetPayable { get; set; }
    public decimal NetAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal OutstandingPayable { get; set; }

    public decimal? SupplierInvoiceStatedTotal { get; set; }
    public decimal? SupplierStatedTaxAmount { get; set; }
    public decimal ReconciliationDifference { get; set; }
    public string ReconciliationStatus { get; set; } = "NOT_ENTERED";
    public string? ReconciliationReason { get; set; }

    public string LifecycleStatus { get; set; } = "Draft";
    public string Status { get; set; } = "Draft";
    public string PaymentStatus { get; set; } = "Draft";
    public bool IsOverdue { get; set; }
    public int OverdueDays { get; set; }
    public int EntryCount { get; set; }
    public int RoCount { get; set; }
    public string RoNumbersLabel { get; set; } = "—";
    public List<string> AttachmentIds { get; set; } = [];
    public string? Remarks { get; set; }
    public string? CreatedBy { get; set; }
    public string? RecordedBy { get; set; }
    public string? CreatedAt { get; set; }
    public string? UpdatedAt { get; set; }
    public string? RecordedAt { get; set; }
    public string? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
    public string RowVersion { get; set; } = string.Empty;
    public List<SupplierBillEntryDto> Entries { get; set; } = [];
}

public sealed class NextSupplierRefResponseDto
{
    public string InternalReferenceNumber { get; set; } = string.Empty;
    public string Prefix { get; set; } = string.Empty;
    public int NextSequence { get; set; }
}

public sealed class SupplierProfileDto
{
    public string SupplierId { get; set; } = string.Empty;
    public string SupplierNameSnapshot { get; set; } = string.Empty;
    public string SupplierAddressSnapshot { get; set; } = string.Empty;
    public string SupplierGstinSnapshot { get; set; } = string.Empty;
    public string SupplierState { get; set; } = string.Empty;
    public string StateCode { get; set; } = string.Empty;
    public string PlaceOfSupply { get; set; } = string.Empty;
    public int? CreditDays { get; set; }
}

public sealed class EligibleSupplierRoEntryFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? SupplierId { get; set; }
    public string? ClientId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? ExcludeBillId { get; set; }
    public bool AllowPreExecution { get; set; }
    public string? RoNumber { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string? PublicationId { get; set; }
    public string? EditionId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
}

public sealed class EligibleSupplierRoEntryDto
{
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public string ReleaseOrderNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string SourceOrderId { get; set; } = string.Empty;
    public string SourceOrderNumber { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print";
    public string PublisherId { get; set; } = string.Empty;
    public string MediaCompanyId { get; set; } = string.Empty;
    public string ChannelId { get; set; } = string.Empty;
    public string PublicationId { get; set; } = string.Empty;
    public string PublicationSnapshot { get; set; } = string.Empty;
    public string EditionSnapshot { get; set; } = string.Empty;
    public string ChannelSnapshot { get; set; } = string.Empty;
    public string ProgrammeSnapshot { get; set; } = string.Empty;
    public string PositionSnapshot { get; set; } = string.Empty;
    public string ExecutionDate { get; set; } = string.Empty;
    public string TimeFrom { get; set; } = string.Empty;
    public string TimeTo { get; set; } = string.Empty;
    public bool IsNextDay { get; set; }
    public string AdvertisementSize { get; set; } = string.Empty;
    public decimal Duration { get; set; }
    public string RateBasis { get; set; } = string.Empty;
    public decimal ExpectedSupplierRate { get; set; }
    public decimal ExpectedSupplierCost { get; set; }
    public decimal ActualSupplierCost { get; set; }
    public decimal CostVariance { get; set; }
    public string VarianceReason { get; set; } = string.Empty;
    public string ExecutionStatus { get; set; } = "Published";
    public string PublisherBillingStatus { get; set; } = "Not Billed";
    public decimal ApplicableTaxConfiguration { get; set; }
    public string TaxTreatment { get; set; } = string.Empty;
}

public sealed class SaveSupplierBillEntryRequestDto
{
    public string? Id { get; set; }
    [Required]
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string? ReleaseOrderId { get; set; }
    public string? ReleaseOrderNumber { get; set; }
    public decimal? ActualSupplierCost { get; set; }
    public string? VarianceReason { get; set; }
    public decimal? TaxRate { get; set; }
    public string? TaxTreatment { get; set; }
}

public sealed class SaveSupplierBillRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? SupplierId { get; set; }
    public string? ClientId { get; set; }
    public string? SupplierBillNumber { get; set; }
    public string? SupplierReferenceNumber { get; set; }
    public string? InternalReferenceNumber { get; set; }
    public string? BillDate { get; set; }
    public string? DueDate { get; set; }
    public string? BillReceivedDate { get; set; }
    public string? SupplierGstin { get; set; }
    public string? SupplierAddress { get; set; }
    public string? SupplierState { get; set; }
    public string? StateCode { get; set; }
    public string? PlaceOfSupply { get; set; }
    public string? Remarks { get; set; }
    public string? BoldTickFlag { get; set; }

    public string TradeDiscountType { get; set; } = "NONE";
    public decimal TradeDiscountPercentage { get; set; }
    public decimal TradeDiscountAmountInput { get; set; }
    public string AdditionalDiscountType { get; set; } = "NONE";
    public decimal AdditionalDiscountPercentage { get; set; }
    public decimal AdditionalDiscountAmountInput { get; set; }
    public string AddlDiscountBase { get; set; } = "AFTER_TRADE";
    public decimal BoxAndPostage { get; set; }
    public decimal MiscellaneousCharges { get; set; }
    public decimal OtherCharges { get; set; }

    public string TaxType { get; set; } = "GST";
    public decimal TaxPercentage { get; set; } = 5;
    public bool LegacyCessEnabled { get; set; }
    public decimal LegacyCessRate { get; set; }
    public decimal? LegacyCessAmountInput { get; set; }
    public bool RoundOffEnabled { get; set; } = true;

    public decimal? SupplierInvoiceStatedTotal { get; set; }
    public decimal? SupplierStatedTaxAmount { get; set; }
    public string? ReconciliationReason { get; set; }

    public List<string> AttachmentIds { get; set; } = [];
    public string LifecycleStatus { get; set; } = "Draft"; // Draft | Recorded
    public string? RowVersion { get; set; }
    public List<SaveSupplierBillEntryRequestDto> Entries { get; set; } = [];
}

public sealed class CancelSupplierBillRequestDto
{
    [MaxLength(500)]
    public string? Reason { get; set; }
}

public sealed class SupplierBillAttachmentDto
{
    public string Id { get; set; } = string.Empty;
    public string? CompanyId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string Extension { get; set; } = string.Empty;
    public long Size { get; set; }
    public long SizeBytes { get; set; }
    public string StorageMode { get; set; } = "server";
    public string? UploadedBy { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
    public string DownloadUrl { get; set; } = string.Empty;
}
