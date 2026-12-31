using System.ComponentModel.DataAnnotations;

namespace Printmedia.DTOs.ClientBills;

public sealed class ClientBillFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? Search { get; set; }
    public string? ClientId { get; set; }
    public string? LifecycleStatus { get; set; }
    public string? PaymentStatus { get; set; }
    public string? BillStartDate { get; set; }
    public string? BillEndDate { get; set; }
    public string? DueStartDate { get; set; }
    public string? DueEndDate { get; set; }
    public string? RoNumber { get; set; }
    public string? BillDoneBy { get; set; }
    public string SortBy { get; set; } = "billDate";
    public string SortDir { get; set; } = "desc";
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
}

public sealed class ClientBillSummaryDto
{
    public decimal TotalBilled { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal TotalOutstanding { get; set; }
    public decimal TotalOverdue { get; set; }
    public int IssuedCount { get; set; }
}

public sealed class ClientBillTaxBreakdownDto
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

public sealed class ClientBillEntryDto
{
    public string Id { get; set; } = string.Empty;
    public string ClientBillId { get; set; } = string.Empty;
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public string ReleaseOrderNumber { get; set; } = string.Empty;
    public string? RoDate { get; set; }
    public string? SourceOrderId { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? PublicationOrChannelSnapshot { get; set; }
    public string? EditionOrProgrammeSnapshot { get; set; }
    public string? PositionOrSpotSnapshot { get; set; }
    public string? AdvertisementDescription { get; set; }
    public string? ExecutionDate { get; set; }
    public string? TimeFrom { get; set; }
    public string? TimeTo { get; set; }
    public bool IsNextDay { get; set; }
    public string? Category { get; set; }
    public string? AdvertisementDimensions { get; set; }
    public decimal Duration { get; set; }
    public string? RateBasis { get; set; }
    public decimal Rate { get; set; }
    public decimal AdvertisementBaseValue { get; set; }
    public decimal ExtraCharges { get; set; }
    public decimal DesignCharges { get; set; }
    public decimal LineValue { get; set; }
    public string ExecutionStatus { get; set; } = "Published";
    public decimal? TaxRate { get; set; }
    public string? TaxTreatment { get; set; }
}

public sealed class ClientBillListItemDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print";
    public string BillNumber { get; set; } = string.Empty;
    public string BillDate { get; set; } = string.Empty;
    public string TransactionDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string BillToClient { get; set; } = string.Empty;
    public int EntryCount { get; set; }
    public int RoCount { get; set; }
    public string RoNumbersLabel { get; set; } = "—";
    public decimal TaxableValue { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal GrandTotal { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal ReceivedAmount { get; set; }
    public decimal OutstandingAmount { get; set; }
    public string LifecycleStatus { get; set; } = "Issued";
    public string Status { get; set; } = "Billed";
    public string PaymentStatus { get; set; } = "Unpaid";
    public bool IsOverdue { get; set; }
    public int OverdueDays { get; set; }
    public string? BillDoneBy { get; set; }
    public string RowVersion { get; set; } = string.Empty;
}

public sealed class ClientBillListResponseDto
{
    public ClientBillSummaryDto Summary { get; set; } = new();
    public List<ClientBillListItemDto> Items { get; set; } = [];
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class ClientBillDetailDto
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print";
    public string BillNumber { get; set; } = string.Empty;
    public string BillDate { get; set; } = string.Empty;
    public string TransactionDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string BillToClient { get; set; } = string.Empty;
    public string? BillingNameSnapshot { get; set; }
    public string? BillingAddressSnapshot { get; set; }
    public string? City { get; set; }
    public string? BillingState { get; set; }
    public string? StateCode { get; set; }
    public string? PlaceOfSupply { get; set; }
    public string? ClientGstinSnapshot { get; set; }
    public string? ClientMobileSnapshot { get; set; }
    public string? ClientEmailSnapshot { get; set; }
    public decimal AdvertisementBaseValue { get; set; }
    public decimal ExtraCharges { get; set; }
    public decimal BillValue { get; set; }
    public decimal DesignCharges { get; set; }
    public decimal OtherCharges { get; set; }
    public string? OtherChargesDescription { get; set; }
    public decimal GrossAmount { get; set; }
    public string DiscountType { get; set; } = "NONE";
    public decimal DiscountPercentage { get; set; }
    public decimal DiscountAmount { get; set; }
    public bool DiscountPreTax { get; set; } = true;
    public string? AdjustmentReason { get; set; }
    public decimal TaxableValue { get; set; }
    public string TaxType { get; set; } = "GST";
    public decimal TaxPercentage { get; set; }
    public ClientBillTaxBreakdownDto TaxBreakdown { get; set; } = new();
    public decimal TaxAmount { get; set; }
    public bool RoundOffEnabled { get; set; } = true;
    public decimal RoundOff { get; set; }
    public decimal GrandTotal { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PreviousDueSnapshot { get; set; }
    public decimal ReceivedAmount { get; set; }
    public decimal OutstandingAmount { get; set; }
    public string LifecycleStatus { get; set; } = "Draft";
    public string Status { get; set; } = "Draft";
    public string PaymentStatus { get; set; } = "Draft";
    public bool IsOverdue { get; set; }
    public int OverdueDays { get; set; }
    public int EntryCount { get; set; }
    public int RoCount { get; set; }
    public string RoNumbersLabel { get; set; } = "—";
    public string? BillDoneBy { get; set; }
    public string? CreatedBy { get; set; }
    public string? IssuedBy { get; set; }
    public string? CreatedAt { get; set; }
    public string? UpdatedAt { get; set; }
    public string? IssuedAt { get; set; }
    public string? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
    public string RowVersion { get; set; } = string.Empty;
    public List<ClientBillEntryDto> Entries { get; set; } = [];
}

public sealed class NextBillNumberResponseDto
{
    public string BillNumber { get; set; } = string.Empty;
    public string Prefix { get; set; } = string.Empty;
    public int NextSequence { get; set; }
}

public sealed class ClientBillProfileDto
{
    public string ClientId { get; set; } = string.Empty;
    public string BillingNameSnapshot { get; set; } = string.Empty;
    public string BillingAddressSnapshot { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string BillingState { get; set; } = string.Empty;
    public string StateCode { get; set; } = string.Empty;
    public string PlaceOfSupply { get; set; } = string.Empty;
    public string ClientGstinSnapshot { get; set; } = string.Empty;
    public string ClientMobileSnapshot { get; set; } = string.Empty;
    public string ClientEmailSnapshot { get; set; } = string.Empty;
    public int? CreditDays { get; set; }
}

public sealed class ClientPreviousDueDto
{
    public decimal PreviousDue { get; set; }
    public int OpenInvoiceCount { get; set; }
    public string AsOnDate { get; set; } = string.Empty;
}

public sealed class EligibleRoEntryFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string? ClientId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? ExcludeBillId { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? RoNumber { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string? PublicationId { get; set; }
    public string? EditionId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
}

public sealed class EligibleRoEntryDto
{
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public string ReleaseOrderNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string SourceOrderId { get; set; } = string.Empty;
    public string SourceOrderNumber { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string MediaType { get; set; } = "Print";
    public string PublicationOrChannelSnapshot { get; set; } = string.Empty;
    public string EditionOrProgrammeSnapshot { get; set; } = string.Empty;
    public string PositionOrSpotSnapshot { get; set; } = string.Empty;
    public string AdvertisementDescription { get; set; } = string.Empty;
    public string ExecutionDate { get; set; } = string.Empty;
    public string TimeFrom { get; set; } = string.Empty;
    public string TimeTo { get; set; } = string.Empty;
    public bool IsNextDay { get; set; }
    public string Category { get; set; } = string.Empty;
    public string AdvertisementDimensions { get; set; } = string.Empty;
    public decimal Duration { get; set; }
    public string RateBasis { get; set; } = string.Empty;
    public decimal Rate { get; set; }
    public decimal AdvertisementBaseValue { get; set; }
    public decimal ExtraCharges { get; set; }
    public decimal DesignCharges { get; set; }
    public decimal LineValue { get; set; }
    public string ExecutionStatus { get; set; } = "Published";
    public decimal ApplicableTaxConfiguration { get; set; }
    public string TaxTreatment { get; set; } = string.Empty;
}

public sealed class SaveClientBillEntryRequestDto
{
    public string? Id { get; set; }
    [Required]
    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string? ReleaseOrderId { get; set; }
    public string? ReleaseOrderNumber { get; set; }
    public decimal AdvertisementBaseValue { get; set; }
    public decimal ExtraCharges { get; set; }
    public decimal DesignCharges { get; set; }
    public decimal? TaxRate { get; set; }
    public string? TaxTreatment { get; set; }
}

public sealed class SaveClientBillRequestDto
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? BillNumber { get; set; }
    public string? BillDate { get; set; }
    public string? DueDate { get; set; }
    public string? ClientId { get; set; }
    public string? BillToClient { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? BillingState { get; set; }
    public string? StateCode { get; set; }
    public string? PlaceOfSupply { get; set; }
    public string? ClientGstin { get; set; }
    public string? ClientMobile { get; set; }
    public string? ClientEmail { get; set; }
    public string? BillDoneBy { get; set; }
    public decimal OtherCharges { get; set; }
    public string? OtherChargesDescription { get; set; }
    public string DiscountType { get; set; } = "NONE";
    public decimal DiscountPercentage { get; set; }
    public decimal DiscountAmountInput { get; set; }
    public bool DiscountPreTax { get; set; } = true;
    public string? AdjustmentReason { get; set; }
    public string TaxType { get; set; } = "GST";
    public decimal TaxPercentage { get; set; } = 5;
    public bool RoundOffEnabled { get; set; } = true;
    public decimal PreviousDueSnapshot { get; set; }
    public string LifecycleStatus { get; set; } = "Draft"; // Draft | Issued
    public string? RowVersion { get; set; }
    public List<SaveClientBillEntryRequestDto> Entries { get; set; } = [];
}

public sealed class CancelClientBillRequestDto
{
    [MaxLength(500)]
    public string? Reason { get; set; }
}
