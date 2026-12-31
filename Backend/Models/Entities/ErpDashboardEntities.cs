namespace Printmedia.Models.Entities;

public sealed class Company
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ShortName { get; set; } = string.Empty;
    public string Initials { get; set; } = string.Empty;
    public string CompanyType { get; set; } = "Private Limited";
    public string? LogoDataUrl { get; set; }
    public string? Location { get; set; }
    public string? ContactPerson { get; set; }
    public string? Mobile { get; set; }
    public string? AlternateMobile { get; set; }
    public string? Email { get; set; }
    public string? Website { get; set; }
    public string? AddressLine1 { get; set; }
    public string? AddressLine2 { get; set; }
    public string? CountryId { get; set; }
    public string? CountryName { get; set; }
    public string? StateId { get; set; }
    public string? StateName { get; set; }
    public string? DistrictId { get; set; }
    public string? DistrictName { get; set; }
    public string? CityId { get; set; }
    public string? CityName { get; set; }
    public string? PinCode { get; set; }
    public string GstRegistrationStatus { get; set; } = "Registered";
    public bool IsGstRegistered { get; set; } = true;
    public string? Gstin { get; set; }
    public string? Pan { get; set; }
    public string? Cin { get; set; }
    public string? StateCode { get; set; }
    public string? DefaultFinancialYearId { get; set; }
    public string? DefaultBranch { get; set; }
    public bool IsActive { get; set; } = true;
    public string? Remarks { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? CreatedBy { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public string? UpdatedBy { get; set; }
    public string RowVersion { get; set; } = Guid.NewGuid().ToString("N");

    public ICollection<Branch> Branches { get; set; } = new List<Branch>();
}

public sealed class Branch
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public Company Company { get; set; } = null!;

    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ShortName { get; set; }
    public string BranchType { get; set; } = "Branch Office";
    public bool IsHeadOffice { get; set; }
    public bool IsDefault { get; set; }

    public string? ManagerName { get; set; }
    public string? ContactPerson { get; set; }
    public string? Mobile { get; set; }
    public string? AlternateMobile { get; set; }
    public string? Email { get; set; }
    public string? Landline { get; set; }

    public string? AddressLine1 { get; set; }
    public string? AddressLine2 { get; set; }
    public string? CountryId { get; set; }
    public string? CountryName { get; set; }
    public string? StateId { get; set; }
    public string? StateName { get; set; }
    public string? DistrictId { get; set; }
    public string? DistrictName { get; set; }
    public string? CityId { get; set; }
    public string? CityName { get; set; }
    public string? PinCode { get; set; }
    public string? Location { get; set; }

    public string GstRegistrationStatus { get; set; } = "Unregistered";
    public string? Gstin { get; set; }
    public string? Pan { get; set; }
    public string? StateCode { get; set; }

    public DateOnly? OpeningDate { get; set; }
    public string? Remarks { get; set; }
    public string? LegacyBranchKey { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? CreatedBy { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public string? UpdatedBy { get; set; }
    public string RowVersion { get; set; } = Guid.NewGuid().ToString("N");
}

public sealed class Country
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class State
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CountryId { get; set; } = string.Empty;
    public string? GstStateCode { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class District
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CountryId { get; set; } = string.Empty;
    public string StateId { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class City
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CountryId { get; set; } = string.Empty;
    public string StateId { get; set; } = string.Empty;
    public string DistrictId { get; set; } = string.Empty;
    public string? PinCode { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class Area
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CountryId { get; set; } = string.Empty;
    public string StateId { get; set; } = string.Empty;
    public string DistrictId { get; set; } = string.Empty;
    public string CityId { get; set; } = string.Empty;
    public string? PinCode { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class FinancialYear
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string YearRange { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string ShortLabel { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class ClientAccount
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Gstin { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class ReleaseOrder
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string ClientId { get; set; } = string.Empty;
    public ClientAccount? Client { get; set; }
    public string ClientName { get; set; } = string.Empty;

    public string? SupplierId { get; set; }
    public string PublicationOrChannel { get; set; } = string.Empty;
    public string EditionOrProgramme { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public DateOnly TransactionDate { get; set; }
    public DateOnly ScheduleDate { get; set; }
    public string? TelecastTime { get; set; }
    public decimal Amount { get; set; }
    public string LifecycleStatus { get; set; } = "Issued"; // Draft | Issued | Cancelled
    public string Status { get; set; } = "Pending"; // Pending | Published | Telecast | Bill to Client | Not Telecast | Cancelled
    public bool BilledToClient { get; set; }
    public bool PublisherBillLogged { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    // Extended Release Order metadata (nullable for Dashboard compatibility)
    public string? SourceType { get; set; } // ORDER_FORM | DIRECT
    public string? SourceOrderId { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string? PublicationId { get; set; }
    public string? ProgrammeId { get; set; }
    public string? ProgrammeName { get; set; }
    public string? Product { get; set; }
    public string? KeyNumber { get; set; }
    public string? ExecutiveId { get; set; }
    public string? ExecutiveName { get; set; }
    public string? SupplierName { get; set; }
    public string? Caption { get; set; }
    public string? Scheme { get; set; }
    public string? Request { get; set; }
    public string? SpecialInstructions { get; set; }
    public string? RoDoneBy { get; set; }
    public decimal TotalSupplierValue { get; set; }
    public decimal EstimatedMargin { get; set; }
    public DateTime? IssuedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
    public string? CancellationReason { get; set; }
    public string? EditReason { get; set; }
    public string? RowVersion { get; set; }
    public string? AttachmentIdsJson { get; set; }

    public ICollection<ReleaseOrderEntry> Entries { get; set; } = new List<ReleaseOrderEntry>();
}

public sealed class ReleaseOrderEntry
{
    public string Id { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public ReleaseOrder ReleaseOrder { get; set; } = null!;

    public string ExecutionStatus { get; set; } = "Pending"; // Pending | Published | Telecast | Not Telecast | Cancelled
    public string BillingStatus { get; set; } = "Unbilled"; // Unbilled | Not Billed | Billed to Client
    public string? ClientBillId { get; set; }
    public string? PublisherBillId { get; set; }
    public string PublisherBillingStatus { get; set; } = "Unbilled"; // Unbilled | Billed
    public decimal ClientValue { get; set; }
    public decimal SupplierValue { get; set; }

    // Extended Print / Electronic RO entry specs (nullable for Dashboard compatibility)
    public string? SourceOrderEntryId { get; set; }
    public DateOnly? PublishDate { get; set; }
    public string? PublicationId { get; set; }
    public string? PublicationName { get; set; }
    public string? EditionId { get; set; }
    public string? EditionName { get; set; }
    public string? PositionId { get; set; }
    public string? PositionName { get; set; }
    public string? LanguageId { get; set; }
    public string? LanguageName { get; set; }
    public string? Material { get; set; }
    public decimal Width { get; set; }
    public decimal Height { get; set; }
    public decimal ClientRate { get; set; }
    public decimal ExtraPercentage { get; set; }
    public decimal DesignCharges { get; set; }
    public decimal PublisherWidth { get; set; }
    public decimal PublisherHeight { get; set; }
    public decimal PublisherColumnCm { get; set; }
    public decimal PublisherRate { get; set; }
    public decimal OriginalClientValue { get; set; }
    public decimal OriginalPublisherValue { get; set; }

    // Electronic Media telecast fields (nullable/0 for Print entries)
    public string? TelecastTimeFrom { get; set; }
    public string? TelecastTimeTo { get; set; }
    public bool IsNextDay { get; set; }
    public string? Category { get; set; }
    public decimal DurationSeconds { get; set; }
    public string? ClientRateBasis { get; set; }
    public decimal MediaCompanyDurationSeconds { get; set; }
    public string? MediaCompanyRateBasis { get; set; }
    public decimal MediaCompanyRate { get; set; }

    // Diary Execution tracking fields (nullable for Dashboard compatibility)
    public DateOnly? ActualExecutionDate { get; set; }
    public string? ActualExecutionTime { get; set; }
    public decimal ActualDurationSeconds { get; set; }
    public string? ExecutionRemarks { get; set; }
    public string? CancellationReason { get; set; }
    public string? ProofAttachmentIdsJson { get; set; }
    public string? RescheduleHistoryJson { get; set; }
}

public sealed class RoNumberCounter
{
    public string CounterKey { get; set; } = string.Empty;
    public int LastSequence { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class ClientBill
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string ClientId { get; set; } = string.Empty;
    public ClientAccount? Client { get; set; }
    public string ClientName { get; set; } = string.Empty;

    public string? ReleaseOrderId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public DateOnly TransactionDate { get; set; }
    public DateOnly DueDate { get; set; }
    public decimal TotalAmount { get; set; }
    public string LifecycleStatus { get; set; } = "Issued"; // Draft | Issued | Cancelled
    public string Status { get; set; } = "Billed"; // Draft | Billed | Cancelled
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    // Extended billing snapshot & financial breakdown (nullable/defaulted for Dashboard compatibility)
    public string? BillToClient { get; set; }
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
    public string DiscountType { get; set; } = "NONE"; // NONE | PERCENTAGE | FIXED
    public decimal DiscountPercentage { get; set; }
    public decimal DiscountAmount { get; set; }
    public bool DiscountPreTax { get; set; } = true;
    public string? AdjustmentReason { get; set; }
    public decimal TaxableValue { get; set; }
    public string TaxType { get; set; } = "GST"; // GST | IGST | EXEMPT
    public decimal TaxPercentage { get; set; }
    public decimal CgstRate { get; set; }
    public decimal SgstRate { get; set; }
    public decimal IgstRate { get; set; }
    public decimal CgstAmount { get; set; }
    public decimal SgstAmount { get; set; }
    public decimal IgstAmount { get; set; }
    public decimal TaxAmount { get; set; }
    public bool RoundOffEnabled { get; set; } = true;
    public decimal RoundOff { get; set; }
    public decimal GrandTotal { get; set; }
    public decimal PreviousDueSnapshot { get; set; }

    public string? BillDoneBy { get; set; }
    public string? CreatedBy { get; set; }
    public string? IssuedBy { get; set; }
    public DateTime? IssuedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
    public string? CancellationReason { get; set; }
    public string? RowVersion { get; set; }

    public ICollection<ClientBillEntry> Entries { get; set; } = new List<ClientBillEntry>();
    public ICollection<ReceiptAllocation> ReceiptAllocations { get; set; } = new List<ReceiptAllocation>();
}

public sealed class ClientBillEntry
{
    public string Id { get; set; } = string.Empty;
    public string ClientBillId { get; set; } = string.Empty;
    public ClientBill ClientBill { get; set; } = null!;

    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public string ReleaseOrderNumber { get; set; } = string.Empty;
    public DateOnly? RoDate { get; set; }
    public string? SourceOrderId { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? PublicationOrChannelSnapshot { get; set; }
    public string? EditionOrProgrammeSnapshot { get; set; }
    public string? PositionOrSpotSnapshot { get; set; }
    public string? AdvertisementDescription { get; set; }
    public DateOnly? ExecutionDate { get; set; }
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

public sealed class ClientBillNumberCounter
{
    public string CounterKey { get; set; } = string.Empty;
    public int LastSequence { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class ReceiptAllocation
{
    public string Id { get; set; } = string.Empty;
    public string ReceiptId { get; set; } = string.Empty;
    public string ClientBillId { get; set; } = string.Empty;
    public ClientBill ClientBill { get; set; } = null!;

    public DateOnly AllocationDate { get; set; }
    public decimal Amount { get; set; }

    // Extended Recovery reversal tracking
    public bool IsReversed { get; set; }
    public DateTime? ReversedAtUtc { get; set; }
}

public sealed class SupplierBill
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string? SupplierId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public DateOnly TransactionDate { get; set; }
    public DateOnly DueDate { get; set; }
    public decimal NetPayable { get; set; }
    public string LifecycleStatus { get; set; } = "Recorded"; // Draft | Recorded | Cancelled
    public string Status { get; set; } = "Approved"; // Approved | Recorded | Cancelled
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    // Extended Supplier Bill metadata & financial breakdown (nullable/defaulted for Dashboard compatibility)
    public string? SupplierInvoiceFinancialYear { get; set; }
    public string? SupplierType { get; set; } // Publisher | Media Company
    public string? PublisherId { get; set; }
    public string? MediaCompanyId { get; set; }
    public string? ClientId { get; set; }
    public string? SupplierBillNumber { get; set; }
    public string? SupplierReferenceNumber { get; set; }
    public string? InternalReferenceNumber { get; set; }
    public DateOnly? BillReceivedDate { get; set; }
    public string? SupplierNameSnapshot { get; set; }
    public string? SupplierAddressSnapshot { get; set; }
    public string? SupplierGstinSnapshot { get; set; }
    public string? SupplierState { get; set; }
    public string? StateCode { get; set; }
    public string? PlaceOfSupply { get; set; }

    public decimal ExpectedCost { get; set; }
    public decimal ActualGrossAmount { get; set; }
    public decimal CostVariance { get; set; }
    public string TradeDiscountType { get; set; } = "NONE"; // NONE | PERCENTAGE | FIXED
    public decimal TradeDiscountPercentage { get; set; }
    public decimal TradeDiscountAmount { get; set; }
    public string AdditionalDiscountType { get; set; } = "NONE"; // NONE | PERCENTAGE | FIXED
    public decimal AdditionalDiscountPercentage { get; set; }
    public decimal AdditionalDiscountAmount { get; set; }
    public string AddlDiscountBase { get; set; } = "AFTER_TRADE"; // AFTER_TRADE | GROSS
    public decimal DiscountAmount { get; set; }
    public decimal BoxAndPostage { get; set; }
    public decimal MiscellaneousCharges { get; set; }
    public decimal OtherCharges { get; set; }
    public string? BoldTickFlag { get; set; }

    public decimal TaxableAmount { get; set; }
    public string TaxType { get; set; } = "GST"; // GST | IGST | EXEMPT
    public decimal TaxPercentage { get; set; }
    public decimal CgstRate { get; set; }
    public decimal SgstRate { get; set; }
    public decimal IgstRate { get; set; }
    public decimal CgstAmount { get; set; }
    public decimal SgstAmount { get; set; }
    public decimal IgstAmount { get; set; }
    public decimal TaxAmount { get; set; }
    public bool LegacyCessEnabled { get; set; }
    public decimal LegacyCessRate { get; set; }
    public decimal LegacyCessAmount { get; set; }
    public bool RoundOffEnabled { get; set; } = true;
    public decimal RoundOff { get; set; }

    public decimal? SupplierInvoiceStatedTotal { get; set; }
    public decimal? SupplierStatedTaxAmount { get; set; }
    public decimal ReconciliationDifference { get; set; }
    public string ReconciliationStatus { get; set; } = "NOT_ENTERED"; // NOT_ENTERED | MATCHED | WITHIN_TOLERANCE | MATERIAL_MISMATCH
    public string? ReconciliationReason { get; set; }

    public string? AttachmentIdsJson { get; set; }
    public string? Remarks { get; set; }
    public string? CreatedBy { get; set; }
    public string? RecordedBy { get; set; }
    public DateTime? RecordedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
    public string? CancellationReason { get; set; }
    public string? RowVersion { get; set; }

    public ICollection<SupplierBillEntry> Entries { get; set; } = new List<SupplierBillEntry>();
    public ICollection<PaymentAllocation> PaymentAllocations { get; set; } = new List<PaymentAllocation>();
}

public sealed class SupplierBillEntry
{
    public string Id { get; set; } = string.Empty;
    public string SupplierBillId { get; set; } = string.Empty;
    public SupplierBill SupplierBill { get; set; } = null!;

    public string ReleaseOrderEntryId { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public string ReleaseOrderNumber { get; set; } = string.Empty;
    public DateOnly? RoDate { get; set; }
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
    public DateOnly? ExecutionDate { get; set; }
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

public sealed class SupplierBillNumberCounter
{
    public string CounterKey { get; set; } = string.Empty;
    public int LastSequence { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class SupplierBillAttachment
{
    public string Id { get; set; } = string.Empty;
    public string? CompanyId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string StoredFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string Extension { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string? UploadedBy { get; set; }
    public DateTime UploadedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class PaymentAllocation
{
    public string Id { get; set; } = string.Empty;
    public string PaymentId { get; set; } = string.Empty;
    public string BillType { get; set; } = "Print"; // Print | Electronic
    public string SupplierBillId { get; set; } = string.Empty;
    public SupplierBill SupplierBill { get; set; } = null!;

    public DateOnly AllocationDate { get; set; }
    public decimal Amount { get; set; }
}

public sealed class CashReceipt
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string ClientId { get; set; } = string.Empty;
    public string VoucherNo { get; set; } = string.Empty;
    public DateOnly TransactionDate { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = "Posted"; // Draft | Posted | Cancelled | Reversed
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    // Extended Collection History metadata (nullable for Dashboard compatibility)
    public string? PaymentMethod { get; set; }
    public string? TransactionReference { get; set; }
    public DateTime? ReversedAtUtc { get; set; }
}

public sealed class CollectionFollowUp
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string? FinancialYearId { get; set; }

    public string ClientId { get; set; } = string.Empty;
    public DateOnly FollowUpDate { get; set; }
    public string? NextFollowUpDateRaw { get; set; }
    public string Priority { get; set; } = "Medium"; // High | Medium | Low
    public string Status { get; set; } = "Scheduled"; // Scheduled | Contacted | Payment Promised | Rescheduled | Completed | Cancelled
    public decimal PromisedPaymentAmount { get; set; }

    // Extended Collection Follow-up fields (nullable for Dashboard compatibility)
    public string? InvoiceIdsJson { get; set; }
    public string? AssignedUserId { get; set; }
    public string? AssignedUserName { get; set; }
    public string? FollowUpTime { get; set; }
    public string? FollowUpMethod { get; set; }
    public string? ContactPersonSnapshot { get; set; }
    public string? ContactNumberSnapshot { get; set; }
    public string? DiscussionNotes { get; set; }
    public DateOnly? PromisedPaymentDate { get; set; }
    public DateOnly? NextFollowUpDate { get; set; }
    public string? PreviousScheduledDatesJson { get; set; }
    public string? Remarks { get; set; }
    public string? CreatedBy { get; set; }
    public DateTime? CreatedAtUtc { get; set; }
    public string? UpdatedBy { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public string? CompletedBy { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
    public string? CancellationReason { get; set; }

    public ICollection<FollowUpActivity> Activities { get; set; } = new List<FollowUpActivity>();
}

public sealed class FollowUpActivity
{
    public string Id { get; set; } = string.Empty;
    public string FollowUpId { get; set; } = string.Empty;
    public CollectionFollowUp FollowUp { get; set; } = null!;

    public string ActivityType { get; set; } = "Note Added";
    public string? PreviousStatus { get; set; }
    public string? NewStatus { get; set; }
    public DateOnly? PreviousFollowUpDate { get; set; }
    public DateOnly? NewFollowUpDate { get; set; }
    public string? Notes { get; set; }
    public string? PerformedBy { get; set; }
    public DateTime PerformedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class LeaveApplication
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string LeaveType { get; set; } = string.Empty;
    public DateOnly FromDate { get; set; }
    public DateOnly ToDate { get; set; }
    public string Status { get; set; } = "Pending Approval"; // Pending Approval | Approved | Rejected | Cancelled

    // Extended Payroll & Approval fields (nullable/defaulted for Dashboard compatibility)
    public string? ApplicationNumber { get; set; }
    public string? DepartmentId { get; set; }
    public string? DepartmentName { get; set; }
    public string? EmployeeId { get; set; }
    public string? LeaveTypeCode { get; set; }
    public string? LeaveTypeName { get; set; }
    public DateOnly? ApplicationDate { get; set; }
    public decimal RequestedDays { get; set; }
    public bool IsHalfDay { get; set; }
    public string? HalfDaySession { get; set; }
    public decimal PaidDays { get; set; }
    public decimal LopDays { get; set; }
    public string? Reason { get; set; }
    public string? AddressDuringLeave { get; set; }
    public string? ContactPhone { get; set; }
    public DateOnly? ApprovedDate { get; set; }
    public string? ApprovedBy { get; set; }
    public string? ApprovalRemarks { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class OptionalHolidayApplication
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string HolidayName { get; set; } = string.Empty;
    public DateOnly HolidayDate { get; set; }
    public string Status { get; set; } = "Pending Approval"; // Pending Approval | Approved | Rejected | Cancelled

    // Extended Payroll fields (nullable for Dashboard compatibility)
    public string? ApplicationNumber { get; set; }
    public string? DepartmentId { get; set; }
    public string? DepartmentName { get; set; }
    public string? EmployeeId { get; set; }
    public string? HolidayId { get; set; }
    public DateOnly? ApplicationDate { get; set; }
    public string? Remarks { get; set; }
    public DateOnly? ApprovedDate { get; set; }
    public string? ApprovedBy { get; set; }
    public string? ApprovalRemarks { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
