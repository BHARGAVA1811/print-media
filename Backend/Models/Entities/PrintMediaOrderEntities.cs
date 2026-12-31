namespace Printmedia.Models.Entities;

public sealed class PublisherAccount
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media"; // Print Media | Electronic Media
    public string? Gstin { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class PublicationMaster
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string SupplierId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media"; // Print Media | Electronic Media
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? CreatedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class ExecutiveMaster
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class EditionMaster
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string? SupplierId { get; set; }
    public string PublicationId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? CreatedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class PositionMaster
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string? SupplierId { get; set; }
    public string PublicationId { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print Media";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? CreatedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class LanguageMaster
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime? CreatedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

public sealed class OrderForm
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string OrderNumber { get; set; } = string.Empty;
    public DateOnly OrderDate { get; set; }
    public string MediaType { get; set; } = "Print"; // Print | Electronic

    public string ClientId { get; set; } = string.Empty;
    public string ClientNameSnapshot { get; set; } = string.Empty;

    public string SupplierAccountId { get; set; } = string.Empty;
    public string SupplierNameSnapshot { get; set; } = string.Empty;

    public string PublicationId { get; set; } = string.Empty;
    public string PublicationNameSnapshot { get; set; } = string.Empty;

    public string? ProgrammeId { get; set; }
    public string? ProgrammeNameSnapshot { get; set; }

    public string ExecutiveId { get; set; } = string.Empty;
    public string ExecutiveNameSnapshot { get; set; } = string.Empty;

    public string? Caption { get; set; }
    public string? Scheme { get; set; }
    public string? Request { get; set; }
    public string? Product { get; set; }
    public string? KeyNumber { get; set; }

    public string Status { get; set; } = "Draft"; // Draft | Confirmed | Partially Released | Released | Cancelled

    public decimal TotalClientValue { get; set; }
    public decimal TotalSupplierValue { get; set; }
    public decimal EstimatedMargin { get; set; }

    public DateTime? CancelledAtUtc { get; set; }
    public string? CancellationReason { get; set; }
    public string? AttachmentIdsJson { get; set; }

    public string CreatedBy { get; set; } = "admin";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public string RowVersion { get; set; } = Guid.NewGuid().ToString("N");

    public ICollection<OrderFormEntry> Entries { get; set; } = new List<OrderFormEntry>();
    public ICollection<OrderReleaseLink> ReleaseLinks { get; set; } = new List<OrderReleaseLink>();
}

public sealed class OrderFormEntry
{
    public string Id { get; set; } = string.Empty;
    public string OrderFormId { get; set; } = string.Empty;
    public OrderForm OrderForm { get; set; } = null!;

    public DateOnly PublishDate { get; set; }
    public string PublicationId { get; set; } = string.Empty;
    public string PublicationName { get; set; } = string.Empty;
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
    public decimal ClientValue { get; set; }

    public decimal PublisherColumnCm { get; set; }
    public decimal PublisherRate { get; set; }
    public decimal SupplierValue { get; set; }

    // Electronic Media telecast fields (null/0 for Print entries)
    public string? TelecastTime { get; set; }
    public string? Category { get; set; }
    public decimal DurationSeconds { get; set; }
    public string? ClientRateBasis { get; set; }
    public decimal MediaCompanyDurationSeconds { get; set; }
    public string? MediaCompanyRateBasis { get; set; }
    public decimal MediaCompanyRate { get; set; }
}

public sealed class OrderNumberCounter
{
    public string CounterKey { get; set; } = string.Empty;
    public int LastSequence { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class OrderReleaseLink
{
    public string OrderFormId { get; set; } = string.Empty;
    public OrderForm OrderForm { get; set; } = null!;

    public string ReleaseOrderId { get; set; } = string.Empty;
    public string? SourceOrderEntryId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class OrderAttachment
{
    public string Id { get; set; } = string.Empty;
    public string? CompanyId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string StoredFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string Extension { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string UploadedBy { get; set; } = "admin";
    public DateTime UploadedAtUtc { get; set; } = DateTime.UtcNow;
}
